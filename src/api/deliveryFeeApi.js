import api from "./axios";

const unwrapData = (payload) =>
  payload?.data !== undefined ? payload.data : payload;

/**
 * Fetch current flat-fee delivery settings (GET /api/admin/delivery/fee-settings).
 */
export const getDeliveryFeeSettings = async () => {
  const response = await api.get("/admin/delivery/fee-settings");
  return unwrapData(response.data);
};

/**
 * Save flat-fee delivery settings (PUT /api/admin/delivery/fee-settings).
 */
export const saveDeliveryFeeSettings = async (payload) => {
  const response = await api.put("/admin/delivery/fee-settings", payload);
  return unwrapData(response.data);
};

export default {
  getDeliveryFeeSettings,
  saveDeliveryFeeSettings,
};
