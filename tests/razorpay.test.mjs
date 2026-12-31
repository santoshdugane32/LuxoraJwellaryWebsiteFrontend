import test from "node:test";
import assert from "node:assert/strict";

import { resolveApiBaseUrl } from "../src/utils/api.js";
import {
  RAZORPAY_CHECKOUT_SCRIPT_URL,
  buildOrderPayload,
  buildVerifyPayload,
  classifyCheckoutError,
  getPublicRazorpayKey,
  loadRazorpayScript,
  resetRazorpayScriptCache,
} from "../src/utils/razorpay.js";

test("resolveApiBaseUrl trims trailing slashes and never forces localhost without dev fallback", () => {
  assert.equal(resolveApiBaseUrl("https://api.luxora.example///"), "https://api.luxora.example");
  assert.equal(resolveApiBaseUrl("   ", ""), "");
  assert.equal(resolveApiBaseUrl("", "http://localhost:8080"), "http://localhost:8080");
  assert.equal(resolveApiBaseUrl(undefined, ""), "");
});

test("getPublicRazorpayKey trims valid strings and returns empty for invalid values", () => {
  assert.equal(getPublicRazorpayKey("  rzp_test_public_123  "), "rzp_test_public_123");
  assert.equal(getPublicRazorpayKey("   "), "");
  assert.equal(getPublicRazorpayKey(null), "");
  assert.equal(getPublicRazorpayKey(12345), "");
});

test("buildOrderPayload merges duplicates and strips untrusted price/total/userId fields", () => {
  const payload = buildOrderPayload([
    { id: 12, name: "Ring", price: 1, totalAmount: 1, userId: 99, quantity: 2 },
    { productId: 12, price: 99999, quantity: 3 },
    { id: 7, quantity: 1 },
  ]);

  assert.deepEqual(payload, {
    items: [
      { productId: 12, quantity: 5 },
      { productId: 7, quantity: 1 },
    ],
  });
});

test("buildOrderPayload rejects empty cart, invalid IDs, and invalid/excess quantities", () => {
  assert.throws(() => buildOrderPayload([]), /Cart is empty/);
  assert.throws(() => buildOrderPayload([{ id: 0, quantity: 1 }]), /invalid product/);
  assert.throws(() => buildOrderPayload([{ id: 5, quantity: 0 }]), /invalid item quantity/);
  assert.throws(() => buildOrderPayload([{ id: 5, quantity: 1.5 }]), /invalid item quantity/);
  assert.throws(
    () => buildOrderPayload([{ id: 5, quantity: 60 }, { id: 5, quantity: 41 }]),
    /Maximum quantity per product is 100/
  );
});

test("buildVerifyPayload maps exact backend DTO fields and rejects incomplete responses", () => {
  const payload = buildVerifyPayload(101, {
    razorpay_order_id: " order_test_1 ",
    razorpay_payment_id: " pay_test_2 ",
    razorpay_signature: " sig_test_3 ",
  });

  assert.deepEqual(payload, {
    orderId: 101,
    razorpayOrderId: "order_test_1",
    razorpayPaymentId: "pay_test_2",
    razorpaySignature: "sig_test_3",
  });

  assert.throws(
    () => buildVerifyPayload(101, { razorpay_order_id: "o", razorpay_payment_id: "", razorpay_signature: "s" }),
    /Incomplete payment details/
  );
  assert.throws(
    () => buildVerifyPayload(0, { razorpay_order_id: "o", razorpay_payment_id: "p", razorpay_signature: "s" }),
    /Invalid order ID/
  );
});

