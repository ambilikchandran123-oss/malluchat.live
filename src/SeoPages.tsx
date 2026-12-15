import React, { useEffect } from 'react';
import { MalluLogo } from './MalluLogo';
import seoPillars from './seo-pillars.json';

interface PillarSection {
  title: string;
  paragraphs: string[];
  bullets: string[];
}

interface PillarFaq {
  q: string;
  a: string;
}

interface PillarData {
  path: string;
  title: string;
  description: string;
  h1: string;
  ctaTitle: string;
  ctaDesc: string;
  ctaButton: string;
  sections: PillarSection[];
  faqs: PillarFaq[];
}

const useMeta = (title: string, description: string, canonicalPath: string) => {
  useEffect(() => {
    document.title = title;

    const updateMeta = (selector: string, content: string) => {
      const tag = document.querySelector(selector);
      if (tag) {
        tag.setAttribute('content', content);
      }
    };

    const fullUrl = `https://malluchat.live${canonicalPath}`;
    updateMeta('meta[name="description"]', description);
    updateMeta('meta[property="og:title"]', title);
    updateMeta('meta[property="og:description"]', description);
    updateMeta('meta[property="og:url"]', fullUrl);
    updateMeta('meta[name="twitter:title"]', title);
    updateMeta('meta[name="twitter:description"]', description);
    updateMeta('meta[name="twitter:url"]', fullUrl);

    const canonical = document.querySelector('link[rel="canonical"]');
    if (canonical) {
      canonical.setAttribute('href', fullUrl);
    }
  }, [title, description, canonicalPath]);
};

const containerStyle: React.CSSProperties = {
  maxWidth: '820px',
  margin: '0 auto',
  padding: '2rem',
  color: 'var(--text-main)',
  lineHeight: '1.65',
  fontFamily: 'var(--font-family, sans-serif)',
};

const PageHeader = ({ title }: { title: string }) => (
  <header style={{ marginBottom: '2rem', borderBottom: '1px solid var(--panel-border)', paddingBottom: '1.5rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem' }}>
    <div>
      <h1 style={{ color: 'var(--primary)', marginBottom: '0.35rem', fontSize: '1.75rem', lineHeight: 1.25 }}>{title}</h1>
      <a href="/" style={{ color: 'var(--text-muted)', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.9rem' }}>
        ← Back to Live Chat
      </a>
    </div>
    <a href="/" className="page-cta" style={{
      background: 'var(--primary)',
      color: 'var(--on-primary, #000)',
      padding: '0.75rem 1.4rem',
      borderRadius: '12px',
      textDecoration: 'none',
      fontWeight: 700,
      boxShadow: '0 4px 15px rgba(74, 222, 128, 0.3)',
      display: 'inline-flex',
      alignItems: 'center',
      minHeight: '44px',
      fontSize: '0.95rem',
    }}>
      Open MalluChat →
    </a>
  </header>
);

const GuideSection = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section style={{ marginBottom: '1.75rem' }}>
    <h2 style={{ color: 'var(--heading, #fff)', marginBottom: '0.6rem', fontSize: '1.25rem' }}>{title}</h2>
    <div style={{ color: 'var(--text-muted)', fontSize: '0.96rem' }}>{children}</div>
  </section>
);

const CallToActionBanner = ({ title, description, buttonLabel }: { title: string; description: string; buttonLabel: string }) => (
  <div className="page-intro" style={{
    background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.1) 0%, rgba(6, 95, 70, 0.2) 100%)',
    padding: '2rem 1.5rem',
    borderRadius: '20px',
    marginBottom: '2.25rem',
    textAlign: 'center',
    border: '1px solid rgba(74, 222, 128, 0.28)',
  }}>
    <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'center' }}><MalluLogo size={64} /></div>
    <h2 style={{ color: 'var(--primary)', marginBottom: '0.6rem', fontSize: '1.65rem', fontWeight: 800 }}>{title}</h2>
    <p style={{ color: 'var(--text-main)', fontSize: '1rem', marginBottom: '1.5rem', maxWidth: '540px', marginInline: 'auto' }}>
      {description}
    </p>
    <a href="/" className="page-cta" style={{
      background: 'var(--primary)',
      color: 'var(--on-primary, #000)',
      padding: '0.9rem 2.2rem',
      borderRadius: '14px',
      textDecoration: 'none',
      fontWeight: 800,
      display: 'inline-flex',
      alignItems: 'center',
      minHeight: '44px',
      fontSize: '1.05rem',
      boxShadow: '0 4px 18px rgba(74, 222, 128, 0.35)',
    }}>{buttonLabel}</a>
  </div>
);

