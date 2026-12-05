import { useEffect, useState } from "react";
import { AlertTriangle, Banknote, CheckCircle2, Smartphone, Wallet } from "lucide-react";
import {
  canRecordCodCollection,
  isCodCollectionFlagged,
  recordCodCollected,
  validateCodCollectionInput,
} from "../api/orderApi";
import { useToast } from "./ToastContext";

const formatInr = (value) =>
  `₹${Number(value || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/**
 * Reusable COD collection status banner + "Record cash collected" trigger button.
 * Renders only for COD orders that are eligible, flagged, or have recorded COD telemetry.
 */
export function CodCollectionStatusBanner({ order, onRecordClick, compact = false }) {
  if (!order) return null;

  const isCod = String(order.paymentMethod || order.payment_method || "").trim().toUpperCase() === "COD";
  const paymentStatus = String(order.paymentStatus || order.payment || "").trim().toUpperCase();
  const flagged = isCodCollectionFlagged(order);
  const eligible = canRecordCodCollection(order) && !flagged;
  const hasPaidTelemetry =
    isCod &&
    paymentStatus === "PAID" &&
    (order.collectedAmount !== null && order.collectedAmount !== undefined || Boolean(order.collectedAt));

  if (!eligible && !flagged && !hasPaidTelemetry) {
    return null;
  }

  return (
    <div style={{ marginTop: compact ? 8 : 12, display: "flex", flexDirection: "column", gap: 8 }}>
      {flagged && (
        <div
          style={{
            background: "#fff7ed",
            border: "1px solid #fdba74",
            borderRadius: 8,
            padding: "10px 14px",
            color: "#9a3412",
            fontSize: 12.5,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, color: "#c2410c" }}>
            <AlertTriangle size={16} />
            <span>Amount differs from the order total; needs review.</span>
          </div>
          {order.collectedAmount !== null && order.collectedAmount !== undefined && (
            <div style={{ marginTop: 4, fontSize: 12 }}>
              Recorded <strong className="font-mono">{formatInr(order.collectedAmount)}</strong>
              {order.collectionMethod ? ` (${order.collectionMethod})` : ""}
              {order.expectedAmount !== null && order.expectedAmount !== undefined
                ? ` vs order total ${formatInr(order.expectedAmount)}`
                : ""}
              {order.collectedBy ? ` by ${order.collectedBy}` : ""}
              {order.collectedAt ? ` at ${new Date(order.collectedAt).toLocaleString("en-IN")}` : ""}.
            </div>
          )}
          <div style={{ marginTop: 4, fontSize: 11.5, color: "#9a3412" }}>
            A collection can be recorded once. A wrong entry needs to be fixed by support in the database for now.
          </div>
        </div>
      )}

      {hasPaidTelemetry && (
        <div
          style={{
            background: "#f0fdf4",
            border: "1px solid #bbf7d0",
            borderRadius: 8,
            padding: "10px 14px",
            color: "#166534",
            fontSize: 12.5,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700 }}>
            <CheckCircle2 size={15} />
            <span>COD Cash Collected</span>
          </div>
          <div style={{ marginTop: 3, fontSize: 12 }}>
            Recorded <strong className="font-mono">{formatInr(order.collectedAmount ?? order.totalAmount)}</strong>
            {order.collectionMethod ? ` via ${order.collectionMethod}` : ""}
            {order.collectedBy ? ` by ${order.collectedBy}` : ""}
            {order.collectedAt ? ` on ${new Date(order.collectedAt).toLocaleString("en-IN")}` : ""}.
          </div>
        </div>
      )}

      {eligible && onRecordClick && (
        <button
          type="button"
          className="primary-button"
          onClick={() => onRecordClick(order)}
          style={{
            width: compact ? "auto" : "100%",
            justifyContent: "center",
            background: "linear-gradient(135deg, #059669, #047857)",
            borderColor: "#047857",
            color: "#ffffff",
            padding: compact ? "7px 14px" : "9px 14px",
            fontSize: 12.5,
          }}
        >
          <Wallet size={14} /> Record cash collected
        </button>
      )}
    </div>
  );
}

/**
 * Shared modal for recording COD cash/UPI collection on a delivered COD order.
 * Calls POST /api/admin/orders/{orderId}/cod-collected.
 */
export default function CodCollectionModal({ order, isOpen, onClose, onSuccess }) {
  const toast = useToast();

  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("CASH");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [flaggedResult, setFlaggedResult] = useState(null);

  const expectedTotal = Number(order?.totalAmount ?? order?.grandTotal ?? order?.amount ?? 0);
  const orderId = order?.orderId ?? order?.id ?? order?.orderNumber;
  const orderLabel = order?.orderNumber || (orderId ? `ORD-${orderId}` : "");

  useEffect(() => {
    if (isOpen && order) {
      const total = Number(order.totalAmount ?? order.grandTotal ?? order.amount ?? 0);
      setAmount(Number.isFinite(total) ? total.toFixed(2) : "");
      setMethod("CASH");
      setError("");
      setFlaggedResult(null);
    }
  }, [isOpen, order]);

  if (!isOpen || !order) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");

    const validationError = validateCodCollectionInput({ amount, method });
    if (validationError) {
      setError(validationError);
      toast.error(validationError);
      return;
    }

    try {
      setSubmitting(true);
      const result = await recordCodCollected(orderId, { amount, method });
      onSuccess?.(result);

      const outcome = String(result?.outcome || "").toUpperCase();
      if (outcome === "FLAGGED") {
        setFlaggedResult(result);
        toast.warning("Amount differs from the order total; needs review.");
      } else {
        toast.success(result?.message || "Cash recorded; order marked PAID.");
        onClose?.();
      }
    } catch (err) {
      const status = err?.response?.status;
      const msg =
        status === 403
          ? err?.response?.data?.message || "Access denied (403): Admin privileges are required."
          : err?.response?.data?.message || err?.message || "Failed to record COD cash collection.";
      setError(msg);
      toast.error(msg);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="product-form-modal-luxury modal-animated"
        style={{ maxWidth: 540 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="luxury-modal-header">
          <div className="header-title-wrap">
            <div className="header-icon-box" style={{ background: "linear-gradient(135deg, #059669, #047857)" }}>
              <Wallet size={20} style={{ color: "#ffffff" }} />
            </div>
            <div className="header-texts">
              <h2>Record COD Cash Collected — {orderLabel}</h2>
              <p>POST /api/admin/orders/{orderId}/cod-collected • Delivered COD payment</p>
            </div>
          </div>
          <button type="button" className="header-close-btn" onClick={onClose}>
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="luxury-modal-body">
            {/* Expected Order Total Summary */}
            <div
              className="form-section-card"
              style={{
                background: "#f0fdf4",
                borderColor: "#bbf7d0",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <div>
                <span style={{ fontSize: 10.5, fontWeight: 800, color: "#166534", textTransform: "uppercase" }}>
                  Expected Order Total
                </span>
                <div style={{ fontSize: 12, color: "#15803d", marginTop: 2 }}>
                  Payment Method: <strong>{order.paymentMethod || "COD"}</strong> • Status:{" "}
                  <strong>{order.orderStatus || order.status || "DELIVERED"}</strong>
                </div>
              </div>
              <strong className="font-mono" style={{ fontSize: 22, color: "#065f46" }}>
                {formatInr(expectedTotal)}
              </strong>
            </div>

            {flaggedResult ? (
              <div
                style={{
                  background: "#fff7ed",
                  border: "1.5px solid #fb923c",
                  borderRadius: 10,
                  padding: "14px 16px",
                  color: "#9a3412",
                }}
              >
                <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 800, fontSize: 14, color: "#c2410c" }}>
                  <AlertTriangle size={18} />
                  <span>Amount differs from the order total; needs review.</span>
                </div>
                <p style={{ margin: "6px 0 10px 0", fontSize: 12.5, color: "#9a3412" }}>
                  {flaggedResult.message ||
                    "Amount differs from the order total; recorded and flagged for review. Payment status unchanged."}
                </p>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(2, 1fr)",
                    gap: 8,
                    background: "#ffffff",
                    border: "1px solid #fed7aa",
                    borderRadius: 8,
                    padding: "10px 12px",
                    fontSize: 12,
                  }}
                >
                  <div>
                    <span style={{ color: "#9a3412", display: "block" }}>Expected Amount</span>
                    <strong className="font-mono">{formatInr(flaggedResult.expectedAmount ?? expectedTotal)}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#9a3412", display: "block" }}>Collected Amount</span>
                    <strong className="font-mono">{formatInr(flaggedResult.collectedAmount)}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#9a3412", display: "block" }}>Collection Method</span>
                    <strong>{flaggedResult.collectionMethod || method}</strong>
                  </div>
                  <div>
                    <span style={{ color: "#9a3412", display: "block" }}>Payment Status</span>
                    <strong>{flaggedResult.paymentStatus || "PENDING"}</strong>
                  </div>
                </div>
              </div>
            ) : (
              <>
                {error && (
                  <div
                    style={{
                      background: "#fef2f2",
                      border: "1px solid #fecaca",
                      borderRadius: 8,
                      padding: "10px 14px",
                      color: "#b91c1c",
                      fontSize: 12.5,
                      fontWeight: 600,
                      marginBottom: 14,
                    }}
                  >
                    {error}
                  </div>
                )}

                <div className="luxury-form-grid" style={{ gridTemplateColumns: "1fr", gap: 14 }}>
                  <div className="input-field-wrap">
                    <label>Collection Method *</label>
                    <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 10 }}>
                      {[
                        { id: "CASH", label: "CASH", icon: Banknote, desc: "Physical cash received" },
                        { id: "UPI", label: "UPI", icon: Smartphone, desc: "UPI transfer received" },
                      ].map((opt) => {
                        const Icon = opt.icon;
                        const active = method === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setMethod(opt.id)}
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                              padding: "10px 14px",
                              borderRadius: 9,
                              border: active ? "2px solid #059669" : "1px solid #cbd5e1",
                              background: active ? "#ecfdf5" : "#ffffff",
                              color: active ? "#065f46" : "#334155",
                              cursor: "pointer",
                              textAlign: "left",
                            }}
                          >
                            <Icon size={18} />
                            <div>
                              <strong style={{ display: "block", fontSize: 13 }}>{opt.label}</strong>
                              <span style={{ fontSize: 11, color: active ? "#047857" : "#64748b" }}>{opt.desc}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="input-field-wrap">
                    <label>Amount Received (₹) *</label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      placeholder={expectedTotal.toFixed(2)}
                      required
                    />
                    <span style={{ fontSize: 11.5, color: "#64748b", marginTop: 4 }}>
                      Pre-filled with the order total. Exact match marks the order <strong>PAID</strong>; any difference
                      records and flags for review.
                    </span>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 14,
                    padding: "10px 12px",
                    borderRadius: 8,
                    background: "#f8fafc",
                    border: "1px solid #e2e8f0",
                    fontSize: 11.5,
                    color: "#475569",
                  }}
                >
                  A collection can be recorded once. A wrong entry needs to be fixed by support in the database for now.
                </div>
              </>
            )}
          </div>

          <div className="luxury-modal-footer">
            {flaggedResult ? (
              <button type="button" className="btn-luxury-submit" onClick={onClose}>
                Done / Close
              </button>
            ) : (
              <>
                <button type="button" className="btn-luxury-cancel" onClick={onClose} disabled={submitting}>
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn-luxury-submit"
                  disabled={submitting}
                  style={{ background: "linear-gradient(135deg, #059669, #047857)" }}
                >
                  <Wallet size={14} /> {submitting ? "Recording..." : "Record cash collected"}
                </button>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
