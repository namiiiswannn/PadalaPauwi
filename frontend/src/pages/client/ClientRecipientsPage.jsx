import { useEffect, useState } from "react";
import { Edit2, Plus, Trash2 } from "lucide-react";
import api from "../../services/api";
import { useUndo } from "../../context/UndoContext";
import { PHILIPPINE_PROVINCES } from "../../utils/constants";
import {
  collapseSpaces,
  validateAddress,
  validateFullName,
  validatePhMobile,
  validateProvince,
} from "../../utils/validators";
import { AppLayout } from "../../components/layout/AppLayout";
import { Alert } from "../../components/ui/Alert";
import { FormField, inputClass } from "../../components/ui/FormField";
import { Modal } from "../../components/ui/Modal";

export function ClientRecipientsPage() {
  const { undoTick } = useUndo();
  const [recipients, setRecipients] = useState([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [name, setName] = useState("");
  const [address, setAddress] = useState("");
  const [province, setProvince] = useState("Metro Manila");
  const [contactNumber, setContactNumber] = useState("");
  const [dirty, setDirty] = useState({});
  const [error, setError] = useState("");

  const load = async () => {
    const res = await api.get("/recipients");
    setRecipients(res.data.recipients || []);
  };

  useEffect(() => {
    load();
  }, [undoTick]);

  const openCreate = () => {
    setEditing(null);
    setName("");
    setAddress("");
    setProvince("Metro Manila");
    setContactNumber("");
    setDirty({});
    setError("");
    setModalOpen(true);
  };

  const openEdit = (rec) => {
    setEditing(rec);
    setName(rec.name);
    setAddress(rec.address);
    setProvince(rec.province);
    setContactNumber(rec.contact_number);
    setDirty({});
    setError("");
    setModalOpen(true);
  };

  const nameErr = dirty.name ? validateFullName(name) : null;
  const addrErr = dirty.address ? validateAddress(address) : null;
  const provErr = dirty.province ? validateProvince(province) : null;
  const phoneErr = dirty.phone ? validatePhMobile(contactNumber) : null;

  const isFormValid =
    !validateFullName(name) &&
    !validateAddress(address) &&
    !validateProvince(province) &&
    !validatePhMobile(contactNumber);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setDirty({ name: true, address: true, province: true, phone: true });
    if (!isFormValid) return;

    setError("");
    try {
      const payload = {
        name: collapseSpaces(name),
        address: collapseSpaces(address),
        province,
        contact_number: contactNumber.trim(),
      };
      if (editing) {
        await api.put(`/recipients/${editing.recipient_id}`, payload);
      } else {
        await api.post("/recipients", payload);
      }
      setModalOpen(false);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not save recipient.");
    }
  };

  const handleDelete = async (id) => {
    setError("");
    try {
      await api.delete(`/recipients/${id}`);
      load();
    } catch (err) {
      setError(err.response?.data?.message || "Could not remove recipient.");
    }
  };

  return (
    <AppLayout
      breadcrumb="My Recipients"
      action={
        <button
          onClick={openCreate}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>Add Recipient</span>
        </button>
      }
    >
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-[var(--pp-primary)] font-display">
            Philippine Recipients Directory
          </h1>
          <p className="text-sm text-[var(--pp-muted)] mt-1">
            Recipients are delivery records only and do not require login accounts.
          </p>
        </div>

        {error && <Alert type="error" message={error} />}

        <div className="bg-[var(--pp-surface)] border border-[var(--pp-line)] rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[var(--pp-line)] bg-[var(--pp-subtle)] text-xs font-semibold text-[var(--pp-muted)]">
                  <th className="py-3 px-6">Recipient Name</th>
                  <th className="py-3 px-4">Street / Barangay / City</th>
                  <th className="py-3 px-4">Province</th>
                  <th className="py-3 px-4">PH Mobile Number</th>
                  <th className="py-3 px-6 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--pp-line)] text-sm">
                {recipients.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-[var(--pp-muted)]">
                      No saved recipients yet. Add a Philippine recipient to start
                      booking boxes.
                    </td>
                  </tr>
                ) : (
                  recipients.map((r) => (
                    <tr key={r.recipient_id} className="hover:bg-[var(--pp-subtle)]/50">
                      <td className="py-3 px-6 font-semibold">{r.name}</td>
                      <td className="py-3 px-4 text-[var(--pp-muted)]">{r.address}</td>
                      <td className="py-3 px-4 font-medium text-[var(--pp-primary)]">
                        {r.province}
                      </td>
                      <td className="py-3 px-4 font-mono text-xs text-[var(--pp-muted)]">
                        {r.contact_number}
                      </td>
                      <td className="py-3 px-6 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => openEdit(r)}
                            className="p-1.5 text-[var(--pp-muted)] hover:text-[var(--pp-primary)] rounded-md hover:bg-[var(--pp-subtle)]"
                            title="Edit recipient"
                            aria-label="Edit recipient"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            onClick={() => handleDelete(r.recipient_id)}
                            className="p-1.5 text-[var(--pp-muted)] hover:text-red-600 rounded-md hover:bg-red-500/10"
                            title="Delete recipient"
                            aria-label="Delete recipient"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      <Modal
        open={modalOpen}
        title={editing ? "Edit Recipient" : "Add Philippine Recipient"}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <FormField
            label="Full Name"
            helperText="Letters only, 2 to 100 characters"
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

          <FormField
            label="Complete Street / Barangay / City Address"
            helperText="At least 2 parts separated by commas"
            error={addrErr}
            required
          >
            <input
              type="text"
              value={address}
              onChange={(e) => {
                setAddress(e.target.value);
                setDirty((d) => ({ ...d, address: true }));
              }}
              placeholder="Blk 5 Lot 12 Mabini St., Brgy. San Roque, Tarlac City"
              className={inputClass(Boolean(addrErr))}
            />
          </FormField>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormField label="Province" error={provErr} required>
              <select
                value={province}
                onChange={(e) => {
                  setProvince(e.target.value);
                  setDirty((d) => ({ ...d, province: true }));
                }}
                className={inputClass(Boolean(provErr))}
              >
                {PHILIPPINE_PROVINCES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </FormField>

            <FormField
              label="PH Mobile Number"
              helperText="11 digits starting with 09"
              error={phoneErr}
              required
            >
              <input
                type="text"
                value={contactNumber}
                onChange={(e) => {
                  setContactNumber(e.target.value);
                  setDirty((d) => ({ ...d, phone: true }));
                }}
                placeholder="09171234567"
                className={inputClass(Boolean(phoneErr), "font-mono")}
              />
            </FormField>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-[var(--pp-line)]">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-xs font-semibold border border-[var(--pp-line)] rounded-md hover:bg-[var(--pp-subtle)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!isFormValid}
              className="px-4 py-2 text-xs font-semibold text-white bg-[var(--pp-accent)] rounded-md hover:bg-[var(--pp-accent-hover)] disabled:opacity-40"
            >
              {editing ? "Save Changes" : "Save Recipient"}
            </button>
          </div>
        </form>
      </Modal>
    </AppLayout>
  );
}
