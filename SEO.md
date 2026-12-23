# MalluChat search and publishing notes

## Which page should answer each search?

The public results mix apps, social profiles and websites. They vary by region, language and device. These observations describe the kinds of results a visitor encounters. They do not establish a Google rank or monthly search volume.

| Search | What visitors can do | Main URL |
| --- | --- | --- |
| mallu chat / mallu chat live / malluchat.live | Enter the Malayalam room, see the public audience and age limit, and choose a nickname | [Home](https://malluchat.live/) |
| mallu chatting website | Check whether a phone number, account or download is required and follow the actual guest flow | [Getting started](https://malluchat.live/mallu-chat-online/) |
| mallu chatting app | Add MalluChat to the home screen as a lightweight PWA on Android, iPhone or desktop | [Web app](https://malluchat.live/mallu-chatting-app/) |
| live connection / relay help | Understand live status indicators, relay fallback and staying connected on mobile data | [Live connection guide](https://malluchat.live/mallu-chat-live/) |
| mallu anonymous chat | See what data is never collected, nickname tips and real WebRTC/IP privacy limits | [Anonymous chat](https://malluchat.live/mallu-anonymous-chat/) |
| mallu strangers chat | Move from World Chat to a private request or six-character room code safely | [Strangers chat](https://malluchat.live/mallu-stranger-chat/) |
| mallu video calling app | Connect with a friend by code or invitation, distinguish live calls from the demo and diagnose media issues | [Video calling app](https://malluchat.live/mallu-video-call/) |
| mallu free video calling app | Review what voice and video calls are free with no coins vs optional Nearby Users plans | [Free video calls](https://malluchat.live/mallu-free-video-call/) |
| mallu video calling website | Check desktop and mobile browser compatibility, headsets and invite links | [Video calling website](https://malluchat.live/mallu-video-calling-website/) |
| mallu strangers video calling | Use consent-first voice/video calling steps and safety checklists with new people | [Strangers video calling](https://malluchat.live/mallu-strangers-video-calling/) |

[Kerala Chat Room](https://keralachatroom.com/chat/) makes guest entry explicit. [Sallapam](https://www.sallapam.in/) gives visitors instructions, FAQs and registration options. [MalluTalky](https://mallutalky.in/) explains its keyboard languages and mobile access. The [Samsaram listing](https://play.google.com/store/apps/details?id=com.samsaram.app) addresses people looking for a calling app. MalluChat can answer the browser use case directly with the required steps and permissions. The [Manglish phrasebook](https://malluchat.live/manglish-chat/) also gives visitors something they can use before joining.

## What changed

- The original homepage replaced the introductory copy when React loaded. Guests now get the same core explanation and navigation in both versions. The app requests that Google exclude message text, ads within the feed and transient status from snippets. [Snippet controls](https://developers.google.com/search/docs/appearance/snippet) do not provide access control or stop indexing.
- English and Malayalam versions of the joining and calling guides have separate URLs and [reciprocal language annotations](https://developers.google.com/search/docs/specialty/international/localized-versions). The actual chat interface is in English.
- The guides and policies are [prerendered](https://developers.google.com/search/docs/crawling-indexing/javascript/javascript-seo-basics) and require no React or chat scripts in production. The payment form hydrates separately. The homepage alone preloads the chat code.
- The sitemap contains only the preferred URLs. The historical aliases and common typo variants in `legacy-routes.json` use [immediate HTML redirects](https://developers.google.com/search/docs/crawling-indexing/301-redirects) on GitHub Pages. They send HTTP 200 with a zero-second refresh. If hosting later supports redirect rules, use the same mapping for HTTP 301 or 308 responses. Missing paths have a separate noindex page.
- The generated [sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap) omits unreliable modification dates. The optional text summaries follow the same catalog. Google describes [ordinary indexing and useful content](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) as the foundation for AI search visibility.

## Maintaining the catalog

1. Add one distinct user task to `src/seo-pillars.json`, give it a navigation label in `src/site.ts` and an icon in `src/components/RoomInfo.tsx`. Link related guides by slug. The generator supports paragraphs, ordered steps and bilingual examples. A complete Malayalam translation uses `ml/<english-slug>`.
2. Keep replaced URLs in `legacy-routes.json` pointing straight to their preferred page. Avoid pages that only swap district names, misspellings or keywords. See [Google’s doorway and scaled content policies](https://developers.google.com/search/docs/essentials/spam-policies).
3. Run `npm run build` for type checks, generation and the SEO audit. Run `node --test test-seo-browser.js test-chat-recovery.js` with Puppeteer installed to check the browser flows. After publishing, run `npm run test:seo -- --live` against the same build to compare production HTML, assets, language pairs, the sitemap, redirects and the real 404 response.

## Measuring the result

- In [Search Console](https://search.google.com/search-console/), check the property for malluchat.live. Inspect the homepage, joining guide and calling guide. Compare Google's selected canonical with the declared URL. Check Page indexing, Manual actions and [Removals](https://support.google.com/webmasters/answer/9689846?hl=en) for any unexpected exclusions, especially a site-wide prefix. Leave intentional removals in place.
- Confirm that [sitemap.xml](https://malluchat.live/sitemap.xml) has been read successfully. Use [URL Inspection](https://developers.google.com/search/docs/crawling-indexing/ask-google-to-recrawl) for a few key changes. Repeated requests do not speed up crawling.
- Record a 28-day baseline in the [Search results Performance report](https://support.google.com/webmasters/answer/7576553?hl=en). Filter Web results by query using `^(mallu chat|mallu chatting website|mallu video calling app)$`. Compare each query and landing page separately for India on mobile, then check desktop and other countries. Track clicks, impressions, click-through rate and average position. Review Malayalam and Manglish queries separately.
- Once Google has recrawled the changed pages, compare the next complete 28 days with the baseline. If impressions rise and clicks lag, inspect the displayed title and snippet. If unrelated pages trade places for one query, review their headings and links. Expand the phrasebook or troubleshooting guides when real searches reveal unanswered questions. A rank change requires evidence from the reports.
