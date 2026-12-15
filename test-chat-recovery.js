// Run after npm run build. All HTTP and WebSocket traffic stays in the test.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import puppeteer from 'puppeteer';

test('cached history, public retries, delayed media, reconnect and private room isolation', async t => {
  const browser = await puppeteer.launch({ headless: 'shell' });
  t.after(() => browser.close());
  const page = await browser.newPage();
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror', err => errors.push(err.message));
  const now = Date.now();
  const row = (id, offset = 0) => ({
    id, text: id, type: 'text', timestamp: now + offset, senderId: 'FRIEND', senderName: 'Friend'
  });
  const envelope = message => JSON.stringify({ event: 'message', message: JSON.stringify(message) });
  const cache = row('cached', -3000);
  const expired = row('expired', -90000000);
  const hidden = { ...row('hidden'), isPrivate: true };
  await page.evaluateOnNewDocument(({ cache, expired, hidden }) => {
    if (window !== window.top) return;
    localStorage.setItem('malluchat_username', 'Reader');
    localStorage.setItem('malluchat_stable_peer_id', 'READER');
    localStorage.setItem('malluchat_public_messages', JSON.stringify([expired, cache, hidden]));
    localStorage.setItem('malluchat_private_messages_FRIEND', JSON.stringify([hidden, expired]));
    localStorage.setItem('malluchat_private_messages_OTHER1', JSON.stringify([{ ...hidden, senderId: 'OTHER1', text: 'separate', senderName: 'Other', timestamp: hidden.timestamp - 100 }]));
    window.WebSocket = class {
      static OPEN = 1;
      constructor(url) {
        if (url.includes('ntfy.sh')) {
          window.roomSocket = this;
          setTimeout(() => {
            this.readyState = 1;
            this.onopen?.();
          }, 0);
        }
      }
      close() { this.readyState = 3; this.onclose?.(); }
      send() {}
    };
  }, { cache, expired, hidden });
  let available = false;
  let attachment;
  const posts = [];
  const feed = [
    '{', envelope(cache), envelope(expired), envelope(hidden),
    envelope({ ...row('malformed'), senderName: {} }),
    envelope({ ...row('wrong-room'), recipientId: 'FRIEND' }),
    JSON.stringify({ event: 'message', attachment: { name: 'attachment.json', url: 'https://ntfy.sh/file/test.json' } }),
    envelope(row('restored', -1000)), envelope(row('restored', -1000))
  ];
  await page.setRequestInterception(true);
  page.on('request', async req => {
    const url = new URL(req.url());
    if (url.origin === 'https://malluchat.test' && (url.pathname === '/' || url.pathname.startsWith('/assets/'))) {
      const file = url.pathname === '/' ? '/index.html' : url.pathname;
      const types = { html: 'text/html', js: 'text/javascript', css: 'text/css', svg: 'image/svg+xml' };
      return req.respond({ contentType: types[file.split('.').pop()], body: await readFile('dist' + file) });
    }
    if (url.hostname !== 'ntfy.sh') return req.abort();
    const headers = { 'Access-Control-Allow-Origin': '*' };
    if (url.pathname.endsWith('/json')) return req.respond({ headers, status: available ? 200 : 503, body: feed.join('\n') });
    if (url.pathname.endsWith('/test.json')) {
      attachment = () => req.respond({ headers, body: JSON.stringify(row('attachment', -2000)) });
      return;
    }
    if (req.method() === 'POST') {
      posts.push(JSON.parse(req.postData()));
      return req.respond({ headers, status: posts.length === 1 ? 503 : 200, body: '{}' });
    }
    return req.abort();
  });
  const texts = () => page.$$eval('.message-wrapper:not(.twingle-ad-wrapper) .message-bubble', nodes => nodes.map(n => n.innerText));
  await page.goto('https://malluchat.test/', { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('.room-notice button');
  assert.deepEqual(await texts(), ['cached']);
  available = true;
  await page.tap('.room-notice button');
  await page.waitForSelector('#msg-restored');
  assert.deepEqual(await texts(), ['cached', 'restored']);
  await attachment();
  await page.waitForSelector('#msg-attachment');
  assert.deepEqual(await texts(), ['cached', 'attachment', 'restored']);
  await page.evaluate(data => window.roomSocket.onmessage({ data }), envelope(row('live')));
  await page.waitForSelector('#msg-live');
  await page.type('.chat-input', 'hello');
  await page.keyboard.press('Enter');
  // The live PeerJS route can still acknowledge a failed HTTP post for 15s.
  await page.waitForSelector('.retry-public', { timeout: 20000 });
  await page.tap('.retry-public');
  await page.waitForSelector('.retry-public', { hidden: true });
  feed.push(envelope(row('missed', 10)));
  await page.evaluate(() => window.roomSocket.close());
  await page.waitForSelector('#msg-missed');
  assert.equal(posts.length, 2);
  assert.deepEqual(posts[0], posts[1]);
  assert.equal(posts[0].text, 'hello');
  assert.deepEqual(await texts(), ['cached', 'attachment', 'restored', 'live', 'missed', 'hello']);
  await page.evaluate(() => document.querySelectorAll('.nav-item')[2].click());
  await page.waitForSelector('.saved-chats button');
  await page.tap('.saved-chats button');
  await page.waitForSelector('#msg-hidden');
  assert.deepEqual(await texts(), ['hidden']);
  assert.equal(await page.$('.chat-input'), null);
  assert.deepEqual(errors, []);
});
