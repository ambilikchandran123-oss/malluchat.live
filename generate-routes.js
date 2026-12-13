import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const seoPillarsPath = path.join(__dirname, 'src', 'seo-pillars.json');
const seoPillars = JSON.parse(fs.readFileSync(seoPillarsPath, 'utf8'));

function escapeHtml(value = '') {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// Build canonical indexable routes (4 SEO pillars from shared JSON + 5 legal/support pages)
const canonicalRoutes = {
  ...seoPillars,
  privacy: {
    title: 'Privacy Policy | MalluChat',
    description:
      'Learn about MalluChat privacy policy, peer-to-peer WebRTC architecture, and 24-hour local browser storage limits.',
    h1: 'Privacy Policy — MalluChat',
    sections: [
      {
        title: 'Privacy-First Peer-to-Peer Communication',
        paragraphs: [
          'MalluChat operates a privacy-first communication model with anonymous display names, peer-to-peer private WebRTC connections, and zero account databases.',
        ],
        bullets: [
          'No personal email, phone number OTP, or password accounts collected.',
          'Private WebRTC sessions connect directly between browsers.',
          'Local browser storage messages expire automatically after 24 hours.',
        ],
      },
    ],
    faqs: [],
  },
  terms: {
    title: 'Terms of Service | MalluChat',
    description:
      'Read MalluChat terms of service, intermediary classification, user responsibilities, and community conduct guidelines.',
    h1: 'Terms of Service — MalluChat',
    sections: [
      {
        title: 'Intermediary Classification & Usage Terms',
        paragraphs: [
          'Review the Terms of Service governing safe use of MalluChat live chat rooms and peer-to-peer WebRTC communications.',
        ],
        bullets: [
          'Users must be 18 years of age or older.',
          'Intermediary status under Section 79 of the Information Technology Act, 2000 (India).',
          'Users remain responsible for messages transmitted using their chosen handle.',
        ],
      },
    ],
    faqs: [],
  },
  aup: {
    title: 'Acceptable Use Policy | MalluChat',
    description:
      'Review acceptable use policies and community safety rules for MalluChat online chat and WebRTC calling.',
    h1: 'Acceptable Use Policy — MalluChat',
    sections: [
      {
        title: 'Community Conduct & Safety Standards',
        paragraphs: [
          'Community conduct rules prohibiting abuse, harassment, explicit non-consensual content, CSAM, spam, and illegal activity on MalluChat.',
        ],
        bullets: [
          'Zero tolerance for CSAM, harassment, doxxing, and impersonation.',
          'Prohibition of malware, automated bot flooding, and financial scams.',
          'Immediate session suspension and legal cooperation where required by law.',
        ],
      },
    ],
    faqs: [],
  },
  disclaimer: {
    title: 'Disclaimer & Grievance Officer | MalluChat',
    description:
      'Legal disclaimer, intermediary status, and Grievance Officer contact details for MalluChat under IT Act 2000.',
    h1: 'Disclaimer & Grievance Officer — MalluChat',
    sections: [
      {
        title: 'Grievance Officer (India Compliance)',
        paragraphs: [
          'Service disclaimer and Grievance Officer contact details (grievance@malluchat.live and teamtwingle@gmail.com) under Indian IT Rules, 2021.',
        ],
        bullets: [
          'Officer: MalluChat Trust & Safety Desk (Chief Grievance Officer).',
          'Email: grievance@malluchat.live / teamtwingle@gmail.com.',
          '24-hour complaint acknowledgment and 72-hour resolution commitment.',
        ],
      },
    ],
    faqs: [],
  },
  'payment-help': {
    title: 'Payment Help & Customer Support | MalluChat',
    description:
      'MalluChat Payment Help & Customer Support. Claim your payment by uploading your payment screenshot on twingle.online (recommended), get manual verification via teamtwingle@gmail.com, or redeem calling tokens.',
    h1: 'MalluChat Support',
    sections: [
      {
        title: 'Payment Support & Token Assistance',
        paragraphs: [
          'Need help with your payment? Upload your payment screenshot on https://twingle.online (recommended) to claim your features, or contact support at teamtwingle@gmail.com and redeem your calling token.',
        ],
        bullets: [
          'Recommended: Upload your payment screenshot on https://twingle.online to claim your features.',
          'Or email your transaction screenshot and UTR to teamtwingle@gmail.com.',
          'Redeem an issued calling token directly inside the /payment-help/ page.',
        ],
      },
    ],
    faqs: [],
  },
};

// Legacy doorway/typo/adult slugs consolidated cleanly via noindex + canonical + instant redirect
const legacyRedirectTargets = {
  'mallu-online-chat': '/mallu-chat-online/',
  'mallu-chating-online': '/mallu-chat-online/',
  'mallu-chating-website': '/mallu-chat-online/',
  'mallu-chatting-website': '/mallu-chat-online/',
  'mallu-chat-website': '/mallu-chat-online/',
  'malayalam-chatting-website': '/mallu-chat-online/',
  'malayalam-chat-online': '/mallu-chat-online/',
  'mallu-chatting-app': '/mallu-chat-online/',
  'mallu-telegram-chatting': '/mallu-chat-online/',
  'telegram-alternative-group-chat': '/mallu-chat-online/',

  'mallu-chat-room': '/mallu-chat-rooms/',
  'mallu-chatroom': '/mallu-chat-rooms/',
  'mallu-free-chat-room': '/mallu-chat-rooms/',
  'mallu-free-chat-rooms': '/mallu-chat-rooms/',
  'mallu-open-chat': '/mallu-chat-rooms/',
  'mallu-chat-live': '/mallu-chat-rooms/',
  'live-mallu-chat': '/mallu-chat-rooms/',

  'mallu-strangers-chat': '/mallu-stranger-chat/',
  'strangers-mallu-chat': '/mallu-stranger-chat/',
  'mallu-stranger-chat-website': '/mallu-stranger-chat/',
  'mallu-strangers-chatting-website': '/mallu-stranger-chat/',
  'chat-with-strangers-in-mallu': '/mallu-stranger-chat/',
  'mallu-random-chat': '/mallu-stranger-chat/',
  'mallu-random-chatting-website': '/mallu-stranger-chat/',
  'mallu-stargres-chat': '/mallu-stranger-chat/',
  'mallu-stargers-chat': '/mallu-stranger-chat/',
  'mallu-roundam-chat': '/mallu-stranger-chat/',
  'mallu-roundam-chatting': '/mallu-stranger-chat/',

  'mallu-video-calling': '/mallu-video-call/',
  'malayalam-video-call': '/mallu-video-call/',
  'mallu-free-video-call': '/mallu-video-call/',
  'mallu-random-video-call': '/mallu-video-call/',
  'mallu-random-video-calling': '/mallu-video-call/',
  'mallu-random-call': '/mallu-video-call/',

  'mallu-kambi-chat': '/',
  'mallu-kambi-chatting': '/',
  'mallu-kambi-talk': '/',
};

const distDir = path.join(__dirname, 'dist');
const indexHtmlPath = path.join(distDir, 'index.html');
const notFoundHtmlPath = path.join(distDir, '404.html');

if (!fs.existsSync(indexHtmlPath)) {
  console.error('Error: dist/index.html does not exist. Please run vite build first.');
  process.exit(1);
}

const indexContent = fs.readFileSync(indexHtmlPath, 'utf8');

function buildCanonicalMainHtml(meta) {
  const sectionsHtml = (meta.sections || [])
    .map((sec) => {
      const paragraphsHtml = (sec.paragraphs || [])
        .map((p) => `        <p>${escapeHtml(p)}</p>`)
        .join('\n');
      const bulletsHtml = (sec.bullets || []).length
        ? `\n        <ul>\n${sec.bullets
            .map((item) => `          <li>${escapeHtml(item)}</li>`)
            .join('\n')}\n        </ul>`
        : '';
      return `
      <section aria-label="${escapeHtml(sec.title)}">
        <h2>${escapeHtml(sec.title)}</h2>
${paragraphsHtml}${bulletsHtml}
      </section>`;
    })
    .join('');

  const faqsHtml =
    (meta.faqs || []).length > 0
      ? `
      <section aria-label="Frequently Asked Questions">
        <h2>Frequently Asked Questions</h2>
        ${meta.faqs
          .map(
            (f) => `
        <details open>
          <summary>${escapeHtml(f.q)}</summary>
          <p>${escapeHtml(f.a)}</p>
        </details>`
          )
          .join('\n')}
      </section>`
      : '';

  const introCta = meta.ctaDesc || meta.description;
  const ctaLabel = meta.ctaButton || 'Enter Live Chat →';

  return `<main class="ssr-shell">
      <header>
        <h1>${escapeHtml(meta.h1 || meta.title)}</h1>
        <p>${escapeHtml(introCta)}</p>
        <p><a href="https://malluchat.live/">${escapeHtml(ctaLabel)}</a></p>
      </header>${sectionsHtml}${faqsHtml}
      <footer>
        <nav aria-label="MalluChat Guides and Policies">
          <ul class="ssr-nav">
            <li><a href="/">Live Chat Home</a></li>
            <li><a href="/mallu-chat-online/">Mallu Chat Guide</a></li>
            <li><a href="/mallu-chat-rooms/">Chat Rooms</a></li>
            <li><a href="/mallu-stranger-chat/">Stranger Chat</a></li>
            <li><a href="/mallu-video-call/">Video Calling</a></li>
            <li><a href="/privacy/">Privacy Policy</a></li>
            <li><a href="/terms/">Terms</a></li>
            <li><a href="/aup/">Community Rules</a></li>
            <li><a href="/disclaimer/">Disclaimer</a></li>
            <li><a href="/payment-help/">Payment Help</a></li>
          </ul>
        </nav>
      </footer>
    </main>`;
}

function buildRouteJsonLd(routeUrl, meta) {
  const graph = [
    {
      '@type': 'WebPage',
      '@id': `${routeUrl}#webpage`,
      url: routeUrl,
      name: meta.title,
      description: meta.description,
      inLanguage: ['en', 'ml'],
      isPartOf: {
        '@type': 'WebSite',
        '@id': 'https://malluchat.live/#website',
        name: 'MalluChat',
        url: 'https://malluchat.live/',
      },
      about: {
        '@type': 'WebApplication',
        '@id': 'https://malluchat.live/#webapp',
      },
      breadcrumb: {
        '@type': 'BreadcrumbList',
        itemListElement: [
          {
            '@type': 'ListItem',
            position: 1,
            name: 'MalluChat',
            item: 'https://malluchat.live/',
          },
          {
            '@type': 'ListItem',
            position: 2,
            name: meta.h1 || meta.title,
            item: routeUrl,
          },
        ],
      },
    },
  ];

  if (meta.faqs && meta.faqs.length > 0) {
    graph.push({
      '@type': 'FAQPage',
      '@id': `${routeUrl}#faq`,
      mainEntity: meta.faqs.map((f) => ({
        '@type': 'Question',
        name: f.q,
        acceptedAnswer: {
          '@type': 'Answer',
          text: f.a,
        },
      })),
    });
  }

  return `<script type="application/ld+json">\n  ${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n  </script>`;
}

function buildRedirectStubHtml(targetPath) {
  const targetUrl = `https://malluchat.live${targetPath}`;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Redirecting | MalluChat</title>
  <meta name="robots" content="noindex, follow" />
  <link rel="canonical" href="${targetUrl}" />
  <meta http-equiv="refresh" content="0;url=${targetUrl}" />
  <script>window.location.replace(${JSON.stringify(targetUrl)});</script>
</head>
<body style="background:#0f1115;color:#ebf0f5;font-family:sans-serif;padding:2rem;">
  <p>Moved permanently to <a href="${targetUrl}" style="color:#4ade80;">${targetUrl}</a>.</p>
</body>
</html>
`;
}

console.log('Generating canonical SEO static routes and legacy consolidation redirects...');

Object.entries(canonicalRoutes).forEach(([route, meta]) => {
  const routeDir = path.join(distDir, route);
  const routeUrl = `https://malluchat.live/${route}/`;

  if (!fs.existsSync(routeDir)) {
    fs.mkdirSync(routeDir, { recursive: true });
  }

  const safeTitle = escapeHtml(meta.title);
  const safeDescription = escapeHtml(meta.description);

  let customizedHtml = indexContent
    .replace(/<link rel="canonical" href="https:\/\/malluchat\.live\/"\s*\/?>/, () => `<link rel="canonical" href="${routeUrl}" />`)
    .replace(/<title>.*?<\/title>/, () => `<title>${safeTitle}</title>`)
    .replace(/<meta name="description"[\s\S]*?content="[^"]*"\s*\/?>/, () => `<meta name="description" content="${safeDescription}" />`)
    .replace(/<meta property="og:url"\s+content="[^"]*"\s*\/?>/, () => `<meta property="og:url" content="${routeUrl}" />`)
    .replace(/<meta property="og:title"\s+content="[^"]*"\s*\/?>/, () => `<meta property="og:title" content="${safeTitle}" />`)
    .replace(/<meta property="og:description"[\s\S]*?content="[^"]*"\s*\/?>/, () => `<meta property="og:description" content="${safeDescription}" />`)
    .replace(/<meta name="twitter:url"\s+content="[^"]*"\s*\/?>/, () => `<meta name="twitter:url" content="${routeUrl}" />`)
    .replace(/<meta name="twitter:title"\s+content="[^"]*"\s*\/?>/, () => `<meta name="twitter:title" content="${safeTitle}" />`)
    .replace(/<meta name="twitter:description"[\s\S]*?content="[^"]*"\s*\/?>/, () => `<meta name="twitter:description" content="${safeDescription}" />`);

  customizedHtml = customizedHtml.replace(
    /<script type="application\/ld\+json">[\s\S]*?<\/script>/,
    () => buildRouteJsonLd(routeUrl, meta)
  );

  customizedHtml = customizedHtml.replace(
    /<main class="ssr-shell">[\s\S]*?<\/main>/,
    () => buildCanonicalMainHtml(meta)
  );

  fs.writeFileSync(path.join(routeDir, 'index.html'), customizedHtml, 'utf8');
  console.log(`✅ Generated canonical: dist/${route}/index.html -> ${routeUrl}`);
});

Object.entries(legacyRedirectTargets).forEach(([legacyRoute, targetPath]) => {
  const routeDir = path.join(distDir, legacyRoute);
  if (!fs.existsSync(routeDir)) {
    fs.mkdirSync(routeDir, { recursive: true });
  }
  fs.writeFileSync(path.join(routeDir, 'index.html'), buildRedirectStubHtml(targetPath), 'utf8');
});

if (fs.existsSync(notFoundHtmlPath)) {
  const updated404 = indexContent
    .replace(/<link rel="canonical" href="https:\/\/malluchat\.live\/"\s*\/?>\s*/, '')
    .replace(/<meta name="robots" content="[^"]*"\s*\/?>/, '<meta name="robots" content="noindex, follow" />');
  fs.writeFileSync(notFoundHtmlPath, updated404, 'utf8');
  console.log('✅ Updated dist/404.html with noindex, follow and removed homepage canonical.');
}

console.log(
  `🎉 Generated ${Object.keys(canonicalRoutes).length} canonical static pages and ${Object.keys(legacyRedirectTargets).length} noindex redirect stubs.`
);
