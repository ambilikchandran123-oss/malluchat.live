// Kept small because this is the only part of the guide catalog the chat app needs.
export const home = {
  heading: 'Mallu Chat',
  subheading: 'Free Malayalam chat',
  intro: 'Join World Chat with a nickname. Write in Malayalam, Manglish or English. No account or phone number needed.',
  notice: 'This room is public. Adults only (18+).',
}

export const guides = {
  'mallu-chat-online': 'Getting started',
  'mallu-chat-rooms': 'World Chat & voice notes',
  'kerala-chat': 'Kerala conversations',
  'manglish-chat': 'Manglish phrasebook',
  'mallu-stranger-chat': 'Private chat & room codes',
  'mallu-video-call': 'Voice & video calls',
  'ml/mallu-chat-online': 'മലയാളം ചാറ്റ്',
  'ml/mallu-video-call': 'വീഡിയോ കോൾ',
}

export const support = {
  terms: 'Terms of Service',
  privacy: 'Privacy Policy',
  aup: 'Community Rules',
  disclaimer: 'Disclaimer',
  'payment-help': 'Payment Help',
}

export type Guide = keyof typeof guides
export type Page = Guide | keyof typeof support
export const labels = { ...guides, ...support }
export const pageLanguage = (slug: string) => slug.startsWith('ml/') ? 'ml' : 'en'

// Every translation links back to the English guide. Both versions are self-canonical.
export function translations(slug: string) {
  const en = slug.replace(/^ml\//, '')
  const ml = 'ml/' + en
  return Object.hasOwn(guides, ml) ? { en, ml } : null
}
