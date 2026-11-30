import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Heart, X } from 'lucide-react';

interface TwingleSponsorAdProps {
  isVisible: boolean;
  onDismiss: () => void;
}

const TWINGLE_URL = 'https://twingle.online';
const TWINGLE_POPOVER_ID = 'twingle-sponsored-toast';

let cachedSupportsDisplayTransition: boolean | undefined;

function canTransitionDisplay(): boolean {
  if (cachedSupportsDisplayTransition !== undefined) return cachedSupportsDisplayTransition;
  if (
    typeof window === 'undefined' ||
    !window.CSS?.supports?.('transition-behavior', 'allow-discrete') ||
    !document.body
  ) {
    return false;
  }

  const probe = document.createElement('div');
  probe.style.cssText = 'transition: display 1s allow-discrete !important; display: block;';
  document.body.appendChild(probe);
  getComputedStyle(probe).getPropertyValue('display');
  probe.style.display = 'none';
  cachedSupportsDisplayTransition = getComputedStyle(probe).display === 'block';
  probe.remove();
  return cachedSupportsDisplayTransition;
}

function supportsTopLayerExit(): boolean {
  return (
    typeof window !== 'undefined' &&
    Boolean(window.CSS?.supports?.('overlay', 'auto')) &&
    canTransitionDisplay()
  );
}

function hasNativePopoverSupport(): boolean {
  return (
    typeof HTMLElement !== 'undefined' &&
    Object.hasOwn(HTMLElement.prototype, 'popover') &&
    typeof HTMLElement.prototype.showPopover === 'function'
  );
}

/**
 * Displays a non-blocking, chat-message-styled sponsored notification for Twingle.online
 * using the native Popover API (`popover="manual"`) with accessible fallback support.
 */
