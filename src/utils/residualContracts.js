import { ORDER_STATUSES, isSafeImageUrl } from "./formContracts.js";

export { isSafeImageUrl };

export const ORDER_CONFIRMED_STATUSES = Object.freeze([
  "CONFIRMED",
  "QUALITY_CHECK",
  "PACKED",
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
]);

export const ORDER_SHIPPED_STATUSES = Object.freeze([
  "SHIPPED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
]);

export const ORDER_TERMINAL_STATUSES = Object.freeze([
  "CANCELLED",
  "RETURN_REQUESTED",
  "RETURNED",
  "REFUNDED",
]);

const ORDER_STATUS_LABELS = Object.freeze({
  PENDING: "Pending",
  CONFIRMED: "Confirmed",
  QUALITY_CHECK: "Quality Check",
  PACKED: "Packed",
  SHIPPED: "Shipped",
  OUT_FOR_DELIVERY: "Out for Delivery",
  DELIVERED: "Delivered",
  CANCELLED: "Cancelled",
  RETURN_REQUESTED: "Return Requested",
  RETURNED: "Returned",
  REFUNDED: "Refunded",
});

export function isValidOrderStatus(status) {
  return typeof status === "string" && ORDER_STATUSES.includes(status);
}

export function isOrderConfirmedStatus(status) {
  return (
    typeof status === "string" && ORDER_CONFIRMED_STATUSES.includes(status)
  );
}

export function isOrderShippedStatus(status) {
  return typeof status === "string" && ORDER_SHIPPED_STATUSES.includes(status);
}

export function isOrderDeliveredStatus(status) {
  return status === "DELIVERED";
}

export function getOrderStatusGroup(status) {
  if (typeof status !== "string") {
    return "unknown";
  }

  const normalized = status.trim();
  if (ORDER_TERMINAL_STATUSES.includes(normalized)) {
    return "terminal";
  }
  if (isOrderDeliveredStatus(normalized)) {
    return "delivered";
  }
  if (isOrderShippedStatus(normalized)) {
    return "shipped";
  }
  if (isOrderConfirmedStatus(normalized)) {
    return "confirmed";
  }
  if (normalized === "PENDING") {
    return "pending";
  }
  return "unknown";
}

export function getOrderStatusLabel(status) {
  if (typeof status !== "string") {
    return "Unknown";
  }

  const normalized = status.trim();
  return ORDER_STATUS_LABELS[normalized] || "Unknown";
}

export function getCartItemId(item) {
  return item?.productId ?? item?.id ?? null;
}

export function getMaxCartQuantity(stock) {
  const parsedStock =
    stock === null || stock === undefined || stock === ""
      ? NaN
      : Number(stock);
  const finiteStock = Number.isFinite(parsedStock)
    ? Math.floor(parsedStock)
    : NaN;
  return finiteStock > 0 ? Math.min(100, finiteStock) : 100;
}

export function clampCartQuantity(qty, stock) {
  const maxQty = getMaxCartQuantity(stock);
  const parsed = Number(qty);
  if (!Number.isFinite(parsed) || parsed < 1) {
    return 1;
  }
  const intQty = Math.floor(parsed);
  return Math.min(maxQty, Math.max(1, intQty));
}

export function normalizeCartItems(raw) {
  if (!Array.isArray(raw)) {
    return [];
  }

  const merged = new Map();

  for (const item of raw) {
    if (!item || typeof item !== "object" || Array.isArray(item)) {
      continue;
    }

    const itemId = getCartItemId(item);
    if (
      itemId === null ||
      itemId === undefined ||
      (typeof itemId === "string" && !itemId.trim())
    ) {
      continue;
    }

    const key = String(itemId);
    const hasIncomingStock =
      item.stock !== null && item.stock !== undefined && item.stock !== "";
    const parsedIncomingStock = hasIncomingStock ? Number(item.stock) : NaN;
    const incomingStock = Number.isFinite(parsedIncomingStock)
      ? parsedIncomingStock
      : undefined;

    const rawQty = Number(item.quantity);
    const incomingQty =
      Number.isFinite(rawQty) && rawQty >= 1 ? Math.floor(rawQty) : 1;

    if (merged.has(key)) {
      const existing = merged.get(key);
      const resolvedStock =
        incomingStock !== undefined ? incomingStock : existing.stock;
      const nextItem = {
        ...existing,
        ...item,
        id: existing.id ?? item.id ?? itemId,
        quantity: clampCartQuantity(
          existing.quantity + incomingQty,
          resolvedStock
        ),
      };
      if (resolvedStock !== undefined) {
        nextItem.stock = resolvedStock;
      } else {
        delete nextItem.stock;
      }
      merged.set(key, nextItem);
    } else {
      const nextItem = {
        ...item,
        id: item.id ?? itemId,
        quantity: clampCartQuantity(incomingQty, incomingStock),
      };
      if (incomingStock !== undefined) {
        nextItem.stock = incomingStock;
      }
      merged.set(key, nextItem);
    }
  }

  return Array.from(merged.values());
}

