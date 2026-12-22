import { useState } from 'react';
import { ArrowLeft, ArrowUpRight, KeyRound, Mail, QrCode, ShieldAlert, Upload } from 'lucide-react';
import { MalluLogo } from './MalluLogo';
import { PaymentPlans } from './components/PaymentPlans';

const supportEmail = 'teamtwingle@gmail.com';
const subject = 'MalluChat payment verification';
const body = `Hello MalluChat Support,

Please check my payment for calling tokens and premium VIP access.

Display name:
Plan and amount paid:
Payment date:
UPI transaction reference (UTR):
Issue:

Thank you!`;

export const PaymentHelpPage = () => {
  const [redeemTokenInput, setRedeemTokenInput] = useState('');
  const [tokenSubmittedMsg, setTokenSubmittedMsg] = useState('');
  const [redeemError, setRedeemError] = useState('');

  const handleApplyRedeemToken = () => {
    const token = redeemTokenInput.trim();
    if (!token) {
      setRedeemError(`Please enter the token number received from ${supportEmail}.`);
      return;
    }
    if (token.length < 4) {
      setRedeemError('Check the token code sent to your email.');
      return;
    }
    // Optional admin bypass token for testing
    if (token.toUpperCase() === 'TWINGLEVIP' || token.toUpperCase() === 'ADMIN2026') {
      localStorage.setItem('malluchat_premium', 'true');
      alert('🎉 VIP Master Token verified! Calling access unlocked.');
      window.location.href = '/';
      return;
    }

    localStorage.setItem('malluchat_submitted_token', token);
    setRedeemTokenInput('');
    setTokenSubmittedMsg('Token saved on this device. For verification, contact support using one of the options above.');
  };

  return (
    <div className="payment-support">
      <header className="payment-heading">
        <MalluLogo size={36} glow={false} />
        <div>
          <span>MalluChat</span>
          <h1>Payment Help</h1>
        </div>
        <a href="/"><ArrowLeft size={16} /> Back to chat</a>
      </header>

      <section className="support-panel claim-panel" aria-labelledby="twingle-claim-heading">
        <span className="payment-recommended-badge">Recommended</span>
        <h2 id="twingle-claim-heading">Claim Payment &amp; Unlock Features via Twingle.online</h2>
        <p>Already paid? Upload your payment screenshot on Twingle.online and submit your claim for calling tokens and VIP access.</p>
        <a className="claim-action" href="https://twingle.online" target="_blank" rel="noopener noreferrer">
          <Upload size={18} /> Claim on Twingle.online <ArrowUpRight size={18} />
        </a>
      </section>

      <section className="support-panel policy-panel" aria-labelledby="refund-policy">
        <h2 id="refund-policy"><ShieldAlert size={21} /> Important Notice: Strict No Refund Policy</h2>
        <p><strong>No Payment Refund:</strong> All payments made on MalluChat are strictly <strong>non-refundable</strong> under any circumstances.</p>
        <p><strong>Website Infrastructure &amp; Usage:</strong> Payments collected are used directly to maintain, host, run, and support our website infrastructure and server costs.</p>
        <p><strong>What You Receive:</strong> Your payment exclusively grants you <strong>calling tokens</strong> and <strong>premium VIP account access</strong> privileges on this website.</p>
      </section>

      <section className="support-panel">
        <h2><Mail size={20} /> Email payment support</h2>
        <p>Include your display name, plan, amount, and UPI reference (UTR). Attach your receipt before sending.</p>
        <a className="support-mail" href={`mailto:${supportEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`}>
          {supportEmail} <ArrowUpRight size={17} />
        </a>
      </section>

      <section className="support-panel">
        <h2><KeyRound size={20} /> Redeem a calling token</h2>
        <form onSubmit={event => { event.preventDefault(); handleApplyRedeemToken(); }}>
          <input
            type="text"
            value={redeemTokenInput}
            onChange={event => {
              setRedeemTokenInput(event.target.value);
              setRedeemError('');
              setTokenSubmittedMsg('');
            }}
            aria-label="Calling token from support"
            placeholder="Enter your token code"
            className="input-field"
          />
          <button className="btn btn-primary" type="submit">Submit Token</button>
        </form>
        {redeemError && <p role="alert">{redeemError}</p>}
        {tokenSubmittedMsg && <p role="status">{tokenSubmittedMsg}</p>}
      </section>

      <details className="support-panel">
        <summary><QrCode size={20} /> View plans and payment QR codes</summary>
        <PaymentPlans />
      </details>
    </div>
  );
};
