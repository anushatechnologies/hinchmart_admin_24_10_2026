import { useEffect, useState } from "react";
import { AlertTriangle, CheckCircle2, RotateCcw, Save } from "lucide-react";
import { getDeliveryFeeSettings, saveDeliveryFeeSettings } from "../api/deliveryFeeApi";
import { useToast } from "./ToastContext";

const MAX_AMOUNT = 1000000;
const DECIMAL_RE = /^\d+(\.\d{1,2})?$/;

/**
 * Reusable Delivery Fee configuration form (Settings -> Delivery fee).
 */
export default function DeliveryFeeSettingsPanel({ onStatusChange }) {
  const toast = useToast();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [configured, setConfigured] = useState(true);
  const [meta, setMeta] = useState({ updatedBy: "", updatedAt: "" });

  const [form, setForm] = useState({
    flatFee: "",
    freeAbove: "",
    freeAboveBasis: "PER_STORE",
  });

  const emitStatusUpdate = (data) => {
    const isConfigured = Boolean(data?.configured);
    onStatusChange?.(isConfigured);
    if (typeof window !== "undefined") {
      window.dispatchEvent(
        new CustomEvent("hinchmart:delivery_fee_updated", {
          detail: data || { configured: isConfigured },
        })
      );
    }
  };

  const loadSettings = async () => {
    try {
      setLoading(true);
      setError("");
      const data = await getDeliveryFeeSettings();
      const isConfigured = Boolean(data?.configured);
      setConfigured(isConfigured);
      emitStatusUpdate(data);

      if (isConfigured) {
        setForm({
          flatFee: data.flatFee ?? "",
          freeAbove: data.freeAbove ?? "",
          freeAboveBasis: data.freeAboveBasis || "PER_STORE",
        });
        setMeta({
          updatedBy: data.updatedBy || "",
          updatedAt: data.updatedAt || "",
        });
      }
    } catch (err) {
      const msg =
        err?.response?.status === 403
          ? "Access denied (403): Admin privileges are required."
          : err?.response?.data?.message || err?.message || "Failed to load delivery fee settings.";
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const validate = () => {
    const rawFlat = String(form.flatFee).trim();
    if (!rawFlat) return "flatFee is required";
    const flatNum = Number(rawFlat);
    if (Number.isNaN(flatNum)) return "flatFee must be a valid number";
    if (flatNum < 0) return "flatFee must not be negative";
    if (flatNum > MAX_AMOUNT) return "flatFee must not exceed 1000000.00";
    if (!DECIMAL_RE.test(rawFlat)) return "flatFee must have at most 2 decimals";

    const rawFree = String(form.freeAbove).trim();
    if (rawFree !== "") {
      const freeNum = Number(rawFree);
      if (Number.isNaN(freeNum)) return "freeAbove must be a valid number";
      if (freeNum < 0) return "freeAbove must not be negative";
      if (freeNum > MAX_AMOUNT) return "freeAbove must not exceed 1000000.00";
      if (!DECIMAL_RE.test(rawFree)) return "freeAbove must have at most 2 decimals";
    }
    return null;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const validationError = validate();
    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    try {
      setSaving(true);
      setError("");
      const rawFree = String(form.freeAbove).trim();
      const payload = {
        flatFee: Number(form.flatFee),
        freeAbove: rawFree === "" ? null : Number(rawFree),
        freeAboveBasis: form.freeAboveBasis || "PER_STORE",
      };

      const saved = await saveDeliveryFeeSettings(payload);
      const isConfigured = Boolean(saved?.configured ?? true);
      setConfigured(isConfigured);
      setForm({
        flatFee: saved?.flatFee ?? payload.flatFee,
        freeAbove: saved?.freeAbove ?? "",
        freeAboveBasis: saved?.freeAboveBasis || payload.freeAboveBasis,
      });
      setMeta({
        updatedBy: saved?.updatedBy || "",
        updatedAt: saved?.updatedAt || "",
      });
      emitStatusUpdate(saved || { configured: isConfigured });
      toast.success("Delivery fee settings saved");
    } catch (err) {
      const msg =
        err?.response?.status === 403
          ? "Access denied (403): Admin privileges are required."
          : err?.response?.data?.message || err?.message || "Failed to save delivery fee settings.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      {!loading && !configured && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 10,
            padding: "12px 16px",
            borderRadius: 8,
            background: "#fef2f2",
            border: "1px solid #fecaca",
            color: "#b91c1c",
            fontWeight: 600,
            fontSize: 13,
            marginBottom: 16,
          }}
        >
          <AlertTriangle size={18} />
          <span>Delivery fee not set: customers cannot place orders.</span>
        </div>
      )}

      {error && (
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            padding: "12px 16px",
            borderRadius: 8,
            background: "rgba(239, 68, 68, 0.08)",
            border: "1px solid rgba(239, 68, 68, 0.25)",
            color: "#ef4444",
            marginBottom: 16,
            fontSize: 13,
            fontWeight: 500,
          }}
        >
          <span>{error}</span>
          <button
            type="button"
            className="btn-secondary"
            style={{ padding: "5px 10px", fontSize: 12, height: "auto" }}
            onClick={loadSettings}
          >
            <RotateCcw size={13} /> Retry
          </button>
        </div>
      )}

      {loading ? (
        <div className="loading-state-container" style={{ padding: "32px 0" }}>
          <div className="spinner"></div>
          <p>Loading delivery fee settings...</p>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="settings-form">
          <div className="form-group">
            <label>Delivery fee (₹) *</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1000000"
              placeholder="e.g. 199"
              value={form.flatFee}
              onChange={(e) => setForm({ ...form, flatFee: e.target.value })}
              required
            />
            <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
              Charged per store shipment before GST (18% GST is added automatically).
            </div>
          </div>

          <div className="form-group">
            <label>Free delivery above (₹, optional)</label>
            <input
              type="number"
              step="0.01"
              min="0"
              max="1000000"
              placeholder="e.g. 5000 (leave blank if never free)"
              value={form.freeAbove}
              onChange={(e) => setForm({ ...form, freeAbove: e.target.value })}
            />
            <div style={{ fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
              Goods value (after discount, before GST) at which delivery becomes free. Leave empty for never free.
            </div>
          </div>

          <div className="form-group">
            <label>Free delivery is based on</label>
            <select
              value={form.freeAboveBasis}
              onChange={(e) => setForm({ ...form, freeAboveBasis: e.target.value })}
            >
              <option value="PER_STORE">Each store (PER_STORE)</option>
              <option value="CART">Whole cart (CART)</option>
            </select>
          </div>

          {configured && meta.updatedBy && (
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, color: "#475569" }}>
              <CheckCircle2 size={15} color="#16a34a" />
              <span>
                Last changed by <strong>{meta.updatedBy}</strong> on{" "}
                <strong>{meta.updatedAt ? new Date(meta.updatedAt).toLocaleString("en-IN") : "—"}</strong>
              </span>
            </div>
          )}

          <div style={{ display: "flex", justifyContent: "flex-end", gap: 10, marginTop: 4 }}>
            <button type="button" className="btn-secondary" onClick={loadSettings} disabled={saving}>
              <RotateCcw size={14} /> Reload
            </button>
            <button type="submit" className="primary-button" disabled={saving}>
              <Save size={15} /> {saving ? "Saving..." : "Save Delivery Fee Settings"}
            </button>
          </div>
        </form>
      )}
    </div>
  );
}
