import { useState, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, Eye, EyeOff, AlertCircle, ArrowRight, Boxes, CheckCircle2, Loader2, Receipt, Users, Wallet } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useAuth } from '@/contexts/AuthContext';
import { useCompany } from '@/contexts/CompanyContext';
import { toast } from '@/hooks/use-toast';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { useTranslation } from 'react-i18next';
import { DEFAULT_BRAND_NAME } from '@/lib/brand';
import { AnimatedLogo } from '@/components/brand/AnimatedLogo';
import './login.css';

const FEATURES = [
  { key: 'featureStock', Icon: Boxes },
  { key: 'featureSales', Icon: Receipt },
  { key: 'featureTreasury', Icon: Wallet },
  { key: 'featureHr', Icon: Users },
];

/** Heights (%) of the decorative bar chart: an illustration, not real data */
const BARS = [34, 48, 41, 62, 55, 78, 70, 92];

/** Entrance delay for an element animated with .login-rise */
const delay = (seconds: number) => ({ '--d': `${seconds}s` }) as React.CSSProperties;

export const Login = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isAuthenticated } = useAuth();
  const { companyInfo } = useCompany();
  const displayName = companyInfo.name.replace(/\s*\bSARL\b\s*/gi, '').trim();
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showStatusChangeAlert, setShowStatusChangeAlert] = useState(false);
  const [shake, setShake] = useState(false); // the card shakes when sign-in fails

  // Check if user was logged out due to status change
  useEffect(() => {
    if (typeof window !== 'undefined') {
      const statusChangeLogout = localStorage.getItem('statusChangeLogout');
      if (statusChangeLogout === 'true') {
        setShowStatusChangeAlert(true);
        // Clear the flag
        localStorage.removeItem('statusChangeLogout');
        localStorage.removeItem('statusChangeTimestamp');
      }
    }
  }, []);

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated) {
      const from = (location.state as { from?: Location })?.from?.pathname || '/';
      navigate(from, { replace: true });
    }
  }, [isAuthenticated, location.state, navigate]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setShake(false);

    try {
      const success = await login(email, password);

      if (success) {
        toast({
          title: t('auth.welcomeBackToast'),
          description: t('auth.welcomeBackToastDescription'),
          variant: "success",
        });

        // Small delay to ensure state is updated before navigation
        // This prevents the redirect loop issue
        await new Promise(resolve => setTimeout(resolve, 100));

        // Redirect to the page user was trying to access, or home
        const from = (location.state as { from?: Location })?.from?.pathname || '/';
        navigate(from, { replace: true });
      } else {
        setShake(true);
        toast({
          title: t('auth.loginFailed'),
          description: t('auth.invalidCredentialsDescription'),
          variant: "destructive",
        });
      }
    } catch (error) {
      setShake(true);
      toast({
        title: t('auth.error'),
        description: t('auth.errorDescription'),
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="login-page min-h-[100dvh] bg-section flex">
      {/* Left Panel - Branding */}
      <div className="login-brand hidden lg:flex lg:w-1/2 p-12 flex-col justify-between gap-8 relative overflow-hidden">
        <div className="absolute inset-0" aria-hidden>
          <div className="login-grid absolute inset-0" />
          <div className="login-blob login-blob-a" />
          <div className="login-blob login-blob-b" />
          <div className="login-blob login-blob-c" />
        </div>

        <div className="relative z-10">
          {companyInfo.logo ? (
            <div className="login-rise flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl bg-white flex items-center justify-center overflow-hidden shadow-lg">
                <img src={companyInfo.logo} alt={companyInfo.name} className="w-full h-full object-contain p-2" />
              </div>
              <span className="text-2xl font-heading font-bold text-white">{displayName}</span>
            </div>
          ) : (
            <AnimatedLogo tone="light" />
          )}
        </div>

        <div className="relative z-10">
          <h1 className="text-4xl xl:text-5xl font-heading font-bold text-white mb-5 leading-tight">
            {t('auth.inventoryMadeForMorocco').split('\n').map((line, i) => (
              <span key={i} className="login-rise block" style={delay(0.35 + i * 0.15)}>
                {line}
              </span>
            ))}
          </h1>
          <p className="login-rise text-lg text-white/80 max-w-lg whitespace-pre-line" style={delay(0.7)}>
            {t('auth.manageInventoryDescription')}
          </p>

          <ul className="mt-7 flex flex-wrap gap-2.5">
            {FEATURES.map(({ key, Icon }, i) => (
              <li
                key={key}
                className="login-rise login-glass flex items-center gap-2 rounded-full px-3.5 py-2 text-sm font-medium text-white"
                style={delay(0.85 + i * 0.1)}
              >
                <Icon className="w-4 h-4" aria-hidden />
                {t(`auth.${key}`)}
              </li>
            ))}
          </ul>

          {/* Decorative preview of the application */}
          <div className="login-showcase mt-10 flex max-w-xl items-end gap-4" aria-hidden>
            <div className="login-rise flex-1" style={delay(1.15)}>
              <div className="login-float login-glass rounded-2xl p-4">
                <div className="mb-3 flex items-center justify-between text-xs font-medium text-white/85">
                  <span>{t('auth.cardSales')}</span>
                  <svg viewBox="0 0 80 24" className="h-5 w-20" fill="none">
                    <path className="login-line" d="M2 20L14 15L26 17L38 9L50 12L62 5L78 3" stroke="#7DF3C0" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div className="flex h-24 items-end gap-2">
                  {BARS.map((height, i) => (
                    <span
                      key={i}
                      className="login-bar flex-1 rounded-t-md bg-gradient-to-t from-white/35 to-white/95"
                      style={{ height: `${height}%`, ...delay(1.3 + i * 0.08) }}
                    />
                  ))}
                </div>
              </div>
            </div>

            <div className="flex w-52 flex-col gap-4">
              {[
                { label: t('auth.cardInvoice'), Icon: CheckCircle2, wait: 1.45, float: '-2s' },
                { label: t('auth.cardStock'), Icon: Boxes, wait: 1.65, float: '-4s' },
              ].map(({ label, Icon, wait, float }) => (
                <div key={label} className="login-rise" style={delay(wait)}>
                  <div className="login-float login-glass flex items-center gap-3 rounded-2xl p-3.5" style={{ '--f': float } as React.CSSProperties}>
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white text-primary">
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="flex-1 text-sm font-medium leading-tight text-white">{label}</span>
                    <span className="login-pulse h-2 w-2 shrink-0 rounded-full bg-green-400" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div className="relative z-10">
          <p className="text-sm text-white/60">
            © {new Date().getFullYear()} {companyInfo.logo ? displayName : DEFAULT_BRAND_NAME}. {t('auth.allRightsReserved')}
          </p>
        </div>
      </div>

      {/* Right Panel - Login Form */}
      <div className="login-form-side flex-1 flex items-center justify-center p-6 sm:p-8">
        <div className="w-full max-w-md">
          {/* Mobile Logo */}
          <div className="lg:hidden flex items-center gap-3 mb-8 justify-center">
            {companyInfo.logo ? (
              <>
                <div className="w-14 h-14 rounded-lg bg-primary/10 flex items-center justify-center overflow-hidden border border-primary/20">
                  <img src={companyInfo.logo} alt={companyInfo.name} className="w-full h-full object-contain p-2" />
                </div>
                <span className="text-xl font-heading font-bold text-foreground">{displayName}</span>
              </>
            ) : (
              <AnimatedLogo tone="dark" />
            )}
          </div>

          <div className="login-rise" style={delay(0.2)}>
            <div
              className={`card-elevated login-card rounded-2xl p-8 sm:p-10 ${shake ? 'login-card-shake' : ''}`}
              onAnimationEnd={(e) => { if (e.animationName === 'login-shake') setShake(false); }}
            >
              <div className="text-center mb-8">
                {/* Logo in login form */}
                {companyInfo.logo && (
                  <div className="flex justify-center mb-6">
                    <div className="w-20 h-20 rounded-xl bg-primary/5 flex items-center justify-center overflow-hidden border border-border">
                      <img src={companyInfo.logo} alt={companyInfo.name} className="w-full h-full object-contain p-3" />
                    </div>
                  </div>
                )}
                <h2 className="text-3xl font-heading font-bold text-primary">{t('auth.welcomeBack')}</h2>
                <p className="text-muted-foreground mt-2">{t('auth.signInToAccount')}</p>
              </div>

              {showStatusChangeAlert && (
                <Alert variant="destructive" className="mb-6">
                  <AlertCircle className="h-4 w-4" />
                  <AlertTitle>{t('auth.accessRevoked')}</AlertTitle>
                  <AlertDescription>
                    {t('auth.accessRevokedDescription')}
                  </AlertDescription>
                </Alert>
              )}

              <form onSubmit={handleLogin} className="space-y-5">
                <div className="login-rise space-y-2" style={delay(0.4)}>
                  <Label htmlFor="email">{t('auth.email')}</Label>
                  <div className="login-field relative">
                    <Mail className="login-field-icon absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="email"
                      type="email"
                      autoComplete="username"
                      placeholder="you@company.ma"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className="h-12 rounded-xl pl-11"
                      required
                    />
                  </div>
                </div>

                <div className="login-rise space-y-2" style={delay(0.5)}>
                  <Label htmlFor="password">{t('auth.password')}</Label>
                  <div className="login-field relative">
                    <Lock className="login-field-icon absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                    <Input
                      id="password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="h-12 rounded-xl pl-11 pr-11"
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      aria-label={t('auth.showPassword')}
                      aria-pressed={showPassword}
                      className="absolute right-3.5 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="login-rise flex items-center justify-between" style={delay(0.6)}>
                  <label className="flex items-center gap-2 text-sm cursor-pointer">
                    <input type="checkbox" className="h-4 w-4 rounded border-border accent-primary" />
                    <span className="text-muted-foreground">{t('auth.rememberMe')}</span>
                  </label>
                </div>

                <div className="login-rise" style={delay(0.7)}>
                  <Button type="submit" className="login-button group h-12 w-full rounded-xl text-base btn-primary-gradient" disabled={isLoading}>
                    {isLoading ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        {t('auth.signingIn')}
                      </>
                    ) : (
                      <>
                        {t('auth.signIn')}
                        <ArrowRight className="ml-2 h-4 w-4 transition-transform group-hover:translate-x-1" />
                      </>
                    )}
                  </Button>
                </div>
              </form>

              <div className="mt-6 text-center">
                <p className="text-sm text-muted-foreground">
                  {t('auth.dontHaveAccount')}{' '}
                  <a
                    href="https://api.whatsapp.com/send/?phone=212709610998&text&type=phone_number&app_absent=0"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary hover:underline font-medium"
                  >
                    {t('auth.contactSales')}
                  </a>
                </p>
              </div>
            </div>
          </div>

          <p className="login-rise text-center text-xs text-muted-foreground mt-6" style={delay(0.85)}>
            {t('auth.bySigningIn')}
          </p>
        </div>
      </div>
    </div>
  );
};
