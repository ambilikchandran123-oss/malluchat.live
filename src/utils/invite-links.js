// Shared by World Chat, incoming history and the local HTTP message endpoint.
const invitePrefix = 'https://malluchat.live/#room=';

/** @param {string} value */
export function roomCode(value) {
  const text = value.trim();
  const code = text.startsWith(invitePrefix) ? text.slice(invitePrefix.length) : text;
  return /^[A-Za-z0-9]{6}$/.test(code) ? code.toUpperCase() : '';
}

/** @param {string} code */
export function inviteLink(code) {
  return invitePrefix + code;
}

/** @param {string} token */
export function inviteCode(token) {
  return token.startsWith(invitePrefix) ? roomCode(token) : '';
}

/** @param {string} message */
export function hasBlockedLink(message) {
  // Exempt only complete invite tokens. Check the rest even if an invite is present.
  const text = message.split(/\s+/).filter(token => !inviteCode(token)).join(' ')
    .normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g, '').replace(/[。｡]/g, '.');
  return /(?:\/\/|\b(?:https?|ftp|mailto|tel|sms|data|javascript|intent):|\bwww\.|\.[\p{L}]{2,}|\b(?:\d{1,3}\.){3}\d{1,3}\b)/iu.test(text);
}
