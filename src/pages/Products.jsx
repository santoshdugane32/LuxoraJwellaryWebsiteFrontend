import Navbar from "../components/Navbar";
import { GalleryCardImage } from "../components/JewelleryGallery";
import ProductReviews from "../components/ProductReviews";
import { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import axios from "axios";
import { fetchProductPrices } from "../utils/catalog";
import { CART_STORAGE_KEY, apiUrl } from "../utils/api";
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
    const parsed = JSON.parse(localStorage.getItem(CART_STORAGE_KEY));
    return normalizeCartItems(parsed);
  } catch {
    return [];
  }
}

export default function Products() {
  const [searchParams, setSearchParams] = useSearchParams();
  const search = searchParams.get("search") || "";
  const [reviewProduct, setReviewProduct] = useState(null);
  const [products, setProducts] = useState([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState(null);
  const [priceMap, setPriceMap] = useState({});
  const [cart, setCart] = useState(() => readCartFromStorage());
  const [showCart, setShowCart] = useState(false);
  const [category, setCategory] = useState("All");
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);

  useEffect(() => {
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
  }, [cart]);

  // Fetch one page with prices included.
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      setProductsLoading(true);
      try {
        const response = await axios.get(apiUrl("/api/products/catalog"), {
          params: { page, size: 48, category: category === "All" ? undefined : category, keyword: search.trim() || undefined },
        });
        if (cancelled) return;
        const items = Array.isArray(response.data?.items) ? response.data.items : [];
        setProducts(items);
        setTotalPages(response.data?.totalPages || 0);
        setPriceMap((previous) => ({
          ...previous,
          ...Object.fromEntries(items.map((item) => [item.id, {
            status: extractProductPrice(item.price) === null ? "error" : "loaded",
            price: extractProductPrice(item.price),
          }])),
        }));
        setProductsError(null);
      } catch {
        if (!cancelled) setProductsError("Unable to load products right now. Please try again.");
      } finally {
        if (!cancelled) setProductsLoading(false);
      }
    }, 200);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [page, category, search]);

  const cartIdsKey = [...new Set(cart.map(getCartItemId).filter((id) => id != null))].sort().join(",");
  useEffect(() => {
    if (!cartIdsKey) return;
    let cancelled = false;
    fetchProductPrices(cartIdsKey.split(",")).then((prices) => {
      if (cancelled) return;
      setPriceMap((previous) => ({
        ...previous,
        ...Object.fromEntries(Object.entries(prices).map(([id, price]) => [id, {
          status: price === null ? "error" : "loaded", price,
        }])),
      }));
    });
    return () => { cancelled = true; };
  }, [cartIdsKey]);

  // Add To Cart
  const addToCart = (product) => {
    const productId = getCartItemId(product);
    if (productId === null || productId === undefined) {
      return;
    }

    const numericStock = Number(product.stock);
    if (Number.isFinite(numericStock) && numericStock <= 0) {
      return;
    }

    const priceEntry = priceMap[String(productId)] ?? priceMap[productId];
    const loadedPrice =
      priceEntry?.status === "loaded"
        ? extractProductPrice(priceEntry.price)
        : null;
    const maxQty = getMaxCartQuantity(product.stock);

    setCart((prevCart) => {
      const existingProduct = prevCart.find(
        (item) => String(getCartItemId(item)) === String(productId)
      );

      if (existingProduct) {
        if (existingProduct.quantity >= maxQty) {
          return prevCart;
        }

        return prevCart.map((item) => {
          if (String(getCartItemId(item)) !== String(productId)) {
            return item;
          }
          const nextItem = {
            id: product.id,
            name: product.name,
            category: product.category,
            imageUrl: product.imageUrl,
            stock: product.stock,
            quantity: clampCartQuantity((item.quantity || 1) + 1, product.stock),
          };
          if (loadedPrice !== null) {
            nextItem.price = loadedPrice;
          }
          return nextItem;
        });
      }

      const nextItem = {
        id: product.id,
        name: product.name,
        category: product.category,
        imageUrl: product.imageUrl,
        stock: product.stock,
        quantity: clampCartQuantity(1, product.stock),
      };
      if (loadedPrice !== null) {
        nextItem.price = loadedPrice;
      }
      return [...prevCart, nextItem];
    });
  };

  // Remove From Cart
  const removeFromCart = (id) => {
    setCart((prevCart) =>
      prevCart.filter((item) => String(getCartItemId(item)) !== String(id))
    );
  };

  const filteredProducts = products.filter(
    (product) =>
      (category === "All" || product.category === category) &&
      (product.name || "").toLowerCase().includes(search.toLowerCase())
  );

  const cartSummary = calculateCartDisplayTotal(cart, priceMap);

  return (
    <div className="collection-page">

      <Navbar />

      {reviewProduct && <ProductReviews product={reviewProduct} onClose={() => setReviewProduct(null)} />}

      <div className="collection-heading px-5 md:px-20 pt-10 pb-8">

        <div className="flex flex-wrap justify-between items-end gap-4 mb-8">
          <div><p className="store-eyebrow">The jewellery edit</p><h1 className="text-4xl md:text-6xl">Collections</h1></div>
          <button type="button" onClick={() => setShowCart((prev) => !prev)} aria-expanded={showCart}
            aria-controls="cart-sidebar" className="store-primary">Shopping bag ({cart.length})</button>
        </div>

        {/* Search */}
        <div className="flex mb-5">

          <input
            type="text"
            aria-label="Search jewellery"
            placeholder="Search jewellery"
            value={search}
            onChange={(e) => {
              const next = new URLSearchParams(searchParams);
              if (e.target.value) next.set("search", e.target.value); else next.delete("search");
              setSearchParams(next, { replace: true }); setPage(0);
            }}
            className="
              w-full
              max-w-md
              bg-white/10
              border
              border-white/20
              rounded-xl
              px-5
              py-3
              text-white
              outline-none
              focus:border-yellow-500
            "
          />

        </div>

        {/* Category Buttons */}
        <div className="flex flex-wrap gap-2 mb-2">

          {["All", "Gold", "Silver", "Diamond"].map((item) => (

            <button
              key={item}
              type="button"
              aria-pressed={category === item}
              onClick={() => { setCategory(item); setPage(0); }}
              className={`px-5 py-2 rounded-full text-sm font-semibold transition ${
                category === item
                  ? "bg-yellow-500 text-black"
                  : "bg-white/10 hover:bg-yellow-500 hover:text-black"
              }`}
            >
              {item}
            </button>

          ))}

        </div>

      </div>

      {productsLoading && (
        <p className="text-center text-gray-400 text-xl px-8 pb-12">
          Loading products...
        </p>
      )}

      {!productsLoading && productsError && (
        <div
          role="alert"
          className="mx-8 md:mx-20 mb-10 rounded-2xl border border-red-500/40 bg-red-500/10 px-6 py-5 text-center text-red-300"
        >
          {productsError}
        </div>
      )}

      {!productsLoading && !productsError && filteredProducts.length === 0 && (
        <div className="mx-8 md:mx-20 mb-12 rounded-2xl border border-white/10 bg-white/5 px-6 py-12 text-center">
          <p className="text-gray-300 text-xl font-semibold">
            No products found
          </p>
          <p className="text-gray-400 mt-2">
            Try another category or clear your search filter.
          </p>
        </div>
      )}

      {/* Products */}
      {!productsLoading && !productsError && filteredProducts.length > 0 && (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-5 px-5 md:px-20 pb-12">

          {filteredProducts.map((product) => {
            const entry = priceMap[String(product.id)] ?? priceMap[product.id];
            const unitPrice =
              entry?.status === "loaded"
                ? extractProductPrice(entry.price)
                : null;
            const cartItem = cart.find(
              (item) => String(getCartItemId(item)) === String(product.id)
            );
            const maxQty = getMaxCartQuantity(product.stock);
            const isOutOfStock = product.stock <= 0;
            const isAtMax = Boolean(cartItem && cartItem.quantity >= maxQty);

            return (
              <div
                key={product.id}
                className="
                  collection-card bg-white/5
                  rounded-3xl
                  overflow-hidden
                  border
                  border-white/10
                  hover:-translate-y-2
                  hover:border-yellow-500
                  transition
                  duration-300
                "
              >

                <GalleryCardImage product={product} />

                <div className="p-5">

                  <h3 className="text-xl font-semibold truncate">
                    {product.name}
                  </h3>

                  {unitPrice !== null ? (
                    <p className="text-yellow-400 text-xl mt-2 font-bold">
                      ₹{unitPrice.toLocaleString("en-IN")}
                    </p>
                  ) : entry?.status === "error" ? (
                    <p className="text-red-400 text-sm mt-2 font-semibold">
                      Price unavailable
                    </p>
                  ) : (
                    <p className="text-gray-400 text-sm mt-2 animate-pulse">
                      Calculating price...
                    </p>
                  )}

                  {isOutOfStock ? (

                    <p className="text-red-400 mt-3 font-semibold">
                      Out of stock
                    </p>

                  ) : product.stock <= 5 ? (

                    <p className="text-red-400 mt-3 font-semibold">
                      Only {product.stock} left
                    </p>

                  ) : (

                    <p className="text-green-400 mt-3 font-semibold">
                      In Stock ({product.stock})
                    </p>

                  )}

                  {!isOutOfStock ? (

                    <button
                      type="button"
                      onClick={() => addToCart(product)}
                      disabled={isAtMax}
                      className="
                        mt-4
                        w-full
                        bg-yellow-500
                        text-black
                        py-3
                        rounded-xl
                        font-bold
                        hover:bg-yellow-400
                        transition
                        disabled:bg-gray-500
                        disabled:text-white
                        disabled:cursor-not-allowed
                      "
                    >
                      {isAtMax ? `Max Quantity (${maxQty})` : "Add To Cart"}
                    </button>

                  ) : (

                    <button
                      type="button"
                      disabled
                      className="
                        mt-4
                        w-full
                        bg-gray-500
                        py-3
                        rounded-xl
                        font-bold
                        cursor-not-allowed
                      "
                    >
                      Out Of Stock
                    </button>

                  )}

                  <button type="button" onClick={() => setReviewProduct(product)}
                    className="mt-3 w-full border border-yellow-500/50 text-yellow-300 py-2 rounded-xl">View reviews</button>
                </div>

              </div>
            );
          })}

        </div>
      )}

      {!productsLoading && !productsError && totalPages > 1 && (
        <div className="flex items-center justify-center gap-4 pb-8">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="px-4 py-2 border rounded disabled:opacity-40">Previous</button>
          <span>Page {page + 1} of {totalPages}</span>
          <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-4 py-2 border rounded disabled:opacity-40">Next</button>
        </div>
      )}

      {/* Cart Sidebar */}
      {showCart && (

        <aside
          id="cart-sidebar"
          aria-label="Shopping cart"
          className="fixed right-0 top-0 w-[350px] max-w-full h-full bg-black border-l border-yellow-500 p-5 overflow-y-auto z-50"
        >

          <div className="flex items-center justify-between mb-5">
            <h2 className="text-2xl font-bold">
              🛒 Cart
            </h2>
            <button
              type="button"
              onClick={() => setShowCart(false)}
              aria-label="Close cart"
              className="border border-white/30 px-3 py-1 rounded-lg text-sm font-bold hover:bg-white/10"
            >
              Close
            </button>
          </div>

          {cart.length === 0 ? (

            <p className="text-gray-400">
              Cart is empty
            </p>

          ) : (

            cart.map((item) => {
              const itemId = getCartItemId(item);
              const entry = priceMap[String(itemId)] ?? priceMap[itemId];
              const unitPrice =
                entry?.status === "loaded"
                  ? extractProductPrice(entry.price)
                  : null;
              const qty = item.quantity || 1;

              return (
                <div
                  key={itemId}
                  className="flex justify-between mb-3 border-b border-white/10 pb-2"
                >

                  <div>

                    <p>{item.name}</p>

                    <p>
                      Qty : {qty}
                    </p>

                    {unitPrice !== null ? (
                      <p className="text-yellow-400">
                        ₹{(unitPrice * qty).toLocaleString("en-IN")}
                      </p>
                    ) : entry?.status === "error" ? (
                      <p className="text-red-400 text-sm">
                        Price unavailable
                      </p>
                    ) : (
                      <p className="text-gray-400 text-sm">
                        Calculating...
                      </p>
                    )}

                  </div>

                  <button
                    type="button"
                    onClick={() => removeFromCart(itemId)}
                    aria-label={`Remove ${item.name} from cart`}
                    className="text-red-500 font-bold"
                  >
                    X
                  </button>

                </div>
              );
            })

          )}

          <hr className="my-5" />

          <h3 className="font-bold text-xl">
            Total:{" "}
            {cartSummary.ready
              ? `₹${cartSummary.total.toLocaleString("en-IN")}`
              : cartSummary.unavailableIds.length > 0
                ? "Unavailable"
                : "Calculating..."}
          </h3>

          <div className="mt-5 flex flex-col gap-3">
            <Link
              to="/cart"
              className="block text-center border border-yellow-500 text-yellow-400 py-3 rounded-xl font-bold hover:bg-yellow-500 hover:text-black transition"
            >
              Go to Cart
            </Link>
            {cart.length > 0 && (
              <Link
                to="/checkout"
                className="block text-center bg-gradient-to-r from-yellow-500 to-orange-500 text-black py-3 rounded-xl font-bold hover:opacity-90 transition"
              >
                Checkout
              </Link>
            )}
          </div>

        </aside>

      )}

    </div>
  );
}
