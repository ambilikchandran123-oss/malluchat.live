import { useEffect, useState } from 'react';
import { Check, Download } from 'lucide-react';

const upiId = 'BHARATPE.8000846077@fbpe';
const plans = [
  { name: '1 Day Pass', duration: '1 day', amount: 60 },
  { name: 'Monthly Pack', duration: '1 month', amount: 100 },
  { name: 'VIP Gold', duration: '3 months', amount: 150 },
];

type Plan = typeof plans[number];

async function createPlanQr({ name, amount }: Plan) {
  const { default: QRCode } = await import('qrcode');
  const note = encodeURIComponent(`MalluChat - ${name} - INR ${amount}`);
  const upi = `upi://pay?pa=${upiId}&pn=MalluChat&tn=${note}&am=${amount}&cu=INR`;
  // Keep the four-module clear margin intact when adding the two captions.
  const qr = await QRCode.toCanvas(upi, { margin: 4, scale: 16 });
  const card = document.createElement('canvas');
  const caption = Math.round(qr.width * 0.125);
  card.width = qr.width;
  card.height = qr.height + 2 * caption;
  const ctx = card.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, card.width, card.height);
  ctx.drawImage(qr, 0, caption);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#be123c';
  ctx.font = `bold ${caption * 0.65}px system-ui, sans-serif`;
  ctx.fillText('MalluChat', card.width / 2, caption * 0.65);
  ctx.fillStyle = '#0f172a';
  ctx.font = `bold ${caption * 0.52}px system-ui, sans-serif`;
  ctx.fillText(`${name} · ₹${amount}`, card.width / 2, card.height - caption * 0.65, card.width * 0.92);
  return card.toDataURL('image/png');
}

function PlanQr({ plan }: { plan: Plan }) {
  const [image, setImage] = useState<string>();
  useEffect(() => {
    let cancelled = false;
    createPlanQr(plan).then(
      data => { if (!cancelled) setImage(data); },
      () => { if (!cancelled) setImage(''); },
    );
    return () => { cancelled = true; };
  }, [plan]);

  if (image === undefined) return <p role="status">Preparing QR code…</p>;
  if (!image) return <p role="alert">Couldn’t create the QR code. Please reload and try again.</p>;

  return (
    <div className="payment-details-panel">
      <img
        src={image}
        alt={`MalluChat ${plan.name} · ₹${plan.amount} UPI QR code`}
        width="264"
        height="330"
        onLoad={event => event.currentTarget.parentElement?.scrollIntoView({ block: 'nearest' })}
      />
      <span className="payment-address">{upiId}</span>
      <a className="payment-download" href={image} download={`malluchat-${plan.name.toLowerCase().replaceAll(' ', '-')}-${plan.amount}.png`}>
        <Download size={17} /> Download QR code
      </a>
    </div>
  );
}

export function PaymentPlans() {
  const [selected, setSelected] = useState<Plan>();
  return (
    <div className="payment-plans">
      <div className="plans-grid" role="group" aria-label="Choose a MalluChat plan">
        {plans.map(plan => (
          <button
            type="button"
            className={`plan-card${selected === plan ? ' active' : ''}`}
            key={plan.name}
            aria-pressed={selected === plan}
            onClick={() => setSelected(plan)}
          >
            <span className="plan-indicator" aria-hidden="true">{selected === plan && <Check size={14} />}</span>
            <span className="plan-card-duration">{plan.name}</span>
            <span className="plan-card-label">{plan.duration}</span>
            <span className="plan-card-price">₹{plan.amount}</span>
          </button>
        ))}
      </div>
      {selected && (
        <>
          <p aria-live="polite">Scan with a UPI app and confirm ₹{selected.amount} for {selected.name}. Payments are <strong>non-refundable</strong>.</p>
          <PlanQr key={selected.name} plan={selected} />
          <p>Save your receipt. Use the Twingle.online link or email option in Payment Help to claim your access.</p>
        </>
      )}
    </div>
  );
}
