import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { X } from 'lucide-react';
import {
  getLiveHomepageConfig,
  getLiveShippingSettings,
  useStoreSync,
} from '@/src/api/sharedStore';
import { useLocale } from '@/src/context/LocaleContext';
import { STORE_CONFIG } from '@/src/config/store';

const STORAGE_KEY = 'lumora_announcement_dismissed_v1';

export function AnnouncementBar() {
  const { formatMoney } = useLocale();
  useStoreSync(['homepage', 'settings']);
  const homepage = getLiveHomepageConfig();
  const shippingCfg = getLiveShippingSettings();
  const freeThreshold = shippingCfg.freeShippingThreshold ?? STORE_CONFIG.freeShippingThreshold;
  const customMessage = homepage?.announcementMessages?.[0];

  const [dismissed, setDismissed] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY) {
        setDismissed(e.newValue === 'true');
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  if (dismissed) return null;

  const handleDismiss = () => {
    setDismissed(true);
    try {
      localStorage.setItem(STORAGE_KEY, 'true');
    } catch {
      // ignore
    }
  };

  return (
    <div className="bg-forest text-white text-xs relative z-50">
      <div className="container-lumora px-12 py-2 text-center flex items-center justify-center gap-2 min-h-[44px]">
        <p className="text-xs leading-snug line-clamp-2 sm:line-clamp-1">
          {customMessage ? (
            <>
              {customMessage} ·{' '}
              <Link to="/collections/deals" className="underline underline-offset-2 hover:text-blush font-medium whitespace-nowrap">
                Spring Sale up to 40% off
              </Link>
            </>
          ) : (
            <>
              Complimentary tracked shipping on orders over {formatMoney(freeThreshold)} ·{' '}
              <Link to="/collections/deals" className="underline underline-offset-2 hover:text-blush font-medium whitespace-nowrap">
                Spring Sale up to 40% off
              </Link>
            </>
          )}
        </p>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss announcement"
          className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-white/80 hover:text-white cursor-pointer"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
}
