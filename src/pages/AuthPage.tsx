import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  ShieldCheck,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { toast } from 'sonner';
import { getLoginRateLimit } from '@/src/api/authApi';
import { Breadcrumbs } from '@/src/components/Breadcrumbs';
import { FashionImage } from '@/src/components/FashionImage';
import { BotanicalMark } from '@/src/components/Navbar';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/src/components/ui/tabs';
import { STORE_CONFIG } from '@/src/config/store';
import { useAuth } from '@/src/context/AuthContext';
import { useLocale } from '@/src/context/LocaleContext';
import { SITE_IMAGES } from '@/src/data/images';
import { cn } from '@/src/lib/utils';

export function evaluatePasswordStrength(pw: string): {
  score: number;
  label: string;
  colorClass: string;
} {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score += 1;
  if (/\d/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;

  if (!pw) return { score: 0, label: '', colorClass: 'bg-line' };
  if (score <= 1) return { score: 1, label: 'Weak', colorClass: 'bg-error' };
  if (score === 2) return { score: 2, label: 'Fair', colorClass: 'bg-warning' };
  if (score === 3) return { score: 3, label: 'Good', colorClass: 'bg-sage' };
  return { score: 4, label: 'Strong', colorClass: 'bg-forest' };
}

export function AuthPage() {
  const { login, socialLogin, signup, verifyEmail } = useAuth();
  const { formatMoney } = useLocale();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') === 'signup' ? 'signup' : 'login';
  const redirectPath = searchParams.get('redirect') || '/account';
  const prefillEmail = searchParams.get('email') || '';
  const prefillName = searchParams.get('name') || '';

  const [role, setRole] = useState<'buyer' | 'seller'>('buyer');
  const [loginIdentifier, setLoginIdentifier] = useState(prefillEmail);
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPw, setShowLoginPw] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [lockSeconds, setLockSeconds] = useState(() => getLoginRateLimit().lockedSeconds);

  const [signupName, setSignupName] = useState(prefillName);
  const [signupPhone, setSignupPhone] = useState('');
  const [signupEmail, setSignupEmail] = useState(prefillEmail);
  const [signupCity, setSignupCity] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [showSignupPw, setShowSignupPw] = useState(false);

  const [verificationStep, setVerificationStep] = useState(false);
  const [verificationCode, setVerificationCode] = useState('');
  const [verifyError, setVerifyError] = useState<string | null>(null);

  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(signupPassword), [signupPassword]);

  useEffect(() => {
    if (lockSeconds <= 0) return;
    const timer = setInterval(() => {
      const next = getLoginRateLimit().lockedSeconds;
      setLockSeconds(next);
      if (next === 0) setLoginError(null);
    }, 1000);
    return () => clearInterval(timer);
  }, [lockSeconds]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!loginIdentifier.trim()) return;
    setLoginError(null);
    setLoading(true);
    try {
      await login(loginIdentifier, role, { password: loginPassword, rememberMe });
      toast.success(`Signed in to ${STORE_CONFIG.brandName}`);
      navigate(redirectPath);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to sign in. Check your email or phone and try again.';
      setLoginError(msg);
      const rate = getLoginRateLimit();
      if (rate.lockedSeconds > 0) setLockSeconds(rate.lockedSeconds);
    } finally {
      setLoading(false);
    }
  };

  const handleSocialLogin = async (provider: 'google' | 'apple') => {
    setLoading(true);
    setLoginError(null);
    try {
      await socialLogin(provider, role);
      toast.success(
        `Signed in with ${provider === 'google' ? 'Google' : 'Apple'}`
      );
      navigate(redirectPath);
    } catch {
      toast.error('Social sign-in was cancelled. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signupName.trim() || !signupEmail.trim() || signupPassword.length < 6) return;
    setLoading(true);
    try {
      await signup({
        name: signupName.trim(),
        phone: signupPhone.trim() || '+1 (555) 010-2000',
        email: signupEmail.trim(),
        role,
        city: signupCity.trim() || 'New York',
      });
      setVerificationStep(true);
      toast.success('Account created — verify your email to finish setup.');
    } catch {
      toast.error('Could not create your account right now. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setVerifyError(null);
    setLoading(true);
    try {
      await verifyEmail(verificationCode);
      toast.success('Email verified. Welcome to Lumora.');
      navigate(redirectPath);
    } catch (err) {
      setVerifyError(
        err instanceof Error ? err.message : 'Enter the 6-digit code sent to your email.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 sm:py-14">
      <SeoHead title="Sign In or Create Account" canonicalPath="/auth" noindex />
      <Breadcrumbs items={[{ label: 'Account Sign In' }]} />

      <div className="rounded-[24px] border border-line bg-surface overflow-hidden grid lg:grid-cols-12 shadow-card">
        {/* Left Editorial Lifestyle Panel */}
        <div className="hidden lg:flex lg:col-span-5 relative bg-forest text-white p-8 flex-col justify-between overflow-hidden">
          <div className="relative z-10 space-y-3">
            <p className="eyebrow text-blush">
              {STORE_CONFIG.brandName} Circle
            </p>
            <h2 className="font-display text-3xl font-medium leading-tight text-white">
              Live Beautifully.
              <span className="block italic font-normal text-blush-soft">Shop Effortlessly.</span>
            </h2>
            <p className="text-xs text-white/80 leading-relaxed">
              Keep your saved pieces, track international parcels, earn loyalty points, and manage 30-day returns from one place.
            </p>
          </div>

          <div className="relative z-10 my-6 mx-auto w-56 h-56 rounded-full bg-blush-soft p-1.5 overflow-visible">
            <svg
              viewBox="0 0 80 120"
              className="absolute -end-6 -top-4 w-14 h-20 text-sage"
              fill="currentColor"
              aria-hidden="true"
            >
              <path d="M12 110 C28 75, 42 42, 62 12" stroke="currentColor" strokeWidth="2" fill="none" />
              <ellipse cx="48" cy="24" rx="13" ry="5" transform="rotate(-35 48 24)" />
              <ellipse cx="38" cy="48" rx="14" ry="5" transform="rotate(-30 38 48)" />
              <ellipse cx="28" cy="74" rx="13" ry="5" transform="rotate(-25 28 74)" />
            </svg>
            <div className="w-full h-full rounded-full overflow-hidden">
              <FashionImage src={SITE_IMAGES.authBanner.url} alt={SITE_IMAGES.authBanner.alt} focalPoint="center top" width={400} height={400} />
            </div>
          </div>

          <p className="relative z-10 text-[11px] text-white/80">
            Complimentary tracked shipping on orders over {formatMoney(STORE_CONFIG.freeShippingThreshold)}.
          </p>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-7 p-5 sm:p-10 space-y-6">
          {verificationStep ? (
            <div className="space-y-6 py-4">
              <div className="text-center space-y-2">
                <div className="w-12 h-12 rounded-full bg-forest-soft text-forest flex items-center justify-center mx-auto">
                  <Mail className="h-6 w-6" />
                </div>
                <h1 className="font-display text-3xl font-medium text-ink">
                  Verify Your Email
                </h1>
                <p className="text-xs text-muted-text max-w-sm mx-auto">
                  We sent a 6-digit confirmation code to{' '}
                  <strong className="text-ink">{signupEmail}</strong>. Enter it below to unlock loyalty rewards.
                </p>
              </div>

              <form onSubmit={handleVerifyEmail} className="space-y-4 max-w-sm mx-auto">
                <div className="space-y-1.5">
                  <label htmlFor="verify-code" className="text-xs font-semibold text-ink">
                    Verification Code
                  </label>
                  <Input
                    id="verify-code"
                    inputMode="numeric"
                    maxLength={6}
                    value={verificationCode}
                    onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, ''))}
                    placeholder="482910"
                    className="text-center tracking-[0.35em] font-semibold tabular-nums"
                    required
                  />
                  {verifyError && (
                    <p role="alert" className="text-xs text-error font-medium">
                      {verifyError}
                    </p>
                  )}
                  <p className="text-[11px] text-muted-text">
                    Demo code: <span className="font-semibold text-forest">482910</span>
                  </p>
                </div>

                <Button
                  type="submit"
                  size="lg"
                  disabled={loading}
                  className="w-full min-h-[48px]"
                >
                  <CheckCircle2 className="h-4 w-4" />
                  <span>{loading ? 'Verifying...' : 'Verify & Continue'}</span>
                </Button>

                <div className="flex items-center justify-between text-xs pt-1">
                  <button
                    type="button"
                    onClick={() => toast.success(`New verification code sent to ${signupEmail}`)}
                    className="min-h-[44px] lg:min-h-0 px-1 inline-flex items-center text-forest font-medium hover:underline cursor-pointer"
                  >
                    Resend code
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate(redirectPath)}
                    className="min-h-[44px] lg:min-h-0 px-1 inline-flex items-center text-muted-text hover:underline cursor-pointer"
                  >
                    Verify later
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <>
              <div className="text-center space-y-2">
                <BotanicalMark className="w-7 h-7 mx-auto" />
                <h1 className="font-display text-3xl font-medium text-ink">
                  Sign in to {STORE_CONFIG.brandName}
                </h1>
                <p className="text-xs text-muted-text">
                  Use your email, phone number, or single sign-on to access your account
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setRole('buyer')}
                  className={cn(
                    'p-3.5 rounded-[24px] border text-start transition-all duration-200 ease-lumora cursor-pointer',
                    role === 'buyer'
                      ? 'border-forest bg-cream ring-1 ring-forest'
                      : 'border-line bg-surface hover:border-forest/40'
                  )}
                >
                  <ShoppingBag className="h-4 w-4 text-forest mb-1.5" />
                  <p className="text-sm font-semibold text-ink">Shopper</p>
                  <p className="text-[11px] text-muted-text mt-0.5">Track orders &amp; rewards</p>
                </button>

                <button
                  type="button"
                  onClick={() => setRole('seller')}
                  className={cn(
                    'p-3.5 rounded-[24px] border text-start transition-all duration-200 ease-lumora cursor-pointer',
                    role === 'seller'
                      ? 'border-forest bg-cream ring-1 ring-forest'
                      : 'border-line bg-surface hover:border-forest/40'
                  )}
                >
                  <Store className="h-4 w-4 text-forest mb-1.5" />
                  <p className="text-sm font-semibold text-ink">Brand Partner</p>
                  <p className="text-[11px] text-muted-text mt-0.5">Partner studio portal</p>
                </button>
              </div>

              {/* Social Sign-In Buttons */}
              <div className="grid sm:grid-cols-2 gap-2.5">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSocialLogin('google')}
                  disabled={loading}
                  className="min-h-[44px] text-xs font-semibold"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.4h6.5c-.3 1.5-1.1 2.7-2.4 3.6v3h3.9c2.3-2.1 3.5-5.2 3.5-8.7z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.2 0 6-1.1 8-2.9l-3.9-3c-1.1.7-2.5 1.2-4.1 1.2-3.1 0-5.8-2.1-6.8-5H1.2v3.1C3.2 21.4 7.3 24 12 24z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.2 14.3c-.2-.7-.4-1.5-.4-2.3s.1-1.6.4-2.3V6.6H1.2C.4 8.2 0 10.1 0 12s.4 3.8 1.2 5.4l4-3.1z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4C17.9 1.2 15.2 0 12 0 7.3 0 3.2 2.6 1.2 6.6l4 3.1c1-2.9 3.7-4.9 6.8-4.9z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => handleSocialLogin('apple')}
                  disabled={loading}
                  className="min-h-[44px] text-xs font-semibold"
                >
                  <svg viewBox="0 0 24 24" className="h-4 w-4 fill-current" aria-hidden="true">
                    <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
                  </svg>
                  <span>Continue with Apple</span>
                </Button>
              </div>

              <div className="relative flex items-center justify-center">
                <span className="border-t border-line w-full" />
                <span className="bg-surface px-3 text-[11px] uppercase tracking-wider text-muted-text shrink-0">
                  or with email
                </span>
                <span className="border-t border-line w-full" />
              </div>

              <Tabs defaultValue={initialTab}>
                <TabsList className="w-full grid grid-cols-2">
                  <TabsTrigger value="login">Sign In</TabsTrigger>
                  <TabsTrigger value="signup">Create Account</TabsTrigger>
                </TabsList>

                <TabsContent value="login">
                  <form onSubmit={handleLogin} className="space-y-4 pt-2">
                    {loginError && (
                      <div
                        role="alert"
                        className="rounded-[14px] border border-error-border bg-error-soft p-3 text-xs text-error flex items-start gap-2"
                      >
                        <AlertCircle className="h-4 w-4 text-error shrink-0 mt-0.5" />
                        <span>
                          {loginError}
                          {lockSeconds > 0 ? ` (${lockSeconds}s remaining)` : ''}
                        </span>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label htmlFor="login-identifier" className="text-xs font-semibold text-ink">
                        Email or Phone
                      </label>
                      <Input
                        id="login-identifier"
                        autoComplete="username"
                        value={loginIdentifier}
                        onChange={(e) => setLoginIdentifier(e.target.value)}
                        placeholder="you@example.com"
                        required
                      />
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <label htmlFor="login-password" className="text-xs font-semibold text-ink">
                          Password
                        </label>
                        <Link
                          to="/forgot-password"
                          className="min-h-[44px] lg:min-h-0 inline-flex items-center text-xs font-medium text-forest hover:underline"
                        >
                          Forgot password?
                        </Link>
                      </div>
                      <div className="relative">
                        <Input
                          id="login-password"
                          type={showLoginPw ? 'text' : 'password'}
                          autoComplete="current-password"
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Enter password (min 6 characters)"
                          className="pe-12"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPw((v) => !v)}
                          aria-label={showLoginPw ? 'Hide password' : 'Show password'}
                          className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-text hover:text-ink cursor-pointer"
                        >
                          {showLoginPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>
                    </div>

                    <label className="flex items-center gap-2 min-h-[44px] lg:min-h-0 text-xs text-muted-text cursor-pointer">
                      <input
                        type="checkbox"
                        checked={rememberMe}
                        onChange={(e) => setRememberMe(e.target.checked)}
                        className="h-4 w-4 rounded accent-[var(--token-forest)]"
                      />
                      <span>Remember me on this device</span>
                    </label>

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full min-h-[48px]"
                      disabled={loading || lockSeconds > 0}
                    >
                      {lockSeconds > 0
                        ? `Try again in ${lockSeconds}s`
                        : loading
                          ? 'Signing In...'
                          : 'Sign In'}
                    </Button>
                  </form>
                </TabsContent>

                <TabsContent value="signup">
                  <form onSubmit={handleSignup} className="space-y-4 pt-2">
                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-ink">
                        {role === 'seller' ? 'Studio / Brand Name' : 'Full Name'}
                      </label>
                      <Input
                        autoComplete="name"
                        value={signupName}
                        onChange={(e) => setSignupName(e.target.value)}
                        placeholder={role === 'seller' ? 'e.g. Atelier Sol' : 'e.g. Claire Bennett'}
                        required
                      />
                    </div>

                    <div className="grid sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-ink">Phone</label>
                        <Input
                          type="tel"
                          autoComplete="tel"
                          value={signupPhone}
                          onChange={(e) => setSignupPhone(e.target.value)}
                          placeholder="+1 (415) 555-0194"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-xs font-semibold text-ink">City</label>
                        <Input
                          value={signupCity}
                          onChange={(e) => setSignupCity(e.target.value)}
                          placeholder="New York"
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-semibold text-ink">Email Address</label>
                      <Input
                        type="email"
                        autoComplete="email"
                        value={signupEmail}
                        onChange={(e) => setSignupEmail(e.target.value)}
                        placeholder="you@example.com"
                        required
                      />
                    </div>

                    <div className="space-y-2">
                      <label className="text-xs font-semibold text-ink">Password</label>
                      <div className="relative">
                        <Input
                          type={showSignupPw ? 'text' : 'password'}
                          autoComplete="new-password"
                          value={signupPassword}
                          onChange={(e) => setSignupPassword(e.target.value)}
                          placeholder="At least 8 characters with numbers & capitals"
                          minLength={6}
                          className="pe-12"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowSignupPw((v) => !v)}
                          aria-label={showSignupPw ? 'Hide password' : 'Show password'}
                          className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-text hover:text-ink cursor-pointer"
                        >
                          {showSignupPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                        </button>
                      </div>

                      {signupPassword.length > 0 && (
                        <div className="space-y-1">
                          <div className="grid grid-cols-4 gap-1.5">
                            {[1, 2, 3, 4].map((stepIdx) => (
                              <span
                                key={stepIdx}
                                className={cn(
                                  'h-1.5 rounded-full transition-colors',
                                  strength.score >= stepIdx ? strength.colorClass : 'bg-surface-subtle'
                                )}
                              />
                            ))}
                          </div>
                          <div className="flex justify-between text-[11px] text-muted-text">
                            <span>Strength: <strong className="text-ink">{strength.label}</strong></span>
                            <span>8+ chars, uppercase &amp; symbol recommended</span>
                          </div>
                        </div>
                      )}
                    </div>

                    <Button
                      type="submit"
                      size="lg"
                      className="w-full min-h-[48px]"
                      disabled={loading}
                    >
                      {loading ? 'Creating Account...' : 'Create Account'}
                    </Button>
                  </form>
                </TabsContent>
              </Tabs>

              <div className="flex items-center justify-center gap-2 text-xs text-muted-text pt-2 border-t border-line">
                <ShieldCheck className="h-4 w-4 text-forest" />
                <span>Encrypted account sign-in · 30-day tracked returns</span>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
