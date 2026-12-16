import { MalluLogo } from './MalluLogo'
import { guides, home, labels, pageLanguage, support, translations, type Guide } from './site'
import content from './seo-pillars.json'

type Section = {
  title: string
  text?: string
  steps?: string[]
  phrases?: string[][]
}

export function HomePreview() {
  return (
    <main className="guide home-preview">
      <header><MalluLogo size={46} glow={false} /><h1>{home.heading}</h1></header>
      <h2>{home.subheading}</h2>
      <p>{home.intro}</p>
      <p>{home.notice}</p>
      <noscript>Enable JavaScript to join the live chat. The guides below work without it.</noscript>
      <nav aria-label="Guides and support" className="guide-links">
        {Object.entries(labels).map(([key, label]) =>
          <a key={key} lang={pageLanguage(key)} href={`/${key}/`}>{label}</a>
        )}
      </nav>
    </main>
  )
}

export function GuidePage({ slug }: { slug: Guide }) {
  const data = content[slug]
  const ml = pageLanguage(slug) === 'ml'
  const pair = translations(slug)
  return (
    <main className="guide">
      <header>
        <nav aria-label={ml ? 'വഴികാട്ടി' : 'Breadcrumb'}>
          <a href="/"><MalluLogo size={32} glow={false} /> MalluChat</a>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{guides[slug]}</span>
        </nav>
        {pair && <a className="guide-language" lang={ml ? 'en' : 'ml'}
          href={`/${ml ? pair.en : pair.ml}/`}>{ml ? 'English' : 'മലയാളം'}</a>}
      </header>
      <article>
        <h1>{data.h1}</h1>
        <p className="guide-lead">{data.intro}</p>
        <a href="/" className="open-chat">{ml ? 'ചാറ്റ് തുറക്കുക' : 'Open MalluChat'} <span aria-hidden="true">→</span></a>
        {data.sections.map(({ title, text, steps, phrases }: Section) => (
          <section key={title}>
            <h2>{title}</h2>
            {text && <p>{text}</p>}
            {steps && <ol>{steps.map(step => <li key={step}>{step}</li>)}</ol>}
            {phrases && <dl>{phrases.map(([latin, script, english]) => (
              <div key={latin}>
                <dt lang="ml-Latn">{latin}</dt>
                <dd lang="ml">{script}</dd>
                <dd>{english}</dd>
              </div>
            ))}</dl>}
          </section>
        ))}
        <section>
          <h2>{ml ? 'പതിവ് ചോദ്യങ്ങൾ' : 'Common questions'}</h2>
          {data.faqs.map(({ q, a }) => (
            <details key={q}><summary>{q}</summary><p>{a}</p></details>
          ))}
        </section>
      </article>
      <footer>
        <h2>{ml ? 'കൂടുതൽ അറിയാം' : 'Related guides'}</h2>
        <nav className="guide-links">
          {data.related.map(key => (
            <a key={key} href={`/${key}/`} lang={pageLanguage(key)}>{guides[key as Guide]}</a>
          ))}
        </nav>
        <nav className="guide-support" aria-label="Support" lang="en">
          <a href="/">Live chat</a>
          {Object.entries(support).map(([key, label]) => <a key={key} href={`/${key}/`}>{label}</a>)}
        </nav>
      </footer>
    </main>
  )
}
