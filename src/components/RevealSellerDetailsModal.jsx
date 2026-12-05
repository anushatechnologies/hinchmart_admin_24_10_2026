import { useEffect, useState } from "react";
import {
  Check,
  Copy,
  Eye,
  Lock,
  ShieldAlert,
  ShieldCheck,
  X,
} from "lucide-react";
import { revealSellerSensitiveDetails } from "../api/sellerApi";

const MAX_REASON_LENGTH = 500;
const MIN_REASON_LENGTH = 5;

/**
 * Dialog that requests an audit reason and reveals unmasked seller PAN and bank
 * account details via POST /api/admin/sellers/{sellerId}/reveal-sensitive.
 * Revealed values live strictly in local component state and are cleared on close.
 */
export default function RevealSellerDetailsModal({
  isOpen,
  sellerId,
  sellerName,
  onClose,
}) {
  const [reason, setReason] = useState("");
  const [fieldError, setFieldError] = useState("");
  const [apiError, setApiError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [revealedData, setRevealedData] = useState(null);
  const [copiedField, setCopiedField] = useState("");

  const resetLocalState = () => {
    setReason("");
    setFieldError("");
    setApiError("");
    setSubmitting(false);
    setRevealedData(null);
    setCopiedField("");
  };

  useEffect(() => {
    if (!isOpen) {
      resetLocalState();
    }
  }, [isOpen, sellerId]);

  if (!isOpen) return null;

  const handleClose = () => {
    resetLocalState();
    onClose?.();
  };

  const handleCopy = async (fieldKey, value) => {
    if (!value || !navigator.clipboard) return;
    try {
      await navigator.clipboard.writeText(value);
      setCopiedField(fieldKey);
      setTimeout(() => {
        setCopiedField((prev) => (prev === fieldKey ? "" : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const trimmed = reason.trim().slice(0, MAX_REASON_LENGTH);
    setFieldError("");
    setApiError("");

    if (trimmed.length < MIN_REASON_LENGTH) {
      setFieldError(
        "A reason (at least 5 characters) is required to reveal seller details"
      );
      return;
    }

    try {
      setSubmitting(true);
      const data = await revealSellerSensitiveDetails(sellerId, trimmed);
      setRevealedData(data);
    } catch (err) {
      const status = err?.statusCode || err?.response?.status;
      const msg = err?.message || "Could not reveal seller details";

      if (status === 400) {
        setFieldError(msg);
      } else if (status === 401 || status === 403) {
        setApiError("Not allowed");
      } else {
        setApiError(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatTimestamp = (value) => {
    if (!value) return "—";
    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) return String(value);
    return parsed.toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "medium",
    });
  };

  const renderSensitiveRow = (label, fieldKey, value, helperText = "") => {
    const hasValue = value !== null && value !== undefined && String(value).trim() !== "";
    return (
      <div
        style={{
          padding: "12px 14px",
          background: "#f8fafc",
          border: "1px solid #e2e8f0",
          borderRadius: 10,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 12,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <div
            style={{
              fontSize: 11,
              fontWeight: 700,
              color: "#64748b",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
            }}
          >
            {label}
          </div>
          <div
            className="font-mono"
            style={{
              fontSize: 15,
              fontWeight: 800,
              color: hasValue ? "#0f172a" : "#94a3b8",
              marginTop: 3,
              wordBreak: "break-all",
            }}
          >
            {hasValue ? value : "Not entered"}
          </div>
          {helperText && (
            <div style={{ fontSize: 11, color: "#64748b", marginTop: 3 }}>
              {helperText}
            </div>
          )}
        </div>

        {fieldKey && hasValue && (
          <button
            type="button"
            className="btn-luxury-cancel"
            onClick={() => handleCopy(fieldKey, value)}
            style={{
              padding: "6px 10px",
              fontSize: 11.5,
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              flexShrink: 0,
              background: "#ffffff",
            }}
            title={`Copy ${label}`}
          >
            {copiedField === fieldKey ? (
              <>
                <Check size={13} style={{ color: "#16a34a" }} />
                <span style={{ color: "#16a34a" }}>Copied</span>
              </>
            ) : (
              <>
                <Copy size={13} />
                <span>Copy</span>
              </>
            )}
          </button>
        )}
      </div>
    );
  };

  return (
    <div
      className="modal-overlay"
      style={{ zIndex: 1250 }}
      onClick={handleClose}
    >
      <div
        className="product-form-modal-luxury modal-animated"
        style={{ maxWidth: 540 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="luxury-modal-header">
          <div className="header-title-wrap">
            <div
              className="header-icon-box"
              style={{
                background: revealedData
                  ? "linear-gradient(135deg, #059669, #047857)"
                  : "linear-gradient(135deg, #d97706, #b45309)",
              }}
            >
              {revealedData ? (
                <ShieldCheck size={20} style={{ color: "#ffffff" }} />
              ) : (
                <Lock size={20} style={{ color: "#ffffff" }} />
              )}
            </div>
            <div className="header-texts">
              <h2>Show full details</h2>
              <p>
                {sellerName ? `${sellerName} • ` : ""}
                Seller ID #{String(sellerId ?? "").replace(/^sel_/, "")}
              </p>
            </div>
          </div>
          <button
            type="button"
            className="header-close-btn"
            onClick={handleClose}
            aria-label="Close reveal dialog"
          >
            <X size={18} />
          </button>
        </div>

        {!revealedData ? (
          <form onSubmit={handleSubmit}>
            <div className="luxury-modal-body">
              <div
                style={{
                  display: "flex",
                  alignItems: "flex-start",
                  gap: 10,
                  padding: "11px 14px",
                  borderRadius: 10,
                  background: "#fffbeb",
                  border: "1px solid #fde68a",
                  color: "#92400e",
                  fontSize: 12.5,
                  marginBottom: 16,
                }}
              >
                <ShieldAlert
                  size={17}
                  style={{ flexShrink: 0, marginTop: 1, color: "#d97706" }}
                />
                <div>
                  <strong>This access will be recorded.</strong> Provide the operational reason for viewing unmasked PAN and bank account details.
                </div>
              </div>

              {apiError && (
                <div
                  role="alert"
                  style={{
                    padding: "10px 13px",
                    borderRadius: 9,
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#b91c1c",
                    fontSize: 12.5,
                    fontWeight: 600,
                    marginBottom: 14,
                  }}
                >
                  {apiError}
                </div>
              )}

              <div className="input-field-wrap full-width">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 6,
                  }}
                >
                  <label htmlFor="reveal-reason-input" style={{ margin: 0 }}>
                    Reason <span className="required-star">*</span>
                  </label>
                  <span style={{ fontSize: 11, color: "#64748b" }}>
                    {reason.trim().length}/{MAX_REASON_LENGTH}
                  </span>
                </div>
                <textarea
                  id="reveal-reason-input"
                  rows={3}
                  maxLength={MAX_REASON_LENGTH}
                  placeholder="e.g. Verify bank account before first payout"
                  value={reason}
                  onChange={(e) => {
                    setReason(e.target.value.slice(0, MAX_REASON_LENGTH));
                    if (fieldError) setFieldError("");
                    if (apiError) setApiError("");
                  }}
                  autoFocus
                  style={{
                    width: "100%",
                    padding: "10px 12px",
                    borderRadius: 9,
                    border: `1px solid ${fieldError ? "#dc2626" : "#cbd5e1"}`,
                    fontSize: 13,
                    resize: "vertical",
                    outline: "none",
                  }}
                />
                {fieldError ? (
                  <div
                    role="alert"
                    style={{
                      color: "#dc2626",
                      fontSize: 12,
                      fontWeight: 600,
                      marginTop: 6,
                    }}
                  >
                    {fieldError}
                  </div>
                ) : (
                  <div style={{ color: "#64748b", fontSize: 11.5, marginTop: 6 }}>
                    Minimum 5 characters after trimming. Values are cleared when this dialog closes.
                  </div>
                )}
              </div>
            </div>

            <div className="luxury-modal-footer">
              <button
                type="button"
                className="btn-luxury-cancel"
                onClick={handleClose}
                disabled={submitting}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="btn-luxury-submit"
                disabled={submitting}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 6,
                }}
              >
                <Eye size={14} />
                <span>{submitting ? "Revealing..." : "Show full details"}</span>
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="luxury-modal-body" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <div
                style={{
                  padding: "10px 13px",
                  borderRadius: 9,
                  background: "#ecfdf5",
                  border: "1px solid #a7f3d0",
                  color: "#065f46",
                  fontSize: 12,
                }}
              >
                Access recorded for <strong>{revealedData.revealedBy || "Admin"}</strong> at{" "}
                <strong>{formatTimestamp(revealedData.revealedAt)}</strong>. Closing this dialog clears these details from memory.
              </div>

              {renderSensitiveRow("PAN Number", "pan", revealedData.panNumber)}
              {renderSensitiveRow(
                "Bank Account Number",
                "account",
                revealedData.accountNumber
              )}
              {renderSensitiveRow("IFSC Code", "ifsc", revealedData.ifscCode)}
              {renderSensitiveRow(
                "Aadhaar (Masked)",
                "",
                revealedData.aadhaarMasked || "XXXX-XXXX-XXXX",
                "Always masked — the full Aadhaar number is not stored."
              )}
            </div>

            <div className="luxury-modal-footer">
              <button
                type="button"
                className="btn-luxury-submit"
                onClick={handleClose}
              >
                Close &amp; Clear
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
