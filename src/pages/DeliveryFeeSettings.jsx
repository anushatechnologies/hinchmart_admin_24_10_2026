import { Link } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import DeliveryFeeSettingsPanel from "../components/DeliveryFeeSettingsPanel";
import "../styles/pages.css";

export default function DeliveryFeeSettings() {
  return (
    <div>
      <div className="page-header">
        <div>
          <h1>Delivery Fee Settings</h1>
          <p>Flat-rate delivery charge per store shipment and free delivery threshold</p>
        </div>
        <Link to="/admin/settings" className="btn-secondary">
          <ArrowLeft size={15} /> All Settings
        </Link>
      </div>

      <div className="settings-content" style={{ maxWidth: 720 }}>
        <div className="settings-section">
          <div className="settings-section-heading">
            <div>
              <h3>Flat-Fee Delivery Configuration</h3>
              <p className="text-muted">Must be saved once after deploy; until then customers cannot place orders</p>
            </div>
            <span className="settings-section-index">DELIVERY FEE</span>
          </div>
          <div style={{ marginTop: 18 }}>
            <DeliveryFeeSettingsPanel />
          </div>
        </div>
      </div>
    </div>
  );
}
