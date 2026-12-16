import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Gift, Sparkles, Star, Truck } from 'lucide-react';
import { toast } from 'sonner';
import { getLoyaltyHistory, redeemLoyaltyReward } from '@/src/api/authApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { SeoHead } from '@/src/components/SeoHead';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { STORE_CONFIG } from '@/src/config/store';
import { useAuth } from '@/src/context/AuthContext';
import { useLocale } from '@/src/context/LocaleContext';
import { cn } from '@/src/lib/utils';
import { LoyaltyEntry } from '@/src/types';

export function LoyaltyPage() {
  const { user, updateUser } = useAuth();
  const { formatMoney } = useLocale();
  const [history, setHistory] = useState<LoyaltyEntry[]>([]);
  const [points, setPoints] = useState(user?.loyaltyPoints ?? 566);
  const [redeemedCode, setRedeemedCode] = useState<string | null>(null);
  const [redeeming, setRedeeming] = useState(false);

  useEffect(() => {
    getLoyaltyHistory().then(setHistory);
  }, []);

  useEffect(() => {
    if (typeof user?.loyaltyPoints === 'number') {
      setPoints(user.loyaltyPoints);
    }
  }, [user?.loyaltyPoints]);

  const tiers = STORE_CONFIG.loyalty.tiers;
  const currentTier =
    points >= tiers[2].minPoints
      ? tiers[2]
      : points >= tiers[1].minPoints
        ? tiers[1]
        : tiers[0];
  const nextTier =
    currentTier.id === 'bronze' ? tiers[1] : currentTier.id === 'silver' ? tiers[2] : null;
  const progressPct = nextTier
    ? Math.min(100, Math.round((points / nextTier.minPoints) * 100))
    : 100;

  const handleRedeem = async () => {
    setRedeeming(true);
    try {
      const res = await redeemLoyaltyReward();
      setPoints(res.pointsRemaining);
      setHistory(res.history);
      setRedeemedCode(res.couponCode);
      if (user) {
        await updateUser({ ...user, loyaltyPoints: res.pointsRemaining });
      }
      toast.success(`Redeemed ${STORE_CONFIG.loyalty.redeemUnitPoints} pts for ${res.couponCode}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to redeem points right now.');
    } finally {
      setRedeeming(false);
    }
  };

  return (
    <div className="container-lumora py-8 sm:py-12 space-y-10">
      <SeoHead
        title="Lumora Circle Loyalty Rewards"
        description="Earn points on every order and verified review, unlock Gold priority shipping, and redeem reward credit."
        canonicalPath="/loyalty"
      />
      <Breadcrumbs items={[{ label: 'Loyalty Program' }]} />

      {/* Hero Summary Card */}
      <section className="rounded-[24px] bg-forest text-white p-5 sm:p-10 grid lg:grid-cols-12 gap-6 items-center shadow-card">
        <div className="lg:col-span-7 space-y-3">
          <p className="eyebrow text-blush inline-flex items-center gap-1.5">
            <Award className="h-3.5 w-3.5" />
            <span>{STORE_CONFIG.brandName} Circle Rewards</span>
          </p>
          <h1 className="font-display text-3xl sm:text-5xl font-medium leading-tight text-white">
            {currentTier.name} Tier · {points.toLocaleString()} Points
          </h1>
          <p className="text-sm text-white/80 max-w-xl">
            {nextTier
              ? `Earn ${nextTier.minPoints - points} more points to unlock ${nextTier.name} status (${nextTier.perk}).`
              : `You have reached our highest ${currentTier.name} tier with ${currentTier.perk}.`}
          </p>
          <div className="max-w-md pt-2 space-y-1.5">
            <div className="flex justify-between text-xs text-white/80 tabular-nums">
              <span>{currentTier.name}</span>
              <span>{nextTier ? `${points} / ${nextTier.minPoints} pts` : 'Top tier unlocked'}</span>
            </div>
            <div className="h-2 rounded-full bg-white/20 overflow-hidden">
              <div
                className="h-full bg-blush transition-all duration-300"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 rounded-[24px] bg-surface text-ink p-4 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase tracking-wider text-muted-text">
              Redeem Credit
            </span>
            <span className="text-xs font-semibold text-forest tabular-nums">
              {STORE_CONFIG.loyalty.redeemUnitPoints} pts ={' '}
              {formatMoney(STORE_CONFIG.loyalty.redeemUnitCredit)}
            </span>
          </div>
          <p className="text-sm text-muted-text">
            Convert {STORE_CONFIG.loyalty.redeemUnitPoints} Circle points into an instant{' '}
            {formatMoney(STORE_CONFIG.loyalty.redeemUnitCredit)} checkout reward code.
          </p>
          <Button
            type="button"
            onClick={handleRedeem}
            disabled={redeeming || points < STORE_CONFIG.loyalty.redeemUnitPoints}
            className="w-full min-h-[44px]"
          >
            {redeeming
              ? 'Generating Reward...'
              : points < STORE_CONFIG.loyalty.redeemUnitPoints
                ? `Need ${STORE_CONFIG.loyalty.redeemUnitPoints - points} more points`
                : `Redeem ${STORE_CONFIG.loyalty.redeemUnitPoints} pts (${formatMoney(
                    STORE_CONFIG.loyalty.redeemUnitCredit
                  )} off)`}
          </Button>
          {redeemedCode && (
            <div className="rounded-[14px] bg-cream border border-line px-3 py-1.5 sm:py-3 text-xs flex flex-wrap items-center justify-between gap-2">
              <span>
                Active code: <strong className="text-forest">{redeemedCode}</strong>
              </span>
              <Link to="/cart" className="min-h-[44px] sm:min-h-0 inline-flex items-center font-semibold text-forest underline">
                Apply in bag
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Earn Rules */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
          How to Earn &amp; Redeem
        </h2>
        <div className="grid sm:grid-cols-3 gap-4">
          {[
            {
              icon: Sparkles,
              title: `${STORE_CONFIG.loyalty.pointsPerDollar} Points per $1 Spent`,
              desc: 'Earned automatically on every completed apparel, leather, beauty, and home order.',
            },
            {
              icon: Star,
              title: `+${STORE_CONFIG.loyalty.reviewBonus} Bonus Points`,
              desc: 'Share an honest fit or quality review on a verified purchase.',
            },
            {
              icon: Gift,
              title: `+${STORE_CONFIG.loyalty.signupBonus} Welcome Points`,
              desc: 'Credited immediately when you register and verify your email address.',
            },
          ].map((rule) => {
            const Icon = rule.icon;
            return (
              <div
                key={rule.title}
                className="rounded-[24px] border border-line bg-surface p-6 space-y-2 shadow-card"
              >
                <div className="w-10 h-10 rounded-full bg-cream text-forest flex items-center justify-center">
                  <Icon className="h-4 w-4" />
                </div>
                <h3 className="font-sans text-base font-semibold text-ink">{rule.title}</h3>
                <p className="text-xs text-muted-text leading-relaxed">{rule.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Membership Tiers */}
      <section className="space-y-4">
        <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
          Membership Tiers
        </h2>
        <div className="grid md:grid-cols-3 gap-4">
          {tiers.map((tier) => {
            const isCurrent = tier.id === currentTier.id;
            return (
              <div
                key={tier.id}
                className={cn(
                  'rounded-[24px] border p-6 space-y-3 bg-surface shadow-card',
                  isCurrent ? 'border-forest ring-1 ring-forest' : 'border-line'
                )}
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-2xl font-medium text-ink">
                    {tier.name}
                  </h3>
                  {isCurrent && <Badge variant="primary">Current</Badge>}
                </div>
                <p className="text-xs font-semibold text-forest tabular-nums">
                  {tier.minPoints === 0 ? '0 – 499 pts' : `${tier.minPoints.toLocaleString()}+ pts`}
                </p>
                <p className="text-xs text-muted-text flex items-start gap-2">
                  <CheckCircle2 className="h-4 w-4 text-forest shrink-0 mt-0.5" />
                  <span>{tier.perk}</span>
                </p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Points History */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-2xl sm:text-3xl font-medium text-ink">
            Points History
          </h2>
          <Link to="/referrals" className="min-h-[44px] lg:min-h-0 inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline">
            <Truck className="h-3.5 w-3.5 shrink-0" />
            <span>Refer a friend for {formatMoney(STORE_CONFIG.referral.getAmount)} credit</span>
          </Link>
        </div>
        <div className="rounded-[24px] border border-line bg-surface overflow-hidden divide-y divide-line shadow-card">
          {history.map((entry) => (
            <div key={entry.id} className="px-5 py-4 flex items-center justify-between gap-4 text-sm">
              <div>
                <p className="font-medium text-ink">{entry.description}</p>
                <p className="text-xs text-muted-text tabular-nums">{entry.date}</p>
              </div>
              <span
                className={cn(
                  'font-semibold tabular-nums',
                  entry.points >= 0 ? 'text-forest' : 'text-error'
                )}
              >
                {entry.points >= 0 ? `+${entry.points}` : entry.points} pts
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