const GuideFooter = () => (
  <footer style={{ marginTop: '2.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--panel-border)' }}>
    <h2 style={{ color: 'var(--primary)', marginBottom: '0.9rem', fontSize: '1rem', textAlign: 'center' }}>Explore MalluChat Guides &amp; Policies</h2>
    <nav aria-label="MalluChat Guides and Policies" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'center', fontSize: '0.88rem' }}>
      <a href="/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Live Chat Home</a>
      <a href="/mallu-chat-online/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Mallu Chat Guide</a>
      <a href="/mallu-chat-rooms/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Kerala Chat Rooms</a>
      <a href="/kerala-chat/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Kerala Chat</a>
      <a href="/mallu-stranger-chat/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Stranger Chat</a>
      <a href="/mallu-video-call/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Video Calling</a>
      <a href="/privacy/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Privacy Policy</a>
      <a href="/terms/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Terms of Service</a>
      <a href="/aup/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Community Rules</a>
      <a href="/disclaimer/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Disclaimer</a>
      <a href="/payment-help/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Payment Help</a>
    </nav>
  </footer>
);

const PillarGuidePage = ({ data }: { data: PillarData }) => {
  useMeta(data.title, data.description, data.path);

  return (
    <main style={containerStyle} className="glass">
      <PageHeader title={data.h1} />
      <CallToActionBanner title={data.ctaTitle} description={data.ctaDesc} buttonLabel={data.ctaButton} />

      {data.sections.map((section) => (
        <GuideSection key={section.title} title={section.title}>
          {section.paragraphs.map((paragraph, idx) => (
            <p key={idx} style={{ marginBottom: '0.75rem' }}>{paragraph}</p>
          ))}
          {section.bullets.length > 0 && (
            <ul style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              {section.bullets.map((bullet, idx) => {
                const colonIdx = bullet.indexOf(':');
                if (colonIdx > 0 && colonIdx < 45) {
                  const lead = bullet.slice(0, colonIdx + 1);
                  const rest = bullet.slice(colonIdx + 1);
                  return (
                    <li key={idx}>
                      <strong>{lead}</strong>
                      {rest}
                    </li>
                  );
                }
                return <li key={idx}>{bullet}</li>;
              })}
            </ul>
          )}
        </GuideSection>
      ))}

      {data.faqs.length > 0 && (
        <GuideSection title="Frequently Asked Questions">
          {data.faqs.map((faq, idx) => (
            <details key={idx} style={{ marginBottom: '0.65rem' }} open>
              <summary style={{ cursor: 'pointer', fontWeight: 600, color: 'var(--heading, #fff)' }}>{faq.q}</summary>
              <p style={{ marginTop: '0.35rem' }}>{faq.a}</p>
            </details>
          ))}
        </GuideSection>
      )}

      <GuideFooter />
    </main>
  );
};

export const MalluChatOnlinePage = () => <PillarGuidePage data={seoPillars['mallu-chat-online']} />;

export const MalluChatRoomsPage = () => <PillarGuidePage data={seoPillars['mallu-chat-rooms']} />;

export const StrangersMalluChatPage = () => <PillarGuidePage data={seoPillars['mallu-stranger-chat']} />;

export const MalluVideoCallPage = () => <PillarGuidePage data={seoPillars['mallu-video-call']} />;

export const KeralaChatPage = () => <PillarGuidePage data={seoPillars['kerala-chat']} />;
