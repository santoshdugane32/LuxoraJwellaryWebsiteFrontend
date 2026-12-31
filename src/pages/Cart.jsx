import Navbar from "../components/Navbar";
import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { CART_STORAGE_KEY } from "../utils/api";
import { fetchProductPrices } from "../utils/catalog";
import {
  calculateCartDisplayTotal,
  clampCartQuantity,
  extractProductPrice,
  getCartItemId,
  getMaxCartQuantity,
  normalizeCartItems,
} from "../utils/residualContracts";

function readCartFromStorage() {
  try {
    const savedCart = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
    return normalizeCartItems(savedCart);
  } catch {
    return [];
  }
}

export default function Cart() {
  const [cartItems, setCartItems] = useState(() => readCartFromStorage());
  const [priceMap, setPriceMap] = useState({});

  // SYNC CART
  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cartItems));
  }, [cartItems]);

  const cartProductIds = Array.from(
    new Set(
      cartItems
        .map((item) => getCartItemId(item))
        .filter((id) => id !== null && id !== undefined)
    )
  ).sort((a, b) => String(a).localeCompare(String(b)));

  const cartIdsKey = cartProductIds.join(",");

  // REFRESH DYNAMIC UNIT PRICES FROM SERVER
  useEffect(() => {
    if (!cartIdsKey) {
      return;
    }

    let cancelled = false;
    const ids = cartIdsKey.split(",");

    const refreshPrices = async () => {
      const prices = await fetchProductPrices(ids);

      if (cancelled) {
        return;
      }

      const nextPriceMap = {};
      ids.forEach((id) => {
        if (prices[id] !== null && prices[id] !== undefined) {
          nextPriceMap[id] = {
            status: "loaded",
            price: prices[id],
          };
        } else {
          nextPriceMap[id] = {
            status: "error",
            price: null,
          };
        }
      });

      setPriceMap(nextPriceMap);
    };

    refreshPrices();

    return () => {
      cancelled = true;
    };
  }, [cartIdsKey]);

  // REMOVE ITEM
  const removeItem = (id) => {
    setCartItems((prevCart) =>
      prevCart.filter((item) => String(getCartItemId(item)) !== String(id))
    );
  };

  // DECREASE QTY
  const decreaseQty = (id) => {
    setCartItems((prevCart) =>
      prevCart
        .map((item) =>
          String(getCartItemId(item)) === String(id)
            ? {
                ...item,
                quantity: item.quantity - 1,
              }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  };

  // INCREASE QTY
  const increaseQty = (id) => {
    setCartItems((prevCart) =>
      prevCart.map((item) => {
        if (String(getCartItemId(item)) !== String(id)) {
          return item;
        }
        return {
          ...item,
          quantity: clampCartQuantity(item.quantity + 1, item.stock),
        };
      })
    );
  };

  const cartSummary = calculateCartDisplayTotal(cartItems, priceMap);

  return (
    <div className="storefront cart-page">

      <Navbar />

      {/* HEADING */}
      <div className="text-center py-10">
        <h1 className="store-page-title mb-5">
          Shopping Cart
        </h1>

        <p className="text-gray-400 text-xl">
          Review your luxury jewelry selections.
        </p>
      </div>

      <div className="px-8 md:px-20 pb-16 grid lg:grid-cols-3 gap-10">

        {/* LEFT SIDE */}
        <div className="lg:col-span-2 space-y-8">

          {cartItems.length === 0 ? (
            <div className="bg-white/5 border border-white/10 rounded-[30px] p-10 text-center">
              <p className="text-gray-400 text-xl mb-6">
                Your cart is empty
              </p>
              <Link
                to="/products"
                className="inline-block bg-gradient-to-r from-yellow-500 to-orange-500 text-black px-8 py-3 rounded-2xl font-bold hover:scale-105 transition"
              >
                Browse Jewellery
              </Link>
            </div>
          ) : (
            cartItems.map((item) => {
              const itemId = getCartItemId(item);
              const entry = priceMap[String(itemId)] ?? priceMap[itemId];
              const unitPrice =
                entry?.status === "loaded"
                  ? extractProductPrice(entry.price)
                  : null;
              const maxQty = getMaxCartQuantity(item.stock);
              const isAtMax = item.quantity >= maxQty;

              return (
                <div
                  key={itemId}
                  className="bg-white/5 border border-white/10 rounded-[30px] p-6 flex flex-col md:flex-row gap-6 items-center"
                >

                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="w-full md:w-[220px] h-[220px] object-cover rounded-[25px]"
                  />

                  <div className="flex-1">

                    <h2 className="text-3xl font-bold mb-4">
                      {item.name}
                    </h2>

                    {unitPrice !== null ? (
                      <p className="text-yellow-400 text-3xl font-black mb-4">
                        ₹{unitPrice.toLocaleString("en-IN")}
                      </p>
                    ) : entry?.status === "error" ? (
                      <p
                        role="alert"
                        className="text-red-400 text-lg font-semibold mb-4"
                      >
                        Price unavailable
                      </p>
                    ) : (
                      <p className="text-gray-400 text-lg mb-4 animate-pulse">
                        Calculating price...
                      </p>
                    )}

                    {/* QUANTITY */}
                    <div className="flex items-center gap-4 mb-4">

                      <button
                        type="button"
                        onClick={() => decreaseQty(itemId)}
                        aria-label={`Decrease quantity of ${item.name}`}
                        className="bg-red-500 px-3 py-1 rounded text-white font-bold"
                      >
                        -
                      </button>

                      <span className="text-xl font-bold">
                        {item.quantity}
                      </span>

                      <button
                        type="button"
                        onClick={() => increaseQty(itemId)}
                        disabled={isAtMax}
                        aria-label={`Increase quantity of ${item.name}`}
                        className="bg-green-500 px-3 py-1 rounded text-white font-bold disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        +
                      </button>

                    </div>

                    {unitPrice !== null ? (
                      <p className="text-green-400 font-bold mb-4">
                        Total: ₹{(unitPrice * item.quantity).toLocaleString("en-IN")}
                      </p>
                    ) : entry?.status === "error" ? (
                      <p className="text-red-400 font-semibold mb-4">
                        Total: Unavailable
                      </p>
                    ) : (
                      <p className="text-gray-400 font-semibold mb-4">
                        Total: Calculating...
                      </p>
                    )}

                    <button
                      type="button"
                      onClick={() => removeItem(itemId)}
                      aria-label={`Remove ${item.name} from cart`}
                      className="border border-red-500 text-red-400 px-6 py-3 rounded-xl hover:bg-red-500 hover:text-white"
                    >
                      Remove
                    </button>

                  </div>

                </div>
              );
            })
          )}

        </div>

        {/* RIGHT SIDE */}
        <div className="bg-white/5 border border-white/10 rounded-[35px] p-8 h-fit">

          <h2 className="text-4xl font-black mb-10">
            Order Summary
          </h2>

          <div className="space-y-6 text-xl">

            <div className="flex justify-between">
              <span className="text-gray-400">
                Products
              </span>
              <span>{cartItems.length}</span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-400">
                Items
              </span>

              <span>
                {cartItems.reduce(
                  (sum, item) => sum + item.quantity,
                  0
                )}
              </span>
            </div>

            <div className="flex justify-between">
              <span className="text-gray-400">
                Delivery
              </span>

              <span className="text-green-400">
                Free
              </span>
            </div>

            <div className="border-t border-white/10 pt-6 flex justify-between text-3xl font-black">

              <span>Total</span>

              <span className="text-yellow-400">
                {cartSummary.ready
                  ? `₹${cartSummary.total.toLocaleString("en-IN")}`
                  : cartSummary.unavailableIds.length > 0
                    ? "Unavailable"
                    : "Calculating..."}
              </span>

            </div>

            {!cartSummary.ready && cartItems.length > 0 && (
              <p className="text-sm text-gray-400">
                {cartSummary.unavailableIds.length > 0
                  ? "Live pricing could not be loaded for one or more items. Final payable amount is verified by the server at checkout."
                  : "Fetching live gold-rate pricing from the server..."}
              </p>
            )}

          </div>

          {cartItems.length > 0 ? (
            <Link
              to="/checkout"
              className="block text-center w-full mt-10 bg-gradient-to-r from-yellow-500 to-orange-500 text-black py-5 rounded-2xl text-xl font-black"
            >
              Proceed To Checkout
            </Link>
          ) : (
            <button
              type="button"
              disabled
              className="w-full mt-10 bg-gray-600 text-gray-300 py-5 rounded-2xl text-xl font-black cursor-not-allowed"
            >
              Proceed To Checkout
            </button>
          )}

        </div>

      </div>

    </div>
  );
}
