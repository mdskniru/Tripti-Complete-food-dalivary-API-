import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import AuthLayout from "../components/AuthLayout";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { ROLE_HOME } from "../utils/constants";
import { hasErrors, validateLogin } from "../utils/validate";

const COPY = {
  customer: {
    title: "Welcome back",
    subtitle: "Sign in to place orders and track your deliveries.",
    submit: "Sign in",
    switchText: "New to Tripti?",
    switchLabel: "Create a customer account",
    switchTo: "/signup",
  },
  restaurant: {
    title: "Restaurant login",
    subtitle: "Manage your menu, availability and incoming orders.",
    submit: "Open dashboard",
    switchText: "Want to join as a partner?",
    switchLabel: "Register your restaurant",
    switchTo: "/restaurant/signup",
  },
  rider: {
    title: "Rider login",
    subtitle: "Pick up ready orders and manage your deliveries.",
    submit: "Open rider dashboard",
    switchText: "New rider?",
    switchLabel: "Create a rider account",
    switchTo: "/rider/signup",
  },
  admin: {
    title: "Admin login",
    subtitle: "Review restaurant and rider registration requests.",
    submit: "Open admin dashboard",
    switchText: "Tripti administration",
    switchLabel: "Return to the menu",
    switchTo: "/",
  },
};

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1Z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23Z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09A6.97 6.97 0 0 1 5.47 12c0-.72.13-1.43.37-2.09V7.07H2.18A11 11 0 0 0 1 12c0 1.77.43 3.45 1.18 4.93l3.66-2.84Z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53Z"
        fill="#EA4335"
      />
    </svg>
  );
}

export default function LoginPage({ role = "customer" }) {
  const copy = COPY[role];
  const { login, googleLogin } = useAuth();
  const { toast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({ email: "", password: "" });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const update = (field) => (event) =>
    setForm((prev) => ({ ...prev, [field]: event.target.value }));

  const handleSubmit = async (event) => {
    event.preventDefault();
    const found = validateLogin(form.email, form.password);
    setErrors(found);
    if (hasErrors(found)) return;

    setSubmitting(true);
    setServerError("");
    try {
      const user = await login(form.email, form.password, role);
      toast(`Welcome back, ${user.name.split(" ")[0]}`);
      const redirect =
        role === "customer" ? location.state?.from || "/" : ROLE_HOME[role];
      navigate(redirect, { replace: true });
    } catch (error) {
      setServerError(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleLogin = async () => {
    setGoogleLoading(true);
    setServerError("");
    try {
      const user = await googleLogin();
      toast(`Welcome, ${user.name.split(" ")[0]}!`);
      const redirect =
        user.role === "customer"
          ? location.state?.from || "/"
          : ROLE_HOME[user.role] || "/";
      navigate(redirect, { replace: true });
    } catch (error) {
      if (error.code !== "auth/popup-closed-by-user") {
        setServerError(error.message || "Google sign-in failed");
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
        <div className="space-y-2">
          <p>
            {copy.switchText}{" "}
            <Link
              to={copy.switchTo}
              className="font-semibold text-brand-700 hover:underline"
            >
              {copy.switchLabel}
            </Link>
          </p>
          <p className="text-xs text-slate-400">
            Partner pages:{" "}
            <Link to="/login" className="hover:text-brand-700">
              customer
            </Link>
            {" · "}
            <Link to="/restaurant/login" className="hover:text-brand-700">
              restaurant
            </Link>
            {" · "}
            <Link to="/rider/login" className="hover:text-brand-700">
              rider
            </Link>
          </p>
        </div>
      }
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {serverError && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
            {serverError}
          </div>
        )}

        <div>
          <label htmlFor="email" className="label">
            Email address
          </label>
          <input
            id="email"
            type="email"
            autoComplete="email"
            className="input"
            placeholder="you@example.com"
            value={form.email}
            onChange={update("email")}
          />
          {errors.email && <p className="error-text">{errors.email}</p>}
        </div>

        <div>
          <label htmlFor="password" className="label">
            Password
          </label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="input"
            placeholder="Enter your password"
            value={form.password}
            onChange={update("password")}
          />
          {errors.password && <p className="error-text">{errors.password}</p>}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="btn-primary w-full text-xs sm:text-sm"
        >
          {submitting ? "Connecting to server, please wait..." : copy.submit}
        </button>

        {role === "customer" && (
          <>
            <div className="flex items-center gap-3">
              <div className="h-px flex-1 bg-slate-200" />
              <span className="text-xs font-medium text-slate-400">or</span>
              <div className="h-px flex-1 bg-slate-200" />
            </div>

            <button
              type="button"
              onClick={handleGoogleLogin}
              disabled={googleLoading}
              className="flex w-full items-center justify-center gap-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:border-slate-400 hover:bg-slate-50 disabled:opacity-60"
            >
              {googleLoading ? (
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-slate-300 border-t-slate-600" />
              ) : (
                <GoogleIcon />
              )}
              {googleLoading ? "Connecting…" : "Continue with Google"}
            </button>
          </>
        )}
      </form>
    </AuthLayout>
  );
}
