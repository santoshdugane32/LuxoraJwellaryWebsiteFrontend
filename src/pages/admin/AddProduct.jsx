import { useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { Gem, Save } from "lucide-react";
import AdminLayout from "../../components/AdminLayout";
import { apiUrl, getAuthHeaders } from "../../utils/api";
import { createEmptyProductForm, getAdminRequestErrorMessage, validateAndBuildProductPayload } from "../../utils/formContracts";

const FIELDS = [
  ["name", "Product name", "text", "e.g. Classic gold ring"],
  ["category", "Category", "text", "Gold, Silver or Diamond"],
  ["imageUrl", "Image URL", "text", "https://… or /images/…"],
  ["stock", "Stock quantity", "number", "0", "1", "0"],
  ["weightInGrams", "Weight (g)", "number", "0.00", "any", "0.01"],
  ["makingChargePercent", "Making charge (%)", "number", "0", "any", "0"],
  ["purity", "Purity (optional)", "number", "e.g. 22", "1", "1"],
];

export default function AddProduct() {
  const [product, setProduct] = useState(createEmptyProductForm);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [saving, setSaving] = useState(false);
  const [preview, setPreview] = useState("");
  async function save(event) {
    event.preventDefault(); setError(""); setSuccess("");
    const validation = validateAndBuildProductPayload(product);
    if (!validation.valid) { setError(validation.error); return; }
    const headers = getAuthHeaders();
    if (!headers.Authorization) { setError("Please sign in as an admin."); return; }
    setSaving(true);
    try {
      await axios.post(apiUrl("/api/products"), validation.payload, { headers });
      setProduct(createEmptyProductForm()); setPreview(""); setSuccess("Product added successfully.");
    } catch (err) { setError(getAdminRequestErrorMessage(err, "Failed to add product.")); }
    finally { setSaving(false); }
  }
  return <AdminLayout title="Add product" description="Enter the details for a new jewellery listing.">
    <div className="admin-form-layout">
      <form onSubmit={save} className="admin-panel admin-form">
        <h2>Product details</h2>
        {error && <p role="alert" className="admin-notice">{error}</p>}
        {success && <p role="status" className="admin-success">{success}</p>}
        <div className="admin-field-grid">{FIELDS.map(([key, label, type, placeholder, step, min]) => <label key={key} className={key === "imageUrl" ? "admin-field-wide" : ""}>
          {label}<input type={type} name={key} value={product[key]} placeholder={placeholder} step={step} min={min}
            required={!['imageUrl', 'purity'].includes(key)} onChange={(e) => { setProduct({ ...product, [key]: e.target.value }); setError(""); setSuccess(""); }}
            onBlur={() => { if (key === "imageUrl") setPreview(product.imageUrl); }} />
        </label>)}</div>
        <label className="admin-field-wide">Additional gallery image URLs
          <textarea value={product.galleryImagesText} onChange={(e) => setProduct({ ...product, galleryImagesText: e.target.value })}
            placeholder="One image URL per line, up to 5" rows={5} />
        </label>
        <div className="admin-form-actions"><button className="admin-primary" disabled={saving}><Save size={16} />{saving ? "Saving…" : "Save product"}</button>
          <Link className="admin-quiet-button" to="/admin/products">View products</Link></div>
      </form>
      <aside className="admin-panel admin-preview"><p className="admin-nav-label">Listing preview</p>
        {preview ? <img src={preview} alt="Product preview" onError={() => setPreview("")} /> : <div className="admin-preview-placeholder"><Gem size={36} strokeWidth={1.2} /><span>Image preview</span></div>}
        <strong>{product.name || "Product name"}</strong><p>{product.category || "Category"}</p>
      </aside>
    </div>
  </AdminLayout>;
}
