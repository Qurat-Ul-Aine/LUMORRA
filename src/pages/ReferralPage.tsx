import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Copy, Gift, Mail, Send, Users } from 'lucide-react';
import { toast } from 'sonner';
import { sendReferralInvite } from '@/src/api/productsApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { SeoHead } from '@/src/components/SeoHead';
import { Badge } from '@/src/components/ui/badge';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { STORE_CONFIG } from '@/src/config/store';
import { useAuth } from '@/src/context/AuthContext';
import { useLocale } from '@/src/context/LocaleContext';

interface SentInvite {
  friendEmail: string;
  referralCode: string;
  sentAt: string;
}

export function ReferralPage() {
  const { user } = useAuth();
  const { formatMoney } = useLocale();
  const referralCode = user?.referralCode || 'LUMORA-GIFT10';
  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/shop?ref=${encodeURIComponent(referralCode)}`
      : `https://lumora.store/shop?ref=${referralCode}`;

  const [friendEmail, setFriendEmail] = useState('');
  const [sending, setSending] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [invites, setInvites] = useState<SentInvite[]>(() => {
    try {
      const raw = localStorage.getItem('lumora_referrals_sent_v1');
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const giveLabel = formatMoney(STORE_CONFIG.referral.giveAmount);
  const getLabel = formatMoney(STORE_CONFIG.referral.getAmount);

  const handleCopy = async (value: string, label: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedCode(true);
      toast.success(`${label} copied`);
      window.setTimeout(() => setCopiedCode(false), 1800);
    } catch {
      toast.info(`Share code: ${value}`);
    }
  };

  const handleInviteSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = friendEmail.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
      toast.error('Please enter a valid email address for your friend.');
      return;
    }
    setSending(true);
    try {
      await sendReferralInvite(trimmed, referralCode);
      const entry: SentInvite = {
        friendEmail: trimmed,
        referralCode,
        sentAt: new Date().toISOString(),
      };
      setInvites((prev) => [entry, ...prev]);
      setFriendEmail('');
      toast.success(`Invitation sent to ${trimmed}`);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-14 space-y-10">
      <SeoHead
        title={`Give ${giveLabel}, Get ${getLabel} — Refer a Friend`}
        description={`Share ${STORE_CONFIG.brandName} with a friend: they get ${giveLabel} off their first order, and you earn ${getLabel} credit.`}
        canonicalPath="/referrals"
      />
      <Breadcrumbs items={[{ label: 'Refer a Friend' }]} />

      {/* Hero Split */}
      <section className="rounded-[24px] bg-forest text-white p-5 sm:p-10 grid md:grid-cols-12 gap-6 sm:gap-8 items-center shadow-card">
        <div className="md:col-span-7 space-y-3">
          <p className="eyebrow inline-flex items-center gap-1.5 text-blush">
            <Gift className="h-3.5 w-3.5" />
            <span>Referral Program</span>
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-medium leading-[1.06] text-white">
            Give {giveLabel}, get {getLabel}.
          </h1>
          <p className="text-sm text-white/80 leading-relaxed max-w-lg">
            Invite someone who appreciates breathable linen, vegetable-tanned leather, and botanical care. They save {giveLabel} on their first purchase (or use welcome code{' '}
            <strong className="text-white">{STORE_CONFIG.referral.welcomeCouponCode}</strong>
            ), and we credit {getLabel} toward your next order once theirs ships.
          </p>
          <div className="pt-2 flex flex-wrap gap-2.5">
            <Button
              type="button"
              variant="blush"
              onClick={() => handleCopy(shareUrl, 'Referral link')}
              className="min-h-[44px]"
            >
              {copiedCode ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              <span>{copiedCode ? 'Copied' : 'Copy personal invite link'}</span>
            </Button>
            <Button
              asChild
              variant="outline"
              className="border-white/40 bg-transparent text-white hover:bg-white/10 hover:text-white min-h-[44px]"
            >
              <Link to="/loyalty">See Lumora Circle Rewards</Link>
            </Button>
          </div>
        </div>

        <div className="md:col-span-5 rounded-[24px] bg-surface text-ink p-4 sm:p-6 space-y-4">
          <div className="space-y-1">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-muted-text">
              Your Referral Code
            </p>
            <div className="flex items-center justify-between gap-2 rounded-[14px] border border-line bg-cream px-4 py-2">
              <span className="font-mono text-sm font-bold text-forest tracking-wider truncate">
                {referralCode}
              </span>
              <button
                type="button"
                onClick={() => handleCopy(referralCode, 'Referral code')}
                className="min-h-[44px] lg:min-h-0 px-2 inline-flex items-center text-xs font-semibold text-forest hover:underline cursor-pointer shrink-0"
              >
                Copy
              </button>
            </div>
          </div>

          <form onSubmit={handleInviteSubmit} className="space-y-2.5">
            <label htmlFor="ref-friend-email" className="text-xs font-semibold text-ink block">
              Send an email invite
            </label>
            <div className="flex flex-col sm:flex-row gap-2">
              <Input
                id="ref-friend-email"
                type="email"
                required
                value={friendEmail}
                onChange={(e) => setFriendEmail(e.target.value)}
                placeholder="friend@example.com"
                className="rounded-full"
              />
              <Button
                type="submit"
                disabled={sending}
                className="shrink-0 min-h-[44px] w-full sm:w-auto"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{sending ? 'Sending...' : 'Send'}</span>
              </Button>
            </div>
          </form>
        </div>
      </section>

      {/* How It Works */}
      <section className="grid sm:grid-cols-3 gap-5">
        {[
          {
            icon: Mail,
            step: '1. Share your link',
            desc: 'Send your personal link or code to friends who have not yet ordered from Lumora.',
          },
          {
            icon: Gift,
            step: `2. They get ${giveLabel} off`,
            desc: `Your friend receives ${giveLabel} off their first order total at checkout with complimentary 30-day returns.`,
          },
          {
            icon: Users,
            step: `3. You earn ${getLabel}`,
            desc: `As soon as their order leaves our warehouse, ${getLabel} credit is added to your Lumora Circle balance.`,
          },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.step} className="rounded-[24px] border border-line bg-surface p-6 space-y-2.5 shadow-card">
              <div className="w-10 h-10 rounded-full bg-cream text-forest flex items-center justify-center">
                <Icon className="h-4 w-4" />
              </div>
              <h2 className="font-sans text-sm font-semibold text-ink">{item.step}</h2>
              <p className="text-xs text-muted-text leading-relaxed">{item.desc}</p>
            </div>
          );
        })}
      </section>

      {/* Invite History */}
      <section className="rounded-[24px] border border-line bg-surface p-6 sm:p-7 space-y-4 shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-2xl font-medium text-ink">Recent Invitations</h2>
            <p className="text-xs text-muted-text mt-0.5">
              Track invitations sent from this browser session.
            </p>
          </div>
          {!user && (
            <Button asChild variant="outline" size="sm">
              <Link to="/auth">Sign in to sync rewards</Link>
            </Button>
          )}
        </div>

        {invites.length === 0 ? (
          <p className="text-xs text-muted-text bg-cream rounded-[14px] p-4">
            No invitations sent yet. Enter a friend&apos;s email above to send your first {giveLabel} invitation.
          </p>
        ) : (
          <div className="divide-y divide-line">
            {invites.map((inv, idx) => (
              <div
                key={`${inv.friendEmail}-${idx}`}
                className="py-3 flex flex-wrap items-center justify-between gap-2 text-xs"
              >
                <div>
                  <p className="font-medium text-ink">{inv.friendEmail}</p>
                  <p className="text-muted-text tabular-nums">
                    Sent {new Date(inv.sentAt).toLocaleDateString()} · Code {inv.referralCode}
                  </p>
                </div>
                <Badge variant="neutral">Pending first order</Badge>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
