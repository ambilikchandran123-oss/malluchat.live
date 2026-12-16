import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import './mobile.css'
import './desktop.css'
import App from './App.tsx'
import { PrivacyPage, TermsPage, AUPPage, DisclaimerPage } from './LegalPages.tsx'
import {
  MalluChatOnlinePage,
  MalluChatRoomsPage,
  StrangersMalluChatPage,
  MalluVideoCallPage,
  KeralaChatPage,
} from './SeoPages.tsx'
import { PaymentHelpPage } from './PaymentHelpPage.tsx'

const rawPath = window.location.pathname;
const normalizedPath = rawPath.replace(/\/+$/, '').toLowerCase() || '/';

let ComponentToRender: React.ComponentType = App;

if (normalizedPath === '/payment-help') {
  ComponentToRender = PaymentHelpPage;
} else if (normalizedPath === '/privacy') {
  ComponentToRender = PrivacyPage;
} else if (normalizedPath === '/terms') {
  ComponentToRender = TermsPage;
} else if (normalizedPath === '/aup') {
  ComponentToRender = AUPPage;
} else if (normalizedPath === '/disclaimer') {
  ComponentToRender = DisclaimerPage;
} else if (
  normalizedPath === '/mallu-chat-online' ||
  normalizedPath === '/mallu-online-chat' ||
  normalizedPath === '/mallu-chating-online' ||
  normalizedPath === '/mallu-chating-website' ||
  normalizedPath === '/mallu-chatting-website' ||
  normalizedPath === '/mallu-chat-website' ||
  normalizedPath === '/malayalam-chatting-website' ||
  normalizedPath === '/malayalam-chat-online' ||
  normalizedPath === '/mallu-chatting-app' ||
  normalizedPath === '/mallu-telegram-chatting' ||
  normalizedPath === '/telegram-alternative-group-chat'
) {
  ComponentToRender = MalluChatOnlinePage;
} else if (
  normalizedPath === '/mallu-chat-rooms' ||
  normalizedPath === '/mallu-chat-room' ||
  normalizedPath === '/mallu-chatroom' ||
  normalizedPath === '/mallu-free-chat-room' ||
  normalizedPath === '/mallu-free-chat-rooms' ||
  normalizedPath === '/mallu-open-chat' ||
  normalizedPath === '/mallu-chat-live' ||
  normalizedPath === '/live-mallu-chat'
) {
  ComponentToRender = MalluChatRoomsPage;
} else if (
  normalizedPath === '/mallu-stranger-chat' ||
  normalizedPath === '/mallu-strangers-chat' ||
  normalizedPath === '/strangers-mallu-chat' ||
  normalizedPath === '/mallu-stranger-chat-website' ||
  normalizedPath === '/mallu-strangers-chatting-website' ||
  normalizedPath === '/chat-with-strangers-in-mallu' ||
  normalizedPath === '/mallu-random-chat' ||
  normalizedPath === '/mallu-random-chatting-website' ||
  normalizedPath === '/mallu-stargres-chat' ||
  normalizedPath === '/mallu-stargers-chat' ||
  normalizedPath === '/mallu-roundam-chat' ||
  normalizedPath === '/mallu-roundam-chatting'
) {
  ComponentToRender = StrangersMalluChatPage;
} else if (normalizedPath === '/kerala-chat') {
  ComponentToRender = KeralaChatPage;
} else if (
  normalizedPath === '/mallu-video-call' ||
  normalizedPath === '/mallu-video-calling' ||
  normalizedPath === '/malayalam-video-call' ||
  normalizedPath === '/mallu-free-video-call' ||
  normalizedPath === '/mallu-random-video-call' ||
  normalizedPath === '/mallu-random-video-calling' ||
  normalizedPath === '/mallu-random-call'
) {
  ComponentToRender = MalluVideoCallPage;
}

const isStandaloneSubpage = ComponentToRender !== App;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {isStandaloneSubpage ? (
      <div className="page-scroll" style={{ padding: '20px', height: '100%', overflowY: 'auto', display: 'flex', flexDirection: 'column', boxSizing: 'border-box' }}>
        <ComponentToRender />
      </div>
    ) : (
      <ComponentToRender />
    )}
  </StrictMode>,
);
