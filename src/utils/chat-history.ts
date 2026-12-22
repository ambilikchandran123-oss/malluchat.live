import { hasBlockedLink } from './invite-links.js';

// Keep the existing browser keys so an update doesn't orphan yesterday's chats.
export const PUBLIC_KEY = 'malluchat_public_messages';
const PRIVATE_PREFIX = 'malluchat_private_messages_';
export const HISTORY_WINDOW = 24 * 60 * 60 * 1000;

export function hasMessageFields(m: any): boolean {
  if (!m || typeof m.id !== 'string' || !m.id || !Number.isFinite(m.timestamp)) return false;
  return ['senderId', 'senderName', 'text', 'reaction', 'replyText', 'replyToId',
    'voiceBlob', 'imageUrl', 'thumbUrl', 'gifUrl', 'adImageUrl'].every(
    field => m[field] == null || typeof m[field] === 'string'
  );
}

export function isPublicChatMessage(m: any): boolean {
  if (!hasMessageFields(m) || m.isPrivate || m.recipientId || m.targetId) return false;
  switch (m.type) {
    case 'text': return typeof m.text === 'string' && !!m.text.trim() && !hasBlockedLink(m.text);
    case 'voice': return !!m.voiceBlob;
    case 'image': return !!(m.imageUrl || m.thumbUrl);
    case 'gif': return !!m.gifUrl;
    case 'google-ad':
    case 'ad':
    case 'twingle-ad': return true;
    default: return false;
  }
}

export function mergeMessages(previous: any[], incoming: any[]): any[] {
  const ids = new Set(previous.map(m => m.id));
  const additions = incoming.filter(m => {
    if (!m?.id || ids.has(m.id)) return false;
    ids.add(m.id);
    return true;
  });
  if (!additions.length) return previous;
  return [...previous, ...additions].sort((a, b) => a.timestamp - b.timestamp);
}

function recent(key: string, items: any[]) {
  const cutoff = Date.now() - HISTORY_WINDOW;
  return items.filter(m => m?.timestamp > cutoff && m.type !== 'twingle-ad' &&
    (key === PUBLIC_KEY ? isPublicChatMessage(m) :
      hasMessageFields(m) && ['text', 'voice', 'image', 'gif'].includes(m.type)));
}

export function safeSaveMessages(key: string, items: any[]) {
  const messages = recent(key, items);
  try {
    if (!messages.length) {
      localStorage.removeItem(key);
      return;
    }
    localStorage.setItem(key, JSON.stringify(messages));
  } catch {
    // A single inline attachment can exceed the browser quota.
    try {
      const compact = messages.filter(m => JSON.stringify(m).length < 64000);
      if (compact.length) localStorage.setItem(key, JSON.stringify(compact));
    } catch {
      // Leave the last successful snapshot intact when storage is unavailable.
    }
  }
}

export function readHistory(key: string, prune = false): any[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const messages = recent(key, parsed);
    if (prune && messages.length !== parsed.length) safeSaveMessages(key, messages);
    return mergeMessages([], messages);
  } catch {
    return [];
  }
}

export function recentPrivateChats(prune = false) {
  const chats: { peerId: string; name: string; timestamp: number }[] = [];
  try {
    for (const key of Object.keys(localStorage)) {
      if (!key.startsWith(PRIVATE_PREFIX)) continue;
      const peerId = key.slice(PRIVATE_PREFIX.length);
      const messages = readHistory(key, prune);
      if (!messages.length || !peerId) continue;
      const contact = messages.find(m => m.senderId === peerId);
      chats.push({
        peerId,
        name: typeof contact?.senderName === 'string' ? contact.senderName : peerId,
        timestamp: messages[messages.length - 1].timestamp,
      });
    }
  } catch { /* Storage may be disabled in private browsing. */ }
  return chats.sort((a, b) => b.timestamp - a.timestamp);
}
