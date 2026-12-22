// Run against the build by default. With --live, compare the deployed pages to that build.
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { parse } from 'node-html-parser'

const live = process.argv.includes('--live')
const origin = 'https://malluchat.live'
const read = file => readFile(file, 'utf8')
const aliases = JSON.parse(await read('legacy-routes.json'))
const guides = JSON.parse(await read('src/seo-pillars.json'))
const pageFile = path => 'dist' + path + (path.endsWith('/') ? 'index.html' : '')

async function get(path, status = 200) {
  if (!live) return read(status === 404 ? 'dist/404.html' : pageFile(path))
  const res = await fetch(origin + path, { redirect: 'manual', signal: AbortSignal.timeout(20000) })
  assert.equal(res.status, status, path + ' HTTP status')
  assert.doesNotMatch(res.headers.get('x-robots-tag') || '', /noindex/i, path)
  return res.text()
}

function one(dom, selector, path) {
  const nodes = dom.querySelectorAll(selector)
  assert.equal(nodes.length, 1, path + ' expected exactly one ' + selector)
  return nodes[0]
}

const sitemap = await get('/sitemap.xml')
assert.equal(sitemap, await read('dist/sitemap.xml'))
const paths = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map(([, url]) => {
  const parsed = new URL(url)
  assert.equal(url, origin + parsed.pathname)
  assert.match(parsed.pathname, /^\/(?:[a-z0-9-]+\/)*$/)
  return parsed.pathname
})
const canonical = new Set(paths)
assert.equal(canonical.size, paths.length)
for (const slug of ['', ...Object.keys(guides), 'privacy', 'terms', 'aup', 'disclaimer', 'payment-help']) {
  assert.ok(canonical.has(slug ? '/' + slug + '/' : '/'), 'Sitemap missing ' + slug)
}
const robots = await get('/robots.txt')
assert.ok(robots.includes('Sitemap: ' + origin + '/sitemap.xml'))
assert.doesNotMatch(robots, /^Disallow:\s*\//mi)
for (const path of ['/llms.txt', '/llms-full.txt']) {
  const doc = await get(path)
  for (const url of paths) assert.ok(doc.includes('(' + origin + url + ')'), path + ' missing ' + url)
}

const titles = new Set(), descriptions = new Set(), headings = new Set()
const alternates = new Map(), assets = new Set(), linked = new Set()
for (const path of paths) {
  const dom = parse(await get(path))
  const el = selector => one(dom, selector, path)
  const meta = name => el('meta[' + (name.startsWith('og:') ? 'property' : 'name') + '="' + name + '"]').getAttribute('content')
  const url = origin + path
  const lang = path.startsWith('/ml/') ? 'ml' : 'en'
  assert.equal(el('html').getAttribute('lang'), lang)
  assert.equal(el('link[rel="canonical"]').getAttribute('href'), url)
  assert.doesNotMatch(meta('robots'), /noindex|nofollow/i)
  const title = el('title').text
  const description = meta('description')
  const heading = el('h1').text
  for (const [set, value] of [[titles, title], [descriptions, description], [headings, heading]]) {
    assert.ok(value?.trim() && !set.has(value), path + ' missing or repeated ' + value)
    set.add(value)
  }
  assert.equal(meta('og:url'), url)
  for (const prefix of ['og:', 'twitter:']) {
    assert.equal(meta(prefix + 'title'), title)
    assert.equal(meta(prefix + 'description'), description)
  }
  const graph = JSON.parse(el('script[type="application/ld+json"]').rawText)['@graph']
  const page = graph.find(node => node['@type'] === 'WebPage')
  assert.equal(page.url, url)
  assert.equal(page.name, title)
  assert.equal(page.description, description)
  assert.equal(page.inLanguage, lang)
  if (path === '/') {
    assert.equal(graph.find(n => n['@type'] === 'WebSite').url, url)
    assert.equal(graph.find(n => n['@type'] === 'WebApplication').url, url)
  }
  const guide = guides[path.slice(1, -1)]
  if (guide) {
    assert.equal(guide.h1, heading)
    assert.equal(guide.title, title)
    assert.ok(el('article').text.includes(guide.intro))
    assert.equal(dom.querySelectorAll('details').length, guide.faqs.length)
    assert.equal(el('[aria-current="page"]').text, page.breadcrumb.itemListElement[1].name)
    assert.equal(page.breadcrumb.itemListElement[1].item, url)
    const faq = graph.find(node => node['@type'] === 'FAQPage')
    assert.equal(faq.mainEntity.length, guide.faqs.length)
    assert.deepEqual(faq.mainEntity.map(item => [item.name, item.acceptedAnswer.text]), guide.faqs.map(item => [item.q, item.a]))
  }
  const interactive = path === '/' || path === '/payment-help/'
  assert.equal(dom.querySelectorAll('script[type="module"]').length, interactive ? 1 : 0, path)
  if (!interactive) assert.equal(dom.querySelectorAll('link[rel="modulepreload"]').length, 0, path)
  for (const tag of dom.querySelectorAll('script[src],link[href]')) {
    const file = tag.getAttribute('src') || tag.getAttribute('href')
    if (file?.startsWith('/')) assets.add(file)
  }
  for (const a of dom.querySelectorAll('a[href]')) {
    const href = a.getAttribute('href')
    if (!href.startsWith('/')) continue
    assert.ok(canonical.has(href), path + ' links to noncanonical ' + href)
    assert.ok(a.text.trim(), path + ' has an empty link')
    if (path === '/') linked.add(href)
  }
  const pairs = dom.querySelectorAll('link[rel="alternate"]').map(tag => [tag.getAttribute('hreflang'), tag.getAttribute('href')])
  if (pairs.length) {
    assert.equal(pairs.length, 3, path)
    const map = Object.fromEntries(pairs)
    assert.equal(map[lang], url)
    assert.equal(map['x-default'], map.en)
    alternates.set(url, map)
  }
  if (lang === 'ml') assert.ok(pairs.length && /[\u0d00-\u0d7f]/.test(heading))
  if (live) assert.equal(el('main').text, parse(await read(pageFile(path))).querySelector('main').text, path)
}
assert.deepEqual(new Set(['/', ...linked]), canonical, 'Homepage should link to each page')
for (const pair of alternates.values()) {
  for (const url of [pair.en, pair.ml]) assert.deepEqual(alternates.get(url), pair, 'Nonreciprocal language links ' + url)
}
for (const file of assets) assert.ok((await get(file)).length, file)
for (const [slug, target] of Object.entries(aliases)) {
  const path = '/' + slug + '/'
  assert.ok(!canonical.has(path) && canonical.has(target), path)
  const doc = parse(await get(path))
  assert.equal(one(doc, 'meta[http-equiv="refresh"]', path).getAttribute('content'), '0;url=' + target)
  assert.equal(one(doc, 'link[rel="canonical"]', path).getAttribute('href'), origin + target)
  assert.equal(one(doc, 'a', path).getAttribute('href'), target)
}
const missing = parse(await get('/missing-malluchat-guide/', 404))
assert.match(one(missing, 'meta[name="robots"]', '404').getAttribute('content'), /noindex/)
assert.equal(missing.querySelector('link[rel="canonical"], script'), null)
console.log(`${live ? origin : 'dist'} passed: ${paths.length} canonical pages, ${alternates.size / 2} language pairs, ${Object.keys(aliases).length} redirects, assets, discovery files and 404.`)
