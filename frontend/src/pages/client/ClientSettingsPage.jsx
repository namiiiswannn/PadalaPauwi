import { useState } from "react";
import { ShieldCheck } from "lucide-react";
import api from "../../services/api";
import { useAuth } from "../../context/AuthContext";
import { formatDateShort } from "../../utils/format";
import {
  collapseSpaces,
  validateFullName,
  validateSenderContact,
} from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";

export function ClientSettingsPage() {
  const { user, setUser } = useAuth();
  const [name, setName] = useState(user?.name || "");
  const [contactNumber, setContactNumber] = useState(user?.contact_number || "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });

  if (!user) return null;

  const nameErr = validateFullName(name);
  const contactErr = validateSenderContact(contactNumber);
  const isValid = !nameErr && !contactErr;

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isValid) return;

    setSaving(true);
    setMsg({ type: "", text: "" });
    try {
      const res = await api.patch("/auth/me", {
        name: collapseSpaces(name),
        contact_number: contactNumber.trim(),
      });
      if (res.data?.user) {
        setUser(res.data.user);
      }
      setMsg({ type: "success", text: "Profile details saved." });
    } catch (err) {
      setMsg({
        type: "error",
        text: err.response?.data?.message || "Could not update profile.",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppLayout breadcrumb="Account Settings">
      <div className="max-w-2xl space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Sender Account Settings
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Update your contact details and review your RA 10173 privacy consent.
          </p>
        </div>

        {msg.text && <Alert type={msg.type} message={msg.text} />}

        <form
          onSubmit={handleSave}
          className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6 space-y-4"
        >
          <h2 className="text-sm font-semibold text-[var(--pp-primary)]">
            Profile Information
          </h2>
          <FormField
            label="Full Name"
            helperText="Letters only, 2 to 100 characters"
            error={nameErr}
            required
          >
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Juan Dela Cruz"
              className={inputClass(Boolean(nameErr))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <FormField label="Email Address">
              <input
                type="email"
                disabled
                value={user.email || ""}
                className={inputClass(false, "opacity-60")}
              />
            </FormField>
            <FormField
              label="Overseas Contact Number"
              helperText="Country code + digits, no spaces"
              error={contactErr}
              required
            >
              <input
                type="text"
                value={contactNumber}
                onChange={(e) => setContactNumber(e.target.value)}
                placeholder="+971501234567"
                className={inputClass(Boolean(contactErr), "font-mono")}
              />
            </FormField>
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={!isValid || saving}
              className="px-5 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
            >
              {saving ? "Saving..." : "Save Profile"}
            </button>
          </div>
        </form>

        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg p-6">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-[var(--pp-accent)] shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-semibold text-[var(--pp-primary)]">
                Data Privacy Act (RA 10173) Consent
              </h3>
              <p className="text-xs text-[var(--pp-muted)] mt-1 leading-relaxed">
                Consent recorded on{" "}
                <span className="font-mono">
                  {formatDateShort(user.created_at)}
                </span>
                . Your personal contact information and recipient addresses are never
                exposed on the public tracking page.
              </p>
            </div>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}
