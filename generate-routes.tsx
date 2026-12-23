import { renderToStaticMarkup, renderToString } from 'react-dom/server'
import type { Plugin } from 'vite'
import { GuidePage, HomePreview } from './src/SeoPages'
import { AUPPage, DisclaimerPage, PrivacyPage, TermsPage } from './src/LegalPages'
import { PaymentHelpPage } from './src/PaymentHelpPage'
import { guides, labels, pageLanguage, translations, type Guide, type Page } from './src/site'
import articles from './src/seo-pillars.json'
import redirects from './legacy-routes.json'

const origin = 'https://malluchat.live'
const urlFor = (slug: string) => slug ? `${origin}/${slug}/` : origin + '/'
const homepage = {
  title: 'Mallu Chat Live (MalluChat.live) – Free Malayalam Chat & Video',
  description: 'MalluChat.live is a free anonymous Malayalam chat and video calling site. Join Mallu Chat live with a nickname — no signup or app needed. Adults 18+.',
}
const policies = {
  privacy: { component: PrivacyPage, description: 'Read how MalluChat handles display names, browser connections, message data and age restrictions.' },
  terms: { component: TermsPage, description: 'Read the terms for using MalluChat, including the age requirement, participant responsibilities and rules for conversations.' },
  aup: { component: AUPPage, description: 'Review the MalluChat acceptable use policy, including rules on harassment, privacy, spam and prohibited content.' },
  disclaimer: { component: DisclaimerPage, description: 'Read the MalluChat disclaimer and find the grievance officer contact details for reporting issues.' },
  'payment-help': { component: PaymentHelpPage, description: 'Get help with a MalluChat payment, contact support about verification or redeem a calling token.' },
}
const slugs = ['', ...Object.keys(labels)] as (Page | '')[]
const isGuide = (slug: string): slug is Guide => Object.hasOwn(guides, slug)

function metadata(slug: Page | '') {
  if (!slug) return homepage
  if (isGuide(slug)) return articles[slug]
  return { title: labels[slug] + ' | MalluChat', description: policies[slug].description }
}

