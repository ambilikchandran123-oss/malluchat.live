import React, { useId, useState } from 'react';
import { ExternalLink, Globe, Heart } from 'lucide-react';

const TWINGLE_URL = 'https://twingle.online';

/**
 * In-chat sponsored message card displaying an interactive live preview
 * of twingle.online alongside the "THE BEST MALLU DATING APP" heading and CTA.
 */
export const TwingleChatAdCard: React.FC = () => {
  const headingId = useId();
  const [iframeLoaded, setIframeLoaded] = useState<boolean>(false);

  return (
    <article className="twingle-chat-card" aria-labelledby={headingId}>
      <header className="twingle-chat-card-header">
        <div className="twingle-chat-brand-row">
          <span className="twingle-chat-avatar" aria-hidden="true">
            <Heart size={15} fill="currentColor" aria-hidden="true" />
          </span>
          <span className="twingle-chat-brand-name">Twingle.online</span>
        </div>
        <span className="twingle-chat-sponsored-pill">Sponsored • Ad</span>
      </header>

      <h3 id={headingId} className="twingle-chat-heading">
        THE BEST MALLU DATING APP
      </h3>

      <p className="twingle-chat-desc">
        Verified Kerala profiles, district matching &amp; private chat on twingle.online.
      </p>

      <div className="twingle-chat-preview-wrap">
        <div className="twingle-chat-preview-bar">
          <Globe size={13} aria-hidden="true" />
          <span className="twingle-chat-preview-url">https://twingle.online</span>
          <span className="twingle-chat-preview-tag">Site Preview</span>
        </div>

        <div className="twingle-chat-preview-stage">
          {!iframeLoaded && (
            <div className="twingle-chat-preview-fallback" aria-hidden="true">
              <div className="twingle-chat-preview-logo">💖 Twingle.online</div>
              <span>Loading site preview…</span>
            </div>
          )}
          <iframe
            src={TWINGLE_URL}
            title="Twingle.online — THE BEST MALLU DATING APP live preview"
            className={`twingle-chat-preview-iframe ${iframeLoaded ? 'is-loaded' : ''}`}
            loading="lazy"
            sandbox="allow-scripts allow-same-origin allow-popups allow-forms"
            referrerPolicy="strict-origin-when-cross-origin"
            onLoad={() => setIframeLoaded(true)}
          />
        </div>
      </div>

      <footer className="twingle-chat-card-footer">
        <a
          href={TWINGLE_URL}
          target="_blank"
          rel="noopener noreferrer sponsored nofollow"
          className="twingle-chat-cta"
        >
          <span>Open twingle.online</span>
          <ExternalLink size={15} aria-hidden="true" />
        </a>
      </footer>
    </article>
  );
};
