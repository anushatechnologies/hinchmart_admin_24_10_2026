# HinchMart Admin & Checkout API Launch Guide (Flat-Fee Mode)

Written for the frontend developer(s) building the admin panel, and the customer app for Section 3.

All admin endpoints need an **admin login token**: `Authorization: Bearer <token>`, from a user with the `ADMIN` role. Every response uses the same wrapper:

```json
{
  "success": true,
  "statusCode": 200,
  "message": "…",
  "data": { … },
  "timestamp": "2026-12-05T10:00:00.000Z"
}
```

Errors return `"success": false` with `statusCode` and `message`, and no `data`.

---

## 1. Delivery fee settings (new)

Admin screen: **Settings → Delivery fee**. **Must be saved once after deploy**; until then customers can't place orders.

### 1a. Get current settings
**`GET /api/admin/delivery/fee-settings`**

**Response 200: not set up yet**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Delivery fee is not set up yet; checkout is blocked until it is saved",
  "data": {
    "configured": false
  },
  "timestamp": "2026-12-05T10:00:00.000Z"
}
```

**Response 200: set up**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Delivery fee settings",
  "data": {
    "configured": true,
    "flatFee": 199.00,
    "freeAbove": 5000.00,
    "freeAboveBasis": "PER_STORE",
    "updatedBy": "admin@hinchmart.com",
    "updatedAt": "2026-12-05T15:30:12.345"
  },
  "timestamp": "2026-12-05T10:00:00.000Z"
}
```

### 1b. Save settings
**`PUT /api/admin/delivery/fee-settings`**

**Request body**
```json
{
  "flatFee": 199,
  "freeAbove": 5000,
  "freeAboveBasis": "PER_STORE"
}
```

| Field | Type | Required | Rules | Meaning |
|---|---|---|---|---|
| `flatFee` | number | **Yes** | ≥ 0, ≤ 10,00,000, max 2 decimals | Delivery charge **per store shipment**, before GST (18% GST is added automatically) |
| `freeAbove` | number or `null` | No | ≥ 0, ≤ 10,00,000, max 2 decimals | Goods value (after discount, before GST) at which delivery becomes **free**. `null` or omitted = **never free** |
| `freeAboveBasis` | `"PER_STORE"` or `"CART"` | No (default `PER_STORE`) | | `PER_STORE`: each store's goods value is compared. `CART`: the whole cart's goods value is compared |

