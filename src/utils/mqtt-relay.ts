import mqtt, { type MqttClient } from 'mqtt';
import { HISTORY_WINDOW, hasMessageFields, isPublicChatMessage } from './chat-history';

const BROKERS = [
  'wss://broker.emqx.io:8084/mqtt',
  'wss://broker.hivemq.com:8884/mqtt',
];

const TOPIC_PUBLIC_MSG = 'malluchat/live/public/v1/msg';
const TOPIC_PUBLIC_SNAPSHOT = 'malluchat/live/public/v1/snapshot';
const TOPIC_PUBLIC_HISTORY_REQ = 'malluchat/live/public/v1/history-req';
const TOPIC_PUBLIC_HISTORY_RES_PREFIX = 'malluchat/live/public/v1/history-res/';
const TOPIC_PUBLIC_PRESENCE = 'malluchat/live/public/v1/presence';
const TOPIC_INBOX_PREFIX = 'malluchat/live/inbox/v1/';

const PRESENCE_TTL_MS = 55000;
const PRESENCE_PING_MS = 20000;
const SNAPSHOT_MAX_ITEMS = 25;
const SNAPSHOT_MAX_ITEM_BYTES = 16384;
const ALLOWED_PRIVATE_TYPES = new Set([
  'public-invite',
  'room-join',
  'accept',
  'decline',
  'chat_leave',
  'call_invite',
  'call_cancel',
  'call_decline',
  'call_accept',
  'call_end',
  'camera_status',
  'typing_start',
  'typing_stop',
  'delivered',
  'read',
  'reaction',
  'user_info',
  'text',
  'voice',
  'image',
  'gif',
]);
const ENCRYPTED_PRIVATE_TYPES = new Set(['text', 'voice', 'image', 'gif', 'reaction']);

