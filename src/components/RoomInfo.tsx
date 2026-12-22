import {
  BookOpen, ChevronRight, CircleHelp, EyeOff, FileText, Globe2, Info, MessagesSquare,
  Languages, Monitor, PhoneCall, Radio, ShieldCheck, ShieldUser, Smartphone, UserPlus, Users, Video, X,
} from 'lucide-react';
import { guides, support, pageLanguage, type Page } from '../site';

const rooms = {
  public: {
    title: 'World Chat',
    description: 'Select a name in the public chat to send a private chat request.',
  },
  random: {
    title: 'Nearby Users',
    description: 'Explore demo profiles and try simulated voice and video calls.',
  },
  private: {
    title: 'Private Space',
    description: 'Share your code or invite link. Only people you accept can join.',
  },
};

const icons = {
  'mallu-chat-online': BookOpen,
  'mallu-chat-rooms': MessagesSquare,
  'mallu-chat-live': Radio,
  'mallu-chatting-app': Smartphone,
  'mallu-anonymous-chat': EyeOff,
  'kerala-chat': Globe2,
  'manglish-chat': Languages,
  'mallu-stranger-chat': Users,
  'mallu-video-call': Video,
  'mallu-free-video-call': PhoneCall,
  'mallu-video-calling-website': Monitor,
  'mallu-strangers-video-calling': UserPlus,
  'ml/mallu-chat-online': Languages,
  'ml/mallu-video-call': Video,
  terms: FileText, privacy: ShieldUser, aup: ShieldCheck, disclaimer: Info, 'payment-help': CircleHelp,
};

const sections = [
  { title: 'Guides & features', links: guides },
  { title: 'Legal & support', links: support },
];

type RoomInfoProps = {
  mode: keyof typeof rooms;
  open: boolean;
  onClose: () => void;
};

export function RoomInfo({ mode, open, onClose }: RoomInfoProps) {
  return (
    <aside id="room-info" className="sidebar-right" aria-label="Room information and guides" hidden={!open}>
      <div className="sidebar-header">
        <h2>Room info</h2>
        <button type="button" className="icon-btn" aria-label="Close room info" onClick={onClose}>
          <X size={19} />
        </button>
      </div>
      <div className="room-overview">
        <div className="room-landscape" aria-hidden="true" />
        <h3>{rooms[mode].title}</h3>
        <p>{rooms[mode].description}</p>
      </div>
      {sections.map(({ title, links }) => (
        <nav key={title} aria-label={title}>
          <h3 className="sidebar-label">{title}</h3>
          {Object.entries(links).map(([slug, label]) => {
            const Icon = icons[slug as Page];
            return (
              <a key={slug} href={`/${slug}/`} lang={pageLanguage(slug)} className="sidebar-guide-link">
                <Icon size={17} aria-hidden="true" />
                {label}
                <ChevronRight size={15} aria-hidden="true" />
              </a>
            );
          })}
        </nav>
      ))}
    </aside>
  );
}
