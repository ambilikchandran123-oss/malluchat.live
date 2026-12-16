import { StrictMode } from 'react'
import { createRoot, hydrateRoot } from 'react-dom/client'

// Only interactive pages load this entry. Guide and policy pages are complete HTML.
const root = document.getElementById('root')!
if (root.dataset.page === 'payment-help') {
  const { PaymentHelpPage } = await import('./PaymentHelpPage')
  hydrateRoot(root, <StrictMode><main className="page-scroll"><PaymentHelpPage /></main></StrictMode>)
} else {
  const { default: App } = await import('./App')
  createRoot(root).render(<StrictMode><App /></StrictMode>)
}