test("classifyCheckoutError handles all key payment statuses without false success", () => {
  const unauth = classifyCheckoutError({ response: { status: 401, data: { message: "Authentication required" } } }, "verify");
  assert.equal(unauth.code, "UNAUTHORIZED");
  assert.equal(unauth.shouldRedirectLogin, true);
  assert.equal(unauth.shouldClearCart, false);
  assert.equal(unauth.shouldKeepVerification, true);

  const paid = classifyCheckoutError({ response: { status: 409, data: { message: "This order is already paid" } } }, "create-order");
  assert.equal(paid.code, "ALREADY_PAID");
  assert.equal(paid.shouldClearCart, true);

  const pendingAuth = classifyCheckoutError({ response: { status: 409, data: { message: "Payment is authorized but not captured yet" } } }, "verify");
  assert.equal(pendingAuth.code, "PENDING_CAPTURE");
  assert.equal(pendingAuth.shouldClearCart, false);
  assert.equal(pendingAuth.shouldKeepVerification, true);

  const failed = classifyCheckoutError({ response: { status: 409, data: { message: "Payment failed. Please try again." } } }, "verify");
  assert.equal(failed.code, "PAYMENT_FAILED");
  assert.equal(failed.retryable, true);
  assert.equal(failed.shouldClearCart, false);

  const verifyNetErr = classifyCheckoutError({ message: "Network Error" }, "verify");
  assert.equal(verifyNetErr.code, "VERIFY_RETRYABLE");
  assert.equal(verifyNetErr.shouldKeepVerification, true);
  assert.equal(verifyNetErr.shouldClearCart, false);

  const verify502 = classifyCheckoutError({ response: { status: 502, data: { message: "Unable to verify payment with gateway" } } }, "verify");
  assert.equal(verify502.code, "VERIFY_RETRYABLE");
  assert.equal(verify502.shouldKeepVerification, true);

  const badSig = classifyCheckoutError({ response: { status: 400, data: { message: "Payment signature verification failed" } } }, "verify");
  assert.equal(badSig.code, "BAD_REQUEST");
  assert.equal(badSig.shouldClearCart, false);

  const unavail = classifyCheckoutError({ response: { status: 503, data: { message: "Payment gateway is not configured" } } }, "create-order");
  assert.equal(unavail.code, "SERVICE_UNAVAILABLE");
  assert.equal(unavail.shouldClearCart, false);
});

test("loadRazorpayScript caches in-flight loads and clears cache on error for retry", async () => {
  resetRazorpayScriptCache();

  const makeMockEnv = () => {
    const scripts = [];
    const head = {
      appendChild(el) {
        scripts.push(el);
        el.parentNode = head;
      },
      removeChild(el) {
        const idx = scripts.indexOf(el);
        if (idx >= 0) scripts.splice(idx, 1);
        el.parentNode = null;
      },
    };
    const doc = {
      head,
      querySelector() {
        return scripts[0] || null;
      },
      createElement() {
        const listeners = new Map();
        return {
          src: "",
          async: false,
          parentNode: null,
          addEventListener(type, fn) {
            listeners.set(type, fn);
          },
          removeEventListener(type) {
            listeners.delete(type);
          },
          trigger(type) {
            listeners.get(type)?.();
          },
        };
      },
    };
    const win = {};
    return { doc, win, scripts };
  };

  // First attempt fails -> removes script and clears cache
  const env1 = makeMockEnv();
  const p1 = loadRazorpayScript({ doc: env1.doc, win: env1.win, timeoutMs: 2000 });
  assert.equal(env1.scripts.length, 1);
  assert.equal(env1.scripts[0].src, RAZORPAY_CHECKOUT_SCRIPT_URL);
  env1.scripts[0].trigger("error");
  await assert.rejects(p1, /Failed to load Razorpay Checkout script/);
  assert.equal(env1.scripts.length, 0);

  // Second attempt succeeds and concurrent calls share the same promise
  const env2 = makeMockEnv();
  const p2 = loadRazorpayScript({ doc: env2.doc, win: env2.win, timeoutMs: 2000 });
  const p3 = loadRazorpayScript({ doc: env2.doc, win: env2.win, timeoutMs: 2000 });
  assert.equal(p2, p3);
  env2.win.Razorpay = function MockRazorpay() {};
  env2.scripts[0].trigger("load");
  assert.equal(await p2, true);
  assert.equal(await loadRazorpayScript({ doc: env2.doc, win: env2.win }), true);

  resetRazorpayScriptCache();
});