export function hasValidAuthToken(token) {
  return typeof token === "string" && token.trim().length > 0;
}

export function evaluateProtectedRoute({
  token,
  requiredRole,
  actualRole,
} = {}) {
  if (!hasValidAuthToken(token)) {
    return {
      allowed: false,
      redirectTo: "/login",
      reason: "MISSING_TOKEN",
    };
  }

  const normalizedRequiredRole =
    typeof requiredRole === "string" ? requiredRole.trim().toUpperCase() : "";

  if (normalizedRequiredRole) {
    const normalizedActualRole =
      typeof actualRole === "string" ? actualRole.trim().toUpperCase() : "";

    if (normalizedActualRole !== normalizedRequiredRole) {
      return {
        allowed: false,
        redirectTo: "/",
        reason: "ROLE_MISMATCH",
      };
    }
  }

  return {
    allowed: true,
    redirectTo: null,
    reason: null,
  };
}

export function extractProductPrice(responseData) {
  if (typeof responseData === "number") {
    return Number.isFinite(responseData) && responseData > 0
      ? responseData
      : null;
  }

  if (typeof responseData === "string") {
    const trimmed = responseData.trim();
    if (!/^\d+(?:\.\d+)?$/.test(trimmed)) {
      return null;
    }

    const parsed = Number(trimmed);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  }

  return null;
}

function getPriceMapEntry(priceMap, productId) {
  if (!priceMap) {
    return undefined;
  }

  if (priceMap instanceof Map) {
    if (priceMap.has(productId)) {
      return priceMap.get(productId);
    }
    return priceMap.get(String(productId));
  }

  if (typeof priceMap === "object") {
    if (Object.prototype.hasOwnProperty.call(priceMap, productId)) {
      return priceMap[productId];
    }
    const key = String(productId);
    if (Object.prototype.hasOwnProperty.call(priceMap, key)) {
      return priceMap[key];
    }
  }

  return undefined;
}

export function calculateCartDisplayTotal(cartItems, priceMap = {}) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    return {
      ready: true,
      total: 0,
      unavailableIds: [],
      loadingIds: [],
    };
  }

  let runningTotal = 0;
  const unavailableIds = [];
  const loadingIds = [];

  for (const item of cartItems) {
    const productId = item?.productId ?? item?.id;
    const quantity = Number(item?.quantity ?? 1);

    if (
      productId === null ||
      productId === undefined ||
      !Number.isFinite(quantity) ||
      quantity <= 0
    ) {
      unavailableIds.push(productId);
      continue;
    }

    const entry = getPriceMapEntry(priceMap, productId);

    if (entry === undefined) {
      loadingIds.push(productId);
      continue;
    }

    if (entry && typeof entry === "object") {
      if (entry.status === "loading") {
        loadingIds.push(productId);
        continue;
      }

      if (entry.status === "loaded") {
        const unitPrice = extractProductPrice(entry.price);
        if (unitPrice === null) {
          unavailableIds.push(productId);
        } else {
          runningTotal += unitPrice * quantity;
        }
        continue;
      }

      unavailableIds.push(productId);
      continue;
    }

    const unitPrice = extractProductPrice(entry);
    if (unitPrice === null) {
      unavailableIds.push(productId);
    } else {
      runningTotal += unitPrice * quantity;
    }
  }

  const ready = loadingIds.length === 0 && unavailableIds.length === 0;

  return {
    ready,
    total: ready ? runningTotal : null,
    unavailableIds,
    loadingIds,
  };
}
