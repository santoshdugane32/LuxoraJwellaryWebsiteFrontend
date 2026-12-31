import { useState } from "react";
import axios from "axios";
import AdminLayout from "../../components/AdminLayout";
import { apiUrl, getAuthHeaders } from "../../utils/api";

export default function DomesticGoldRate() {
  const [form, setForm] = useState({ gold24k: "", gold22k: "", benchmark: "", publishedAt: "" });
  const [message, setMessage] = useState("");
  const [saving, setSaving] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    const published = new Date(form.publishedAt);
    if (!Number.isFinite(published.getTime()) || !Number.isFinite(Number(form.gold24k)) || !Number.isFinite(Number(form.gold22k))) {
      setMessage("Enter valid rates and the benchmark publication time.");
      return;
    }
    setSaving(true);
    try {
      await axios.post(apiUrl("/api/gold-rate/domestic"), {
        gold24k: Number(form.gold24k), gold22k: Number(form.gold22k),
        benchmark: form.benchmark, publishedAt: published.toISOString(),
      }, { headers: getAuthHeaders() });
      setMessage("Domestic benchmark saved for product pricing.");
    } catch (error) {
      setMessage(error.response?.data?.message || "Unable to save the benchmark. Check the rates and publication time.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <AdminLayout title="Gold benchmark" description="Maintain the domestic rates used for jewellery pricing.">
      <form onSubmit={submit} className="admin-panel admin-form max-w-xl">
        <h2>Domestic rates</h2>
        <p className="admin-muted">Enter approved Indian bullion rates in INR per gram, excluding GST and making charges. Use the source publication time.</p>
        <div className="admin-field-grid">
        {[["gold24k", "24K rate per gram"], ["gold22k", "22K rate per gram"], ["benchmark", "Benchmark source"], ["publishedAt", "Publication time"]].map(([key, label]) => (
          <label key={key} className="block">{label}
            <input required type={key === "publishedAt" ? "datetime-local" : key === "benchmark" ? "text" : "number"}
              step={key.startsWith("gold") ? "0.01" : undefined} min={key.startsWith("gold") ? "0.01" : undefined}
              value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })}
              className="admin-input" />
          </label>
        ))}
        </div>
        <button disabled={saving} className="admin-primary">{saving ? "Saving…" : "Save benchmark"}</button>
      </form>
      {message && <p role="status" className="mt-4">{message}</p>}
    </AdminLayout>
  );
}