**Response 200**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Delivery fee settings saved",
  "data": {
    "configured": true,
    "flatFee": 199.00,
    "freeAbove": 5000.00,
    "freeAboveBasis": "PER_STORE",
    "updatedBy": "admin@hinchmart.com",
    "updatedAt": "2026-12-05T15:30:12.345"
  },
  "timestamp": "2026-12-05T15:30:12.350Z"
}
```

**Response 400: validation error** (message tells which field)

| `message` | Cause |
|---|---|
| `flatFee is required` | `flatFee` missing |
| `flatFee must not be negative` / `freeAbove must not be negative` | Negative value |
| `flatFee must have at most 2 decimals` | e.g. `199.999` |
| `flatFee must not exceed 1000000.00` | Typo such as an extra zero |
| `Request body is required` | Empty body |

**Response 403:** the user isn't an admin.

---

## 2. Manual delivery status

With HinchExpress off, admins move orders through delivery by hand.

**`PUT /api/admin/orders/{orderId}/status`** (or `PATCH`, same body)

**Request body**
```json
{
  "status": "DISPATCHED",
  "carrierName": "HinchMart Logistics",
  "vehicleNumber": "TS09AB1234",
  "driverName": "Ramesh",
  "trackingNumber": "HM-TRK-1001",
  "estimatedDelivery": "2026-12-06T18:00:00",
  "location": "Madhapur Yard",
  "description": "Loaded and dispatched"
}
```

| Field | Required | Notes |
|---|---|---|
| `status` | **Yes** | Delivery flow: **`DISPATCHED` → `IN_TRANSIT` → `DELIVERED`**. `DELIVERED` is allowed only from `DISPATCHED` or `IN_TRANSIT`, and only by admins |
| `carrierName`, `vehicleNumber`, `driverName`, `trackingNumber` | No | Shown to the customer on the order |
| `estimatedDelivery` | No | Date-time format `yyyy-MM-ddTHH:mm:ss`; an invalid value is ignored |
| `location`, `description` | No | Text for the tracking checkpoint the customer sees |

**Response 200:** `data` is the full updated order. It includes `orderStatus`, `paymentStatus`, the driver, vehicle and tracking fields, and `checkpoints`.

**Errors:**
- **409:** trying to cancel through this endpoint (use `POST /api/admin/orders/{id}/cancel`).
- **400:** `DELIVERED` from the wrong status (message explains).
- **404:** order not found.

**Cancel an order:** `POST /api/admin/orders/{orderId}/cancel`. Optional body: `{"location": "Admin Panel", "description": "Reason…"}`.
- Online-paid orders are refunded.
- Uncollected COD orders become payment status **`NOT_COLLECTED`**.

---

## 3. For the customer app: checkout response changes

**`POST /api/checkout/preview`**: the existing endpoint gained new fields per store group (`data.storeGroups[]`):

```json
{
  "storeId": 10,
  "storeName": "Deccan Ceramics Store",
  "subtotal": 1500.00,
  "deliveryCharge": 199.00,
  "freightGst": 35.82,
  "craneUnloadingCharge": 0,
  "freeDelivery": false,
  "freeDeliveryRemaining": 3500.00,
  "grandTotal": 2004.82,
  "canCheckout": true
}
```

| New field | Meaning | UI |
|---|---|---|
| `freeDelivery` | `true` when this shipment's delivery is free | "Free delivery" badge |
| `freeDeliveryRemaining` | Goods value still needed for free delivery; absent if already free or no threshold | "Add ₹3,500 more for free delivery" |

**New block reason:** if `data.canPlaceOrder` is `false` with `orderBlockCategory: "DELIVERY_FEE_NOT_CONFIGURED"`, show `orderBlockReason` ("Delivery charges are being set up. Please try again shortly.").

**Removed in flat-fee mode:** `DELIVERY_PRICING_HELD`, `DELIVERY_VEHICLE_INELIGIBLE`, `DELIVERY_MEASUREMENT_MISSING`, `DELIVERY_COVERAGE_UNSUPPORTED`, `DELIVERY_ROUTING_UNAVAILABLE`. `vehicleCount` is now `null`.

---

## 4. Admin screens hidden while HinchExpress is off

These return 404 or stay empty, so they are hidden in the admin panel while HinchExpress is off:
- Hubs (`/api/admin/hubs`)
- Outbox (`/api/admin/outbox/*`)
- Delivery review (`/api/admin/delivery/orders/delivery-review`)
- Delivery cancelled (`/api/admin/delivery/orders/delivery-cancelled`)
- COD mismatches (`/api/admin/delivery/orders/cod-mismatches`)
- Vehicle, service-area, pricing-profile, and rate screens (`/api/admin/delivery/vehicles`, etc.)

---

## 5. Mark COD cash collected (new)

Admin screen: on a delivered COD order, a **"Record cash collected"** button.

**`POST /api/admin/orders/{orderId}/cod-collected`**
Header: `Authorization: Bearer <admin token>` (`ADMIN` role).

**Request body**
```json
{
  "amount": 2004.82,
  "method": "CASH"
}
```

| Field | Type | Required | Rules |
|---|---|---|---|
| `amount` | number | **Yes** | ≥ 0, max 2 decimals: the cash or UPI actually received |
| `method` | string | **Yes** | `"CASH"` or `"UPI"` (any case) |

**Response 200: exact amount (equals the order total) → order is `PAID`**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Cash recorded; order marked PAID.",
  "data": {
    "outcome": "PAID",
    "orderId": 301,
    "orderNumber": "ORD-301",
    "orderStatus": "DELIVERED",
    "paymentStatus": "PAID",
    "expectedAmount": 2004.82,
    "collectedAmount": 2004.82,
    "collectionMethod": "CASH",
    "collectedAt": "2026-12-05T15:30:12.345",
    "collectedBy": "admin@hinchmart.com",
    "message": "Cash recorded; order marked PAID."
  },
  "timestamp": "2026-12-05T15:30:12.350Z"
}
```

**Response 200: different amount → recorded, flagged for review, payment stays `PENDING`**
```json
{
  "success": true,
  "statusCode": 200,
  "message": "Amount differs from the order total; recorded and flagged for review. Payment status unchanged.",
  "data": {
    "outcome": "FLAGGED",
    "orderId": 301,
    "orderNumber": "ORD-301",
    "orderStatus": "DELIVERED",
    "paymentStatus": "PENDING",
    "expectedAmount": 2004.82,
    "collectedAmount": 2000.00,
    "collectionMethod": "UPI",
    "collectedAt": "2026-12-05T15:30:12.345",
    "collectedBy": "admin@hinchmart.com",
    "message": "Amount differs from the order total; recorded and flagged for review. Payment status unchanged."
  },
  "timestamp": "2026-12-05T15:30:12.350Z"
}
```

**Errors (`"success": false`, `message` explains):**
- `400`: Missing or invalid input (`amount is required`, `amount must not be negative`, `amount must have at most 2 decimals`, `method must be CASH or UPI`, `Request body with amount and method is required`)
- `404`: Unknown order (`Order not found with id: 301`)
- `409`: Not a COD order (`Order #301 is not cash on delivery (payment method RAZORPAY).`)
- `409`: Not delivered yet (`Order #301 is IN_TRANSIT; cash can be recorded only after it is DELIVERED.`)
- `409`: Already paid (`Order #301 is already PAID.`)
- `409`: Already recorded once (`Cash for order #301 was already recorded (2000.00 by UPI at …).`)
- `403`: Not an admin
