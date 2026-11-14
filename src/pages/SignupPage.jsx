import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import AuthLayout from '../components/AuthLayout';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { ROLE_HOME, VEHICLE_TYPES } from '../utils/constants';
import { readImageFile } from '../utils/image';
import { api } from '../utils/api';
import { hasErrors, isEmail, isPhone } from '../utils/validate';

const COPY = {
  customer: {
    title: 'Create your account',
    subtitle: 'Order food from your favourite local kitchens in a few taps.',
    submit: 'Send verification code',
    switchText: 'Already have an account?',
    switchLabel: 'Sign in',
    switchTo: '/login',
  },
  restaurant: {
    title: 'Register your restaurant',
    subtitle: 'Add your menu, receive orders and manage availability.',
    submit: 'Send verification code',
    switchText: 'Already registered?',
    switchLabel: 'Restaurant login',
    switchTo: '/restaurant/login',
  },
  rider: {
    title: 'Become a rider',
    subtitle: 'Deliver food in your area and earn on every completed trip.',
    submit: 'Send verification code',
    switchText: 'Already a rider?',
    switchLabel: 'Rider login',
    switchTo: '/rider/login',
  },
};

const EMPTY_FORM = {
  name: '',
  phone: '',
  email: '',
  address: '',
  password: '',
  restaurantName: '',
  vehicleType: 'Bike',
};

