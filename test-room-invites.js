// Run after npm run build. These browser profiles use an isolated local chat and signaling server.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import puppeteer from 'puppeteer';
import { hasBlockedLink, inviteCode, inviteLink, roomCode } from './src/utils/invite-links.js';

test('allow only complete MalluChat room links in text', () => {
  const link = inviteLink('AB12CD');
  assert.equal(link, 'https://malluchat.live/#room=AB12CD');
  assert.equal(inviteCode(link), 'AB12CD');
  assert.equal(roomCode(' ab12cd '), 'AB12CD');
  for (const text of ['Meet at 5.30', 'hello', link, 'Join me ' + link, 'AB12CD']) {
    assert.equal(hasBlockedLink(text), false, text);
  }
  for (const text of [
    'https://other.example', 'www.google.com', 'example.org', 'ftp://example.com',
    'https://malluchat.live/', 'https://malluchat.live.other.com/#room=AB12CD',
    'https://malluchat.live@other.com/#room=AB12CD', 'http://malluchat.live/#room=AB12CD',
    link + '/bad', link + '?url=abc', link + 'X', link.slice(0,-1), 'other.net ' + link,
    link + ' https://example.net', '//other', 'javascript:alert(1)', '127.0.0.1:3000',
  ]) {
    assert.equal(hasBlockedLink(text), true, text);
    assert.equal(roomCode(text), '', text);
  }
});

test('share a draft, join with consent, and keep messages private', { timeout: 45000 }, async t => {
  const server = spawn(process.execPath, ['server.js'], {env:{...process.env, PORT:'0'}, stdio:['ignore','pipe','inherit']});
  t.after(() => server.kill());
  const [log] = await once(server.stdout,'data');
  const origin = 'http://127.0.0.1:' + /port (\d+)/.exec(log.toString())[1];
  const browser = await puppeteer.launch({
    headless: 'shell',
    // The isolated headless profiles cannot resolve each other's mDNS candidates.
    args: ['--mute-audio', '--disable-background-timer-throttling', '--disable-features=WebRtcHideLocalIpsWithMdns'],
  });
  t.after(() => browser.close());
  const errors = [];
  const alerts = [];
  async function profile(name, width, hash = '') {
    const context = await browser.createBrowserContext();
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    page.on('pageerror', err => errors.push(err.message));
    page.on('dialog', async dialog => { alerts.push(dialog.message()); await dialog.dismiss() });
    await page.setViewport({width, height:800, isMobile:width<768, hasTouch:width<768});
    await page.setRequestInterception(true);
    page.on('request', req => req.url().startsWith(origin + '/') ? req.continue() : req.abort());
    await page.evaluateOnNewDocument(name => {
      if (name) localStorage.setItem('malluchat_username',name);
      Object.defineProperty(navigator, 'clipboard', {value:{writeText:async value => { window.copied = value }}});
    }, name);
    await page.goto(origin + '/' + hash);
    await page.waitForSelector('.chat-header');
    return page;
  }
  const host = await profile('Host',360);
  await host.click('.bottom-bar-nav button:last-child');
  await host.waitForFunction(()=>document.querySelector('.invite-status')?.innerText.includes('ready'));
  const code = await host.$eval('.share-link', el => el.innerText);
  assert.match(code,/^[A-Z0-9]{6}$/);
  const link = inviteLink(code);
  await host.type('#friend-room', link);
  await host.click('.join-room button');
  assert.match(await host.$eval('.join-room [role=alert]', el => el.innerText), /your own room/);
  await host.click('#friend-room', { clickCount: 3 });
  await host.keyboard.press('Backspace');
  await host.click('.invite-code-row button');
  assert.equal(await host.evaluate(()=>window.copied),code);
  await host.click('.room-invite > button');
  await host.click('.invite-link-row button');
  assert.equal(await host.evaluate(()=>window.copied),link);
  assert.equal(await host.$eval('.invite-link-text', el => el.textContent), link);
  assert.ok(await host.$eval('.room-invite', el => el.scrollWidth <= el.clientWidth));
  if (process.env.SEO_SCREENSHOTS) await host.screenshot({path:'/tmp/malluchat-room.png'});
  await host.click('.invite-share');
  await host.waitForSelector('.chat-input');
  assert.equal(await host.$eval('.chat-input',el=>el.value),link);
  const history = () => fetch(origin+'/api/messages').then(r=>r.json());
  assert.deepEqual(await history(),[]);
  await host.type('.chat-input',' https://example.net');
  await host.keyboard.press('Enter');
  assert.match(alerts.pop(),/Only MalluChat/);
  assert.deepEqual(await history(),[]);
  const blocked = await fetch(origin+'/api/messages',{method:'POST',body:JSON.stringify({id:'blocked',type:'text',text:link+' https://example.org'})});
  assert.equal(blocked.status,400);
  await host.click('.chat-input',{clickCount:3});
  await host.keyboard.press('Backspace');
  await host.type('.chat-input','Join me ' + link);
  await host.click('[title="Send Message"]');
  await host.waitForSelector('.room-invite-link');
  const guest = await profile('Guest',1280);
  await guest.waitForSelector('.room-invite-link');
  await guest.click('.room-invite-link');
  await guest.waitForSelector('#friend-room');
  assert.equal(await guest.$eval('#friend-room',el=>el.value),code);
  assert.equal(await host.$('.floating-requests-banner'),null);
  await guest.click('.join-room button');
  await host.waitForSelector('.floating-requests-banner');
  await host.locator('.floating-requests-banner .btn-primary').click();
  for (const page of [guest,host]) {
    await page.waitForFunction(()=>document.querySelector('.header-status')?.innerText==='Connected');
  }
  await guest.type('.chat-input','private test');
  await guest.keyboard.press('Enter');
  await host.waitForFunction(()=>[...document.querySelectorAll('.message-bubble')].some(el=>el.innerText==='private test'));
  assert.deepEqual((await history()).map(m=>m.text),['Join me '+link]);
  const newUser = await profile('',320,new URL(link).hash);
  await newUser.waitForSelector('[aria-label="Display name"]');
  await newUser.type('[aria-label="Display name"]','Visitor');
  await newUser.keyboard.press('Enter');
  await newUser.waitForSelector('#friend-room');
  assert.equal(await newUser.$eval('#friend-room',el=>el.value),code);
  assert.deepEqual(alerts,[]);
  assert.deepEqual(errors,[]);
});
