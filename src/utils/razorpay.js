export const RAZORPAY_CHECKOUT_SCRIPT_URL =
  "https://checkout.razorpay.com/v1/checkout.js";

let cachedScriptPromise = null;

export function getPublicRazorpayKey(configuredKey) {
  const rawKey =
    configuredKey !== undefined
      ? configuredKey
      : typeof import.meta.env !== "undefined"
        ? import.meta.env.VITE_RAZORPAY_KEY_ID
        : "";

  if (typeof rawKey !== "string") {
    return "";
  }

  return rawKey.trim();
}

export function buildOrderPayload(cartItems) {
  if (!Array.isArray(cartItems) || cartItems.length === 0) {
    throw new Error("Cart is empty.");
  }

  const quantitiesByProductId = new Map();

  for (const item of cartItems) {
    const rawProductId = item?.productId ?? item?.id;
    const productId = Number(rawProductId);
    const quantity = Number(item?.quantity ?? 1);

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new Error("Cart contains an invalid product.");
    }

    if (!Number.isInteger(quantity) || quantity <= 0) {
      throw new Error("Cart contains an invalid item quantity.");
    }

    const mergedQuantity = (quantitiesByProductId.get(productId) || 0) + quantity;
    if (mergedQuantity > 100) {
      throw new Error("Maximum quantity per product is 100.");
    }

    quantitiesByProductId.set(productId, mergedQuantity);
  }

  return {
    items: Array.from(quantitiesByProductId.entries()).map(
      ([productId, quantity]) => ({
        productId,
        quantity,
      })
    ),
  };
}

export function buildVerifyPayload(orderId, razorpayResponse) {
  const razorpayOrderId =
    typeof razorpayResponse?.razorpay_order_id === "string"
      ? razorpayResponse.razorpay_order_id.trim()
      : "";
  const razorpayPaymentId =
    typeof razorpayResponse?.razorpay_payment_id === "string"
      ? razorpayResponse.razorpay_payment_id.trim()
      : "";
  const razorpaySignature =
    typeof razorpayResponse?.razorpay_signature === "string"
      ? razorpayResponse.razorpay_signature.trim()
      : "";

  if (!razorpayOrderId || !razorpayPaymentId || !razorpaySignature) {
    throw new Error("Incomplete payment details received from Razorpay.");
  }

  const payload = {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  };

  if (orderId !== undefined && orderId !== null) {
    const numericOrderId = Number(orderId);
    if (!Number.isInteger(numericOrderId) || numericOrderId <= 0) {
      throw new Error("Invalid order ID.");
    }
    payload.orderId = numericOrderId;
  }

  return payload;
}

