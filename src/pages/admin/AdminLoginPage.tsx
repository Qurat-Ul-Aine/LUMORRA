import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { zodResolver } from '@hookform/resolvers/zod';
import { Eye, EyeOff, Lock, Mail, ShieldCheck } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { z } from 'zod';
import { requestAdminPasswordReset } from '@/src/api/admin/authApi';
import { BotanicalMark } from '@/src/components/Navbar';
import { Button } from '@/src/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/src/components/ui/dialog';
import { Input } from '@/src/components/ui/input';
import { STORE_CONFIG } from '@/src/config/store';
import { useAdminAuth } from '@/src/context/AdminAuthContext';
import { AdminRole } from '@/src/types/admin';

const loginSchema = z.object({
  email: z.string().email('Enter a valid staff email address.'),
  password: z.string().min(6, 'Password must be at least 6 characters.'),
});

type LoginFormValues = z.infer<typeof loginSchema>;

const DEMO_ROLES: { role: AdminRole; email: string; desc: string }[] = [
  { role: 'Super Admin', email: 'elena@lumora.store', desc: 'Full store, billing & team access' },
  { role: 'Manager', email: 'marcus@lumora.store', desc: 'Catalog, orders, finance & marketing' },
  { role: 'Support', email: 'nadia@lumora.store', desc: 'Orders, returns, customers & reviews' },
  { role: 'Content Editor', email: 'julian@lumora.store', desc: 'Products, categories & banners' },
];

export function AdminLoginPage() {
  const { adminUser, signIn } = useAdminAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = (location.state as { from?: string } | null)?.from || '/admin';

  const [showPass, setShowPass] = useState(false);
  const [selectedRole, setSelectedRole] = useState<AdminRole>('Super Admin');
  const [forgotOpen, setForgotOpen] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetSent, setResetSent] = useState(false);

  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: 'elena@lumora.store',
      password: 'lumora-admin-2026',
    },
  });

  if (adminUser) {
    return <Navigate to={redirectTo} replace />;
  }

  const onSubmit = async (values: LoginFormValues) => {
    try {
      await signIn(values.email, values.password, selectedRole);
      toast.success(`Signed in as ${selectedRole}`);
      navigate(redirectTo, { replace: true });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleForgotSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await requestAdminPasswordReset(resetEmail);
      setResetSent(true);
      toast.success(`Password reset link sent to ${resetEmail}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Enter a valid email address.');
    }
  };

  return (
    <div className="min-h-screen bg-cream flex flex-col justify-center items-center px-4 py-12">
      <div className="w-full max-w-md space-y-6">
        <div className="text-center space-y-2">
          <Link to="/" className="inline-flex items-center gap-2 text-ink">
            <BotanicalMark className="w-6 h-6" />
            <span className="font-display text-2xl font-semibold tracking-[0.2em]">
              {STORE_CONFIG.brandName}
            </span>
          </Link>
          <h1 className="font-display text-3xl sm:text-4xl font-medium tracking-tight text-ink">
            Merchant Console
          </h1>
          <p className="text-sm text-muted-text">
            Sign in with your team credentials to manage inventory, orders, and storefront content.
          </p>
        </div>

        <form
          onSubmit={handleSubmit(onSubmit)}
          noValidate
          className="rounded-[24px] border border-line bg-surface p-6 space-y-4 shadow-card"
        >
          <div className="space-y-1.5">
            <label htmlFor="admin-email" className="text-xs font-semibold text-ink">
              Staff Email
            </label>
            <div className="relative">
              <Mail className="h-4 w-4 text-muted-text absolute start-3 top-1/2 -translate-y-1/2" />
              <Input
                id="admin-email"
                type="email"
                {...register('email')}
                className="ps-9 h-11 lg:h-10"
              />
            </div>
            {errors.email && <p className="text-xs text-error">{errors.email.message}</p>}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2">
              <label htmlFor="admin-password" className="text-xs font-semibold text-ink">
                Password
              </label>
              <button
                type="button"
                onClick={() => {
                  setResetSent(false);
                  setForgotOpen(true);
                }}
                className="text-xs font-medium text-forest dark:text-sage hover:underline cursor-pointer min-h-[44px] lg:min-h-0 inline-flex items-center px-1"
              >
                Forgot password?
              </button>
            </div>
            <div className="relative">
              <Lock className="h-4 w-4 text-muted-text absolute start-3 top-1/2 -translate-y-1/2" />
              <Input
                id="admin-password"
                type={showPass ? 'text' : 'password'}
                {...register('password')}
                className="ps-9 pe-12 h-11 lg:h-10"
              />
              <button
                type="button"
                onClick={() => setShowPass((v) => !v)}
                aria-label={showPass ? 'Hide password' : 'Show password'}
                className="absolute end-1 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-muted-text hover:text-ink cursor-pointer"
              >
                {showPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-error">{errors.password.message}</p>
            )}
          </div>

          {/* Role Preset Picker */}
          <div className="space-y-1.5 pt-1">
            <p className="eyebrow text-[11px] text-muted-text flex items-center gap-1">
              <ShieldCheck className="h-3.5 w-3.5 text-forest dark:text-sage" />
              <span>Quick Role Access</span>
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {DEMO_ROLES.map((item) => {
                const active = selectedRole === item.role;
                return (
                  <button
                    key={item.role}
                    type="button"
                    onClick={() => {
                      setSelectedRole(item.role);
                      setValue('email', item.email, { shouldValidate: true });
                    }}
                    className={`rounded-[14px] border p-2.5 text-start transition-colors duration-200 ease-lumora cursor-pointer ${
                      active
                        ? 'border-forest bg-forest-soft/50 dark:border-sage dark:bg-forest/25 ring-1 ring-forest dark:ring-sage'
                        : 'border-line hover:border-forest/60'
                    }`}
                  >
                    <p className="text-xs font-semibold text-ink">{item.role}</p>
                    <p className="text-[11px] text-muted-text line-clamp-1 mt-0.5">{item.desc}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <Button
            type="submit"
            disabled={isSubmitting}
            className="w-full"
          >
            {isSubmitting ? 'Signing in...' : `Sign in as ${selectedRole}`}
          </Button>
        </form>

        <p className="text-center text-xs text-muted-text">
          <Link to="/" className="hover:underline text-forest dark:text-sage font-medium inline-flex items-center min-h-[44px] lg:min-h-0 px-2">
            ← Back to Lumora storefront
          </Link>
        </p>
      </div>

      <Dialog open={forgotOpen} onOpenChange={setForgotOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader className="pe-12">
            <DialogTitle className="font-display text-2xl font-medium">
              Reset Admin Password
            </DialogTitle>
          </DialogHeader>
          {resetSent ? (
            <div className="space-y-3 text-xs text-muted-text">
              <p>
                Instructions to reset your staff password have been sent to{' '}
                <strong className="text-ink">{resetEmail}</strong>.
              </p>
              <Button
                type="button"
                onClick={() => setForgotOpen(false)}
                className="w-full"
              >
                Done
              </Button>
            </div>
          ) : (
            <form onSubmit={handleForgotSubmit} className="space-y-3">
              <Input
                type="email"
                required
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="name@lumora.store"
              />
              <Button type="submit" className="w-full">
                Send reset instructions
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
