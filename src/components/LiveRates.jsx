import { useEffect, useState } from "react";
import axios from "axios";
import { apiUrl } from "../utils/api";

function LiveRates() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;

    const fetchRates = async () => {
      try {
        const res = await axios.get(apiUrl("/api/gold-rate"));
        if (!cancelled) {
          setData(res.data);
          setError(null);
        }
      } catch {
        if (!cancelled) {
          setError("Unable to refresh live rates right now.");
        }
      }
    };

    fetchRates();

    const interval = setInterval(fetchRates, 60000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, []);

  // Derived market values (estimated from gold 24K rate)
  const silverRate =
    typeof data?.gold24k === "number" && Number.isFinite(data.gold24k)
      ? (data.gold24k * 0.012).toFixed(2)
      : null;

  const diamondRate =
    typeof data?.gold24k === "number" && Number.isFinite(data.gold24k)
      ? (data.gold24k * 0.06).toFixed(2)
      : null;

  return (
    <div className="px-8 md:px-20 mt-6">
      {error && (
        <div
          role="alert"
          className="mb-4 rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-center text-sm text-red-300"
        >
          {error}
        </div>
      )}

      <div className="grid md:grid-cols-3 gap-4">

        {/* GOLD */}
        <div className="bg-gradient-to-r from-yellow-500/10 to-orange-500/10 border border-yellow-500/20 p-5 rounded-xl shadow-lg backdrop-blur-md">
          <h3 className="text-yellow-400 font-bold text-lg">Gold (India)</h3>

          <p className="text-white text-xl font-semibold">
            ₹ {data?.gold24k ?? "--"} / 24K
          </p>

          <p className="text-white">
            ₹ {data?.gold22k ?? "--"} / 22K
          </p>
        </div>

        {/* SILVER */}
        <div className="bg-gradient-to-r from-gray-500/10 to-gray-700/10 border border-gray-400/20 p-5 rounded-xl shadow-lg backdrop-blur-md">
          <h3 className="text-gray-300 font-bold text-lg">Silver (Market)</h3>

          <p className="text-white text-xl font-semibold">
            ₹ {silverRate ?? "--"} / gram
          </p>

          <p className="text-gray-400 text-sm">
            ~1.2% of gold price
          </p>
        </div>

        {/* DIAMOND */}
        <div className="bg-gradient-to-r from-blue-500/10 to-purple-500/10 border border-blue-500/20 p-5 rounded-xl shadow-lg backdrop-blur-md">
          <h3 className="text-blue-300 font-bold text-lg">Diamond (Est.)</h3>

          <p className="text-white text-xl font-semibold">
            ₹ {diamondRate ?? "--"} / carat
          </p>

          <p className="text-gray-400 text-sm">
            Based on 4C approximation
          </p>
        </div>

      </div>

      {/* UPDATED TIME */}
      <p className="text-gray-400 text-sm mt-3 text-center">
        Last Updated:{" "}
        {data?.updatedAt
          ? new Date(data.updatedAt).toLocaleString()
          : error
            ? "Unavailable"
            : "Loading..."}
      </p>

    </div>
  );
}

export default LiveRates;
