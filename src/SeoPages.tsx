import React, { useEffect } from 'react';
import { MalluLogo } from './MalluLogo';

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
    updateMeta('meta[name="title"]', title);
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
    <a href="/" style={{
      background: 'var(--primary)',
      color: '#000',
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
    <h2 style={{ color: '#fff', marginBottom: '0.6rem', fontSize: '1.25rem' }}>{title}</h2>
    <div style={{ color: 'var(--text-muted)', fontSize: '0.96rem' }}>{children}</div>
  </section>
);

const CallToActionBanner = () => (
  <div style={{
    background: 'linear-gradient(135deg, rgba(74, 222, 128, 0.1) 0%, rgba(6, 95, 70, 0.2) 100%)',
    padding: '2rem 1.5rem',
    borderRadius: '20px',
    marginBottom: '2.25rem',
    textAlign: 'center',
    border: '1px solid rgba(74, 222, 128, 0.28)',
  }}>
    <div style={{ marginBottom: '1rem', display: 'flex', justifyContent: 'center' }}><MalluLogo size={64} /></div>
    <h2 style={{ color: 'var(--primary)', marginBottom: '0.6rem', fontSize: '1.65rem', fontWeight: 800 }}>Start Anonymous Malayalam Chat</h2>
    <p style={{ color: 'var(--text-main)', fontSize: '1rem', marginBottom: '1.5rem', maxWidth: '520px', marginInline: 'auto' }}>
      Choose a nickname in your mobile or desktop browser to join public chat or start direct 1-on-1 peer-to-peer private messaging.
    </p>
    <a href="/" style={{
      background: 'var(--primary)',
      color: '#000',
      padding: '0.9rem 2.2rem',
      borderRadius: '14px',
      textDecoration: 'none',
      fontWeight: 800,
      display: 'inline-flex',
      alignItems: 'center',
      minHeight: '44px',
      fontSize: '1.05rem',
      boxShadow: '0 4px 18px rgba(74, 222, 128, 0.35)',
    }}>Enter Chat Lobby →</a>
  </div>
);

const GuideFooter = () => (
  <footer style={{ marginTop: '2.5rem', paddingTop: '1.5rem', borderTop: '1px solid var(--panel-border)' }}>
    <h2 style={{ color: 'var(--primary)', marginBottom: '0.9rem', fontSize: '1rem', textAlign: 'center' }}>Explore MalluChat Guides &amp; Policies</h2>
    <nav aria-label="MalluChat Guides and Policies" style={{ display: 'flex', flexWrap: 'wrap', gap: '0.65rem', justifyContent: 'center', fontSize: '0.88rem' }}>
      <a href="/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Live Chat Home</a>
      <a href="/mallu-chat-online/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Mallu Chat Guide</a>
      <a href="/mallu-chat-rooms/" style={{ color: 'var(--text-muted)', textDecoration: 'none', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '8px' }}>Kerala Chat Rooms</a>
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

// Pillar 1: Mallu Chat Online Overview & Web App Guide
export const MalluChatOnlinePage = () => {
  useMeta(
    'Mallu Chat Online — Anonymous Malayalam Chat & Web App Guide | MalluChat',
    'Learn how to use MalluChat for online Malayalam chat across mobile and desktop browsers. Includes PWA tips, media sharing, and anonymous privacy features.',
    '/mallu-chat-online/'
  );

  return (
    <main style={containerStyle} className="glass">
      <PageHeader title="Mallu Chat Online — Complete User Guide" />
      <CallToActionBanner />

      <GuideSection title="What Makes MalluChat Fast & Accessible">
        <p style={{ marginBottom: '0.75rem' }}>
          <a href="/" style={{ color: 'var(--primary)' }}>MalluChat</a> is a lightweight browser-first platform built for Malayalam speakers across Kerala (Kochi, Thiruvananthapuram, Kozhikode, Thrissur) and worldwide Malayali communities in the GCC, Europe, and North America.
        </p>
        <ul style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <li><strong>No Registration Friction:</strong> Start chatting publicly by choosing any temporary display name—no phone number OTP, email address, or password needed.</li>
          <li><strong>Rich Browser Messaging:</strong> Send text, voice messages recorded right in your browser, compressed photos, and animated GIFs across Android, iOS, and desktop browsers.</li>
          <li><strong>Installable Web App (PWA):</strong> Add MalluChat to your mobile home screen directly from Chrome or Safari for instant full-screen access.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Public Lobby vs. Private Space">
        <p style={{ marginBottom: '0.75rem' }}>
          MalluChat offers two primary ways to communicate depending on your preference:
        </p>
        <ul style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <li><strong>World Chat Lobby:</strong> A live public stream where users can meet new friends, discuss cinema, sports, campus life, and everyday topics in Malayalam or Manglish.</li>
          <li><strong>Private 1-on-1 Space:</strong> Direct peer-to-peer WebRTC sessions initiated via private invite requests or 6-character room codes.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Frequently Asked Questions">
        <details style={{ marginBottom: '0.6rem' }} open>
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#fff' }}>Can I use MalluChat in both Malayalam script and Manglish?</summary>
          <p style={{ marginTop: '0.35rem' }}>Yes. You can type using standard Malayalam Unicode keyboards or Manglish (Malayalam phonetically written in English letters).</p>
        </details>
        <details>
          <summary style={{ cursor: 'pointer', fontWeight: 600, color: '#fff' }}>Does MalluChat work on mobile without installing an app?</summary>
          <p style={{ marginTop: '0.35rem' }}>Yes. All text chat, voice notes, photo sharing, and WebRTC calls run directly inside modern mobile browsers.</p>
        </details>
      </GuideSection>

      <GuideFooter />
    </main>
  );
};

// Pillar 2: Kerala & Malayalam Chat Rooms Guide
export const MalluChatRoomsPage = () => {
  useMeta(
    'Malayalam Chat Rooms — Live Kerala & NRI Community Lobbies | MalluChat',
    'Join active Malayalam chat rooms on MalluChat to connect with Kerala locals and Gulf NRIs in real-time group conversations without account signups.',
    '/mallu-chat-rooms/'
  );

  return (
    <main style={containerStyle} className="glass">
      <PageHeader title="Malayalam Chat Rooms & Community Lobbies" />
      <CallToActionBanner />

      <GuideSection title="Real-Time Group Conversations for Malayalis">
        <p style={{ marginBottom: '0.75rem' }}>
          Public chat rooms bring together Malayalam speakers from all 14 Kerala districts—including Ernakulam (Kochi), Thiruvananthapuram, Kozhikode, Thrissur, Malappuram, Kannur, Palakkad, and Kottayam—as well as Gulf NRI communities in Dubai, Abu Dhabi, Doha, Muscat, and Riyadh.
        </p>
        <ul style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <li><strong>Instant Entry:</strong> Pick an alias and join live discussions right away without waiting for approval emails.</li>
          <li><strong>Voice Notes &amp; Media:</strong> Share short browser-recorded voice clips, compressed photos, and Malayalam cinema GIFs right inside the group stream.</li>
          <li><strong>Seamless Move to Private Chat:</strong> Tap any participant&apos;s handle in public chat to send a direct 1-on-1 private chat invite.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Community Safety & Automated Anti-Spam">
        <p>
          Automated spam filtering automatically blocks external link/phone spam and rapid-fire message flooding so group conversations stay clean and readable. Please review our <a href="/aup/" style={{ color: 'var(--primary)' }}>Acceptable Use Policy</a> before joining.
        </p>
      </GuideSection>

      <GuideFooter />
    </main>
  );
};

// Pillar 3: Private 1-on-1 Anonymous Stranger Chat Guide
export const StrangersMalluChatPage = () => {
  useMeta(
    'Mallu Stranger Chat — Encrypted 1-on-1 Peer-to-Peer Messaging | MalluChat',
    'Connect 1-on-1 with Malayalam speakers using invite requests or 6-character room codes. Private chats run peer-to-peer over WebRTC DataChannels.',
    '/mallu-stranger-chat/'
  );

  return (
    <main style={containerStyle} className="glass">
      <PageHeader title="1-on-1 Anonymous Malayalam Stranger Chat" />
      <CallToActionBanner />

      <GuideSection title="How Private 1-on-1 Chat Works">
        <p style={{ marginBottom: '0.75rem' }}>
          When you switch from the public lobby to <strong>Private Space</strong> on <a href="/" style={{ color: 'var(--primary)' }}>MalluChat</a>, messages route over direct peer-to-peer WebRTC DataChannels with automatic reconnect resilience and delivery/read status indicators.
        </p>
        <ol style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
          <li><strong>Option A — Public Lobby Invite:</strong> Tap a user&apos;s name in World Chat to send a private request; the chat only opens when they click Accept.</li>
          <li><strong>Option B — 6-Character Room Code:</strong> Share your temporary 6-character Private Space code with a friend so they can connect straight to you.</li>
          <li><strong>Clean Exit Controls:</strong> Leave any private room in one tap, automatically notifying your peer and ending the P2P session.</li>
        </ol>
      </GuideSection>

      <GuideSection title="Privacy & Zero Central Storage">
        <p>
          Private peer-to-peer chat histories are not permanently stored on centralized application databases and automatically prune from local browser storage after 24 hours. See our <a href="/privacy/" style={{ color: 'var(--primary)' }}>Privacy Policy</a> for technical details.
        </p>
      </GuideSection>

      <GuideFooter />
    </main>
  );
};

// Pillar 4: WebRTC Video Calling & Voice Messaging Guide
export const MalluVideoCallPage = () => {
  useMeta(
    'Mallu Video Call — Peer-to-Peer Malayalam Voice & Video Calling Guide | MalluChat',
    'Learn how WebRTC voice notes and 1-on-1 video calls work on MalluChat directly inside Chrome, Safari, and Firefox without third-party plugins.',
    '/mallu-video-call/'
  );

  return (
    <main style={containerStyle} className="glass">
      <PageHeader title="Peer-to-Peer Malayalam Voice & Video Calling" />
      <CallToActionBanner />

      <GuideSection title="Browser-Native WebRTC Calls & Voice Notes">
        <p style={{ marginBottom: '0.75rem' }}>
          MalluChat uses native WebRTC media streams alongside TURN/STUN relay fallback so 1-on-1 voice and video calls work directly inside modern desktop and mobile browsers without installing heavy desktop plugins.
        </p>
        <ul style={{ marginLeft: '1.5rem', display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
          <li><strong>Direct 1-on-1 Calling Inside Private Chat:</strong> Once connected in Private Space, tap the phone or video icon to place a real-time call with mute, camera flip, and camera toggle controls.</li>
          <li><strong>Browser Voice Messages:</strong> Record crisp audio notes right from the microphone button with progress scrubbing and cross-browser playback.</li>
          <li><strong>Optional Nearby Match Upgrades:</strong> Public text, media sharing, and 1-on-1 private chat/calling remain open, with optional premium filter upgrades covered under <a href="/payment-help/" style={{ color: 'var(--primary)' }}>Payment Help</a>.</li>
        </ul>
      </GuideSection>

      <GuideSection title="Troubleshooting Camera & Microphone Permissions">
        <p>
          Always open <code>https://malluchat.live/</code> over HTTPS and tap <strong>Allow</strong> when your browser prompts for microphone or camera access. If an older connection stalls on mobile networks, toggling Wi-Fi or switching to mobile data lets ICE renegotiation restore your call smoothly.
        </p>
      </GuideSection>

      <GuideFooter />
    </main>
  );
};