export function classifyCheckoutError(error, step = "checkout") {
  const status = error?.response?.status ?? error?.status ?? null;
  const serverMessage =
    typeof error?.response?.data?.message === "string"
      ? error.response.data.message.trim()
      : typeof error?.message === "string"
        ? error.message.trim()
        : "";

  const base = {
    code: "UNKNOWN_ERROR",
    status,
    message: serverMessage || "Something went wrong. Please try again.",
    retryable: false,
    shouldRedirectLogin: false,
    shouldClearCart: false,
    shouldResetPendingOrder: false,
    shouldKeepVerification: false,
    showOrdersLink: false,
  };

  if (status === 401) {
    return {
      ...base,
      code: "UNAUTHORIZED",
      message: "Your session has expired. Please log in to continue.",
      shouldRedirectLogin: true,
      shouldKeepVerification: step === "verify",
    };
  }

  if (
    step === "verify" &&
    (status === null || status === 502 || status === 503 || status === 504 || status >= 500)
  ) {
    return {
      ...base,
      code: "VERIFY_RETRYABLE",
      message:
        serverMessage ||
        "We could not verify your payment right now. Do not pay again — click Retry Verification.",
      retryable: true,
      shouldKeepVerification: true,
      showOrdersLink: true,
    };
  }

  if (status === 409) {
    if (serverMessage === "This order is already paid") {
      return {
        ...base,
        code: "ALREADY_PAID",
        message: "This order is already paid.",
        shouldClearCart: true,
        shouldResetPendingOrder: true,
        showOrdersLink: true,
      };
    }

    if (
      serverMessage === "Payment is authorized but not captured yet" ||
      serverMessage === "Payment has not been captured successfully"
    ) {
      return {
        ...base,
        code: "PENDING_CAPTURE",
        message: `${serverMessage}. Your order is safe — do not place a new order yet.`,
        retryable: step === "verify",
        shouldKeepVerification: step === "verify",
        showOrdersLink: true,
      };
    }

    if (serverMessage === "Payment failed. Please try again.") {
      return {
        ...base,
        code: "PAYMENT_FAILED",
        message: serverMessage,
        retryable: true,
      };
    }

    if (
      serverMessage ===
      "Payment may already be completed. Please check your order status."
    ) {
      return {
        ...base,
        code: "PAYMENT_MAY_BE_COMPLETED",
        message: serverMessage,
        showOrdersLink: true,
      };
    }

    return {
      ...base,
      code: "ORDER_CONFLICT",
      message: serverMessage || "This order cannot be paid right now.",
      showOrdersLink: true,
    };
  }

  if (status === 403) {
    return {
      ...base,
      code: "FORBIDDEN",
      message: serverMessage || "You are not authorized to access this order.",
    };
  }

  if (status === 404) {
    return {
      ...base,
      code: "NOT_FOUND",
      message: serverMessage || "Requested order or resource was not found.",
      shouldResetPendingOrder: step === "create-order",
    };
  }

  if (status === 400) {
    return {
      ...base,
      code: "BAD_REQUEST",
      message: serverMessage || "Invalid request details. Please try again.",
    };
  }

  if (status === 502) {
    return {
      ...base,
      code: "GATEWAY_ERROR",
      message: serverMessage || "Unable to reach payment gateway. Please try again.",
      retryable: true,
    };
  }

  if (status === 503) {
    return {
      ...base,
      code: "SERVICE_UNAVAILABLE",
      message: serverMessage || "Service is temporarily unavailable.",
      retryable: true,
    };
  }

  if (status === null) {
    return {
      ...base,
      code: "NETWORK_ERROR",
      message:
        serverMessage || "Network error. Please check your connection and try again.",
      retryable: true,
    };
  }

  return base;
}

export function resetRazorpayScriptCache() {
  cachedScriptPromise = null;
}

export function loadRazorpayScript({
  timeoutMs = 15000,
  doc = typeof document !== "undefined" ? document : null,
  win = typeof window !== "undefined" ? window : null,
} = {}) {
  if (win && typeof win.Razorpay === "function") {
    return Promise.resolve(true);
  }

  if (cachedScriptPromise) {
    return cachedScriptPromise;
  }

  if (!doc || !win) {
    return Promise.reject(
      new Error("Razorpay Checkout can only be loaded in a browser environment.")
    );
  }

  cachedScriptPromise = new Promise((resolve, reject) => {
    let settled = false;
    let script = doc.querySelector(
      `script[src="${RAZORPAY_CHECKOUT_SCRIPT_URL}"]`
    );
    let createdScript = false;

    const cleanup = (removeScript = false) => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (script) {
        script.removeEventListener("load", handleLoad);
        script.removeEventListener("error", handleError);
        if (removeScript && createdScript && script.parentNode) {
          script.parentNode.removeChild(script);
        }
      }
    };

    const fail = (message) => {
      if (settled) {
        return;
      }
      settled = true;
      cleanup(true);
      cachedScriptPromise = null;
      reject(new Error(message));
    };

    const handleLoad = () => {
      if (settled) {
        return;
      }
      if (typeof win.Razorpay === "function") {
        settled = true;
        cleanup(false);
        resolve(true);
      } else {
        fail("Razorpay Checkout loaded, but window.Razorpay is unavailable.");
      }
    };

    const handleError = () => {
      fail("Failed to load Razorpay Checkout script. Please try again.");
    };

    const timeoutId = setTimeout(() => {
      fail("Loading Razorpay Checkout timed out. Please try again.");
    }, timeoutMs);

    if (!script) {
      script = doc.createElement("script");
      script.src = RAZORPAY_CHECKOUT_SCRIPT_URL;
      script.async = true;
      createdScript = true;
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
      (doc.head || doc.body || doc.documentElement).appendChild(script);
    } else {
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
    }
  });

  return cachedScriptPromise;
}
