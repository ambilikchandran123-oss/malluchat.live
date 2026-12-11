import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Canonical indexable routes (9 subpages + root '/')
const canonicalRoutes = {
  'mallu-chat-online': {
    title: 'Mallu Chat Online — Anonymous Malayalam Chat & Web App Guide | MalluChat',
    description:
      'Learn how to use MalluChat for online Malayalam chat across mobile and desktop browsers. Includes PWA tips, media sharing, and anonymous privacy features.',
    h1: 'Mallu Chat Online — Complete User Guide',
    intro:
      '<strong>MalluChat</strong> is a lightweight browser-first platform built for Malayalam speakers across Kerala (Kochi, Thiruvananthapuram, Kozhikode, Thrissur) and worldwide Malayali communities.',
    bullets: [
      'No Registration Friction: Start chatting publicly by choosing any temporary display name.',
      'Rich Browser Messaging: Send text, voice messages, compressed photos, and animated GIFs.',
      'Installable Web App (PWA): Add MalluChat to your mobile home screen directly from Chrome or Safari.',
    ],
    faqs: [
      {
        q: 'Can I use MalluChat in both Malayalam script and Manglish?',
        a: 'Yes. You can type using standard Malayalam Unicode keyboards or Manglish (Malayalam phonetically written in English letters).',
      },
      {
        q: 'Does MalluChat work on mobile without installing an app?',
        a: 'Yes. All text chat, voice notes, photo sharing, and WebRTC calls run directly inside modern mobile browsers.',
      },
    ],
  },
  'mallu-chat-rooms': {
    title: 'Malayalam Chat Rooms — Live Kerala & NRI Community Lobbies | MalluChat',
    description:
      'Join active Malayalam chat rooms on MalluChat to connect with Kerala locals and Gulf NRIs in real-time group conversations without account signups.',
    h1: 'Malayalam Chat Rooms & Community Lobbies',
    intro:
      'Public chat rooms bring together Malayalam speakers from all 14 Kerala districts—including Ernakulam (Kochi), Thiruvananthapuram, Kozhikode, Thrissur, Malappuram, and Kannur—alongside Gulf NRI communities.',
    bullets: [
      'Instant Entry: Pick an alias and join live discussions right away without approval delays.',
      'Voice Notes & Media: Share browser-recorded voice clips, compressed photos, and GIFs.',
      'Seamless Move to Private Chat: Tap any participant handle in public chat to send a 1-on-1 request.',
    ],
    faqs: [
      {
        q: 'How are Malayalam chat rooms kept clean from spam?',
        a: 'Automated spam filtering blocks link/phone flooding and rapid spam bursts, backed by clear community safety rules.',
      },
    ],
  },
  'mallu-stranger-chat': {
    title: 'Mallu Stranger Chat — Encrypted 1-on-1 Peer-to-Peer Messaging | MalluChat',
    description:
      'Connect 1-on-1 with Malayalam speakers using invite requests or 6-character room codes. Private chats run peer-to-peer over WebRTC DataChannels.',
    h1: '1-on-1 Anonymous Malayalam Stranger Chat',
    intro:
      'When you switch to Private Space on <strong>MalluChat</strong>, messages route over direct peer-to-peer WebRTC DataChannels with automatic reconnect resilience and delivery/read indicators.',
    bullets: [
      'Public Lobby Invite: Tap a user handle in World Chat to send a consent-based private request.',
      '6-Character Room Code: Share your Private Space code directly with a friend to connect.',
      'Zero Central Message Database: Private messages prune automatically from local browser storage after 24 hours.',
    ],
    faqs: [
      {
        q: 'Are 1-on-1 stranger chat messages stored on servers?',
        a: 'Private peer-to-peer messages travel directly between browsers and are kept only temporarily in local browser storage for 24 hours.',
      },
    ],
  },
  'mallu-video-call': {
    title: 'Mallu Video Call — Peer-to-Peer Malayalam Voice & Video Calling Guide | MalluChat',
    description:
      'Learn how WebRTC voice notes and 1-on-1 video calls work on MalluChat directly inside Chrome, Safari, and Firefox without third-party plugins.',
    h1: 'Peer-to-Peer Malayalam Voice & Video Calling',
    intro:
      'MalluChat uses native WebRTC media streams alongside TURN/STUN relay fallback so 1-on-1 voice and video calls work directly inside desktop and mobile browsers without browser plugins.',
    bullets: [
      'Direct 1-on-1 Calling Inside Private Chat with mute, camera flip, and camera toggle controls.',
      'Browser Voice Messages with scrubbing progress bar and cross-browser playback.',
      'Optional premium match filters with transparent Payment Help support.',
    ],
    faqs: [
      {
        q: 'What browsers support WebRTC video calling on MalluChat?',
        a: 'Modern Chrome, Safari, Firefox, and Edge browsers over HTTPS support peer-to-peer audio and video calling after granting camera/microphone permission.',
      },
    ],
  },
  privacy: {
    title: 'Privacy Policy | MalluChat',
    description:
      'Learn about MalluChat privacy policy, peer-to-peer WebRTC architecture, and 24-hour local browser storage limits.',
    h1: 'Privacy Policy - MalluChat',
    intro:
      'MalluChat operates a privacy-first communication model with anonymous display names, peer-to-peer private WebRTC connections, and zero account databases.',
    bullets: [
      'No personal email, phone number OTP, or password accounts collected.',
      'Private WebRTC sessions connect directly between browsers.',
      'Local browser storage messages expire automatically after 24 hours.',
    ],
    faqs: [],
  },
  terms: {
    title: 'Terms of Service | MalluChat',
    description:
      'Read MalluChat terms of service, intermediary classification, user responsibilities, and community conduct guidelines.',
    h1: 'Terms of Service - MalluChat',
    intro:
      'Review the Terms of Service governing safe use of MalluChat live chat rooms and peer-to-peer WebRTC communications.',
    bullets: [
      'Users must be 18 years of age or older.',
      'Intermediary status under Section 79 of the Information Technology Act, 2000 (India).',
      'Users remain responsible for messages transmitted using their chosen handle.',
    ],
    faqs: [],
  },
  aup: {
    title: 'Acceptable Use Policy | MalluChat',
    description:
      'Review acceptable use policies and community safety rules for MalluChat online chat and WebRTC calling.',
    h1: 'Acceptable Use Policy - MalluChat',
    intro:
      'Community conduct rules prohibiting abuse, harassment, explicit non-consensual content, CSAM, spam, and illegal activity on MalluChat.',
    bullets: [
      'Zero tolerance for CSAM, harassment, doxxing, and impersonation.',
      'Prohibition of malware, automated bot flooding, and financial scams.',
      'Immediate session suspension and legal cooperation where required by law.',
    ],
    faqs: [],
  },
  disclaimer: {
    title: 'Disclaimer & Grievance Officer | MalluChat',
    description:
      'Legal disclaimer, intermediary status, and Grievance Officer contact details for MalluChat under IT Act 2000.',
    h1: 'Disclaimer & Grievance Officer - MalluChat',
    intro:
      'Service disclaimer and Grievance Officer contact details (grievance@malluchat.live and teamtwingle@gmail.com) under Indian IT Rules, 2021.',
    bullets: [
      'Officer: MalluChat Trust & Safety Desk (Chief Grievance Officer).',
      'Email: grievance@malluchat.live / teamtwingle@gmail.com.',
      '24-hour complaint acknowledgment and 72-hour resolution commitment.',
    ],
    faqs: [],
  },
  'payment-help': {
    title: 'Payment Help & Customer Support | MalluChat',
    description:
      'MalluChat Payment Help & Customer Support. Claim your payment by uploading your payment screenshot on twingle.online (recommended), get manual verification via teamtwingle@gmail.com, or redeem calling tokens.',
    h1: 'Payment Help & Customer Support - MalluChat',
    intro:
      'Need help with your payment? Recommended: visit https://twingle.online to upload your payment screenshot and claim your features, or contact support at teamtwingle@gmail.com and redeem your calling token.',
    bullets: [
      'Recommended: Upload your payment screenshot on https://twingle.online to claim your features.',
      'Or email your transaction screenshot and UTR to teamtwingle@gmail.com.',
      'Redeem an issued calling token directly inside the /payment-help/ page.',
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

if (!fs.existsSync(indexHtmlPath)) {
  console.error('Error: dist/index.html does not exist. Please run vite build first.');
  process.exit(1);
}

const indexContent = fs.readFileSync(indexHtmlPath, 'utf8');

function buildCanonicalMainHtml(meta) {
  const bulletsHtml = (meta.bullets || [])
    .map((item) => `          <li>${item}</li>`)
    .join('\n');

  const faqsHtml = (meta.faqs || []).length > 0
    ? `
      <section aria-label="Frequently Asked Questions">
        <h2>Frequently Asked Questions</h2>
        ${meta.faqs
          .map(
            (f) => `
        <details open>
          <summary>${f.q}</summary>
          <p>${f.a}</p>
        </details>`
          )
          .join('\n')}
      </section>`
    : '';

  return `<main class="ssr-shell">
      <header>
        <h1>${meta.h1 || meta.title}</h1>
        <p>${meta.intro}</p>
        <p><a href="https://malluchat.live/">Enter Live Chat Lobby →</a></p>
      </header>
      <section aria-label="Key Highlights">
        <h2>Key Highlights</h2>
        <ul>
${bulletsHtml}
        </ul>
      </section>${faqsHtml}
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
      isPartOf: {
        '@type': 'WebSite',
        '@id': 'https://malluchat.live/#website',
        name: 'MalluChat',
        url: 'https://malluchat.live/',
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

  let customizedHtml = indexContent
    .replace(/<link rel="canonical" href="https:\/\/malluchat\.live\/"\s*\/?>/, `<link rel="canonical" href="${routeUrl}" />`)
    .replace(/<title>.*?<\/title>/, `<title>${meta.title}</title>`)
    .replace(/<meta name="description"\s+content=".*?"\s*\/?>/s, `<meta name="description" content="${meta.description}" />`)
    .replace(/<meta property="og:url"\s+content=".*?"\s*\/?>/, `<meta property="og:url" content="${routeUrl}" />`)
    .replace(/<meta property="og:title"\s+content=".*?"\s*\/?>/, `<meta property="og:title" content="${meta.title}" />`)
    .replace(/<meta property="og:description"\s+content=".*?"\s*\/?>/s, `<meta property="og:description" content="${meta.description}" />`)
    .replace(/<meta name="twitter:url"\s+content=".*?"\s*\/?>/, `<meta name="twitter:url" content="${routeUrl}" />`)
    .replace(/<meta name="twitter:title"\s+content=".*?"\s*\/?>/, `<meta name="twitter:title" content="${meta.title}" />`)
    .replace(/<meta name="twitter:description"\s+content=".*?"\s*\/?>/s, `<meta name="twitter:description" content="${meta.description}" />`);

  customizedHtml = customizedHtml.replace(
    /<script type="application\/ld\+json">.*?<\/script>/s,
    buildRouteJsonLd(routeUrl, meta)
  );

  customizedHtml = customizedHtml.replace(
    /<main class="ssr-shell">.*?<\/main>/s,
    buildCanonicalMainHtml(meta)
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

console.log(
  `🎉 Generated ${Object.keys(canonicalRoutes).length} canonical static pages and ${Object.keys(legacyRedirectTargets).length} noindex redirect stubs.`
);
