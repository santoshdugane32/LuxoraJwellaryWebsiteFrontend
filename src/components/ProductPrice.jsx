import { useEffect, useState } from "react";
import axios from "axios";
import { apiUrl } from "../utils/api";
import { extractProductPrice } from "../utils/residualContracts";

export default function ProductPrice({ productId = 1 }) {
  const [priceState, setPriceState] = useState({
    productId: null,
    status: "loading",
    price: null,
  });

  useEffect(() => {
    let cancelled = false;

    axios
      .get(apiUrl(`/api/product-price/${productId}`))
      .then((res) => {
        if (cancelled) {
          return;
        }
        const parsedPrice = extractProductPrice(res.data);
        if (parsedPrice === null) {
          setPriceState({ productId, status: "error", price: null });
          return;
        }
        setPriceState({ productId, status: "loaded", price: parsedPrice });
      })
      .catch(() => {
        if (!cancelled) {
          setPriceState({ productId, status: "error", price: null });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [productId]);

  const effectiveStatus =
    priceState.productId === productId ? priceState.status : "loading";

  return (
    <div className="p-5 bg-black text-white rounded-xl border border-yellow-500/30 shadow-lg">

      <h2 className="text-lg font-semibold text-gray-300">
        Product Price
      </h2>

      {effectiveStatus === "loaded" && (
        <h1 className="text-yellow-400 text-3xl font-bold">
          ₹{priceState.price.toFixed(2)}
        </h1>
      )}

      {effectiveStatus === "loading" && (
        <div className="text-gray-400 animate-pulse">
          Calculating price...
        </div>
      )}

      {effectiveStatus === "error" && (
        <div role="alert" className="text-red-400 text-sm">
          Price currently unavailable.
        </div>
      )}

    </div>
  );
}
