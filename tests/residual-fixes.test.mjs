import test from "node:test";
import assert from "node:assert/strict";

import { ORDER_STATUSES } from "../src/utils/formContracts.js";
import { buildOrderPayload } from "../src/utils/razorpay.js";
import {
  ORDER_CONFIRMED_STATUSES,
  ORDER_SHIPPED_STATUSES,
  calculateCartDisplayTotal,
  evaluateProtectedRoute,
  extractProductPrice,
  hasValidAuthToken,
  isOrderConfirmedStatus,
  isOrderDeliveredStatus,
  isOrderShippedStatus,
  isValidOrderStatus,
} from "../src/utils/residualContracts.js";

test("Order status helpers match backend OrderStatus enum exactly", () => {
  const expectedConfirmed = new Set([
    "CONFIRMED",
    "QUALITY_CHECK",
    "PACKED",
    "SHIPPED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ]);
  const expectedShipped = new Set([
    "SHIPPED",
    "OUT_FOR_DELIVERY",
    "DELIVERED",
  ]);

  for (const status of ORDER_STATUSES) {
    assert.equal(isValidOrderStatus(status), true);
    assert.equal(
      isOrderConfirmedStatus(status),
      expectedConfirmed.has(status),
      `Confirmed mismatch for ${status}`
    );
    assert.equal(
      isOrderShippedStatus(status),
      expectedShipped.has(status),
      `Shipped mismatch for ${status}`
    );
    assert.equal(
      isOrderDeliveredStatus(status),
      status === "DELIVERED",
      `Delivered mismatch for ${status}`
    );
  }

  for (const status of ORDER_CONFIRMED_STATUSES) {
    assert.equal(ORDER_STATUSES.includes(status), true);
  }
  for (const status of ORDER_SHIPPED_STATUSES) {
    assert.equal(ORDER_STATUSES.includes(status), true);
  }

  assert.equal(isOrderConfirmedStatus("QUALITY_CHECK"), true);
  assert.equal(isOrderConfirmedStatus("QUALITY_CHECKED"), false);
  assert.equal(isValidOrderStatus("QUALITY_CHECKED"), false);
  assert.equal(isOrderConfirmedStatus(null), false);
  assert.equal(isOrderConfirmedStatus(""), false);
});

test("extractProductPrice accepts positive finite raw long responses and rejects invalid values", () => {
  assert.equal(extractProductPrice(85420), 85420);
  assert.equal(extractProductPrice(1234.5), 1234.5);
  assert.equal(extractProductPrice("85420"), 85420);
  assert.equal(extractProductPrice(" 999.25 "), 999.25);

  assert.equal(extractProductPrice(0), null);
  assert.equal(extractProductPrice(-1), null);
  assert.equal(extractProductPrice(NaN), null);
  assert.equal(extractProductPrice(Infinity), null);
  assert.equal(extractProductPrice(-Infinity), null);
  assert.equal(extractProductPrice(null), null);
  assert.equal(extractProductPrice(undefined), null);
  assert.equal(extractProductPrice(""), null);
  assert.equal(extractProductPrice("   "), null);
  assert.equal(extractProductPrice("0"), null);
  assert.equal(extractProductPrice("-500"), null);
  assert.equal(extractProductPrice("abc"), null);
  assert.equal(extractProductPrice({ price: 85420 }), null);
  assert.equal(extractProductPrice([85420]), null);
  assert.equal(extractProductPrice(true), null);
});

test("calculateCartDisplayTotal handles loaded, partial failure, loading, empty, and quantity multiplication", () => {
  assert.deepEqual(calculateCartDisplayTotal([], {}), {
    ready: true,
    total: 0,
    unavailableIds: [],
    loadingIds: [],
  });

  const cart = [
    { id: 1, name: "Ring", quantity: 2 },
    { id: 2, name: "Necklace", quantity: 3 },
  ];

  // All loaded
  assert.deepEqual(
    calculateCartDisplayTotal(cart, {
      1: { status: "loaded", price: 1000 },
      2: { status: "loaded", price: 2500 },
    }),
    {
      ready: true,
      total: 9500,
      unavailableIds: [],
      loadingIds: [],
    }
  );

  // Partial failure must NOT turn missing price into 0
  assert.deepEqual(
    calculateCartDisplayTotal(cart, {
      1: { status: "loaded", price: 1000 },
      2: { status: "error", price: null },
    }),
    {
      ready: false,
      total: null,
      unavailableIds: [2],
      loadingIds: [],
    }
  );

  // Loaded entry with invalid price is marked unavailable
  assert.deepEqual(
    calculateCartDisplayTotal(cart, {
      1: { status: "loaded", price: 0 },
      2: { status: "loaded", price: 2500 },
    }),
    {
      ready: false,
      total: null,
      unavailableIds: [1],
      loadingIds: [],
    }
  );

  // Missing entry or explicit loading state stays loading
  assert.deepEqual(
    calculateCartDisplayTotal(cart, {
      1: { status: "loaded", price: 1000 },
    }),
    {
      ready: false,
      total: null,
      unavailableIds: [],
      loadingIds: [2],
    }
  );

  assert.deepEqual(
    calculateCartDisplayTotal(cart, {
      1: { status: "loading" },
      2: { status: "loaded", price: 2500 },
    }),
    {
      ready: false,
      total: null,
      unavailableIds: [],
      loadingIds: [1],
    }
  );

  // Map support and string keys
  const priceMap = new Map([
    ["1", { status: "loaded", price: 500 }],
    ["2", { status: "loaded", price: 100 }],
  ]);
  assert.deepEqual(calculateCartDisplayTotal(cart, priceMap), {
    ready: true,
    total: 1300,
    unavailableIds: [],
    loadingIds: [],
  });
});

test("buildOrderPayload remains compatible with checkout and strips untrusted price/total", () => {
  const payload = buildOrderPayload([
    {
      id: 10,
      name: "Gold Chain",
      category: "Gold",
      imageUrl: "https://example.invalid/chain.jpg",
      stock: 5,
      price: 1,
      totalAmount: 1,
      quantity: 2,
    },
    {
      id: 11,
      name: "Gold Ring",
      category: "Gold",
      imageUrl: "https://example.invalid/ring.jpg",
      stock: 3,
      quantity: 1,
    },
  ]);

  assert.deepEqual(payload, {
    items: [
      { productId: 10, quantity: 2 },
      { productId: 11, quantity: 1 },
    ],
  });
});

test("ProtectedRoute helpers reject missing, empty, whitespace-only tokens and handle role mismatch", () => {
  assert.equal(hasValidAuthToken(null), false);
  assert.equal(hasValidAuthToken(undefined), false);
  assert.equal(hasValidAuthToken(""), false);
  assert.equal(hasValidAuthToken("   "), false);
  assert.equal(hasValidAuthToken("\t\n"), false);
  assert.equal(hasValidAuthToken("jwt.token.value"), true);

  assert.deepEqual(evaluateProtectedRoute({ token: null }), {
    allowed: false,
    redirectTo: "/login",
    reason: "MISSING_TOKEN",
  });
  assert.deepEqual(evaluateProtectedRoute({ token: "" }), {
    allowed: false,
    redirectTo: "/login",
    reason: "MISSING_TOKEN",
  });
  assert.deepEqual(evaluateProtectedRoute({ token: "   \t\n " }), {
    allowed: false,
    redirectTo: "/login",
    reason: "MISSING_TOKEN",
  });
  assert.deepEqual(evaluateProtectedRoute({ token: "valid-jwt" }), {
    allowed: true,
    redirectTo: null,
    reason: null,
  });
  assert.deepEqual(
    evaluateProtectedRoute({
      token: "valid-jwt",
      requiredRole: "ADMIN",
      actualRole: "USER",
    }),
    {
      allowed: false,
      redirectTo: "/",
      reason: "ROLE_MISMATCH",
    }
  );
  assert.deepEqual(
    evaluateProtectedRoute({
      token: "valid-jwt",
      requiredRole: "admin",
      actualRole: " ADMIN ",
    }),
    {
      allowed: true,
      redirectTo: null,
      reason: null,
    }
  );
});
