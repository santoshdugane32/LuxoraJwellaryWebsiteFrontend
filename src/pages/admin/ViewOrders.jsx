import { useCallback, useEffect, useState } from "react";
import axios from "axios";
import { apiUrl, getAuthHeaders } from "../../utils/api";
import AdminTrackingForm from "../../components/AdminTrackingForm";
import AdminLayout from "../../components/AdminLayout";
import {
  ORDER_STATUSES,
  getAdminRequestErrorMessage,
} from "../../utils/formContracts";

const transitions = {
  PENDING: ["CANCELLED"],
  CONFIRMED: ["QUALITY_CHECK", "CANCELLED"],
  QUALITY_CHECK: ["PACKED", "CANCELLED"],
  PACKED: ["SHIPPED", "CANCELLED"],
  SHIPPED: ["OUT_FOR_DELIVERY", "DELIVERED"],
  OUT_FOR_DELIVERY: ["DELIVERED", "CANCELLED"],
  DELIVERED: ["RETURN_REQUESTED"],
  RETURN_REQUESTED: ["RETURNED", "DELIVERED"],
  RETURNED: ["REFUNDED"],
};

export default function AdminOrders() {
  const [orders, setOrders] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [errorMessage, setErrorMessage] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  const loadOrders = useCallback(async () => {
    const headers = getAuthHeaders();
    if (!headers.Authorization) {
      setOrders([]);
      setErrorMessage("Authentication required. Please log in as an admin.");
      return;
    }

    try {
      const response = await axios.get(apiUrl("/api/admin/orders/page"), {
        headers, params: { page, size: 30 },
      });
      setOrders(Array.isArray(response.data?.content) ? response.data.content : []);
          setTotalPages(response.data?.totalPages || 0);
      setErrorMessage("");
    } catch (error) {
      setOrders([]);
      setErrorMessage(
        getAdminRequestErrorMessage(error, "Failed to load orders.")
      );
    }
  }, [page]);

  useEffect(() => {
    let cancelled = false;

    const fetchInitialOrders = async () => {
      const headers = getAuthHeaders();
      if (!headers.Authorization) {
        if (!cancelled) {
          setOrders([]);
          setErrorMessage(
            "Authentication required. Please log in as an admin."
          );
        }
        return;
      }

      try {
        const response = await axios.get(apiUrl("/api/admin/orders/page"), {
          headers, params: { page, size: 30 },
        });
        if (!cancelled) {
          setOrders(Array.isArray(response.data?.content) ? response.data.content : []);
          setTotalPages(response.data?.totalPages || 0);
          setErrorMessage("");
        }
      } catch (error) {
        if (!cancelled) {
          setOrders([]);
          setErrorMessage(
            getAdminRequestErrorMessage(error, "Failed to load orders.")
          );
        }
      }
    };

    fetchInitialOrders();

    return () => {
      cancelled = true;
    };
  }, [page]);

  const updateStatus = async (id, status) => {
    setErrorMessage("");
    setStatusMessage("");

    if (!ORDER_STATUSES.includes(status)) {
      setErrorMessage("Invalid order status selected.");
      return;
    }

    const headers = getAuthHeaders();
    if (!headers.Authorization) {
      setErrorMessage("Authentication required. Please log in as an admin.");
      return;
    }

    try {
      await axios.put(apiUrl(`/api/admin/orders/${id}/${status}`), null, {
        headers,
      });
      setStatusMessage(`Order #${id} updated to ${status}.`);
      await loadOrders();
    } catch (error) {
      setErrorMessage(
        getAdminRequestErrorMessage(error, "Failed to update order status.")
      );
    }
  };

  return (
    <AdminLayout title="Orders" description="Manage fulfilment, status updates and carrier tracking.">

      {errorMessage && (
        <div
          role="alert"
          className="mb-6 rounded-xl border border-red-500/40 bg-red-500/10 px-5 py-4 text-red-300"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div
          role="status"
          className="mb-6 rounded-xl border border-green-500/40 bg-green-500/10 px-5 py-4 text-green-300"
        >
          {statusMessage}
        </div>
      )}

      {orders.length === 0 && !errorMessage ? (
        <p className="text-gray-400">No orders found.</p>
      ) : (
        orders.map((order) => (
          <div key={order.id} className="admin-panel admin-order-card">
            <div className="admin-order-heading"><div><p className="admin-nav-label">Order</p><h2>#{order.id}</h2></div>
              <strong>₹{Number(order.totalAmount ?? 0).toLocaleString("en-IN")}</strong></div>
            <p className="admin-muted">Customer · {order.userEmail ?? order.userId ?? "—"}</p>
            <label htmlFor={`status-${order.id}`} className="admin-status-label">Fulfilment status</label>

            <select
              id={`status-${order.id}`}
              value={order.status || "PENDING"}
              onChange={(e) => updateStatus(order.id, e.target.value)}
              className="admin-input"
            >
              {[order.status, ...(transitions[order.status] || [])].map((status) => (
                <option key={status} value={status}>
                  {status}
                </option>
              ))}
            </select>
            <AdminTrackingForm order={order} />
          </div>
        ))
      )}
      {totalPages > 1 && (
        <div className="flex items-center gap-4 my-6">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="border rounded px-4 py-2 disabled:opacity-40">Previous</button>
          <span>Page {page + 1} of {totalPages}</span>
          <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="border rounded px-4 py-2 disabled:opacity-40">Next</button>
        </div>
      )}
    </AdminLayout>
  );
}