function pageHead(slug: Page | '') {
  const { title, description } = metadata(slug)
  const url = urlFor(slug)
  const lang = pageLanguage(slug)
  const pair = translations(slug)
  const siteId = origin + '/#website'
  const orgId = origin + '/#organization'
  const graph = [
    ...(!slug ? [
      { '@type': 'Organization', '@id': orgId, name: 'MalluChat', alternateName: 'MalluChat.live', url, logo: origin + '/icon.png',
        contactPoint: { '@type': 'ContactPoint', contactType: 'customer support', url: urlFor('payment-help'), email: 'teamtwingle@gmail.com' } },
      { '@type': 'WebSite', '@id': siteId, name: 'MalluChat.live', alternateName: ['MalluChat', 'Mallu Chat', 'Mallu Chat Live'], url,
        inLanguage: ['en', 'ml'], publisher: { '@id': orgId } },
      { '@type': 'WebApplication', '@id': origin + '/#app', name: 'MalluChat',
        alternateName: ['MalluChat.live', 'Mallu Chat', 'Mallu Chat Live', 'Mallu Chatting App'],
        url, applicationCategory: 'CommunicationApplication', operatingSystem: 'All',
        browserRequirements: 'Requires JavaScript and a modern web browser',
        inLanguage: ['en', 'ml'], isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
        featureList: [
          'Free anonymous nickname login with no registration or phone number',
          'Live public World Chat in Malayalam, Manglish and English',
          'Voice notes, photos and GIF reactions',
          'Private 1-to-1 chat rooms with six-character invite codes',
          'Free browser-based 1-to-1 voice and video calls in Private Space',
        ],
        publisher: { '@id': orgId } },
    ] : []),
    { '@type': 'WebPage', '@id': url + '#webpage', name: title, description, url,
      inLanguage: lang, isPartOf: { '@id': siteId },
      ...(isGuide(slug) && { breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'MalluChat', item: origin + '/' },
          { '@type': 'ListItem', position: 2, name: guides[slug], item: url },
        ],
      } }),
    },
    ...(isGuide(slug) && articles[slug].faqs.length ? [
      { '@type': 'FAQPage', '@id': url + '#faq', isPartOf: { '@id': url + '#webpage' },
        mainEntity: articles[slug].faqs.map(({ q, a }) => ({
          '@type': 'Question',
          name: q,
          acceptedAnswer: { '@type': 'Answer', text: a },
        })),
      },
    ] : []),
  ]
  const json = JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }).replace(/</g, '\\u003c')
  return <>
    <title>{title}</title>
    <link rel="canonical" href={url} />
    {pair && <>
      {Object.entries(pair).map(([language, key]) =>
        <link key={key} rel="alternate" hrefLang={language} href={urlFor(key)} />
      )}
      <link rel="alternate" hrefLang="x-default" href={urlFor(pair.en)} />
    </>}
    <meta name="description" content={description} />
    <meta name="robots" content="index, follow, max-image-preview:large" />
    <meta property="og:type" content={isGuide(slug) ? 'article' : 'website'} />
    <meta property="og:site_name" content="MalluChat" />
    <meta property="og:locale" content={lang + '_IN'} />
    <meta property="og:url" content={url} />
    <meta property="og:title" content={title} />
    <meta property="og:description" content={description} />
    <meta property="og:image" content={origin + '/icon.png'} />
    <meta property="og:image:width" content="1024" />
    <meta property="og:image:height" content="1024" />
    <meta property="og:image:alt" content="MalluChat" />
    <meta name="twitter:card" content="summary" />
    <meta name="twitter:title" content={title} />
    <meta name="twitter:description" content={description} />
    <meta name="twitter:image" content={origin + '/icon.png'} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: json }} />
  </>
}

function pageBody(slug: Page | '') {
  if (!slug) return <HomePreview />
  if (isGuide(slug)) return <GuidePage slug={slug} />
  const PageComponent = policies[slug].component
  return <main className="page-scroll"><PageComponent /></main>
}

function renderPage(template: string, slug: Page | '') {
  if (!template.includes('<!-- PAGE_HEAD -->') || !template.includes('<div id="root"></div>')) {
    throw new Error('Missing SEO template slot in index.html')
  }
  // Payment controls hydrate in place. React needs the original text-node boundaries.
  const renderBody = slug === 'payment-help' ? renderToString : renderToStaticMarkup
  let html = template
    .replace('<html lang="en">', `<html lang="${pageLanguage(slug)}">`)
    .replace('<!-- PAGE_HEAD -->', () => renderToStaticMarkup(pageHead(slug)).replaceAll('hrefLang=', 'hreflang='))
    .replace('<div id="root"></div>', () => renderBody(
      <div id="root" data-page={slug || 'home'}>{pageBody(slug)}</div>
    ))
  if (slug) html = html.replace(/<link rel="preconnect" href="https:\/\/ntfy\.sh"[^>]*>/, '')
  if (slug && slug !== 'payment-help') {
    // Leave styles, analytics and advertising intact. Static articles need no chat runtime.
    html = html.replace(/<script type="module"[^>]* src="[^"]+"[^>]*><\/script>/g, '')
      .replace(/<link rel="modulepreload"[^>]*>/g, '')
  }
  return html
}

