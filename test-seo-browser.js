// Exercise the production HTML in isolation. No chat, ad, payment or analytics requests leave this test.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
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
    await page.click('input[type=text] + button')
    await page.waitForFunction(() => document.body.innerText.includes('Please enter the token number'))
    assert.ok(!requests.some(url => url.includes('/App-')))
    await checkWidth()
  }
  assert.deepEqual(errors, [])
})
