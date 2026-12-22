import { useId, useState } from 'react';
import { ArrowUpRight } from 'lucide-react';

const TWINGLE_URL = 'https://twingle.online';

export function TwingleChatAdCard() {
  const headingId = useId();
  const [loaded, setLoaded] = useState(false);

  return (
    <article className="twingle-chat-card" aria-labelledby={headingId} data-nosnippet="">
      <header>
        <h3 id={headingId}>
          <a href={TWINGLE_URL} target="_blank" rel="noopener noreferrer sponsored nofollow">
            Twingle.online <ArrowUpRight size={17} aria-hidden="true" />
          </a>
        </h3>
        <span>Sponsored</span>
      </header>
      <div className="twingle-chat-preview">
        {!loaded && <span>Loading Twingle.online…</span>}
        <iframe
          title="Twingle.online website preview"
          src={TWINGLE_URL}
          loading="lazy"
          sandbox="allow-scripts allow-same-origin"
          referrerPolicy="no-referrer"
          inert
          onLoad={() => setLoaded(true)}
        />
      </div>
    </article>
  );
}
