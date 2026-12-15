import { HISTORY_WINDOW, isPublicChatMessage } from './chat-history';

const local = ['localhost', '127.0.0.1'].includes(location.hostname);
const server = import.meta.env.VITE_CHAT_SERVER_URL?.replace(/\/+$/, '') || (local ? location.origin : '');
const topic = 'https://ntfy.sh/malluchat_global_room_v4';
const historyUrl = server ? server + '/api/messages' : topic + '/json?poll=1&since=24h';
const socketUrl = (server || topic).replace(/^http/, 'ws') + '/ws';
export const POST_URL = server ? historyUrl : topic;
export const USE_WORLD_PEERS = !server;

export type RoomState = 'loading' | 'online' | 'retrying';

function parseJson(value: string) {
  try { return JSON.parse(value); } catch { return null; }
}

function publicItem(value: any) {
  return isPublicChatMessage(value) && value.timestamp > Date.now() - HISTORY_WINDOW;
}

// The public feed must never act as a private message or call transport.
export function subscribePublicRoom(
  receive: (messages: any[]) => void,
  setState: (state: RoomState) => void,
  updateCount: (count: number) => void,
) {
  let stopped = false;
  let ws: WebSocket | undefined;
  let syncing = false;
  let synced = false;
  let lastSync = 0;
  let retry: ReturnType<typeof setTimeout> | undefined;
  let reconnect: ReturnType<typeof setTimeout> | undefined;
  let handshake: ReturnType<typeof setTimeout> | undefined;
  let failures = 0;
  let wsFailures = 0;
  const requests = new Set<AbortController>();
  const attachments = new Set<string>();

  async function fetchText(url: string) {
    const controller = new AbortController();
    requests.add(controller);
    const timer = setTimeout(() => controller.abort(), server ? 10000 : 4500);
    try {
      const response = await fetch(url, { signal: controller.signal, cache: 'no-store' });
      if (!response.ok) throw new Error('Chat service HTTP ' + response.status);
      return await response.text();
    } finally {
      requests.delete(controller);
      clearTimeout(timer);
    }
  }

  // Display text immediately, even if one large media attachment never resolves.
  function receiveEnvelopes(envelopes: any[]) {
    const messages = [];
    const pending: string[] = [];
    for (const event of envelopes) {
      if (event?.event !== 'message') continue;
      const data = parseJson(event.message);
      if (publicItem(data)) {
        messages.push(data);
        continue;
      }
      const att = event.attachment;
      if (data || !att?.url || typeof att.url !== 'string' ||
        !att.url.startsWith('https://ntfy.sh/file/') || attachments.has(att.url) ||
        !(String(att.name).endsWith('.json') || att.type === 'application/json')) continue;
      attachments.add(att.url);
      pending.push(att.url);
    }
    if (messages.length) receive(messages);
    async function download() {
      while (!stopped && pending.length) {
        const url = pending.shift()!;
        try {
          const item = parseJson(await fetchText(url));
          if (!stopped && publicItem(item)) receive([item]);
        } catch {
          attachments.delete(url);
        }
      }
    }
    const workers = Math.min(3, pending.length);
    for (let i = 0; i < workers; i++) void download();
  }

  function scheduleSync() {
    clearTimeout(retry);
    retry = undefined;
    if (stopped || (synced && ws?.readyState === WebSocket.OPEN)) return;
    retry = setTimeout(sync, synced ? 15000 : Math.min(5000 * 2 ** Math.min(failures, 3), 60000));
  }

  async function sync() {
    if (stopped || syncing) return;
    syncing = true;
    try {
      const raw = await fetchText(historyUrl);
      if (stopped) return;
      if (server) {
        const data = JSON.parse(raw);
        if (!Array.isArray(data)) throw new Error('Invalid history response');
        receive(data.filter(publicItem));
      } else {
        const events = raw.split('\n').map(parseJson).filter(Boolean);
        if (raw.trim() && !events.length) throw new Error('Invalid room feed');
        receiveEnvelopes(events);
      }
      synced = true;
      lastSync = Date.now();
      failures = 0;
      setState('online');
    } catch {
      if (stopped) return;
      synced = false;
      failures++;
      setState('retrying');
    } finally {
      syncing = false;
      scheduleSync();
    }
  }

  function connect() {
    if (stopped || ws) return;
    clearTimeout(reconnect);
    // Browsers can block WebSocket construction. Keep polling and let PeerJS start.
    let socket: WebSocket;
    try {
      socket = new WebSocket(socketUrl);
    } catch {
      reconnect = setTimeout(connect, 15000);
      return;
    }
    ws = socket;
    handshake = setTimeout(() => {
      if (socket.readyState === WebSocket.CONNECTING) socket.close();
    }, server ? 12000 : 7000);
    socket.onopen = () => {
      clearTimeout(handshake);
      wsFailures = 0;
      // Catch messages missed between the HTTP snapshot and socket registration.
      if (lastSync || failures) void sync();
    };
    socket.onmessage = e => {
      if (stopped) return;
      const data = parseJson(e.data);
      if (data?.event === 'user_count' && Number.isFinite(data.count)) updateCount(data.count);
      else receiveEnvelopes([data]);
    };
    socket.onclose = () => {
      if (stopped) return;
      clearTimeout(handshake);
      ws = undefined;
      wsFailures = Math.min(wsFailures + 1, 4);
      const delay = server ? 5000 : Math.min(5000 * 2 ** (wsFailures - 1), 30000);
      reconnect = setTimeout(connect, delay);
      if (synced && !retry) scheduleSync();
    };
    socket.onerror = () => socket.close();
  }

  function refresh() {
    if (stopped) return;
    if (!synced || Date.now() - lastSync > 3000) void sync();
    connect();
  }
  refresh();
  return {
    refresh,
    stop() {
      stopped = true;
      clearTimeout(retry);
      clearTimeout(handshake);
      clearTimeout(reconnect);
      requests.forEach(controller => controller.abort());
      ws?.close();
    }
  };
}
