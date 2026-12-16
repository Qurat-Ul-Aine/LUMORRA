import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Eye, EyeOff, KeyRound, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { requestPasswordReset, resetPasswordWithCode } from '@/src/api/authApi';
import { BotanicalMark } from '@/src/components/Navbar';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';
import { Input } from '@/src/components/ui/input';
import { cn } from '@/src/lib/utils';
import { evaluatePasswordStrength } from './AuthPage';

export function ForgotPasswordPage() {
  const [stage, setStage] = useState<'request' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [demoCode, setDemoCode] = useState('482910');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const strength = useMemo(() => evaluatePasswordStrength(newPassword), [newPassword]);

  const handleRequestCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await requestPasswordReset(email);
      setDemoCode(res.demoCode);
      setStage('reset');
      toast.success('Verification code sent', {
        description: `Check ${email} for your 6-digit password reset code.`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Enter a valid email address.');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      await resetPasswordWithCode({ email, code, newPassword });
      setStage('done');
      toast.success('Password updated. You can now sign in.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reset password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-20">
      <SeoHead title="Reset Password" canonicalPath="/forgot-password" noindex />
      <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-8 space-y-6 text-center shadow-card">
        <BotanicalMark className="w-7 h-7 mx-auto" />

        {stage === 'done' && (
          <div className="space-y-4">
            <div className="w-12 h-12 rounded-full bg-forest-soft text-forest flex items-center justify-center mx-auto">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="font-display text-3xl font-medium text-ink">
              Password Updated
            </h1>
            <p className="text-sm text-muted-text leading-relaxed">
              Your password for <strong className="text-ink">{email}</strong> has been changed and any previous failed-attempt lock was cleared.
            </p>
            <Button asChild className="w-full min-h-[44px]">
              <Link to={`/auth?email=${encodeURIComponent(email)}`}>Sign In Now</Link>
            </Button>
          </div>
        )}

        {stage === 'request' && (
          <>
            <div className="space-y-1.5">
              <h1 className="font-display text-3xl font-medium text-ink">Reset Password</h1>
              <p className="text-xs text-muted-text">
                Enter the email on your account and we&apos;ll send a 6-digit verification code.
              </p>
            </div>

            <form onSubmit={handleRequestCode} className="space-y-4 text-start">
              {error && (
                <p role="alert" className="text-xs font-medium text-error">
                  {error}
                </p>
              )}
              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Email Address</label>
                <div className="relative">
                  <Mail className="h-4 w-4 text-muted-text absolute start-3.5 top-1/2 -translate-y-1/2" />
                  <Input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="ps-10"
                    required
                  />
                </div>
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full min-h-[48px]"
              >
                {loading ? 'Sending Code...' : 'Send Reset Code'}
              </Button>
            </form>

            <Link
              to="/auth"
              className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-0 px-2 text-xs font-medium text-forest hover:underline"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Return to Sign In</span>
            </Link>
          </>
        )}

        {stage === 'reset' && (
          <>
            <div className="space-y-1.5">
              <div className="w-10 h-10 rounded-full bg-cream text-forest flex items-center justify-center mx-auto">
                <KeyRound className="h-5 w-5" />
              </div>
              <h1 className="font-display text-3xl font-medium text-ink">
                Choose a New Password
              </h1>
              <p className="text-xs text-muted-text">
                Enter the 6-digit code sent to <strong className="text-ink">{email}</strong>.
              </p>
            </div>

            <form onSubmit={handleResetPassword} className="space-y-4 text-start">
              {error && (
                <p role="alert" className="text-xs font-medium text-error">
                  {error}
                </p>
              )}

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">6-Digit Reset Code</label>
                <Input
                  inputMode="numeric"
                  maxLength={6}
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
                  placeholder="482910"
                  className="text-center tracking-[0.3em] font-semibold tabular-nums"
                  required
                />
                <p className="text-[11px] text-muted-text">
                  Demo reset code: <span className="font-semibold text-forest">{demoCode}</span>
                </p>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">New Password</label>
                <div className="relative">
                  <Input
                    type={showPw ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    minLength={8}
                    className="pe-12"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    aria-label={showPw ? 'Hide password' : 'Show password'}
                    className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-text hover:text-ink cursor-pointer"
                  >
                    {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {newPassword.length > 0 && (
                  <div className="space-y-1">
                    <div className="grid grid-cols-4 gap-1.5">
                      {[1, 2, 3, 4].map((idx) => (
                        <span
                          key={idx}
                          className={cn(
                            'h-1.5 rounded-full',
                            strength.score >= idx ? strength.colorClass : 'bg-surface-subtle'
                          )}
                        />
                      ))}
                    </div>
                    <p className="text-[11px] text-muted-text">Strength: {strength.label}</p>
                  </div>
                )}
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-ink">Confirm Password</label>
                <Input
                  type={showPw ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter new password"
                  minLength={8}
                  required
                />
              </div>

              <Button
                type="submit"
                size="lg"
                disabled={loading}
                className="w-full min-h-[48px]"
              >
                {loading ? 'Updating Password...' : 'Save New Password'}
              </Button>
            </form>

            <button
              type="button"
              onClick={() => setStage('request')}
              className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-0 px-2 text-xs font-medium text-forest hover:underline cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Use a different email</span>
            </button>
          </>
        )}
      </div>
    </div>
  );
}
