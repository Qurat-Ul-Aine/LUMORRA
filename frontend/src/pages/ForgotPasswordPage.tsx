import { Link } from 'react-router-dom';
import { ArrowLeft, KeyRound } from 'lucide-react';
import { BotanicalMark } from '@/src/components/Navbar';
import { SeoHead } from '@/src/components/SeoHead';
import { Button } from '@/src/components/ui/button';

export function ForgotPasswordPage() {
  return (
    <div className="max-w-md mx-auto px-4 sm:px-6 py-12 sm:py-20">
      <SeoHead title="Reset Password" canonicalPath="/forgot-password" noindex />
      <div className="rounded-[24px] border border-line bg-surface p-5 sm:p-8 space-y-6 text-center shadow-card">
        <BotanicalMark className="w-7 h-7 mx-auto" />
        <div className="w-12 h-12 rounded-full bg-cream text-forest flex items-center justify-center mx-auto">
          <KeyRound className="h-6 w-6" />
        </div>
        <div className="space-y-2">
          <h1 className="font-display text-3xl font-medium text-ink">
            Password Reset Unavailable
          </h1>
          <p className="text-sm text-muted-text leading-relaxed">
            Password reset is not available yet. Please contact customer care for account access help.
          </p>
        </div>
        <Button asChild className="w-full min-h-[48px]">
          <Link to="/auth">Return to Sign In</Link>
        </Button>
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 min-h-[44px] lg:min-h-0 px-2 text-xs font-medium text-forest hover:underline"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Return to Store</span>
        </Link>
      </div>
    </div>
  );
}
