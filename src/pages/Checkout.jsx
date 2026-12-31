import Navbar from "../components/Navbar";
import { useState, useRef, useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import axios from "axios";
import { fetchProductPrices } from "../utils/catalog";
import {
  CART_STORAGE_KEY,
  apiUrl,
  getAuthHeaders,
  getAuthToken,
} from "../utils/api";
import {
  buildOrderPayload,
  buildVerifyPayload,
  classifyCheckoutError,
  getPublicRazorpayKey,
  loadRazorpayScript,
} from "../utils/razorpay";
import {
  extractProductPrice,
  getCartItemId,
  normalizeCartItems,
} from "../utils/residualContracts";

const PENDING_ORDER_SESSION_KEY = "luxora_pending_order";
const PENDING_VERIFICATION_SESSION_KEY = "luxora_pending_verification";

function matchesCart(order, cart) {
  if (!Array.isArray(order?.items) || order.items.length !== cart.length) return false;
  const quantities = new Map(cart.map((item) => [String(getCartItemId(item)), Number(item.quantity || 1)]));
  return order.items.every((item) => quantities.get(String(item.productId)) === Number(item.quantity));
}

function readCartFromStorage() {
  try {
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
    return normalizeCartItems(parsed);
  } catch {
    return [];
  }
}

function readSessionJson(key) {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return null;
  }
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) {
      return null;
    }
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

