import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { SlidersHorizontal, X } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from './ui/dialog';
import { Button } from './ui/button';

export const COOKIE_CONSENT_KEY = 'lumora_cookie_consent_v1';

export interface CookiePreferences {
  essential: true;
  analytics: boolean;
  personalization: boolean;
  updatedAt: string;
}

export function openCookiePreferencesModal() {
  window.dispatchEvent(new CustomEvent('lumora:open-cookie-prefs'));
}

export function CookieBanner() {
  const [consent, setConsent] = useState<CookiePreferences | null>(() => {
    try {
      const raw = localStorage.getItem(COOKIE_CONSENT_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [prefsOpen, setPrefsOpen] = useState(false);
  const [analytics, setAnalytics] = useState(consent?.analytics ?? true);
  const [personalization, setPersonalization] = useState(consent?.personalization ?? true);

  useEffect(() => {
    const onOpen = () => setPrefsOpen(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === COOKIE_CONSENT_KEY) {
        try {
          setConsent(e.newValue ? JSON.parse(e.newValue) : null);
        } catch {
          // ignore
        }
      }
    };
    window.addEventListener('lumora:open-cookie-prefs', onOpen);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('lumora:open-cookie-prefs', onOpen);
      window.removeEventListener('storage', onStorage);
    };
  }, []);

  const saveConsent = (nextAnalytics: boolean, nextPersonalization: boolean) => {
    const payload: CookiePreferences = {
      essential: true,
      analytics: nextAnalytics,
      personalization: nextPersonalization,
      updatedAt: new Date().toISOString(),
    };
    setConsent(payload);
    setAnalytics(nextAnalytics);
    setPersonalization(nextPersonalization);
    setPrefsOpen(false);
    try {
      localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(payload));
    } catch {
      // ignore
    }
  };

  return (
    <>
      {!consent && (
        <aside
          aria-label="Cookie notice"
          className="fixed bottom-[72px] md:bottom-5 start-3 end-3 md:start-6 md:end-auto md:max-w-md z-50 rounded-[24px] bg-surface border border-line shadow-floating p-4 sm:p-5 space-y-3"
        >
          <div className="flex items-start justify-between gap-3">
            <h2 className="font-display text-xl font-medium text-ink">
              Privacy &amp; cookie preferences
            </h2>
            <button
              type="button"
              onClick={() => saveConsent(false, false)}
              aria-label="Reject non-essential cookies"
              className="min-w-[44px] min-h-[44px] -m-2 flex items-center justify-center rounded-full text-muted-text hover:text-ink cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <p className="text-xs text-muted-text leading-relaxed prose-measure">
            We use strictly necessary cookies to keep your bag and currency intact, and optional analytics to improve search and sizing guidance.{' '}
            <Link to="/cookies" className="text-forest underline underline-offset-2">
              Read our cookie policy
            </Link>
            .
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <Button size="sm" onClick={() => saveConsent(true, true)}>
              Accept all
            </Button>
            <Button size="sm" variant="secondary" onClick={() => saveConsent(false, false)}>
              Reject non-essential
            </Button>
            <button
              type="button"
              onClick={() => setPrefsOpen(true)}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-forest hover:underline px-2 min-h-[44px] lg:min-h-[36px] cursor-pointer"
            >
              <SlidersHorizontal className="h-3.5 w-3.5" />
              <span>Manage</span>
            </button>
          </div>
        </aside>
      )}

      <Dialog open={prefsOpen} onOpenChange={setPrefsOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle>Cookie preferences</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 text-sm">
            <div className="flex items-start justify-between gap-4 p-3.5 rounded-[14px] bg-cream">
              <div>
                <p className="font-medium text-ink">Strictly necessary</p>
                <p className="text-xs text-muted-text mt-0.5">
                  Required for shopping bag state, currency selection, and checkout security.
                </p>
              </div>
              <span className="text-xs font-semibold text-forest shrink-0">Always active</span>
            </div>

            <label className="flex items-start justify-between gap-4 p-3.5 rounded-[14px] border border-line cursor-pointer">
              <div>
                <p className="font-medium text-ink">Site analytics</p>
                <p className="text-xs text-muted-text mt-0.5">
                  Helps us measure search relevance and page speed without selling personal data.
                </p>
              </div>
              <input
                type="checkbox"
                checked={analytics}
                onChange={(e) => setAnalytics(e.target.checked)}
                className="mt-1 h-4 w-4 accent-forest"
              />
            </label>

            <label className="flex items-start justify-between gap-4 p-3.5 rounded-[14px] border border-line cursor-pointer">
              <div>
                <p className="font-medium text-ink">Remembered preferences</p>
                <p className="text-xs text-muted-text mt-0.5">
                  Keeps recently viewed pieces and preferred fit notes handy between visits.
                </p>
              </div>
              <input
                type="checkbox"
                checked={personalization}
                onChange={(e) => setPersonalization(e.target.checked)}
                className="mt-1 h-4 w-4 accent-forest"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => saveConsent(false, false)}>
              Essential only
            </Button>
            <Button onClick={() => saveConsent(analytics, personalization)}>
              Save preferences
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
