import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { PublicHeader } from "../../components/layout/PublicHeader";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";
import { useAuth } from "../../context/AuthContext";
import {
  validateConfirmPassword,
  validateEmail,
  validateFullName,
  validatePassword,
  validateSenderContact,
} from "../../utils/validators";

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [contactNumber, setContactNumber] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [consent, setConsent] = useState(false);
  const [dirty, setDirty] = useState({});
  const [serverErrors, setServerErrors] = useState({});
  const [generalError, setGeneralError] = useState("");
  const [loading, setLoading] = useState(false);

  const nameErr = serverErrors.name || (dirty.name ? validateFullName(name) : null);
  const emailErr = serverErrors.email || (dirty.email ? validateEmail(email) : null);
  const contactErr =
    serverErrors.contact_number || (dirty.contact ? validateSenderContact(contactNumber) : null);
  const passErr = serverErrors.password || (dirty.password ? validatePassword(password) : null);
  const confirmErr =
    serverErrors.confirm_password ||
    (dirty.confirm ? validateConfirmPassword(password, confirmPassword) : null);
  const consentErr =
    serverErrors.privacy_consent ||
    (dirty.consent && !consent ? "You must agree to the data privacy notice." : null);

  const isValid =
    validateFullName(name) === null &&
    validateEmail(email) === null &&
    validateSenderContact(contactNumber) === null &&
    validatePassword(password) === null &&
    validateConfirmPassword(password, confirmPassword) === null &&
    consent;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setDirty({
      name: true,
      email: true,
      contact: true,
      password: true,
      confirm: true,
      consent: true,
    });
    if (!isValid) return;

    setLoading(true);
    setServerErrors({});
    setGeneralError("");
    try {
      await register({
        name,
        email,
        contact_number: contactNumber,
        password,
        confirm_password: confirmPassword,
        privacy_consent: consent,
      });
      navigate("/client/dashboard");
    } catch (err) {
      if (err.response?.data?.errors) {
        setServerErrors(err.response.data.errors);
      } else {
        setGeneralError(err.response?.data?.message || "Registration failed.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--pp-canvas)] text-[var(--pp-text)] flex flex-col">
      <PublicHeader />

      <main className="flex-1 flex items-center justify-center p-4 sm:p-6">
        <div className="w-full max-w-lg bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 sm:p-8">
          <div className="text-xs font-semibold text-[var(--pp-accent)] mb-1">
            OFW Sender Registration
          </div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Create your sender account
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            All fields follow strict validation formats for accurate cargo manifests.
          </p>

          {generalError && (
            <div className="mt-4">
              <Alert type="error" message={generalError} />
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-4">
            <FormField
              label="Full Name"
              helperText="2 to 100 letters only, no digits"
              error={nameErr}
              required
            >
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setDirty((d) => ({ ...d, name: true }));
                }}
                placeholder="Juan Dela Cruz"
                className={inputClass(Boolean(nameErr))}
              />
            </FormField>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Email Address"
                helperText="Valid email, max 100 characters"
                error={emailErr}
                required
              >
                <input
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setDirty((d) => ({ ...d, email: true }));
                  }}
                  placeholder="juan@example.com"
                  className={inputClass(Boolean(emailErr))}
                />
              </FormField>

              <FormField
                label="Sender Contact Number"
                helperText="Country code + digits, no spaces (or 09XXXXXXXXX)"
                error={contactErr}
                required
              >
                <input
                  type="text"
                  value={contactNumber}
                  onChange={(e) => {
                    setContactNumber(e.target.value);
                    setDirty((d) => ({ ...d, contact: true }));
                  }}
                  placeholder="+971501234567"
                  className={inputClass(Boolean(contactErr), "font-mono")}
                />
              </FormField>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <FormField
                label="Password"
                helperText="8-64 chars: upper, lower, digit & special (@$!%*?&#)"
                error={passErr}
                required
              >
                <input
                  type="password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setDirty((d) => ({ ...d, password: true }));
                  }}
                  placeholder="Min. 8 characters"
                  className={inputClass(Boolean(passErr))}
                />
              </FormField>

              <FormField
                label="Confirm Password"
                helperText="Must match password exactly"
                error={confirmErr}
                required
              >
                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(e) => {
                    setConfirmPassword(e.target.value);
                    setDirty((d) => ({ ...d, confirm: true }));
                  }}
                  placeholder="Min. 8 characters"
                  className={inputClass(Boolean(confirmErr))}
                />
              </FormField>
            </div>

            <div className="space-y-1">
              <label className="flex items-start gap-3 p-3.5 rounded-md bg-[var(--pp-subtle)] border border-[var(--pp-line)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => {
                    setConsent(e.target.checked);
                    setDirty((d) => ({ ...d, consent: true }));
                  }}
                  className="mt-0.5 h-4 w-4 rounded border-[var(--pp-line)] text-[var(--pp-accent)]"
                />
                <span className="text-xs text-[var(--pp-muted)] leading-relaxed">
                  I consent to the collection and processing of my sender and recipient delivery
                  information by PadalaPauwi Cargo in accordance with the{" "}
                  <strong className="text-[var(--pp-text)]">
                    Data Privacy Act of 2012 (Republic Act No. 10173)
                  </strong>
                  .
                </span>
              </label>
              {consentErr && (
                <p className="text-xs text-red-600 dark:text-red-400 font-medium">{consentErr}</p>
              )}
            </div>

            <button
              type="submit"
              disabled={!isValid || loading}
              className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors disabled:opacity-40"
            >
              {loading ? "Creating Account..." : "Register Sender Account"}
            </button>
          </form>

          <div className="mt-6 pt-4 border-t border-[var(--pp-line)] flex items-center justify-between text-xs text-[var(--pp-muted)]">
            <span>Already registered?</span>
            <Link to="/login" className="font-semibold text-[var(--pp-primary)] hover:underline">
              Sign in instead →
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}
