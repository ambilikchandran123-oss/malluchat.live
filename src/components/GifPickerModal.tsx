import React, { useState, useEffect, useRef } from 'react';
import { Search, X, Upload, Link as LinkIcon, Loader2, Film, Image as ImageIcon } from 'lucide-react';
import './GifPickerModal.css';
import { uploadOrCompressImage } from '../utils/image-uploader';

interface GifPickerModalProps {
  isOpen: boolean;
  privateMode: boolean;
  onClose: () => void;
  onSelectGif: (gifUrl: string, title?: string) => void;
}

// Authentic Verified Malayalam Movie & Character GIFs
const CURATED_GIFS: Record<string, { id: string; url: string; title: string; tags?: string[] }[]> = {
  reactions: [
    { id: 'ml-adipoli', url: '/reactions/adipoli.gif', title: 'അടിപൊളി!', tags: ['adipoli', 'malayalam', 'awesome super great'] },
    { id: 'ml-ayyo', url: '/reactions/ayyo.gif', title: 'അയ്യോ!', tags: ['ayyo', 'malayalam', 'oops shock'] },
    { id: 'ml-ishtam', url: '/reactions/ishtam.gif', title: 'ഇഷ്ടം', tags: ['ishtam', 'malayalam', 'love heart'] },
    { id: 'ml-haha', url: '/reactions/haha.gif', title: 'ഹ ഹ ഹ!', tags: ['haha', 'malayalam', 'laugh funny comedy'] },
    { id: 'ml-namaskaram', url: '/reactions/namaskaram.gif', title: 'നമസ്കാരം', tags: ['namaskaram', 'malayalam', 'hello hi'] },
    { id: 'ml-enthaa', url: '/reactions/enthaa.gif', title: 'എന്താ?', tags: ['enthaa', 'malayalam', 'what confused'] },
    { id: 'ml-kidu', url: '/reactions/kidu.gif', title: 'കിടു!', tags: ['kidu', 'malayalam', 'cool nice'] },
    { id: 'ml-sheri', url: '/reactions/sheri.gif', title: 'ശരി', tags: ['sheri', 'malayalam', 'okay ok yes'] },
    { id: 'ml-venda', url: '/reactions/venda.gif', title: 'വേണ്ട', tags: ['venda', 'malayalam', 'no nope'] },
    { id: 'ml-chaya', url: '/reactions/chaya.gif', title: 'ചായ ആയാലോ?', tags: ['chaya', 'malayalam', 'tea break'] },
    { id: 'ml-nanni', url: '/reactions/nanni.gif', title: 'നന്ദി', tags: ['nanni', 'malayalam', 'thanks thank you'] },
    { id: 'ml-poli', url: '/reactions/poli.gif', title: 'പൊളിച്ചു!', tags: ['poli', 'malayalam', 'polichu wow'] },
    { id: 'ml-poda', url: '/reactions/poda.gif', title: 'പോടാ!', tags: ['poda', 'malayalam', 'go away angry'] },
    { id: 'ml-sugham', url: '/reactions/sugham.gif', title: 'സുഖമാണോ?', tags: ['sugham', 'malayalam', 'sukhamano how are you'] },
    { id: 'ml-urakkam', url: '/reactions/urakkam.gif', title: 'ഉറക്കം വരുന്നു', tags: ['urakkam', 'malayalam', 'sleep good night'] },
    { id: 'ml-ummah', url: '/reactions/ummah.gif', title: 'ഉമ്മ!', tags: ['ummah', 'malayalam', 'kiss umma love'] },
  ],
  malayalam: [
    { id: 'm1', url: 'https://media.giphy.com/media/SPxbUDEqoJMFfzIo4o/giphy.gif', title: 'Manavalan Glasses (Salim Kumar)', tags: ['salimkumar', 'manavalan', 'malayalam', 'funny'] },
    { id: 'm2', url: 'https://media.giphy.com/media/Air56nKsn1iAoPm5RZ/giphy.gif', title: 'Mohanlal Salute Mass', tags: ['mohanlal', 'lalettan', 'mass', 'malayalam'] },
    { id: 'm3', url: 'https://media.giphy.com/media/asMVvV4fOXFcfm6OuM/giphy.gif', title: 'Mammootty "Is That So?"', tags: ['mammootty', 'mammookka', 'malayalam', 'reaction'] },
    { id: 'm4', url: 'https://media.giphy.com/media/bpyQShzuDh5lLC70wN/giphy.gif', title: 'Premam Malar Teacher Smile', tags: ['premam', 'saipallavi', 'love', 'malayalam'] },
    { id: 'm5', url: 'https://media.giphy.com/media/3oxRmoWRSnxmiJmBaw/giphy.gif', title: 'Salim Kumar Pulival Kalyanam', tags: ['salimkumar', 'comedy', 'malayalam'] },
    { id: 'm6', url: 'https://media.giphy.com/media/btdKdBz6Pw4Ks/giphy.gif', title: 'Marykkundoru Kunjaadu Comedy', tags: ['dileep', 'salimkumar', 'malayalam'] },
    { id: 'm7', url: 'https://media.giphy.com/media/aVMiF9Tc57zkXfZ7IK/giphy.gif', title: 'Nivin Pauly Premam Swag', tags: ['nivinpauly', 'premam', 'mass', 'malayalam'] },
    { id: 'm8', url: 'https://media.giphy.com/media/duTokUNkqqQAiHnOeM/giphy.gif', title: 'Mammootty Mammookka Reaction', tags: ['mammootty', 'mammookka', 'malayalam'] },
    { id: 'm9', url: 'https://media.giphy.com/media/ebcTSCa5r2VHFK1zPS/giphy.gif', title: 'Mammootty Bheeshma Parvam', tags: ['mammootty', 'bheeshmaparvam', 'mass'] },
    { id: 'm10', url: 'https://media.giphy.com/media/AmyldVlxkmut0XyRqB/giphy.gif', title: 'Mohanlal Smile', tags: ['mohanlal', 'lalettan', 'smile'] }
  ],
  mohanlal: [
    { id: 'lal1', url: 'https://media.giphy.com/media/Air56nKsn1iAoPm5RZ/giphy.gif', title: 'Mohanlal Salute Mass', tags: ['mohanlal', 'salute', 'mass'] },
    { id: 'lal2', url: 'https://media.giphy.com/media/AmyldVlxkmut0XyRqB/giphy.gif', title: 'Mohanlal Charm Smile', tags: ['mohanlal', 'smile', 'lalettan'] },
    { id: 'lal3', url: 'https://media.giphy.com/media/mbcD95pcHZbL1wdIZz/giphy.gif', title: 'Mohanlal Dance Move', tags: ['mohanlal', 'dance'] },
    { id: 'lal4', url: 'https://media.giphy.com/media/mzZlll5ARLZDGCtRoO/giphy.gif', title: 'Mohanlal Crying Meme', tags: ['mohanlal', 'cry', 'funny'] },
    { id: 'lal5', url: 'https://media.giphy.com/media/5eFQJhNd7woE0a6pM3/giphy.gif', title: 'Lalettan Movie Swag', tags: ['mohanlal', 'lalettan'] },
    { id: 'lal6', url: 'https://media.giphy.com/media/FFKlScm1ivGq4JfbWt/giphy.gif', title: 'Harikrishnans Mohanlal & Mammootty', tags: ['mohanlal', 'mammootty'] }
  ],
  mammootty: [
    { id: 'mam1', url: 'https://media.giphy.com/media/asMVvV4fOXFcfm6OuM/giphy.gif', title: 'Mammootty "Is That So?" Reaction', tags: ['mammootty', 'mammookka'] },
    { id: 'mam2', url: 'https://media.giphy.com/media/duTokUNkqqQAiHnOeM/giphy.gif', title: 'Mammootty Mammookka Smile', tags: ['mammootty', 'smile'] },
    { id: 'mam3', url: 'https://media.giphy.com/media/LIpi6bKcFVKfZb5Hxe/giphy.gif', title: 'Mammootty Kasaba Mass', tags: ['mammootty', 'kasaba', 'mass'] },
    { id: 'mam4', url: 'https://media.giphy.com/media/ebcTSCa5r2VHFK1zPS/giphy.gif', title: 'Mammootty Bheeshma Parvam Walk', tags: ['mammootty', 'bheeshmaparvam'] },
    { id: 'mam5', url: 'https://media.giphy.com/media/dHD3QObxk9Hk6mRsDe/giphy.gif', title: 'Mammootty Kasaba Sunglasses', tags: ['mammootty', 'glasses'] },
    { id: 'mam6', url: 'https://media.giphy.com/media/Y6CIo9NccFMzdZlKBo/giphy.gif', title: 'Mammootty Special Expression', tags: ['mammootty', 'special'] }
  ],
  salimkumar: [
    { id: 'sk1', url: 'https://media.giphy.com/media/SPxbUDEqoJMFfzIo4o/giphy.gif', title: 'Manavalan Glasses (Pulival Kalyanam)', tags: ['salimkumar', 'manavalan'] },
    { id: 'sk2', url: 'https://media.giphy.com/media/3oxRmoWRSnxmiJmBaw/giphy.gif', title: 'Salim Kumar Classic Reaction', tags: ['salimkumar', 'reaction'] },
    { id: 'sk3', url: 'https://media.giphy.com/media/MoDHlX4whLqqQ/giphy.gif', title: 'Salim Kumar Comedy Laugh', tags: ['salimkumar', 'laugh'] },
    { id: 'sk4', url: 'https://media.giphy.com/media/W76Qa07KYacj1OxCaW/giphy.gif', title: 'Salim Kumar Crying Reaction', tags: ['salimkumar', 'cry'] },
    { id: 'sk5', url: 'https://media.giphy.com/media/KkLQGyM9vCRuOImxkc/giphy.gif', title: 'Salim Kumar & Dileep Scene', tags: ['salimkumar', 'dileep'] }
  ],
  mallulove: [
    { id: 'ml1', url: 'https://media.giphy.com/media/bpyQShzuDh5lLC70wN/giphy.gif', title: 'Premam Sai Pallavi Malar Smile', tags: ['premam', 'saipallavi', 'love'] },
    { id: 'ml2', url: 'https://media.giphy.com/media/aVMiF9Tc57zkXfZ7IK/giphy.gif', title: 'Premam Nivin Pauly Mass Swag', tags: ['premam', 'nivinpauly'] },
    { id: 'ml3', url: 'https://media.giphy.com/media/AYpTVR2cfJsbZQtgOq/giphy.gif', title: 'Premam College Entry', tags: ['premam', 'college'] },
    { id: 'ml4', url: 'https://media.giphy.com/media/FtwFZ1HIwivnjA48ez/giphy.gif', title: 'Sai Pallavi Cute Blushing', tags: ['saipallavi', 'cute'] },
    { id: 'ml5', url: 'https://media.giphy.com/media/2bc8oSPHnc0aA/giphy.gif', title: 'Premam Classic Romantic Scene', tags: ['premam', 'romance'] },
    { id: 'ml6', url: 'https://media.giphy.com/media/9ALlOPjnRzJzl6E6Yz/giphy.gif', title: 'Pranav Mohanlal Hridayam', tags: ['pranav', 'hridayam'] }
  ],
  trending: [
    { id: 'tr1', url: 'https://media.giphy.com/media/Air56nKsn1iAoPm5RZ/giphy.gif', title: 'Mohanlal Salute Mass' },
    { id: 'tr2', url: 'https://media.giphy.com/media/SPxbUDEqoJMFfzIo4o/giphy.gif', title: 'Salim Kumar Manavalan' },
    { id: 'tr3', url: 'https://media.giphy.com/media/asMVvV4fOXFcfm6OuM/giphy.gif', title: 'Mammootty Reaction' },
    { id: 'tr4', url: 'https://media.giphy.com/media/bpyQShzuDh5lLC70wN/giphy.gif', title: 'Premam Sai Pallavi Smile' },
    { id: 'tr5', url: 'https://media.giphy.com/media/ebcTSCa5r2VHFK1zPS/giphy.gif', title: 'Mammootty Bheeshma Parvam' },
    { id: 'tr6', url: 'https://media.giphy.com/media/aVMiF9Tc57zkXfZ7IK/giphy.gif', title: 'Nivin Pauly Swag' }
  ]
};