export const TwingleSponsorAd: React.FC<TwingleSponsorAdProps> = ({ isVisible, onDismiss }) => {
  const toastRef = useRef<HTMLDivElement>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);
  const isClosingRef = useRef<boolean>(false);
  const programmaticHideRef = useRef<boolean>(false);
  const hasAnnouncedRef = useRef<boolean>(false);
  const [liveAnnouncement, setLiveAnnouncement] = useState<string>('');
  const [nativePopoverSupported] = useState<boolean>(() => hasNativePopoverSupport());

  const restoreFocusIfNeeded = useCallback(() => {
    const toastEl = toastRef.current;
    const activeEl = document.activeElement;
    if (toastEl && activeEl && toastEl.contains(activeEl)) {
      const target = previousFocusRef.current;
      if (target && target.isConnected && typeof target.focus === 'function') {
        target.focus();
      }
    }
    previousFocusRef.current = null;
  }, []);

  const closeTopLayer = useCallback(async () => {
    const el = toastRef.current;
    if (!el || isClosingRef.current) return;

    isClosingRef.current = true;
    restoreFocusIfNeeded();

    if (nativePopoverSupported) {
      if (!supportsTopLayerExit() && el.matches(':popover-open')) {
        el.setAttribute('data-closing', '');
        const animations = el.getAnimations({ subtree: true });
        if (animations.length > 0) {
          await Promise.race([
            Promise.allSettled(animations.map((a) => a.finished)),
            new Promise<void>((resolve) => window.setTimeout(resolve, 450))
          ]);
        }
        el.removeAttribute('data-closing');
      }

      try {
        if (el.matches(':popover-open')) {
          el.hidePopover();
        }
      } catch {
        // Ignore if already closed
      }
    }

    isClosingRef.current = false;
    setLiveAnnouncement('');
    onDismiss();
  }, [nativePopoverSupported, onDismiss, restoreFocusIfNeeded]);

  // Sync native top-layer popover visibility with React state
  useEffect(() => {
    const el = toastRef.current;
    if (!el || !nativePopoverSupported) return;

    if (isVisible) {
      programmaticHideRef.current = false;
      el.removeAttribute('data-closing');
      try {
        if (!el.matches(':popover-open')) {
          el.showPopover();
        }
      } catch {
        // Ignore if element cannot transition into top layer yet
      }
    } else {
      try {
        if (el.matches(':popover-open')) {
          programmaticHideRef.current = true;
          el.hidePopover();
        }
      } catch {
        programmaticHideRef.current = false;
      }
    }
  }, [isVisible, nativePopoverSupported]);

  // Keep React state synced when native popovertargetaction="hide" closes the popover
  useEffect(() => {
    const el = toastRef.current;
    if (!el || !nativePopoverSupported) return;

    const handleToggle = (event: Event) => {
      const toggleEvent = event as Event & { newState?: string };
      if (toggleEvent.newState !== 'closed') return;

      if (programmaticHideRef.current) {
        programmaticHideRef.current = false;
        return;
      }

      if (!isClosingRef.current) {
        restoreFocusIfNeeded();
        setLiveAnnouncement('');
        onDismiss();
      }
    };

    el.addEventListener('toggle', handleToggle);
    return () => el.removeEventListener('toggle', handleToggle);
  }, [nativePopoverSupported, onDismiss, restoreFocusIfNeeded]);

  // Announce sponsored toast via ariaNotify() or polite live region fallback
  useEffect(() => {
    if (!isVisible) {
      hasAnnouncedRef.current = false;
      return;
    }

    if (hasAnnouncedRef.current) return;
    hasAnnouncedRef.current = true;

    const announcement =
      'Sponsored message from Twingle.online: The Best Mallu dating App. Actions available';
    const docWithNotify = document as Document & { ariaNotify?: (text: string) => void };

    if (typeof docWithNotify.ariaNotify === 'function') {
      docWithNotify.ariaNotify(announcement);
      return;
    }

    const timer = window.setTimeout(() => {
      setLiveAnnouncement(announcement);
    }, 60);

    return () => window.clearTimeout(timer);
  }, [isVisible]);

  // Track last focused element outside the toast so focus returns on keyboard dismiss
  useEffect(() => {
    const handleDocumentFocusIn = (event: FocusEvent) => {
      const target = event.target as HTMLElement | null;
      const toastEl = toastRef.current;
      if (target && toastEl && !toastEl.contains(target)) {
        previousFocusRef.current = target;
      }
    };

    document.addEventListener('focusin', handleDocumentFocusIn);
    return () => document.removeEventListener('focusin', handleDocumentFocusIn);
  }, []);

  const handleCloseClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (!nativePopoverSupported || !supportsTopLayerExit()) {
      event.preventDefault();
      void closeTopLayer();
    }
  };

  const popoverProps = nativePopoverSupported
    ? ({ popover: 'manual' } as React.HTMLAttributes<HTMLDivElement>)
    : {};

  const closeTargetProps = nativePopoverSupported
    ? ({
        popoverTarget: TWINGLE_POPOVER_ID,
        popoverTargetAction: 'hide'
      } as React.ButtonHTMLAttributes<HTMLButtonElement>)
    : {};

  const displayedAnnouncement = isVisible ? liveAnnouncement : '';

  return (
    <div role="region" aria-label="Sponsored notifications" className="twingle-toast-region">
      {displayedAnnouncement && <p className="visually-hidden">Screen reader announcements</p>}
      <div aria-live="polite" className="visually-hidden">
        {displayedAnnouncement}
      </div>

      <div
        ref={toastRef}
        id={TWINGLE_POPOVER_ID}
        role="group"
        aria-labelledby="twingle-sponsor-sender"
        aria-describedby="twingle-sponsor-message"
        data-fallback-open={!nativePopoverSupported && isVisible ? 'true' : undefined}
        className="twingle-sponsor-toast"
        {...popoverProps}
      >
        <div className="twingle-sponsor-header">
          <div className="twingle-sponsor-sender-wrap">
            <div className="twingle-sponsor-avatar" aria-hidden="true">
              <Heart size={18} fill="currentColor" aria-hidden="true" />
            </div>
            <div className="twingle-sponsor-meta">
              <div className="twingle-sponsor-title-row">
                <span id="twingle-sponsor-sender" className="twingle-sponsor-brand">
                  Twingle.online
                </span>
                <span className="twingle-sponsor-badge">Sponsored</span>
              </div>
              <span className="twingle-sponsor-subtitle">Ad • Kerala Dating</span>
            </div>
          </div>

          <button
            type="button"
            className="twingle-sponsor-close"
            aria-label="Close sponsored message"
            onClick={handleCloseClick}
            {...closeTargetProps}
          >
            <X size={16} aria-hidden="true" />
          </button>
        </div>

        <div className="twingle-sponsor-bubble">
          <p id="twingle-sponsor-message" className="twingle-sponsor-message">
            The Best Mallu dating App
          </p>

          <div className="twingle-sponsor-actions">
            <a
              href={TWINGLE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="twingle-sponsor-cta"
            >
              <span>Open twingle.online</span>
              <ExternalLink size={15} aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="twingle-sponsor-footer">
          <span>Sponsored message</span>
          <span aria-hidden="true">•</span>
          <span>Just now</span>
        </div>
      </div>
    </div>
  );
};
