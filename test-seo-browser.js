// Exercise the production HTML in isolation. No chat, ad, payment or analytics requests leave this test.
import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import test from 'node:test'
import puppeteer from 'puppeteer'

test('desktop and phone guides, guest access, language links and support interactivity', async t => {
  const browser = await puppeteer.launch({headless: 'shell',args:['--mute-audio']})
  t.after(() => browser.close())
  const page = await browser.newPage()
  const errors = []
  const requests = []
  const host = 'https://malluchat.test'
  const mime = {html:'text/html; charset=utf-8', js:'text/javascript', css:'text/css', svg:'image/svg+xml', png:'image/png'}
  page.setDefaultTimeout(5500)
  page.on('pageerror', e => errors.push(e.message))
  await page.setRequestInterception(true)
  page.on('request', async req => {
    const url = new URL(req.url())
    if (url.origin !== host) return req.abort()
    const file = url.pathname.endsWith('/') ? url.pathname + 'index.html' : url.pathname
    requests.push(file)
    try {
      await req.respond({contentType:mime[file.split('.').pop()], body: await readFile('dist' + file)})
    } catch {
      if (file.startsWith('/assets/')) errors.push('Missing ' + file)
      await req.abort()
    }
  })
  await page.evaluateOnNewDocument(() => {
    window.WebSocket = class { static OPEN = 1; close() {} send() {} }
  })
  const go = path => page.goto(host + path, {waitUntil: 'load'})
  const checkWidth = async () => {
    const w = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth])
    assert.ok(w[0] <= w[1], page.url() + ' overflowed ' + w)
  }
  const snap = async key => {
    if (process.env.SEO_SCREENSHOTS) await page.screenshot({path:'/private/tmp/seo-' + key + '.png'})
  }

  for (const width of [360, 1280]) {
    // Switching mobile emulation can reload the previous document and its scripts.
    await page.goto('about:blank')
    await page.setViewport({width, height:800, isMobile:width < 768, hasTouch:width < 768})
    requests.length = 0
    await page.setJavaScriptEnabled(false)
    await go('/mallu-video-call/')
    await checkWidth()
    await snap('video-' + width)
    await Promise.all([page.waitForNavigation(), page.click('a[lang="ml"]')])
    assert.equal(page.url(), host + '/ml/mallu-video-call/')
    assert.equal(await page.$eval('html', doc => doc.lang),'ml')
    await checkWidth()
    await snap('ml-' + width)
    await page.click('details summary')
    assert.ok(await page.$eval('details', d => d.open))
    await go('/manglish-chat/')
    assert.ok(await page.$$eval('dt', list => list.length >= 10))
    await checkWidth()
    await snap('phrases-' + width)
    await go('/mallu-chatting-website/')
    await page.waitForSelector('article')
    assert.equal(page.url(), host + '/mallu-chat-online/')
    await page.setJavaScriptEnabled(true)
    await go('/kerala-chat/')
    await page.waitForSelector('article')
    assert.deepEqual(requests.filter(url => url.endsWith('.js')), [])
    await go('/')
    await page.waitForSelector('.chat-welcome button')
    assert.equal(await page.$eval('h1', h => h.innerText), 'Mallu Chat')
    await checkWidth()
    await snap('home-' + width)
    if (width < 768) await page.click('.mobile-guides-btn')
    const nav = width < 768 ? '.mobile-guides-dropdown' : '#room-info'
    await page.waitForSelector(nav + ' a[lang="ml"]', {visible:true})
    const paths = await page.$$eval(nav + ' a', nodes => nodes.map(n => n.pathname))
    const sitemap = await readFile('dist/sitemap.xml', 'utf8')
    const expected = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(m => new URL(m[1]).pathname)
    assert.deepEqual(new Set(['/', ...paths]), new Set(expected))
    if (width < 768) await page.click('.mobile-guides-btn')
    await page.click('.chat-welcome button')
    await page.waitForSelector('[aria-label="Display name"]')
    requests.length = 0
    await go('/payment-help/')
    await page.waitForFunction(() => performance.getEntriesByType('resource').some(r => r.name.includes('PaymentHelpPage-')))
    assert.deepEqual(await page.$$eval('a[href^="mailto:"]', links => links.map(a => a.pathname)), ['teamtwingle@gmail.com'])
    assert.equal(await page.$eval('.claim-action', a => a.href), 'https://twingle.online/')
    await snap('payment-help-' + width)
    await page.click('input[type=text] + button')
    await page.waitForFunction(() => document.body.innerText.includes('Please enter the token number'))
    assert.ok(!requests.some(url => url.includes('/App-')))
    await page.click('.payment-support summary')
    const plans = await page.$$('.plan-card')
    assert.deepEqual(await page.$$eval('.plan-card', cards => cards.map(card =>
      [card.querySelector('.plan-card-duration').textContent, card.querySelector('.plan-card-price').textContent]
    )), [['1 Day Pass', '₹60'], ['Monthly Pack', '₹100'], ['VIP Gold', '₹150']])
    const images = new Set()
    for (const plan of plans) {
      await plan.click()
      await page.waitForSelector('.payment-download')
      const [name, amount] = await plan.$$eval('.plan-card-duration, .plan-card-price', nodes => nodes.map(el => el.textContent))
      const [src, alt] = await page.$eval('.payment-details-panel img', img => [img.src, img.alt])
      assert.equal(alt, `MalluChat ${name} · ${amount} UPI QR code`)
      assert.ok(src.startsWith('data:image/png;base64,'))
      assert.equal(await page.$eval('.payment-download', a => a.href), src)
      images.add(src)
      if (process.env.SEO_SCREENSHOTS) await writeFile('/private/tmp/seo-qr-' + width + '-' + amount.slice(1) + '.png', Buffer.from(src.split(',')[1], 'base64'))
    }
    assert.equal(images.size, plans.length)
    await checkWidth()
    await page.evaluate(() => localStorage.setItem('malluchat_username', 'PaymentTest'))
    await go('/')
    const section = index => (width < 768 ? '.bottom-bar-nav' : '.desktop-nav') + ' button:nth-of-type(' + index + ')'
    await page.waitForSelector(section(1), {visible:true})
    await page.evaluate(() => {
      window.taps = []
      navigator.vibrate = pattern => { window.taps.push(pattern); return true }
    })
    for (const index of [3, 1, 2]) {
      await page.click(section(index))
      await page.waitForSelector(section(index) + '[aria-pressed=true]')
    }
    await page.click(width < 768 ? '.requests-header-btn' : section(4))
    await page.waitForSelector('.chat-requests-modal', {visible:true})
    await page.locator('.chat-requests-modal [title="Close"]').click()
    await page.waitForFunction(() => window.taps.length === 4)
    const callButton = width < 768 ? '.match-call-btn.video:enabled' : '.match-call-btn:not(.video):enabled'
    const checkRinging = async () => {
      await page.waitForSelector('.whatsapp-voice-status', {visible:true})
      assert.equal(await page.$eval('.whatsapp-voice-status', el => el.textContent), 'Ringing…')
      assert.equal(await page.$('.paywall-card'), null)
    }
    const waitForSecondRing = start => page.waitForFunction(t => performance.now() - t >= 2500, {}, start)
    const firstStarted = await page.evaluate(() => performance.now())
    await page.click(callButton)
    if (width >= 768) await waitForSecondRing(firstStarted)
    await checkRinging()
    await page.locator('[aria-label="Cancel call"]').click()
    await page.waitForSelector('.whatsapp-call-overlay', {hidden:true})
    // Retry immediately. The cancelled call must not interrupt the next two rings.
    const started = await page.evaluate(() => performance.now())
    await page.click(callButton)
    await checkRinging()
    const profile = await page.$eval('.whatsapp-voice-name', el => el.textContent)
    assert.ok(profile)
    assert.doesNotMatch(await page.$eval('.whatsapp-call-overlay', el => el.innerText), /\bdemo\b/i)
    await page.$eval('.whatsapp-call-overlay', el => Promise.all(el.getAnimations().map(a => a.finished)))
    await snap('nearby-ringing-' + width)
    await waitForSecondRing(started)
    await checkRinging()
    await page.waitForSelector('.paywall-card', {visible:true})
    assert.equal(await page.$eval('.paywall-call strong', el => el.textContent), profile)
    assert.doesNotMatch(await page.$eval('.paywall-card', el => el.innerText), /\bdemo\b/i)
    await page.$eval('.paywall-overlay', el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished)))
    await snap('call-plans-' + width)
    assert.ok(await page.evaluate(start => performance.now() - start >= 3950, started))
    assert.equal(await page.$('.whatsapp-call-overlay'), null)
    assert.deepEqual(await page.evaluate(() => window.taps), Array(6).fill([20]))
    await page.locator('[aria-label="Close payment options"]').click()
    await page.waitForSelector('.paywall-card', {hidden:true})
    await page.evaluate(() => { navigator.vibrate = undefined })
    await page.click(section(1))
    await page.click(section(2))
    await page.waitForSelector('.filter-btn', {visible:true})
    await page.click('.filter-btn')
    await page.waitForSelector('.paywall-card .plan-card', {visible:true})
    assert.equal(await page.$('.paywall-call'), null)
    await page.locator('.paywall-card .plan-card').click()
    await page.waitForSelector('.paywall-card .payment-download', {visible:true})
    assert.equal(await page.$eval('.paywall-card .payment-plans [aria-live]', el => el.textContent),
      'Scan with a UPI app and confirm ₹60 for 1 Day Pass.')
    await page.$eval('.paywall-overlay', el => Promise.all(el.getAnimations({subtree:true}).map(a => a.finished)))
    await page.$eval('.payment-help-action', a => a.scrollIntoView({block:'end'}))
    await snap('payment-modal-' + width)
    await page.evaluate(() => localStorage.removeItem('malluchat_username'))
    await checkWidth()
  }
  assert.deepEqual(errors, [])
})