const CATEGORIES = [
  { id: 'reactions', label: '💬 മലയാളം' },
  { id: 'malayalam', label: '🌴 Mallu Memes' },
  { id: 'mohanlal', label: '👑 Mohanlal' },
  { id: 'mammootty', label: '🔥 Mammootty' },
  { id: 'salimkumar', label: '😂 Salim Kumar' },
  { id: 'mallulove', label: '😍 Premam & Love' },
  { id: 'trending', label: '🔥 Trending' }
];

export const GifPickerModal: React.FC<GifPickerModalProps> = ({ isOpen, privateMode, onClose, onSelectGif }) => {
  const [activeTab, setActiveTab] = useState<'search' | 'upload'>('search');
  const [selectedCategory, setSelectedCategory] = useState<string>('reactions');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const dialog = useRef<HTMLDialogElement>(null);
  const [customUrl, setCustomUrl] = useState('');
  const [isUploading, setIsUploading] = useState(false);

  useEffect(() => {
    const sheet = dialog.current;
    if (isOpen) sheet?.showModal();
    return () => sheet?.close();
  }, [isOpen]);

  const query = searchQuery.trim().toLowerCase();
  const matches = query ? Object.values(CURATED_GIFS).flat().filter(gif =>
    gif.title.toLowerCase().includes(query) || gif.tags?.some(tag => tag.includes(query) || tag.includes(query.replace(/\s+/g, '')))
  ) : [];
  const gifs = matches.length
    ? Array.from(new Map(matches.map(gif => [gif.id, gif])).values())
    : CURATED_GIFS[selectedCategory];

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const inputEl = e.currentTarget;
    const file = inputEl.files?.[0];
    inputEl.value = '';
    if (!file) return;

    const isValidImage =
      file.type.includes('gif') ||
      file.type.startsWith('image/') ||
      /\.(gif|png|jpe?g|webp|avif|bmp)$/i.test(file.name || '');

    if (!isValidImage) {
      alert('Please select a valid GIF or image file.');
      return;
    }

    setIsUploading(true);
    try {
      const directUrl = await uploadOrCompressImage(file, privateMode);
      onSelectGif(directUrl, file.name);
      onClose();
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Failed to upload GIF file. Please check internet connection or try pasting direct URL.');
    } finally {
      setIsUploading(false);
    }
  };

  const handleCustomUrlSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customUrl.trim()) return;
    onSelectGif(customUrl.trim(), 'Custom GIF');
    setCustomUrl('');
    onClose();
  };

  if (!isOpen) return null;

  return (
    <dialog ref={dialog} className="gif-picker" aria-label="Malayalam GIFs"
      onCancel={onClose} onClick={event => {
        if (event.target === event.currentTarget) onClose();
      }}>
      <div className="gif-sheet">
        <header>
          <Film size={22} />
          <h3>Malayalam GIFs</h3>
          <button aria-label="Close GIF picker" onClick={onClose}><X size={22} /></button>
        </header>
        <div className="gif-tabs">
          <button aria-pressed={activeTab === 'search'} onClick={() => setActiveTab('search')}>
            <Search size={17} /> Browse
          </button>
          <button aria-pressed={activeTab === 'upload'} onClick={() => setActiveTab('upload')}>
            <Upload size={17} /> Upload or link
          </button>
        </div>
        {activeTab === 'search' ? (
          <>
            <div className="gif-field">
              <Search size={19} />
              <input aria-label="Search GIFs" placeholder="Search actors, movies or reactions"
                value={searchQuery} onChange={event => setSearchQuery(event.target.value)} />
              {searchQuery && <button aria-label="Clear search" onClick={() => setSearchQuery('')}><X size={18} /></button>}
            </div>
            <div className="gif-categories">
              {CATEGORIES.map(cat => (
                <button key={cat.id} aria-pressed={!query && selectedCategory === cat.id}
                  onClick={event => {
                    setSelectedCategory(cat.id);
                    setSearchQuery('');
                    event.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                  }}>{cat.label}</button>
              ))}
            </div>
            <div className="gif-grid" key={query || selectedCategory}>
              {query && !matches.length && (
                <p role="status">No matches. Showing {CATEGORIES.find(cat => cat.id === selectedCategory)?.label} instead.</p>
              )}
              {gifs.map(gif => (
                <button className="gif-tile" key={gif.id} aria-label={`Send ${gif.title}`}
                  onClick={() => { onSelectGif(gif.url, gif.title); onClose(); }}>
                  <img src={gif.url} alt="" loading="lazy"
                    onError={event => { event.currentTarget.hidden = true; }} />
                  <span className={gif.id.startsWith('ml-') ? 'reaction-title' : undefined}>{gif.title}</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <div className="gif-upload">
            <section>
              <ImageIcon size={32} />
              <h4>Send from your device</h4>
              <p>Choose a GIF or image to send to this chat.</p>
              <label className="gif-action">
                {isUploading ? <Loader2 size={18} className="spin" /> : <Upload size={18} />}
                {isUploading ? 'Uploading…' : 'Choose file'}
                <input type="file" accept="image/gif,image/*" onChange={handleFileUpload} disabled={isUploading} />
              </label>
            </section>
            <form onSubmit={handleCustomUrlSubmit}>
              <label htmlFor="gif-url">Or paste a direct GIF link</label>
              <div className="gif-field">
                <LinkIcon size={18} />
                <input id="gif-url" type="url" placeholder="https://example.com/image.gif"
                  value={customUrl} onChange={event => setCustomUrl(event.target.value)} />
              </div>
              <button className="gif-action" disabled={!customUrl.trim()}>Send GIF</button>
            </form>
          </div>
        )}
      </div>
    </dialog>
  );
};
