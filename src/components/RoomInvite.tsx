import { useState } from 'react';
import { Check, Copy, Globe2, Link as LinkIcon } from 'lucide-react';
import { inviteLink } from '../utils/invite-links.js';

type Props = {
  code: string;
  onShare: (link: string) => void;
};

export function RoomInvite({ code, onShare }: Props) {
  const [created, setCreated] = useState(false);
  const [copied, setCopied] = useState('');
  const [copyError, setCopyError] = useState(false);
  const link = inviteLink(code);
  const [base, fragment] = link.split('#');

  async function copy(value: string) {
    setCopyError(false);
    setCopied('');
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setCopyError(true);
    }
  }

  return (
    <section className="room-invite" aria-label="Your private chat invitation">
      <div className="invite-code-row">
        <div>
          <span>Your room code</span>
          <strong className="share-link">{code}</strong>
        </div>
        <button type="button" onClick={() => copy(code)}>
          {copied === code ? <Check size={16} /> : <Copy size={16} />}
          {copied === code ? 'Copied' : 'Copy Code'}
        </button>
      </div>
      {created ? (
        <div className="invite-link-row">
          <span className="invite-link-text">{base}<wbr />#{fragment}</span>
          <button type="button" onClick={() => copy(link)}>
            {copied === link ? <Check size={16} /> : <Copy size={16} />}
            {copied === link ? 'Copied' : 'Copy Link'}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setCreated(true)}>
          <LinkIcon size={16} /> Create invite link
        </button>
      )}
      {copyError && <p role="alert">Select the code or link above to copy it manually.</p>}
      <button type="button" className="invite-share" onClick={() => onShare(link)}>
        <Globe2 size={17} /> Share in World Chat
      </button>
      <p>Anyone in World Chat can request to join. You choose whom to accept.</p>
    </section>
  );
}
