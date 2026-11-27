import { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../auth/AuthContext';
import { useToast } from '../../context/ToastContext';
import { Logo } from '../ui/Logo';
import { ApiError } from '../../api/client';
import { ArrowLeft, Lock, Mail, User as UserIcon, Eye, EyeOff, ShieldCheck, Loader2 } from 'lucide-react';

interface Props {
  mode: 'signup' | 'login';
}

function formatAuthError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 409) return 'Email already registered';
    if (err.status === 401) return 'Invalid email or password';
    if (err.status === 429) return 'Too many attempts, please try again later';
    return err.message || 'Authentication failed. Please try again.';
  }
  if (err instanceof Error) {
    return err.message;
  }
  return 'Authentication failed. Please try again.';
}

export default function AuthPage({ mode }: Props) {
  const navigate = useNavigate();
  const location = useLocation();
  const { signIn, signUp } = useAuth();
  const { addToast } = useToast();

  const redirectPath = (location.state as { from?: { pathname?: string } })?.from?.pathname || '/app';

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const isSignUp = mode === 'signup';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    const trimmedEmail = email.trim().toLowerCase();
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!trimmedEmail || !emailRegex.test(trimmedEmail)) {
      setError('Please enter a valid email address');
      return;
    }

    if (password.length < 8) {
      setError('Password must be at least 8 characters long');
      return;
    }

    if (isSignUp && !name.trim()) {
      setError('Please enter your full name');
      return;
    }

    setSubmitting(true);

    try {
      if (isSignUp) {
        await signUp(name.trim(), trimmedEmail, password);
        addToast(`Account created! Welcome, ${name.trim()}!`);
      } else {
        await signIn(trimmedEmail, password);
        addToast('Welcome back to SubSaver!');
      }

      navigate(redirectPath, { replace: true });
    } catch (err: unknown) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col justify-center bg-slate-50 px-4 py-12 transition-colors dark:bg-slate-950 sm:px-6 lg:px-8">
      {/* Top back link */}
      <div className="mx-auto w-full max-w-md">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-xs font-semibold text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200"
        >
          <ArrowLeft size={16} />
          Back to SubSaver Home
        </Link>
      </div>

      <div className="mt-4 sm:mx-auto sm:w-full sm:max-w-md">
        {/* Branding & Title */}
        <div className="text-center">
          <Link to="/" className="inline-flex items-center gap-3 group">
            <Logo size="xl" className="drop-shadow-sm transition-transform duration-200 group-hover:scale-105" />
            <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              SubSaver
            </span>
          </Link>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            {isSignUp ? 'Create your account' : 'Welcome back'}
          </h1>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
            {isSignUp
              ? 'Track renewals & AutoPay mandates securely across your devices'
              : 'Sign in to access your subscriptions and renewal alerts'}
          </p>
        </div>

        {/* Auth Card */}
        <div className="mt-6 rounded-3xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900 sm:p-8">
          {error && (
            <div className="mb-5 rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-semibold text-red-600 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
              {error}
            </div>
          )}

          {/* Email & Password Form */}
          <form onSubmit={handleSubmit} className="space-y-4">
            {isSignUp && (
              <div>
                <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Full Name
                </label>
                <div className="relative mt-1">
                  <UserIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                  <input
                    type="text"
                    required
                    disabled={submitting}
                    placeholder="e.g. Pradeep Kumar"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Email Address
              </label>
              <div className="relative mt-1">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type="email"
                  required
                  disabled={submitting}
                  placeholder="name@example.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-3.5 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
                Password
              </label>
              <div className="relative mt-1">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  disabled={submitting}
                  minLength={8}
                  placeholder="At least 8 characters"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-10 pr-10 text-sm text-slate-900 shadow-xs focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(p => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                >
                  {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-md transition hover:bg-indigo-500 active:scale-[0.99] disabled:opacity-50 cursor-pointer"
            >
              {submitting && <Loader2 size={16} className="animate-spin" />}
              <span>{isSignUp ? 'Create Account' : 'Sign In'}</span>
            </button>
          </form>

          {/* Switch link */}
          <div className="mt-6 text-center text-xs text-slate-600 dark:text-slate-400">
            {isSignUp ? (
              <p>
                Already have an account?{' '}
                <Link to="/login" className="font-bold text-indigo-600 hover:underline dark:text-indigo-400">
                  Log in
                </Link>
              </p>
            ) : (
              <p>
                Don't have an account?{' '}
                <Link to="/signup" className="font-bold text-indigo-600 hover:underline dark:text-indigo-400">
                  Sign up
                </Link>
              </p>
            )}
          </div>
        </div>

        {/* Security Note */}
        <div className="mt-6 flex items-center justify-center gap-2 text-center text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck size={16} className="text-emerald-500" />
          <span>Secure HTTP-only session cookies. Zero password storage in browser.</span>
        </div>
      </div>
    </div>
  );
}
