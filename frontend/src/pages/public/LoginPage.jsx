import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Boxes,
  CreditCard,
  Lock,
  PackageCheck,
  Shield,
  Ship,
  Truck,
  Users,
} from "lucide-react";
import { PublicHeader } from "../../components/layout/PublicHeader";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";
import { useAuth } from "../../context/AuthContext";
import { getHomeRouteForRole } from "../../utils/permissions";
import { validateEmail } from "../../utils/validators";

const DEMO_ROLES = [
  {
    role: "admin",
    email: "admin@padalapauwi.ph",
    title: "Admin",
    desc: "Full access, staff management, reports & all logs",
    Icon: Shield,
  },
  {
    role: "pickup_staff",
    email: "pickup@padalapauwi.ph",
    title: "Pickup Staff",
    desc: "Bookings waiting pickup, mark boxes picked up",
    Icon: PackageCheck,
  },
  {
    role: "shipment_staff",
    email: "shipment@padalapauwi.ph",
    title: "Shipment Staff",
    desc: "Batches, assign picked-up boxes, transit & customs",
    Icon: Boxes,
  },
  {
    role: "delivery_staff",
    email: "delivery@padalapauwi.ph",
    title: "Delivery Staff",
    desc: "Customs clearance to out for delivery & delivered",
    Icon: Truck,
  },
  {
    role: "payment_staff",
    email: "payment@padalapauwi.ph",
    title: "Payment Staff",
    desc: "Record, verify & reject booking payments",
    Icon: CreditCard,
  },
  {
    role: "client",
    email: "clarissa.santos@ofwmail.com",
    title: "OFW Sender",
    desc: "Recipients, book boxes, submit GCash/bank payments",
    Icon: Users,
  },
];

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const emailErr = dirty ? validateEmail(email) : null;
  const passErr = dirty && !password.trim() ? "Password is required." : null;
  const isValid = validateEmail(email) === null && password.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setDirty(true);
    if (!isValid) return;

    setLoading(true);
    setError("");
    try {
      const user = await login(email, password);
      navigate(getHomeRouteForRole(user.role));
    } catch (err) {
      setError(err.response?.data?.message || "Incorrect email or password.");
    } finally {
      setLoading(false);
    }
  };

  const handleDemoSignIn = async (demoEmail) => {
    setEmail(demoEmail);
    setPassword("Padala@2026");
    setLoading(true);
    setError("");
    try {
      const user = await login(demoEmail, "Padala@2026");
      navigate(getHomeRouteForRole(user.role));
    } catch (err) {
      setError(
        err.response?.data?.message ||
          "Could not reach the backend API. Make sure backend and MySQL are running."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--pp-canvas)] text-[var(--pp-text)] flex flex-col">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          {/* Left Form */}
          <div className="lg:col-span-6 p-6 sm:p-10 flex flex-col justify-center">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--pp-accent)] mb-2">
              <Ship className="w-4 h-4" />
              <span>PadalaPauwi Portal Access</span>
            </div>
            <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
              Sign in to your account
            </h1>
            <p className="text-sm text-[var(--pp-muted)] mt-1">
              Access sender booking management or job-specific staff workflows.
            </p>

            {error && (
              <div className="mt-4">
                <Alert type="error" message={error} />
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <FormField
                label="Email Address"
                helperText="Registered email address, lowercase"
                error={emailErr}
                required
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  onBlur={() => setDirty(true)}
                  placeholder="juan@example.com"
                  className={inputClass(Boolean(emailErr))}
                />
              </FormField>

              <FormField
                label="Password"
                helperText="Enter your account password"
                error={passErr}
                required
              >
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  onBlur={() => setDirty(true)}
                  placeholder="Min. 8 characters"
                  className={inputClass(Boolean(passErr))}
                />
              </FormField>

              <button
                type="submit"
                disabled={!isValid || loading}
                className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors disabled:opacity-40"
              >
                {loading ? "Signing in..." : "Sign In"}
              </button>
            </form>

            <div className="mt-6 pt-5 border-t border-[var(--pp-line)] flex items-center justify-between text-xs text-[var(--pp-muted)]">
              <span>New OFW sender?</span>
              <Link
                to="/register"
                className="font-semibold text-[var(--pp-accent)] hover:underline"
              >
                Create sender account →
              </Link>
            </div>
          </div>

          {/* Right One-Click Role Walkthrough (calls real MySQL /api/auth/login) */}
          <div className="lg:col-span-6 bg-[var(--pp-nav-bg)] text-white p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="text-xs font-semibold text-teal-300 mb-1">
                One-Click Role Walkthrough
              </div>
              <h2 className="text-lg font-bold font-display">6 Job-Specific Demo Accounts</h2>
              <p className="text-xs text-slate-300 mt-1.5 leading-relaxed">
                Each staff role sees only its own work queue and permitted fields.
              </p>

              <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {DEMO_ROLES.map(({ role, email: demoEmail, title, desc, Icon }) => (
                  <button
                    key={role}
                    type="button"
                    disabled={loading}
                    onClick={() => handleDemoSignIn(demoEmail)}
                    className={`text-left p-3 rounded-md border transition-colors flex items-start gap-2.5 disabled:opacity-60 ${
                      role === "client"
                        ? "bg-[var(--pp-accent)] hover:bg-[var(--pp-accent-hover)] border-white/20"
                        : "bg-white/10 hover:bg-white/15 border-white/15"
                    }`}
                  >
                    <Icon className="w-4 h-4 text-teal-300 mt-0.5 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">{title}</div>
                      <div className="text-[11px] text-slate-200/90 mt-0.5 leading-snug">
                        {desc}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 pt-4 border-t border-white/10 text-[11px] text-slate-300 flex items-center gap-2">
              <Lock className="w-3.5 h-3.5 text-teal-300 shrink-0" />
              <span>Recipients do not need an account—use Public Tracking.</span>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