export default function SignupPage({ role = 'customer' }) {
  const copy = COPY[role];
  const { signup, googleLogin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState(EMPTY_FORM);
  const [logo, setLogo] = useState('');
  const [logoError, setLogoError] = useState('');
  const [logoReading, setLogoReading] = useState(false);
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [otpStep, setOtpStep] = useState(false);
  const [pendingSignup, setPendingSignup] = useState(null);
  const [otp, setOtp] = useState('');
  const [otpSubmitting, setOtpSubmitting] = useState(false);
  const [resendingOtp, setResendingOtp] = useState(false);
  const [otpExpiresAt, setOtpExpiresAt] = useState(null);
  const [otpSecondsLeft, setOtpSecondsLeft] = useState(0);

  useEffect(() => {
    if (!otpStep || !otpExpiresAt) return undefined;
    const updateCountdown = () => {
      setOtpSecondsLeft(Math.max(0, Math.ceil((otpExpiresAt - Date.now()) / 1000)));
    };
    updateCountdown();
    const intervalId = window.setInterval(updateCountdown, 1000);
    return () => window.clearInterval(intervalId);
  }, [otpStep, otpExpiresAt]);

  const update = (field) => (event) => setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleLogo = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setLogoError('');
    setLogoReading(true);
    try {
      setLogo(await readImageFile(file));
    } catch (error) {
      setLogoError(error.message);
      setLogo('');
    } finally {
      setLogoReading(false);
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const found = {};
    if (!form.name.trim()) found.name = 'Please enter your name';
    if (!isEmail(form.email)) found.email = 'Enter a valid email address';
    if (form.password.length < 6) found.password = 'Password must be at least 6 characters';
    if (!isPhone(form.phone)) found.phone = 'Enter a valid phone number';
    if (role !== 'rider' && !form.address.trim()) found.address = 'Please enter your address';
    if (role === 'restaurant' && !form.restaurantName.trim()) {
      found.restaurantName = 'Please enter your restaurant name';
    }
    setErrors(found);
    if (hasErrors(found)) return;

    const payload = {
      role,
      name: form.name.trim(),
      email: form.email.trim(),
      password: form.password,
      phone: form.phone.trim(),
    };
    if (role !== 'rider') payload.address = form.address.trim();
    if (role === 'restaurant') {
      payload.restaurantName = form.restaurantName.trim();
      if (logo) payload.logo = logo;
    }
    if (role === 'rider') payload.vehicleType = form.vehicleType;

    setSubmitting(true);
    setServerError('');
    try {
      await api.requestSignupOtp(payload.email);
      setPendingSignup(payload);
      setOtp('');
      setOtpExpiresAt(Date.now() + 5 * 60 * 1000);
      setOtpStep(true);
      toast('Verification code sent to your email');
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const finishSignup = () => {
    toast('Account created successfully');
    const redirect = role === 'customer' ? location.state?.from || '/' : ROLE_HOME[role];
    navigate(redirect, { replace: true });
  };

  const handleVerifyOtp = async (event) => {
    event.preventDefault();
    setServerError('');
    if (!/^\d{6}$/.test(otp)) {
      setServerError('Enter the 6-digit verification code sent to your email.');
      return;
    }
    if (!pendingSignup) {
      setServerError('Your signup details are missing. Please start again.');
      setOtpStep(false);
      return;
    }

    setOtpSubmitting(true);
    try {
      const { verificationToken } = await api.verifySignupOtp(pendingSignup.email, otp);
      await signup(pendingSignup, verificationToken);
      finishSignup();
    } catch (error) {
      setServerError(error.message);
    } finally {
      setOtpSubmitting(false);
    }
  };

  const handleResendOtp = async () => {
    if (!pendingSignup) return;
    setResendingOtp(true);
    setServerError('');
    try {
      await api.requestSignupOtp(pendingSignup.email);
      setOtp('');
      setOtpExpiresAt(Date.now() + 5 * 60 * 1000);
      toast('A new verification code was sent');
    } catch (error) {
      setServerError(error.message);
    } finally {
      setResendingOtp(false);
    }
  };

  const changeSignupEmail = () => {
    setOtpStep(false);
    setPendingSignup(null);
    setOtp('');
    setOtpExpiresAt(null);
    setServerError('');
  };

  const handleGoogleSignup = async () => {
    setGoogleLoading(true);
    setServerError('');
    try {
      const user = await googleLogin();
      toast(`Welcome, ${user.name.split(' ')[0]}!`);
      const redirect =
        user.role === 'customer'
          ? location.state?.from || '/'
          : ROLE_HOME[user.role] || '/';
      navigate(redirect, { replace: true });
    } catch (error) {
      if (error.code !== 'auth/popup-closed-by-user') {
        setServerError(error.message || 'Google sign-in failed');
      }
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <AuthLayout
      title={copy.title}
      subtitle={copy.subtitle}
      footer={
        <p>
          {copy.switchText}{' '}
          <Link to={copy.switchTo} className="font-semibold text-brand-700 hover:underline">
            {copy.switchLabel}
          </Link>
        </p>
      }
    >
      <form onSubmit={otpStep ? handleVerifyOtp : handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {serverError}
          </div>
        )}

        {otpStep ? (
          <div className="space-y-4">
            <div>
              <p className="text-sm text-slate-600">
                Enter the 6-digit code we sent to <span className="font-semibold text-slate-800">{pendingSignup?.email}</span>.
              </p>
              <p className="mt-1 text-xs text-slate-500">
                The code expires in {String(Math.floor(otpSecondsLeft / 60)).padStart(2, '0')}:{String(otpSecondsLeft % 60).padStart(2, '0')}.
              </p>
            </div>
            <div>
              <label htmlFor="signupOtp" className="label">Email verification code</label>
              <input
                id="signupOtp"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                className="input text-center text-xl font-bold tracking-[0.35em]"
                placeholder="000000"
                maxLength={6}
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                autoFocus
              />
            </div>
            <button type="submit" disabled={otpSubmitting} className="btn-primary w-full">
              {otpSubmitting ? 'Verifying…' : 'Verify email and create account'}
            </button>
            <div className="flex items-center justify-between text-sm">
              <button
                type="button"
                onClick={handleResendOtp}
                disabled={resendingOtp || otpSubmitting}
                className="font-semibold text-brand-700 hover:underline disabled:opacity-60"
              >
                {resendingOtp ? 'Sending…' : 'Resend OTP'}
              </button>
              <button
                type="button"
                onClick={changeSignupEmail}
                disabled={otpSubmitting}
                className="text-slate-500 hover:text-slate-700"
              >
                Edit signup details
              </button>
            </div>
          </div>
        ) : (
          <>
        {role === 'restaurant' && (
          <div className="flex items-center gap-4 rounded-xl border border-dashed border-slate-300 p-3">
            {logo ? (
              <img src={logo} alt="Restaurant logo preview" className="h-14 w-14 rounded-xl object-cover" />
            ) : (
              <span className="grid h-14 w-14 place-items-center rounded-xl bg-brand-50 text-xl font-black text-brand-600">
                {form.restaurantName.charAt(0) || 'R'}
              </span>
            )}
            <div className="min-w-0 flex-1">
              <label htmlFor="logo" className="label mb-1">Restaurant logo (optional)</label>
              <input
                id="logo"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleLogo}
                className="block w-full text-xs text-slate-500 file:mr-2 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-brand-700"
              />
              <p className="mt-1 text-[11px] text-slate-400">JPG, PNG or WEBP · max 2 MB</p>
              {logoReading && <p className="text-[11px] text-slate-400">Reading image…</p>}
              {logoError && <p className="error-text">{logoError}</p>}
            </div>
          </div>
        )}

        <div>
          <label htmlFor="name" className="label">
            {role === 'restaurant' ? 'Owner name' : 'Full name'}
          </label>
          <input
            id="name"
            type="text"
            autoComplete="name"
            className="input"
            placeholder={role === 'restaurant' ? 'e.g. Ramesh Thapa' : 'e.g. Aarav Shrestha'}
            value={form.name}
            onChange={update('name')}
          />
          {errors.name && <p className="error-text">{errors.name}</p>}
        </div>

        {role === 'restaurant' && (
          <div>
            <label htmlFor="restaurantName" className="label">Restaurant name</label>
            <input
              id="restaurantName"
              type="text"
              className="input"
              placeholder="e.g. Spice Garden"
              value={form.restaurantName}
              onChange={update('restaurantName')}
            />
            {errors.restaurantName && <p className="error-text">{errors.restaurantName}</p>}
          </div>
        )}

        {role === 'rider' && (
          <div>
            <label htmlFor="vehicleType" className="label">Vehicle type</label>
            <select id="vehicleType" className="input" value={form.vehicleType} onChange={update('vehicleType')}>
              {VEHICLE_TYPES.map((vehicle) => (
                <option key={vehicle} value={vehicle}>{vehicle}</option>
              ))}
            </select>
            {errors.vehicleType && <p className="error-text">{errors.vehicleType}</p>}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="phone" className="label">Phone number</label>
            <input
              id="phone"
              type="tel"
              autoComplete="tel"
              className="input"
              placeholder="98XXXXXXXX"
              value={form.phone}
              onChange={update('phone')}
            />
            {errors.phone && <p className="error-text">{errors.phone}</p>}
          </div>
          <div>
            <label htmlFor="email" className="label">Email address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              className="input"
              placeholder="you@example.com"
              value={form.email}
              onChange={update('email')}
            />
            {errors.email && <p className="error-text">{errors.email}</p>}
          </div>
        </div>

        {role !== 'rider' && (
          <div>
            <label htmlFor="address" className="label">
              {role === 'restaurant' ? 'Restaurant address' : 'Delivery address'}
            </label>
            <input
              id="address"
              type="text"
              autoComplete={role === 'customer' ? 'street-address' : 'off'}
              className="input"
              placeholder="Area, city"
              value={form.address}
              onChange={update('address')}
            />
            {errors.address && <p className="error-text">{errors.address}</p>}
          </div>
        )}

        <div>
          <label htmlFor="password" className="label">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="new-password"
            className="input"
            placeholder="At least 6 characters"
            value={form.password}
            onChange={update('password')}
          />
          {errors.password && <p className="error-text">{errors.password}</p>}
        </div>

        <button type="submit" disabled={submitting || logoReading} className="btn-primary w-full">
          {submitting ? 'Creating account…' : copy.submit}
        </button>

        {role === 'customer' && (
          <>
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium text-slate-400">or</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignup}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:opacity-60"
            >
              {googleLoading ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
              ) : (
                <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
                  <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z" fill="#4285F4" />
                  <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z" fill="#34A853" />
                  <path d="M5.84 14.09A6.97 6.97 0 0 1 5.47 12c0-.72.13-1.43.37-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l3.66-2.84Z" fill="#FBBC05" />
                  <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z" fill="#EA4335" />
                </svg>
              )}
              {googleLoading ? 'Connecting…' : 'Continue with Google'}
            </button>
          </>
        )}
          </>
        )}
      </form>
    </AuthLayout>
  );
}
