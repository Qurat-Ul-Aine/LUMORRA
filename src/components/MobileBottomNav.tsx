import { NavLink } from 'react-router-dom';
import { Compass, Home, Search, ShoppingBag, User } from 'lucide-react';
import { useAuth } from '@/src/context/AuthContext';
import { useCart } from '@/src/context/CartContext';
import { cn } from '@/src/lib/utils';

export function MobileBottomNav() {
  const { itemCount } = useCart();
  const { user } = useAuth();

  const items = [
    { to: '/', label: 'Home', icon: Home, end: true },
    { to: '/shop', label: 'Shop', icon: Compass },
    { to: '/search', label: 'Search', icon: Search },
    { to: '/cart', label: 'Bag', icon: ShoppingBag, badge: itemCount },
    { to: user ? '/account' : '/auth', label: 'Account', icon: User },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-cream/95 backdrop-blur-md border-t border-line min-h-[60px] pb-[env(safe-area-inset-bottom)]"
    >
      <div className="grid grid-cols-5 h-[60px]">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.label}
              to={item.to}
              end={item.end}
              className={({ isActive }) =>
                cn(
                  'relative flex flex-col items-center justify-center min-h-[44px] text-[11px] font-medium tracking-tight transition-colors',
                  isActive ? 'text-forest' : 'text-muted-text'
                )
              }
            >
              <div className="relative">
                <Icon className="h-5 w-5" />
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="absolute -top-1.5 -end-2 min-w-[16px] h-[16px] px-1 rounded-full bg-blush text-ink text-[10px] font-bold flex items-center justify-center tabular-nums">
                    {item.badge}
                  </span>
                )}
              </div>
              <span className="mt-0.5 truncate max-w-[60px]">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
}
