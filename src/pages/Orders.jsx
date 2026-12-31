import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import axios from "axios";
import { Check, ClipboardList, Package, Truck, MapPin } from "lucide-react";
import Navbar from "../components/Navbar";
import ProductReviews from "../components/ProductReviews";
import { apiUrl, getAuthHeaders, getAuthToken } from "../utils/api";
import { getOrderStatusLabel } from "../utils/residualContracts";

const STEPS = [
  { label: "Placed", field: "orderDate", icon: ClipboardList },
  { label: "Confirmed", field: "confirmedAt", icon: Check },
  { label: "Shipped", field: "shippedAt", icon: Truck },
  { label: "Delivered", field: "deliveredAt", icon: MapPin },
];
const HISTORY = [
  ["Order placed", "orderDate"], ["Confirmed", "confirmedAt"], ["Quality checked", "qualityCheckedAt"],
  ["Packed", "packedAt"], ["Shipped", "shippedAt"], ["Out for delivery", "outForDeliveryAt"],
  ["Delivered", "deliveredAt"], ["Cancelled", "cancelledAt"], ["Return requested", "returnRequestedAt"],
  ["Returned", "returnedAt"], ["Refunded", "refundedAt"],
];
const STAGE = { PENDING: 0, CONFIRMED: 1, QUALITY_CHECK: 1, PACKED: 1, SHIPPED: 2, OUT_FOR_DELIVERY: 2, DELIVERED: 3 };
const date = (value) => value ? new Date(value).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "";

function TrackingCard({ order, onReview }) {
  const stage = STAGE[order.status];
  const terminal = stage === undefined;
  return <article className="tracking-card">
    <div className="tracking-card-header">
      <div><p className="store-eyebrow">Order details</p><h2>Order #{order.id}</h2><p className="tracking-muted">{date(order.orderDate)}</p></div>
      <span className={`tracking-status ${terminal ? "terminal" : ""}`}>{getOrderStatusLabel(order.status)}</span>
    </div>
    {!terminal && <ol className="order-progress" aria-label="Delivery progress">
      {STEPS.map(({ label, field, icon: Icon }, index) => <li key={field}
        className={`order-progress-step ${index <= stage ? "done" : ""} ${index === stage ? "current" : ""}`} aria-current={index === stage ? "step" : undefined}>
        <span className="order-progress-dot"><Icon size={17} /></span>
        <span>{label}</span>
      </li>)}
    </ol>}
    {order.shippingCarrier && order.trackingNumber && <div className="tracking-carrier"><Truck size={20} />
      <div><strong>{order.shippingCarrier}</strong><p className="tracking-muted">Tracking number · {order.trackingNumber}</p></div></div>}
    <details className="tracking-history"><summary>View tracking history</summary>
      <ol>{HISTORY.filter(([, field]) => order[field]).map(([label, field]) => <li key={field}><span>{label}</span><time>{date(order[field])}</time></li>)}</ol>
    </details>
    <div className="tracking-items">
      <div className="tracking-items-title"><Package size={18} /> Items in this order</div>
      {(order.items || []).map((item) => <div key={item.id ?? item.productId} className="tracking-item">
        <div><strong>{item.productName || `Product #${item.productId}`}</strong><p className="tracking-muted">Quantity {item.quantity}</p></div>
        {order.status === "DELIVERED" && item.productId && <button type="button" onClick={() => onReview({ id: item.productId, name: item.productName })} className="store-text-link">Write review</button>}
      </div>)}
      <div className="tracking-total"><span>Order total</span><strong>{order.totalAmount != null ? `₹${Number(order.totalAmount).toLocaleString("en-IN")}` : "—"}</strong></div>
    </div>
  </article>;
}

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [revision, setRevision] = useState(0);
  const [reviewProduct, setReviewProduct] = useState(null);
  const navigate = useNavigate();
  const location = useLocation();
  useEffect(() => {
    const token = getAuthToken();
    if (!token) { navigate("/login"); return; }
    let cancelled = false, inFlight = false, loaded = false;
    const refresh = async () => {
      if (inFlight || cancelled) return;
      inFlight = true;
      try {
        const { data } = await axios.get(apiUrl("/api/orders/user"), { headers: getAuthHeaders(token), params: { page, size: 20 } });
        if (cancelled) return;
        loaded = true;
        setOrders(Array.isArray(data?.content) ? data.content : []);
        setPages(data?.totalPages || 0); setError(""); setNotice("Tracking is up to date");
      } catch (err) {
        if (cancelled) return;
        if (err.response?.status === 401) { navigate("/login"); return; }
        if (!loaded) setError("Unable to load your orders. Please try again.");
        setNotice("Refresh delayed. Retrying automatically.");
      } finally { inFlight = false; if (!cancelled) setLoading(false); }
    };
    refresh();
    const timer = window.setInterval(() => { if (!document.hidden) refresh(); }, 15000);
    const visible = () => { if (!document.hidden) refresh(); };
    document.addEventListener("visibilitychange", visible);
    return () => { cancelled = true; clearInterval(timer); document.removeEventListener("visibilitychange", visible); };
  }, [navigate, page, revision]);
  const changePage = (next) => { setLoading(true); setPage(next); };
  return <div className="tracking-page storefront">
    <Navbar />
    {reviewProduct && <ProductReviews product={reviewProduct} onClose={() => setReviewProduct(null)} />}
    <main className="tracking-container">
      <div className="tracking-page-heading"><div><p className="store-eyebrow">Your account</p><h1 className="tracking-heading">My orders</h1>
        <p className="tracking-muted">Follow your jewellery from confirmation to delivery.</p></div>
        <Link to="/products" className="store-secondary">Continue shopping</Link></div>
      {location.state?.paymentConfirmed && <p role="status" className="tracking-alert">Payment confirmed{location.state.orderId ? ` for order #${location.state.orderId}` : ""}.</p>}
      {!loading && <p className="tracking-refresh" role="status"><span />{notice} · Refreshes every 15 seconds</p>}
      {loading && <p className="tracking-muted">Loading your orders…</p>}
      {error && <div role="alert" className="tracking-card"><p>{error}</p><button className="store-secondary" onClick={() => { setLoading(true); setRevision((v) => v + 1); }}>Retry</button></div>}
      {!loading && !error && orders.length === 0 && <div className="tracking-card"><Package size={28} /><h2 className="text-xl my-3">No orders yet</h2><p className="tracking-muted">Your orders will appear here after checkout.</p><Link to="/products" className="store-primary mt-5">Explore collection</Link></div>}
      {!loading && !error && orders.map((order) => <TrackingCard key={order.id} order={order} onReview={setReviewProduct} />)}
      {!loading && pages > 1 && <div className="tracking-pagination"><button disabled={!page} onClick={() => changePage(page - 1)}>Previous</button><span>Page {page + 1} of {pages}</span><button disabled={page + 1 >= pages} onClick={() => changePage(page + 1)}>Next</button></div>}
    </main>
  </div>;
}