function simplePage(target?: string) {
  // GitHub Pages cannot set per-route 301s. Use an immediate refresh with a clickable fallback.
  return '<!doctype html>' + renderToStaticMarkup(
    <html lang="en"><head>
      <meta charSet="utf-8" />
      <meta name="viewport" content="width=device-width, initial-scale=1" />
      <meta name="color-scheme" content="dark" />
      <title>{target ? 'Page moved | MalluChat' : 'Page not found | MalluChat'}</title>
      {target ? <>
        <link rel="canonical" href={origin + target} />
        <meta httpEquiv="refresh" content={'0;url=' + target} />
      </> : <meta name="robots" content="noindex, follow" />}
    </head><body>
      <main style={{ margin: '12vh auto', maxWidth: '32rem', padding: '1rem', fontFamily: 'system-ui' }}>
        <h1>{target ? 'This page has moved' : 'Page not found'}</h1>
        <a style={{ color: '#4ade80' }} href={target || '/'}>{target ? 'Continue to the guide' : 'Go to MalluChat'}</a>
      </main>
    </body></html>
  )
}

function discoveryFiles() {
  const sitemap = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...slugs.map(slug => `  <url><loc>${urlFor(slug)}</loc></url>`), '</urlset>', ''].join('\n')
  const summary = ['# MalluChat', '', '> ' + homepage.description, '', '## Pages', '',
    ...slugs.map(key => `- [${metadata(key).title}](${urlFor(key)}): ${metadata(key).description}`), ''].join('\n')
  const full = Object.values(articles).map(article => [
    '## ' + article.h1, article.intro,
    ...article.sections.map(section => [
      '### ' + section.title,
      'text' in section ? section.text : 'steps' in section ? section.steps.join('\n') :
        section.phrases.map(row => row.join(' — ')).join('\n'),
    ].join('\n\n')),
    ...article.faqs.map(({ q, a }) => q + '\n\n' + a),
  ].join('\n\n')).join('\n\n')
  return new Map([['sitemap.xml', sitemap], ['llms.txt', summary], ['llms-full.txt', summary + '\n' + full + '\n']])
}

export function staticPages(): Plugin {
  const documents = discoveryFiles()
  const aliases = new Map(Object.entries(redirects))
  for (const [alias, target] of aliases) {
    if (Object.hasOwn(labels, alias) || !slugs.some(slug => '/' + slug + '/' === target)) {
      throw new Error('Invalid redirect for ' + alias)
    }
  }
  return {
    name: 'malluchat-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const file = req.url?.split('?')[0].slice(1) || ''
        if (!documents.has(file)) return next()
        res.setHeader('Content-Type', (file.endsWith('.xml') ? 'application/xml' : 'text/plain') + '; charset=utf-8')
        res.end(documents.get(file))
      })
    },
    transformIndexHtml(html, ctx) {
      if (!ctx.server) return html
      const path = (ctx.originalUrl || ctx.path).split('?')[0].replace(/\/index\.html$/, '/')
      const key = path.replace(/^\/|\/$/g, '')
      const slug = slugs.find(s => s === key)
      return slug === undefined ? simplePage(aliases.get(key)) : renderPage(html, slug)
    },
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const index = bundle['index.html']
        if (index?.type !== 'asset' || typeof index.source !== 'string') throw new Error('Vite HTML missing')
        const template = index.source
        const emit = (fileName: string, source: string) => this.emitFile({ type: 'asset', fileName, source })
        // Only the home page needs the chat chunk. Fetch it alongside the entry script.
        const chat = Object.values(bundle).find(asset =>
          asset.type === 'chunk' && asset.isDynamicEntry && asset.facadeModuleId?.endsWith('/src/App.tsx'))
        let home = renderPage(template, '')
        if (chat?.type === 'chunk') {
          const hints = [chat.fileName, ...chat.imports]
            .filter(file => !home.includes('href="/' + file + '"'))
            .map(file => `<link rel="modulepreload" crossorigin href="/${file}" />`)
          home = home.replace('</head>', () => hints.join('\n') + '\n</head>')
        }
        index.source = home
        for (const slug of slugs) if (slug) emit(slug + '/index.html', renderPage(template, slug))
        for (const [alias, target] of aliases) emit(alias + '/index.html', simplePage(target))
        for (const [file, source] of documents) emit(file, source)
        emit('404.html', simplePage())
      },
    },
  }
}
