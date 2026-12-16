import { useEffect, useState } from 'react';
import { Check, Copy, Mail, Tag } from 'lucide-react';
import { toast } from 'sonner';
import { subscribeNewsletter } from '@/src/api/productsApi';
import { COOKIE_CONSENT_KEY, CookiePreferences } from '@/src/components/CookieBanner';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { STORE_CONFIG } from '@/src/config/store';
import { useLocale } from '@/src/context/LocaleContext';

const EXIT_MODAL_SHOWN_KEY = 'lumora_exit_modal_shown_v1';

export function ExitIntentModal() {
  const { formatMoney } = useLocale();
  const [open, setOpen] = useState(false);
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [welcomeCode, setWelcomeCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    try {
      if (localStorage.getItem(EXIT_MODAL_SHOWN_KEY)) return;
      const consentRaw = localStorage.getItem(COOKIE_CONSENT_KEY);
      if (consentRaw) {
        const parsed = JSON.parse(consentRaw) as CookiePreferences;
        // Respect explicit personalization opt-out
        if (!parsed.personalization) return;
      }
    } catch {
      return;
    }

    let triggered = false;
    const handleMouseLeave = (e: MouseEvent) => {
      if (triggered) return;
      if (e.clientY > 12) return;
      // Do not trigger if user has not dismissed or accepted cookies? Respect non-intrusive timing (>4s after load)
      triggered = true;
      try {
        localStorage.setItem(EXIT_MODAL_SHOWN_KEY, new Date().toISOString());
      } catch {
        // ignore
      }
      setOpen(true);
    };

    const timer = window.setTimeout(() => {
      document.addEventListener('mouseleave', handleMouseLeave);
    }, 5000);

    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('mouseleave', handleMouseLeave);
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error('Please enter a valid email address.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await subscribeNewsletter(trimmed);
      setWelcomeCode(res.welcomeCode);
      toast.success(`Welcome code ${res.welcomeCode} unlocked`);
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!welcomeCode) return;
    try {
      await navigator.clipboard.writeText(welcomeCode);
      setCopied(true);
      toast.success(`Code ${welcomeCode} copied`);
    } catch {
      toast.info(`Apply code ${welcomeCode} in your bag`);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent className="sm:max-w-md bg-cream border border-line rounded-[24px] p-5 sm:p-7">
        <DialogHeader className="text-start space-y-2 pe-8">
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 eyebrow text-forest">
              <Tag className="h-3.5 w-3.5" />
              <span>First Order Offer</span>
            </span>
          </div>
          <DialogTitle className="type-h2 leading-tight">
            Take 10% off your first {STORE_CONFIG.brandName} order
          </DialogTitle>
          <DialogDescription className="text-xs text-muted-text leading-relaxed">
            Join for restock notes on small-batch linen and leather, plus instant access to code{' '}
            <strong className="text-forest">{STORE_CONFIG.referral.welcomeCouponCode}</strong>. Free tracked shipping over {formatMoney(STORE_CONFIG.freeShippingThreshold)}.
          </DialogDescription>
        </DialogHeader>

        {welcomeCode ? (
          <div className="rounded-[24px] bg-surface border border-line p-5 space-y-3 text-center">
            <p className="text-xs text-muted-text">Apply this code in your shopping bag:</p>
            <div className="flex items-center justify-center gap-2">
              <span className="font-mono text-lg font-bold tracking-widest text-forest bg-cream px-4 py-2 rounded-[14px] border border-line">
                {welcomeCode}
              </span>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleCopyCode}
              >
                {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </Button>
            </div>
            <Button
              type="button"
              onClick={() => setOpen(false)}
              className="w-full"
            >
              Continue shopping
            </Button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-3 pt-1">
            <div className="relative">
              <Mail className="h-4 w-4 text-muted-text absolute start-3.5 top-1/2 -translate-y-1/2" />
              <Input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="ps-10"
              />
            </div>
            <Button
              type="submit"
              loading={submitting}
              className="w-full"
            >
              {submitting ? 'Unlocking code...' : 'Reveal my 10% code'}
            </Button>
            <p className="text-[11px] text-muted-text text-center">
              Shown once per browser. Unsubscribe in one click anytime.
            </p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