function writeSessionJson(key, value) {
  if (typeof window === "undefined" || !window.sessionStorage) {
    return;
  }
  try {
    if (value === null || value === undefined) {
      window.sessionStorage.removeItem(key);
    } else {
      window.sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota or access errors.
  }
}

export default function Checkout() {
  const [cart, setCart] = useState(() => readCartFromStorage());
  const [pendingOrder, setPendingOrder] = useState(() => {
    const saved = readSessionJson(PENDING_ORDER_SESSION_KEY);
    return saved?.id ? saved : null;
  });
  const [pendingVerification, setPendingVerification] = useState(() => {
    const saved = readSessionJson(PENDING_VERIFICATION_SESSION_KEY);
    return saved?.razorpayOrderId &&
      saved?.razorpayPaymentId &&
      saved?.razorpaySignature
      ? saved
      : null;
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [livePrices, setLivePrices] = useState({});
  const matchingOrder = matchesCart(pendingOrder, cart) ? pendingOrder : null;

  useEffect(() => {
    let cancelled = false;
    fetchProductPrices(cart.map(getCartItemId)).then((prices) => {
      if (!cancelled) setLivePrices(prices);
    });
    return () => { cancelled = true; };
  }, [cart]);
  const [statusMessage, setStatusMessage] = useState(() => {
    const saved = readSessionJson(PENDING_VERIFICATION_SESSION_KEY);
    if (
      saved?.razorpayOrderId &&
      saved?.razorpayPaymentId &&
      saved?.razorpaySignature
    ) {
      return {
        type: "info",
        text: saved.orderId
          ? `You have a pending payment verification for Order #${saved.orderId}. Do not pay again — click Retry Verification.`
          : "You have a pending payment verification. Do not pay again — click Retry Verification.",
      };
    }
    return null;
  });
  const [showOrdersLink, setShowOrdersLink] = useState(false);
  const [needsLogin, setNeedsLogin] = useState(false);

  const inFlightRef = useRef(false);
  const navigate = useNavigate();

  const persistPendingOrder = (order) => {
    setPendingOrder(order);
    writeSessionJson(PENDING_ORDER_SESSION_KEY, order);
  };

  const persistPendingVerification = (verification) => {
    setPendingVerification(verification);
    writeSessionJson(PENDING_VERIFICATION_SESSION_KEY, verification);
  };

  const displayPrice = (item) => matchingOrder
    ? extractProductPrice(matchingOrder.items.find((entry) => String(entry.productId) === String(getCartItemId(item)))?.price)
    : livePrices[String(getCartItemId(item))] ?? null;
  const hasAllItemPrices =
    cart.length > 0 &&
    cart.every((item) => displayPrice(item) !== null);
  const estimatedTotal = hasAllItemPrices
    ? cart.reduce(
        (sum, item) =>
          sum + displayPrice(item) * Number(item.quantity || 1),
        0
      )
    : null;

  const releaseLock = () => {
    inFlightRef.current = false;
    setIsSubmitting(false);
  };

  const clearCartAndPendingState = () => {
    localStorage.removeItem(CART_STORAGE_KEY);
    setCart([]);
    persistPendingOrder(null);
    persistPendingVerification(null);
  };

  const verifyPaymentWithServer = async (verifyPayload, token) => {
    inFlightRef.current = true;
    setIsSubmitting(true);
    setNeedsLogin(false);
    setStatusMessage({
      type: "info",
      text: "Verifying your payment securely...",
    });

    try {
      const response = await axios.post(
        apiUrl("/api/payment/verify"),
        verifyPayload,
        {
          headers: getAuthHeaders(token),
        }
      );

      if (response.status === 200 && response.data?.success === true) {
        const confirmedOrderId = verifyPayload.orderId;
        clearCartAndPendingState();
        setShowOrdersLink(false);
        setStatusMessage({
          type: "success",
          text: confirmedOrderId
            ? `Payment confirmed for Order #${confirmedOrderId}!`
            : "Payment confirmed!",
        });
        releaseLock();
        navigate("/orders", {
          state: {
            paymentConfirmed: true,
            orderId: confirmedOrderId,
          },
        });
        return;
      }

      persistPendingVerification(verifyPayload);
      setShowOrdersLink(true);
      setStatusMessage({
        type: "error",
        text:
          response.data?.message ||
          "Payment verification did not confirm success. Please click Retry Verification.",
      });
      releaseLock();
    } catch (error) {
      const classified = classifyCheckoutError(error, "verify");

      if (classified.shouldClearCart) {
        clearCartAndPendingState();
        setShowOrdersLink(true);
        setStatusMessage({
          type: "success",
          text: classified.message,
        });
        releaseLock();
        navigate("/orders", {
          state: {
            paymentConfirmed: true,
            orderId: verifyPayload.orderId,
          },
        });
        return;
      }

      if (classified.shouldRedirectLogin) {
        persistPendingVerification(verifyPayload);
        setNeedsLogin(true);
        setStatusMessage({
          type: "error",
          text: classified.message,
        });
        releaseLock();
        navigate("/login");
        return;
      }

      if (classified.shouldKeepVerification) {
        persistPendingVerification(verifyPayload);
      } else {
        persistPendingVerification(null);
      }

      if (classified.showOrdersLink) {
        setShowOrdersLink(true);
      }

      setStatusMessage({
        type: classified.code === "PENDING_CAPTURE" ? "info" : "error",
        text: classified.message,
      });
      releaseLock();
    }
  };

  const handleRetryVerification = async () => {
    if (inFlightRef.current || !pendingVerification) {
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setNeedsLogin(true);
      setStatusMessage({
        type: "error",
        text: "Please log in to retry payment verification.",
      });
      navigate("/login");
      return;
    }

    await verifyPaymentWithServer(pendingVerification, token);
  };

  const startCheckout = async () => {
    if (inFlightRef.current || pendingVerification) {
      return;
    }

    if (cart.length === 0) {
      setStatusMessage({
        type: "error",
        text: "Your cart is empty.",
      });
      return;
    }

    const token = getAuthToken();
    if (!token) {
      setNeedsLogin(true);
      setStatusMessage({
        type: "error",
        text: "Please log in to complete your purchase.",
      });
      navigate("/login");
      return;
    }

    const razorpayKey = getPublicRazorpayKey();
    if (!razorpayKey) {
      setStatusMessage({
        type: "error",
        text: "Payment gateway key is not configured. Please contact support.",
      });
      return;
    }

    inFlightRef.current = true;
    setIsSubmitting(true);
    setNeedsLogin(false);
    setShowOrdersLink(false);
    setStatusMessage({
      type: "info",
      text: matchingOrder
        ? `Resuming payment for Order #${matchingOrder.id}...`
        : "Creating your order...",
    });

    let activeOrder = matchingOrder;
    let currentStep = "create-internal-order";

    try {
      if (!activeOrder) {
        const orderPayload = buildOrderPayload(cart);
        const orderResponse = await axios.post(
          apiUrl("/api/orders"),
          orderPayload,
          {
            headers: getAuthHeaders(token),
          }
        );

        activeOrder = orderResponse.data;
        if (!activeOrder?.id) {
          throw new Error("Server did not return a valid order ID.");
        }
        persistPendingOrder(activeOrder);
      }

      currentStep = "create-order";
      setStatusMessage({
        type: "info",
        text: "Preparing secure Razorpay checkout...",
      });

      const rzpOrderResponse = await axios.post(
        apiUrl("/api/payment/create-order"),
        { orderId: activeOrder.id },
        {
          headers: getAuthHeaders(token),
        }
      );

      const rzpOrder = rzpOrderResponse.data;
      if (!rzpOrder?.id || !rzpOrder?.amount) {
        throw new Error("Payment gateway returned incomplete order details.");
      }

      currentStep = "load-script";
      await loadRazorpayScript();

      let paymentHandled = false;

      const options = {
        key: razorpayKey,
        order_id: rzpOrder.id,
        amount: rzpOrder.amount,
        currency: rzpOrder.currency || "INR",
        name: "LUXORA",
        description: `Order #${activeOrder.id}`,
        handler: async (razorpayResponse) => {
          paymentHandled = true;
          try {
            const verifyPayload = buildVerifyPayload(
              activeOrder.id,
              razorpayResponse
            );
            persistPendingVerification(verifyPayload);
            await verifyPaymentWithServer(verifyPayload, token);
          } catch (err) {
            setShowOrdersLink(true);
            setStatusMessage({
              type: "error",
              text:
                err.message ||
                "Received incomplete payment confirmation from Razorpay.",
            });
            releaseLock();
          }
        },
        modal: {
          ondismiss: () => {
            if (!paymentHandled) {
              setStatusMessage({
                type: "info",
                text: `Payment cancelled. Your cart and Order #${activeOrder.id} are saved so you can try again without creating a duplicate order.`,
              });
              releaseLock();
            }
          },
        },
      };

      const razorpayInstance = new window.Razorpay(options);

      razorpayInstance.on("payment.failed", (failureResponse) => {
        paymentHandled = true;
        const reason =
          failureResponse?.error?.description ||
          failureResponse?.error?.reason ||
          "Payment failed. Please try again.";
        setStatusMessage({
          type: "error",
          text: `${reason} Your cart and Order #${activeOrder.id} are saved so you can pay again.`,
        });
        releaseLock();
      });

      setStatusMessage(null);
      razorpayInstance.open();
    } catch (error) {
      const classified = classifyCheckoutError(error, currentStep);

      if (classified.shouldClearCart) {
        clearCartAndPendingState();
        setShowOrdersLink(true);
        setStatusMessage({
          type: "success",
          text: classified.message,
        });
        releaseLock();
        navigate("/orders", {
          state: {
            paymentConfirmed: true,
            orderId: activeOrder?.id,
          },
        });
        return;
      }

      if (classified.shouldResetPendingOrder) {
        persistPendingOrder(null);
      }

      if (classified.showOrdersLink) {
        setShowOrdersLink(true);
      }

      if (classified.shouldRedirectLogin) {
        setNeedsLogin(true);
        setStatusMessage({
          type: "error",
          text: classified.message,
        });
        releaseLock();
        navigate("/login");
        return;
      }

      setStatusMessage({
        type: "error",
        text: classified.message,
      });
      releaseLock();
    }
  };

  const bannerClasses =
    statusMessage?.type === "success"
      ? "bg-green-500/15 border-green-500/40 text-green-300"
      : statusMessage?.type === "info"
        ? "bg-yellow-500/15 border-yellow-500/40 text-yellow-200"
        : "bg-red-500/15 border-red-500/40 text-red-300";

  const buttonLabel = isSubmitting
    ? "Processing..."
    : matchingOrder
      ? `Pay Again (Order #${matchingOrder.id})`
      : "Proceed to Pay";

  return (
    <div className="storefront checkout-page">
      <Navbar />

      <div className="px-8 md:px-20 py-16">
        <h1 className="text-5xl font-bold text-center mb-10">Checkout</h1>

        <div className="max-w-3xl mx-auto bg-white/5 border border-white/10 rounded-3xl p-8">
          {statusMessage && (
            <div
              role={statusMessage.type === "error" ? "alert" : "status"}
              className={`mb-6 p-4 rounded-2xl border ${bannerClasses}`}
            >
              <p className="font-medium">{statusMessage.text}</p>
              <div className="mt-3 flex flex-wrap gap-3">
                {showOrdersLink && (
                  <Link
                    to="/orders"
                    className="border border-yellow-500 text-yellow-400 px-5 py-2 rounded-xl font-bold hover:bg-yellow-500 hover:text-black transition"
                  >
                    View My Orders
                  </Link>
                )}
                {needsLogin && (
                  <Link
                    to="/login"
                    className="border border-white/30 text-white px-5 py-2 rounded-xl font-bold hover:bg-white/10 transition"
                  >
                    Go to Login
                  </Link>
                )}
              </div>
            </div>
          )}

          {cart.length === 0 ? (
            <div className="text-center py-6">
              <p className="text-gray-400 text-xl mb-6">Your cart is empty</p>
              <Link
                to="/products"
                className="inline-block bg-gradient-to-r from-yellow-500 to-orange-500 text-black px-8 py-3 rounded-2xl font-bold hover:scale-105 transition"
              >
                Browse Jewellery
              </Link>
            </div>
          ) : (
            <>
              {cart.map((item) => (
                <div
                  key={getCartItemId(item)}
                  className="flex justify-between items-center py-4 border-b border-white/10"
                >
                  <div className="flex items-center gap-4">
                    <img
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-20 h-20 object-cover rounded-xl"
                    />

                    <div>
                      <h3 className="font-bold text-lg">{item.name}</h3>
                      <p className="text-gray-400">Qty: {item.quantity}</p>
                    </div>
                  </div>

                  <p className="text-yellow-400 font-bold text-xl">
                    {displayPrice(item) !== null
                      ? `₹${displayPrice(item) * Number(item.quantity || 1)}`
                      : "Calculated by server"}
                  </p>
                </div>
              ))}

              <div className="mt-8 space-y-2">
                <div className="flex justify-between text-3xl font-bold">
                  <span>
                    {matchingOrder ? `Order #${matchingOrder.id} Total` : "Estimated Total"}
                  </span>
                  <span className="text-yellow-400">
                    {matchingOrder?.totalAmount != null
                      ? `₹${matchingOrder.totalAmount}`
                      : estimatedTotal !== null
                        ? `₹${estimatedTotal}`
                        : "Calculated at checkout"}
                  </span>
                </div>
                <p className="text-sm text-gray-400">
                  Final payable amount is calculated and verified by the server at checkout.
                </p>
              </div>

              {!pendingVerification && (
                <button
                  type="button"
                  onClick={startCheckout}
                  disabled={cart.length === 0 || isSubmitting}
                  className="w-full mt-8 bg-gradient-to-r from-yellow-500 to-orange-500 text-black py-4 rounded-2xl text-xl font-bold hover:scale-105 transition disabled:opacity-60 disabled:hover:scale-100 disabled:cursor-not-allowed"
                >
                  {buttonLabel}
                </button>
              )}
            </>
          )}
          {pendingVerification && (
            <button
              type="button"
              onClick={handleRetryVerification}
              disabled={isSubmitting}
              className="w-full mt-8 bg-gradient-to-r from-yellow-500 to-orange-500 text-black py-4 rounded-2xl text-xl font-bold hover:scale-105 transition disabled:opacity-60 disabled:hover:scale-100 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "Verifying..." : "Retry Verification"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
