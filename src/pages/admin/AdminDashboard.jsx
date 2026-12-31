import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Package, ShoppingBag, IndianRupee, Plus, Gem, ArrowRight, RefreshCw } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { apiUrl, getAuthHeaders } from "../../utils/api";

const ACTIONS = [
  ["/admin/add-product", "Add product", "Create a jewellery listing", Plus],
  ["/admin/products", "Manage products", "Edit listings and inventory", Package],
  ["/admin/orders", "Manage orders", "Update fulfilment and tracking", ShoppingBag],
  ["/admin/gold-rate", "Gold benchmark", "Update approved domestic rates", Gem],
];

export default function AdminDashboard() {
  const [products, setProducts] = useState(null);
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      setLoading(true);
      const results = await Promise.allSettled([
        axios.get(apiUrl("/api/products/count"), { signal: controller.signal }),
        axios.get(apiUrl("/api/admin/orders/stats"), { headers: getAuthHeaders(), signal: controller.signal }),
      ]);
      if (controller.signal.aborted) return;
      setProducts(results[0].status === "fulfilled" ? results[0].value.data?.total ?? 0 : null);
      setStats(results[1].status === "fulfilled" ? results[1].value.data : null);
      setError(results.some((result) => result.status === "rejected") ? "Some dashboard figures could not be loaded." : "");
      setLoading(false);
    };
    load();
    return () => controller.abort();
  }, [revision]);
  const metrics = [
    ["Products", products, Package], ["Orders", stats?.totalOrders ?? null, ShoppingBag],
    ["Revenue", stats?.revenue != null ? `₹${Number(stats.revenue).toLocaleString("en-IN")}` : null, IndianRupee],
  ];
  return <AdminLayout title="Overview" description="A snapshot of your store and everyday operations.">
    {error && <div className="admin-notice" role="alert">{error} <button onClick={() => setRevision((v) => v + 1)}>Retry</button></div>}
    <div className="admin-section-header"><h2>Store summary</h2><button className="admin-quiet-button" disabled={loading} onClick={() => setRevision((v) => v + 1)}><RefreshCw size={15} /> Refresh</button></div>
    <div className="admin-metrics">{metrics.map(([label, value, Icon]) => <article className="admin-metric" key={label}>
      <span className="admin-metric-icon"><Icon size={21} strokeWidth={1.6} /></span>
      <p>{label}</p><strong>{loading ? "…" : value ?? "—"}</strong>
    </article>)}</div>
    <div className="admin-section-header"><h2>Quick actions</h2></div>
    <div className="admin-actions">{ACTIONS.map(([path, title, description, Icon]) => <Link key={path} to={path} className="admin-action-card">
      <span className="admin-metric-icon"><Icon size={21} strokeWidth={1.6} /></span>
      <span><strong>{title}</strong><small>{description}</small></span><ArrowRight size={18} className="admin-action-arrow" />
    </Link>)}</div>
  </AdminLayout>;
}
