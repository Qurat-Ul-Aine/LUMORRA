import { useEffect, useState } from 'react';
import { ArrowUp } from 'lucide-react';
import { useUI } from '@/src/context/UIContext';
import { cn } from '@/src/lib/utils';

export function BackToTop() {
  const { hasStickyBottomBar } = useUI();
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > 460);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  if (!visible) return null;

  return (
    <button
      type="button"
      onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
      aria-label="Back to top"
      className={cn(
        'no-print fixed end-3 sm:end-4 md:end-6 md:bottom-20 z-30 min-w-[44px] min-h-[44px] rounded-full bg-surface/95 border border-line text-forest shadow-card hover-lift hover:bg-forest hover:text-white transition-all flex items-center justify-center cursor-pointer',
        hasStickyBottomBar ? 'bottom-[192px]' : 'bottom-[128px]'
      )}
    >
      <ArrowUp className="h-4 w-4" />
    </button>
  );
}
