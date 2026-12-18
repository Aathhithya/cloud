import { useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';
import Card from '../components/ui/Card';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function extractAuthError(err) {
  const apiErr = err?.response?.data?.error || err?.error || err;
  const message =
    apiErr?.message ||
    err?.response?.data?.message ||
    err?.message ||
    'Unable to create account. Please try again.';
  const details = Array.isArray(apiErr?.details) ? apiErr.details : [];
  const fieldErrors = {};

  for (const item of details) {
    const key =
      item?.field ||
      (Array.isArray(item?.path) ? item.path.join('.') : item?.path);
    if (key && item?.message && !fieldErrors[key]) {
      fieldErrors[key] = item.message;
    }
  }

  return {
    code: apiErr?.code || null,
    message,
    fieldErrors,
  };
}

export default function RegisterPage() {
  const { user, isAuthenticated, loading, register } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});

  const fromPath = location.state?.from?.pathname;
  const redirectTo =
    fromPath && !['/login', '/register'].includes(fromPath) ? fromPath : '/';

  if (loading) {
    return (
      <div className="min-h-screen bg-[#09090B] text-zinc-100 flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3">
          <div className="h-10 w-10 rounded-xl bg-[#6366F1]/15 border border-[#6366F1]/30 flex items-center justify-center">
            <Activity className="h-5 w-5 text-[#6366F1] animate-pulse" />
          </div>
          <p className="font-mono text-xs text-zinc-400 tracking-wide">
            Verifying session...
          </p>
        </div>
      </div>
    );
  }

  if (isAuthenticated ?? Boolean(user)) {
    return <Navigate to={redirectTo} replace />;
  }

  const validateClient = () => {
    const errors = {};
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      errors.email = 'Email address is required.';
    } else if (!EMAIL_REGEX.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    } else if (password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    return errors;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const clientErrors = validateClient();
    if (Object.keys(clientErrors).length > 0) {
      setFieldErrors(clientErrors);
      setFormError('Please fix the highlighted fields to continue.');
      return;
    }

    setSubmitting(true);
    setFormError('');
    setFieldErrors({});

    try {
      const trimmedName = name.trim();
      await register({
        ...(trimmedName ? { name: trimmedName } : {}),
        email: email.trim(),
        password,
      });
      toast.success('Workspace created — welcome to OpsPulse', {
        id: 'auth-success',
      });
      navigate(redirectTo, { replace: true });
    } catch (err) {
      const parsed = extractAuthError(err);
      setFormError(parsed.message);
      setFieldErrors(parsed.fieldErrors);
      toast.error(parsed.message, { id: 'auth-error' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#09090B] text-zinc-100 flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,rgba(99,102,241,0.12),transparent_55%)]"
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        {/* Brand Masthead */}
        <div className="flex flex-col items-center text-center space-y-3">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-[#6366F1] flex items-center justify-center shadow-lg shadow-[#6366F1]/25">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <span className="text-xl font-semibold tracking-tight text-white">
              OpsPulse
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[#27272A] bg-[#111114] px-2.5 py-0.5 font-mono text-[11px] text-emerald-400">
              <span className="relative flex h-1.5 w-1.5">
                <span className="animate-ping motion-reduce:hidden absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
              </span>
              LIVE
            </span>
          </div>
          <p className="text-xs text-zinc-400">
            Live API Uptime Monitor &amp; Incident Runbook Tracker
          </p>
        </div>

        {/* Registration Card */}
        <Card padding="none" className="shadow-2xl" bodyClassName="p-6 sm:p-8">
          <div className="mb-6">
            <h1 className="text-lg font-semibold text-white tracking-tight">
              Create operator account
            </h1>
            <p className="mt-1 text-sm text-zinc-400">
              Provision your isolated API monitoring &amp; incident workspace.
            </p>
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {formError && (
              <div
                role="alert"
                data-testid="auth-error"
                className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-sm text-rose-300 flex items-start gap-2.5"
              >
                <AlertCircle className="h-4 w-4 text-rose-400 shrink-0 mt-0.5" />
                <span>{formError}</span>
              </div>
            )}

            <div>
              <label
                htmlFor="name"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Full name <span className="text-zinc-500">(optional)</span>
              </label>
              <div className="relative">
                <User className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  disabled={submitting}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }
                    if (formError) setFormError('');
                  }}
                  placeholder="Alex Rivera"
                  aria-invalid={Boolean(fieldErrors.name)}
                  className={`w-full bg-[#09090B] border rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 ${
                    fieldErrors.name
                      ? 'border-rose-500/70 focus:ring-rose-500/40 focus:border-rose-500'
                      : 'border-[#27272A] focus:ring-[#6366F1]/50 focus:border-[#6366F1]'
                  }`}
                />
              </div>
              {fieldErrors.name && (
                <p className="mt-1.5 text-xs text-rose-400">{fieldErrors.name}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="email"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Email address
              </label>
              <div className="relative">
                <Mail className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="email"
                  required
                  disabled={submitting}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (fieldErrors.email) {
                      setFieldErrors((prev) => ({ ...prev, email: undefined }));
                    }
                    if (formError) setFormError('');
                  }}
                  placeholder="operator@company.com"
                  aria-invalid={Boolean(fieldErrors.email)}
                  className={`w-full bg-[#09090B] border rounded-lg pl-9 pr-3 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 ${
                    fieldErrors.email
                      ? 'border-rose-500/70 focus:ring-rose-500/40 focus:border-rose-500'
                      : 'border-[#27272A] focus:ring-[#6366F1]/50 focus:border-[#6366F1]'
                  }`}
                />
              </div>
              {fieldErrors.email && (
                <p className="mt-1.5 text-xs text-rose-400">{fieldErrors.email}</p>
              )}
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-xs font-medium text-zinc-300 mb-1.5"
              >
                Password
              </label>
              <div className="relative">
                <Lock className="h-4 w-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  required
                  minLength={6}
                  disabled={submitting}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({
                        ...prev,
                        password: undefined,
                      }));
                    }
                    if (formError) setFormError('');
                  }}
                  placeholder="Minimum 6 characters"
                  aria-invalid={Boolean(fieldErrors.password)}
                  className={`w-full bg-[#09090B] border rounded-lg pl-9 pr-10 py-2.5 text-sm text-zinc-100 placeholder-zinc-500 transition-colors focus:outline-none focus:ring-2 disabled:opacity-60 ${
                    fieldErrors.password
                      ? 'border-rose-500/70 focus:ring-rose-500/40 focus:border-rose-500'
                      : 'border-[#27272A] focus:ring-[#6366F1]/50 focus:border-[#6366F1]'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  disabled={submitting}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-zinc-500 hover:text-zinc-300 transition-colors disabled:opacity-50"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p className="mt-1.5 text-xs text-rose-400">
                  {fieldErrors.password}
                </p>
              ) : (
                <p className="mt-1.5 text-xs text-zinc-500">
                  Minimum 6 characters.
                </p>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              loading={submitting}
              disabled={submitting}
              data-testid="register-submit-btn"
              className="w-full justify-center py-2.5"
            >
              {submitting ? (
                'Creating account...'
              ) : (
                <span className="inline-flex items-center gap-2">
                  Create Account
                  <ArrowRight className="h-4 w-4" />
                </span>
              )}
            </Button>
          </form>

          <p className="mt-6 text-center text-xs text-zinc-400">
            Already have an account?{' '}
            <Link
              to="/login"
              className="text-indigo-400 hover:text-indigo-300 font-medium transition-colors"
            >
              Sign in
            </Link>
          </p>
        </Card>

        <p className="text-center font-mono text-[11px] text-zinc-600">
          Multi-tenant JWT workspace • SSRF-hardened probe engine
        </p>
      </div>
    </div>
  );
}