function parseJson(raw: string): any {
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

function isValidPublicItem(item: any): boolean {
  return (
    isPublicChatMessage(item) &&
    item.type !== 'twingle-ad' &&
    typeof item.senderId === 'string' &&
    item.timestamp > Date.now() - HISTORY_WINDOW &&
    item.timestamp < Date.now() + 300000
  );
}

function compactSnapshotItem(item: any): any | null {
  if (!isValidPublicItem(item)) return null;
  const serialized = JSON.stringify(item);
  if (serialized.length <= SNAPSHOT_MAX_ITEM_BYTES) return item;
  if (item.type === 'image' && item.thumbUrl) {
    const compact = { ...item, imageUrl: item.thumbUrl };
    if (JSON.stringify(compact).length <= SNAPSHOT_MAX_ITEM_BYTES) return compact;
  }
  return null;
}

const derivedKeyCache = new Map<string, CryptoKey>();

async function getPairKey(peerA: string, peerB: string): Promise<CryptoKey | null> {
  if (typeof crypto === 'undefined' || !crypto.subtle) return null;
  const pairId = [peerA, peerB].sort().join(':');
  const cached = derivedKeyCache.get(pairId);
  if (cached) return cached;
  try {
    const encoder = new TextEncoder();
    const hash = await crypto.subtle.digest('SHA-256', encoder.encode(`malluchat:p2p:v1:${pairId}`));
    const key = await crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
    derivedKeyCache.set(pairId, key);
    return key;
  } catch {
    return null;
  }
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function encryptPrivatePayload(payload: any, senderId: string, recipientId: string): Promise<any> {
  const key = await getPairKey(senderId, recipientId);
  if (!key) return payload;
  try {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const encoded = new TextEncoder().encode(JSON.stringify(payload));
    const cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, encoded);
    return {
      enc: 1,
      id: payload.id,
      senderId,
      recipientId,
      timestamp: payload.timestamp,
      iv: bytesToBase64(iv),
      data: bytesToBase64(new Uint8Array(cipherBuf)),
    };
  } catch {
    return payload;
  }
}

async function decryptPrivatePayload(envelope: any, expectedRecipientId: string): Promise<any | null> {
  if (!envelope || typeof envelope !== 'object') return null;
  if (envelope.enc !== 1) return envelope;
  const { senderId, recipientId, iv, data } = envelope;
  if (
    typeof senderId !== 'string' ||
    typeof recipientId !== 'string' ||
    recipientId !== expectedRecipientId ||
    typeof iv !== 'string' ||
    typeof data !== 'string'
  ) {
    return null;
  }
  const key = await getPairKey(senderId, recipientId);
  if (!key) return null;
  try {
    const ivBytes = base64ToBytes(iv);
    const cipherBytes = base64ToBytes(data);
    const plainBuf = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes as unknown as BufferSource },
      key,
      cipherBytes as unknown as BufferSource
    );
    const parsed = parseJson(new TextDecoder().decode(plainBuf));
    if (!parsed || parsed.senderId !== senderId || parsed.recipientId !== recipientId) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface MqttRelayOptions {
  onPublicMessages: (messages: any[]) => void;
  getRecentPublicMessages: () => any[];
  onOnlineCount: (count: number) => void;
  onStatusChange: (connected: boolean) => void;
  onPrivateMessage: (payload: any) => void;
}

export function createMqttRelay(options: MqttRelayOptions) {
  const clientId = `mc_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
  let stopped = false;
  let brokerIndex = 0;
  let client: MqttClient | null = null;
  let connected = false;
  let inboxPeerId = '';
  let subscribedInboxTopic = '';
  let connectGuardTimer: ReturnType<typeof setTimeout> | undefined;
  let rotateTimer: ReturnType<typeof setTimeout> | undefined;
  let presenceTimer: ReturnType<typeof setInterval> | undefined;
  let historyRespondedAt = 0;
  let lastConnectFailureAt = 0;
  let connectFailedOnce = false;

  const activePeers = new Map<string, number>();
  const seenMsgIds = new Set<string>();
  const pendingPublic: Array<{ item: any; resolve: (ok: boolean) => void; timer: ReturnType<typeof setTimeout> }> = [];
  const pendingPrivate: Array<{ targetPeerId: string; payload: any; resolve: (ok: boolean) => void; timer: ReturnType<typeof setTimeout> }> = [];

  function rejectQueued() {
    while (pendingPublic.length) {
      const entry = pendingPublic.shift()!;
      clearTimeout(entry.timer);
      entry.resolve(false);
    }
    while (pendingPrivate.length) {
      const entry = pendingPrivate.shift()!;
      clearTimeout(entry.timer);
      entry.resolve(false);
    }
  }

  function rememberMessageId(id: string): boolean {
    if (!id || seenMsgIds.has(id)) return false;
    seenMsgIds.add(id);
    if (seenMsgIds.size > 600) {
      const oldest = seenMsgIds.values().next().value;
      if (oldest) seenMsgIds.delete(oldest);
    }
    return true;
  }

  function updateOnlineCount() {
    const now = Date.now();
    for (const [id, expiresAt] of activePeers) {
      if (expiresAt < now) activePeers.delete(id);
    }
    options.onOnlineCount(activePeers.size);
  }

  function publishJson(topic: string, payload: unknown, opts?: { qos?: 0 | 1; retain?: boolean }): Promise<boolean> {
    if (stopped || !client || !connected) return Promise.resolve(false);
    return new Promise((resolve) => {
      try {
        client!.publish(
          topic,
          JSON.stringify(payload),
          { qos: opts?.qos ?? 0, retain: opts?.retain ?? false },
          (err) => resolve(!err)
        );
      } catch {
        resolve(false);
      }
    });
  }

  function sendPresence(hello = false, bye = false) {
    if (stopped || !client || !connected) return;
    if (bye) {
      void publishJson(TOPIC_PUBLIC_PRESENCE, { id: clientId, bye: true, ts: Date.now() }, { qos: 0 });
      return;
    }
    activePeers.set(clientId, Date.now() + PRESENCE_TTL_MS);
    updateOnlineCount();
    void publishJson(TOPIC_PUBLIC_PRESENCE, { id: clientId, hello, ts: Date.now() }, { qos: 0 });
  }

  function subscribeBaseTopics(activeClient: MqttClient) {
    const topics = [
      TOPIC_PUBLIC_MSG,
      TOPIC_PUBLIC_SNAPSHOT,
      TOPIC_PUBLIC_HISTORY_REQ,
      `${TOPIC_PUBLIC_HISTORY_RES_PREFIX}${clientId}`,
      TOPIC_PUBLIC_PRESENCE,
    ];
    if (inboxPeerId) {
      const inboxTopic = `${TOPIC_INBOX_PREFIX}${inboxPeerId}`;
      subscribedInboxTopic = inboxTopic;
      topics.push(inboxTopic);
    }
    activeClient.subscribe(topics, { qos: 1 }, (err) => {
      if (err || stopped || client !== activeClient) return;
      sendPresence(true, false);
      void publishJson(TOPIC_PUBLIC_HISTORY_REQ, { requesterId: clientId, ts: Date.now() }, { qos: 0 });
    });
  }

  function teardownClient() {
    clearTimeout(connectGuardTimer);
    connectGuardTimer = undefined;
    if (presenceTimer) {
      clearInterval(presenceTimer);
      presenceTimer = undefined;
    }
    if (client) {
      const prev = client;
      client = null;
      try {
        prev.removeAllListeners();
        prev.end(true);
      } catch {
        // Ignore teardown errors
      }
    }
    if (connected) {
      connected = false;
      options.onStatusChange(false);
    }
  }

  function scheduleRotate() {
    if (stopped || rotateTimer) return;
    const now = Date.now();
    const delay = now - lastConnectFailureAt < 3000 ? 3500 : 1200;
    lastConnectFailureAt = now;
    brokerIndex = (brokerIndex + 1) % BROKERS.length;
    rotateTimer = setTimeout(() => {
      rotateTimer = undefined;
      connect();
    }, delay);
  }

  function connect() {
    if (stopped || client) return;
    clearTimeout(rotateTimer);
    rotateTimer = undefined;

    const url = BROKERS[brokerIndex];
    let activeClient: MqttClient;
    try {
      activeClient = mqtt.connect(url, {
        clientId,
        clean: true,
        connectTimeout: 5500,
        keepalive: 30,
        reconnectPeriod: 0,
      });
    } catch {
      scheduleRotate();
      return;
    }

    client = activeClient;
    connectGuardTimer = setTimeout(() => {
      if (client === activeClient && !connected) {
        teardownClient();
        scheduleRotate();
      }
    }, 6500);

    activeClient.on('connect', () => {
      if (stopped || client !== activeClient) return;
      clearTimeout(connectGuardTimer);
      connectGuardTimer = undefined;
      connectFailedOnce = false;
      connected = true;
      options.onStatusChange(true);
      subscribeBaseTopics(activeClient);
      while (pendingPublic.length) {
        const entry = pendingPublic.shift()!;
        clearTimeout(entry.timer);
        void sendPublicNow(entry.item).then(entry.resolve);
      }
      while (pendingPrivate.length) {
        const entry = pendingPrivate.shift()!;
        clearTimeout(entry.timer);
        void sendPrivateNow(entry.targetPeerId, entry.payload).then(entry.resolve);
      }
      if (presenceTimer) clearInterval(presenceTimer);
      presenceTimer = setInterval(() => {
        sendPresence(false, false);
      }, PRESENCE_PING_MS);
    });

    activeClient.on('message', (topic, rawPayload) => {
      if (stopped || client !== activeClient) return;
      const text = rawPayload.toString();
      const data = parseJson(text);
      if (!data) return;

      if (topic === TOPIC_PUBLIC_MSG) {
        if (isValidPublicItem(data) && rememberMessageId(data.id)) {
          options.onPublicMessages([data]);
        }
        return;
      }

      if (topic === TOPIC_PUBLIC_SNAPSHOT) {
        if (Array.isArray(data)) {
          const validItems = data.filter((item) => isValidPublicItem(item) && rememberMessageId(item.id));
          if (validItems.length) options.onPublicMessages(validItems);
        }
        return;
      }

      if (topic === TOPIC_PUBLIC_HISTORY_REQ) {
        const requesterId = typeof data.requesterId === 'string' ? data.requesterId : '';
        if (!requesterId || requesterId === clientId) return;
        const now = Date.now();
        if (now - historyRespondedAt < 2500) return;
        const recent = options
          .getRecentPublicMessages()
          .filter(isValidPublicItem)
          .slice(-30);
        if (!recent.length) return;
        historyRespondedAt = now;
        setTimeout(() => {
          if (stopped || client !== activeClient || !connected) return;
          void publishJson(`${TOPIC_PUBLIC_HISTORY_RES_PREFIX}${requesterId}`, recent, { qos: 0 });
        }, Math.floor(Math.random() * 450));
        return;
      }

      if (topic === `${TOPIC_PUBLIC_HISTORY_RES_PREFIX}${clientId}`) {
        if (Array.isArray(data)) {
          const validItems = data.filter((item) => isValidPublicItem(item) && rememberMessageId(item.id));
          if (validItems.length) options.onPublicMessages(validItems);
        }
        return;
      }

      if (topic === TOPIC_PUBLIC_PRESENCE) {
        const peerClientId = typeof data.id === 'string' ? data.id : '';
        if (!peerClientId) return;
        if (data.bye) {
          activePeers.delete(peerClientId);
          updateOnlineCount();
          return;
        }
        const wasKnown = activePeers.has(peerClientId);
        activePeers.set(peerClientId, Date.now() + PRESENCE_TTL_MS);
        updateOnlineCount();
        if (data.hello && peerClientId !== clientId && !wasKnown) {
          setTimeout(() => {
            if (!stopped && connected && client === activeClient) {
              void publishJson(TOPIC_PUBLIC_PRESENCE, { id: clientId, ts: Date.now() }, { qos: 0 });
            }
          }, Math.floor(Math.random() * 400));
        }
        return;
      }

      if (inboxPeerId && topic === `${TOPIC_INBOX_PREFIX}${inboxPeerId}`) {
        void (async () => {
          const decrypted = await decryptPrivatePayload(data, inboxPeerId);
          if (!decrypted || stopped) return;
          if (
            typeof decrypted.type !== 'string' ||
            !ALLOWED_PRIVATE_TYPES.has(decrypted.type) ||
            typeof decrypted.senderId !== 'string' ||
            !decrypted.senderId ||
            decrypted.senderId === inboxPeerId ||
            decrypted.recipientId !== inboxPeerId
          ) {
            return;
          }
          if (['text', 'voice', 'image', 'gif'].includes(decrypted.type) && !hasMessageFields(decrypted)) {
            return;
          }
          options.onPrivateMessage(decrypted);
        })();
      }
    });

    activeClient.on('error', () => {
      if (stopped || client !== activeClient) return;
      connectFailedOnce = true;
      rejectQueued();
      teardownClient();
      scheduleRotate();
    });

    activeClient.on('close', () => {
      if (stopped || client !== activeClient) return;
      connectFailedOnce = true;
      rejectQueued();
      teardownClient();
      scheduleRotate();
    });
  }

  async function sendPublicNow(item: any): Promise<boolean> {
    if (stopped || !connected || !isValidPublicItem(item)) return false;
    rememberMessageId(item.id);
    const ok = await publishJson(TOPIC_PUBLIC_MSG, item, { qos: 1 });
    if (ok) {
      const merged = [...options.getRecentPublicMessages(), item];
      const byId = new Map<string, any>();
      for (const entry of merged) {
        const compact = compactSnapshotItem(entry);
        if (compact) byId.set(compact.id, compact);
      }
      const snapshot = Array.from(byId.values())
        .sort((a, b) => a.timestamp - b.timestamp)
        .slice(-SNAPSHOT_MAX_ITEMS);
      if (snapshot.length) {
        void publishJson(TOPIC_PUBLIC_SNAPSHOT, snapshot, { qos: 0, retain: true });
      }
    }
    return ok;
  }

  async function sendPrivateNow(targetPeerId: string, payload: any): Promise<boolean> {
    if (stopped || !connected || !targetPeerId || !payload?.senderId) return false;
    const fullPayload = {
      ...payload,
      recipientId: targetPeerId,
      isPrivate: true,
      timestamp: payload.timestamp || Date.now(),
    };
    const wirePayload = ENCRYPTED_PRIVATE_TYPES.has(fullPayload.type)
      ? await encryptPrivatePayload(fullPayload, fullPayload.senderId, targetPeerId)
      : fullPayload;
    return publishJson(`${TOPIC_INBOX_PREFIX}${targetPeerId}`, wirePayload, { qos: 1 });
  }

  connect();

  return {
    isConnected() {
      return connected;
    },
    setInboxPeer(peerId: string) {
      if (stopped || !peerId || peerId === inboxPeerId) return;
      const prevTopic = subscribedInboxTopic;
      inboxPeerId = peerId;
      const nextTopic = `${TOPIC_INBOX_PREFIX}${peerId}`;
      subscribedInboxTopic = nextTopic;
      if (client && connected) {
        if (prevTopic && prevTopic !== nextTopic) {
          try {
            client.unsubscribe(prevTopic);
          } catch {
            // Ignore unsubscribe failures
          }
        }
        try {
          client.subscribe(nextTopic, { qos: 1 });
        } catch {
          // Ignore subscribe failures
        }
      }
    },
    async publishPublic(item: any): Promise<boolean> {
      if (stopped || !isValidPublicItem(item)) return false;
      if (connected) return sendPublicNow(item);
      if (!client || connectFailedOnce) return false;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          const idx = pendingPublic.findIndex((p) => p.item.id === item.id);
          if (idx >= 0) pendingPublic.splice(idx, 1);
          resolve(false);
        }, 4500);
        pendingPublic.push({ item, resolve, timer });
      });
    },
    async sendPrivate(targetPeerId: string, payload: any): Promise<boolean> {
      if (stopped || !targetPeerId || !payload?.senderId) return false;
      if (connected) return sendPrivateNow(targetPeerId, payload);
      if (!client || connectFailedOnce) return false;
      return new Promise((resolve) => {
        const timer = setTimeout(() => {
          const idx = pendingPrivate.findIndex((p) => p.payload.id === payload.id);
          if (idx >= 0) pendingPrivate.splice(idx, 1);
          resolve(false);
        }, 4500);
        pendingPrivate.push({ targetPeerId, payload, resolve, timer });
      });
    },
    refresh() {
      if (stopped) return;
      if (!client) {
        connect();
      } else if (connected) {
        sendPresence(false, false);
        void publishJson(TOPIC_PUBLIC_HISTORY_REQ, { requesterId: clientId, ts: Date.now() }, { qos: 0 });
      }
    },
    stop() {
      stopped = true;
      clearTimeout(rotateTimer);
      rotateTimer = undefined;
      rejectQueued();
      sendPresence(false, true);
      teardownClient();
    },
  };
}
