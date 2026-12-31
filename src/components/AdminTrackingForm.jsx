import { useState } from "react";
import axios from "axios";
import { apiUrl, getAuthHeaders } from "../utils/api";

export default function AdminTrackingForm({ order }) {
  const [carrier, setCarrier] = useState(order.shippingCarrier || "");
  const [number, setNumber] = useState(order.trackingNumber || "");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  async function save(event) {
    event.preventDefault();
    setSaving(true); setNotice("");
    try {
      await axios.put(apiUrl(`/api/admin/orders/${order.id}/tracking`),
        { shippingCarrier: carrier, trackingNumber: number }, { headers: getAuthHeaders() });
      setNotice("Tracking saved.");
    } catch { setNotice("Could not save tracking. Please try again."); }
    finally { setSaving(false); }
  }
  return <form onSubmit={save} className="mt-4 flex flex-wrap gap-2 items-center">
    <label>Carrier <input required maxLength={100} value={carrier} onChange={(e) => setCarrier(e.target.value)} className="bg-black border rounded px-2 py-1" /></label>
    <label>Tracking number <input required maxLength={100} value={number} onChange={(e) => setNumber(e.target.value)} className="bg-black border rounded px-2 py-1" /></label>
    <button disabled={saving || !carrier.trim() || !number.trim()} className="bg-yellow-500 text-black rounded px-3 py-1 disabled:opacity-50">Save tracking</button>
    <span role="status">{notice}</span>
  </form>;
}
