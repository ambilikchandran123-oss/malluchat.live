import {
  BookOpen, ChevronRight, CircleHelp, FileText, Globe2, Info, MessagesSquare,
  ShieldCheck, ShieldUser, Users, Video, X,
} from 'lucide-react';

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
    description: 'Share a room code with a friend to chat one-on-one.',
  },
};

const sections = [
  {
    title: 'Guides & features',
    links: [
      { href: '/mallu-chat-online/', label: 'Mallu Chat Online Guide', Icon: BookOpen },
      { href: '/mallu-chat-rooms/', label: 'Kerala Chat Rooms', Icon: MessagesSquare },
      { href: '/kerala-chat/', label: 'Kerala Chat Community', Icon: Globe2 },
      { href: '/mallu-stranger-chat/', label: '1-on-1 Stranger Chat', Icon: Users },
      { href: '/mallu-video-call/', label: 'WebRTC Video Calling', Icon: Video },
    ],
  },
  {
    title: 'Legal & support',
    links: [
      { href: '/terms/', label: 'Terms & Conditions', Icon: FileText },
      { href: '/privacy/', label: 'Privacy Policy', Icon: ShieldUser },
      { href: '/aup/', label: 'Acceptable Use Policy', Icon: ShieldCheck },
      { href: '/disclaimer/', label: 'Disclaimer', Icon: Info },
      { href: '/payment-help/', label: 'Payment Help & Support', Icon: CircleHelp },
    ],
  },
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
          {links.map(({ href, label, Icon }) => (
            <a key={href} href={href} className="sidebar-guide-link">
              <Icon size={17} aria-hidden="true" />
              {label}
              <ChevronRight size={15} aria-hidden="true" />
            </a>
          ))}
        </nav>
      ))}
    </aside>
  );
}
