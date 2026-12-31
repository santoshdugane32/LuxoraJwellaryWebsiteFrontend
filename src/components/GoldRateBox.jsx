import { useEffect, useState } from "react";
import axios from "axios";
import { apiUrl } from "../utils/api";

export default function GoldRateBox() {
  const [rate, setRate] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    const refresh = async () => {
      try {
        const { data } = await axios.get(apiUrl("/api/gold-rate"));
        if (!cancelled) { setRate(data); setError(false); }
      } catch { if (!cancelled) setError(true); }
    };
    refresh();
    const timer = setInterval(refresh, 60000);
    return () => { cancelled = true; clearInterval(timer); };
  }, []);
  if (error) return <p className="store-muted" role="status">Gold rates are temporarily unavailable.</p>;
  if (!rate?.gold24k) return <p className="store-muted">Loading gold rates…</p>;
  const amount = (value) => value != null ? `₹${Number(value).toLocaleString("en-IN")}` : "—";
  return <div className="gold-rate-grid">
    <div><span>24K gold</span><strong>{amount(rate.gold24k)} <small>/ g</small></strong></div>
    <div><span>22K gold</span><strong>{amount(rate.gold22k)} <small>/ g</small></strong></div>
    <div><span>Last updated</span><strong>{rate.updatedAt ? new Date(rate.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "—"}</strong>
      <small>{rate.benchmark || "Domestic benchmark"}</small></div>
  </div>;
}
