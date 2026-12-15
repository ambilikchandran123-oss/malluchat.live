import Peer, { type DataConnection } from 'peerjs';
import { HISTORY_WINDOW, isPublicChatMessage } from './chat-history';
import { PEER_CONFIG } from './peer-engine';

// Exactly one online browser can own this PeerJS ID. Its connections are
// independent of the one-to-one chat, even when the same two people use both.
const WORLD_ID = 'malluchat-live-world-v1';
const protocol = 'world-v1';
const roomLimit = 80;
const replayLimit = 2 * 1024 * 1024;
type Item = { id: string; senderId: string; type: string; timestamp: number };

function valid(item: any): item is Item {
  return isPublicChatMessage(item) && item.type !== 'twingle-ad' &&
    typeof item.senderId === 'string' && !!item.senderId &&
    item.timestamp > Date.now() - HISTORY_WINDOW && item.timestamp < Date.now() + 300000;
}

function write(conn: DataConnection, payload: unknown) {
  if (!conn.open || conn.dataChannel?.readyState !== 'open') return;
  try {
    Promise.resolve(conn.send(payload)).catch(() => conn.close());
  } catch { conn.close(); }
}

export function createWorldChannel(
  getPeer: () => Peer | null,
  receive: (items: Item[]) => void,
  count: (online: number) => void,
) {
  let stopped = false;
  let candidate: Peer | undefined;
  let link: DataConnection | undefined;
  let host = false;
  let retry: ReturnType<typeof setTimeout>;
  let timeout: ReturnType<typeof setTimeout>;
  let lastSeen = Date.now();
  const members = new Set<DataConnection>();
  const recent = new Map<string, { item: Item; size: number }>();
  let bytes = 0;
  const pending = new Map<string, { item: Item; finish: (ok: boolean) => void }>();

  function broadcast(data: unknown) {
    for (const conn of members) write(conn, data);
  }

  function attendance() {
    if (!host) return;
    count(1 + members.size);
    broadcast({ kind: 'count', value: 1 + members.size });
  }

  // Only public packets from this live session are replayed. Never load a
  // device's chat cache into the room, including on a change of host.
  function distribute(item: Item) {
    const known = recent.get(item.id);
    if (!known) {
      const size = JSON.stringify(item).length;
      if (size <= replayLimit) {
        recent.set(item.id, { item, size });
        bytes += size;
        while (recent.size > roomLimit || bytes > replayLimit) {
          const oldest = recent.values().next().value!;
          recent.delete(oldest.item.id);
          bytes -= oldest.size;
        }
      }
      receive([item]);
    }
    broadcast({ kind: 'message', item: known?.item ?? item });
  }

  function transmit(item: Item) {
    if (host) distribute(item);
    else if (link?.open) write(link, { kind: 'message', item });
  }

  function flush() {
    for (const { item } of pending.values()) transmit(item);
  }

  function admit(conn: DataConnection) {
    if (!host || conn.metadata?.type !== protocol || members.size >= roomLimit) {
      conn.close();
      return;
    }
    conn.on('open', () => {
      if (!host || stopped) return conn.close();
      members.add(conn);
      attendance();
      for (const { item } of recent.values()) {
        if (valid(item)) write(conn, { kind: 'message', item });
      }
      for (const { item } of pending.values()) {
        if (!recent.has(item.id)) write(conn, { kind: 'message', item });
      }
    });
    conn.on('data', (packet: any) => {
      if (!members.has(conn)) return;
      if (packet?.kind === 'received') pending.get(packet.id)?.finish(true);
      if (packet?.kind === 'message' && valid(packet.item) && packet.item.senderId === conn.peer) {
        distribute(packet.item);
      }
    });
    const remove = () => { if (members.delete(conn)) attendance(); };
    conn.on('close', remove);
    conn.on('error', () => { remove(); conn.close(); });
  }

  function reset() {
    clearTimeout(timeout);
    clearTimeout(retry);
    host = false;
    const old = candidate;
    const upstream = link;
    candidate = undefined;
    link = undefined;
    members.clear();
    recent.clear();
    bytes = 0;
    upstream?.close();
    old?.destroy();
    if (stopped) return;
    count(0);
    retry = setTimeout(elect, 800 + Math.random() * 1200);
  }

  function join(peer: Peer) {
    if (!peer.open || peer.destroyed || peer.disconnected) return reset();
    const conn = peer.connect(WORLD_ID, { reliable: true, metadata: { type: protocol } });
    if (!conn) return reset();
    link = conn;
    const lost = () => { if (link === conn) reset(); };
    timeout = setTimeout(lost, 14000);
    conn.on('close', lost);
    conn.on('error', lost);
    conn.on('open', () => {
      if (link !== conn) return;
      clearTimeout(timeout);
      lastSeen = Date.now();
      flush();
    });
    conn.on('data', (packet: any) => {
      if (link !== conn) return;
      lastSeen = Date.now();
      if (packet?.kind === 'count' && Number.isInteger(packet.value) && packet.value > 0 && packet.value <= roomLimit + 1) {
        count(packet.value);
      }
      if (packet?.kind !== 'message' || !valid(packet.item)) return;
      receive([packet.item]);
      if (packet.item.senderId === peer.id) pending.get(packet.item.id)?.finish(true);
      else write(conn, { kind: 'received', id: packet.item.id });
    });
  }

  function elect() {
    if (stopped) return;
    const peer = getPeer();
    if (!peer?.open || peer.disconnected || peer.destroyed) {
      retry = setTimeout(elect, 500);
      return;
    }
    const attempt = new Peer(WORLD_ID, { ...PEER_CONFIG, debug: 0 });
    candidate = attempt;
    const lost = () => { if (candidate === attempt) reset(); };
    timeout = setTimeout(lost, 10000);
    attempt.on('open', () => {
      if (candidate !== attempt) return;
      clearTimeout(timeout);
      host = true;
      attendance();
      flush();
    });
    attempt.on('connection', admit);
    attempt.on('error', error => {
      if (candidate !== attempt) return;
      if (error.type === 'unavailable-id') {
        clearTimeout(timeout);
        candidate = undefined;
        attempt.destroy();
        join(peer);
      } else if (!host || attempt.destroyed) lost();
    });
    attempt.on('disconnected', lost);
    attempt.on('close', lost);
  }

  const heartbeat = setInterval(() => {
    if (host) attendance();
    else if (link?.open && Date.now() - lastSeen > 30000) reset();
  }, 10000);
  elect();
  return {
    send(item: Item): Promise<boolean> {
      if (stopped || !valid(item) || item.senderId !== getPeer()?.id) return Promise.resolve(false);
      if (host && members.size === 0) {
        distribute(item);
        return Promise.resolve(false);
      }
      if (!host && !link?.open) {
        return Promise.resolve(false);
      }
      pending.get(item.id)?.finish(false);
      return new Promise(resolve => {
        const timer = setTimeout(() => finish(false), 15000);
        function finish(ok: boolean) {
          clearTimeout(timer);
          pending.delete(item.id);
          resolve(ok);
        }
        pending.set(item.id, { item, finish });
        transmit(item);
      });
    },
    stop() {
      stopped = true;
      clearInterval(heartbeat);
      reset();
      for (const entry of pending.values()) entry.finish(false);
    },
  };
}
