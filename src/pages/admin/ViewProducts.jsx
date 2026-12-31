import { useEffect, useState } from "react";
import axios from "axios";
import AdminLayout from "../../components/AdminLayout";
import { Link } from "react-router-dom";
import { apiUrl, getAuthHeaders } from "../../utils/api";
import {
  getAdminRequestErrorMessage,
  toProductFormState,
  validateAndBuildProductPayload,
} from "../../utils/formContracts";

export default function ViewProducts() {
  const [products, setProducts] = useState([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editingProduct, setEditingProduct] = useState(null);
  const [errorMessage, setErrorMessage] = useState("");
  const [modalError, setModalError] = useState("");
  const [statusMessage, setStatusMessage] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    const load = async () => {
      try {
        const response = await axios.get(apiUrl("/api/products/page"), {
          params: { page, size: 30 }, signal: controller.signal,
        });
        if (controller.signal.aborted) return;
        const pages = response.data?.totalPages || 0;
        setTotalPages(pages);
        if (pages > 0 && page >= pages) {
          setPage(pages - 1);
          return;
        }
        setProducts(Array.isArray(response.data?.content) ? response.data.content : []);
        setErrorMessage("");
      } catch (error) {
        if (!controller.signal.aborted) {
          setErrorMessage(getAdminRequestErrorMessage(error, "Failed to load products."));
        }
      }
    };
    load();
    return () => controller.abort();
  }, [page, refresh]);

  const deleteProduct = async (id) => {
    setErrorMessage("");
    setStatusMessage("");

    const confirmDelete = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmDelete) return;

    const headers = getAuthHeaders();
    if (!headers.Authorization) {
      setErrorMessage("Authentication required. Please log in as an admin.");
      return;
    }

    try {
      await axios.delete(apiUrl(`/api/products/${id}`), { headers });
      setStatusMessage("Product deleted successfully.");
      setRefresh((value) => value + 1);
    } catch (error) {
      setErrorMessage(
        getAdminRequestErrorMessage(error, "Failed to delete product.")
      );
    }
  };

  const updateProduct = async () => {
    if (!editingProduct) return;
    setModalError("");
    setErrorMessage("");
    setStatusMessage("");

    const validation = validateAndBuildProductPayload(editingProduct);
    if (!validation.valid) {
      setModalError(validation.error);
      return;
    }

    const headers = getAuthHeaders();
    if (!headers.Authorization) {
      setModalError("Authentication required. Please log in as an admin.");
      return;
    }

    try {
      await axios.put(
        apiUrl(`/api/products/${editingProduct.id}`),
        validation.payload,
        { headers }
      );

      setShowModal(false);
      setEditingProduct(null);
      setStatusMessage("Product updated successfully.");
      setRefresh((value) => value + 1);
    } catch (error) {
      setModalError(
        getAdminRequestErrorMessage(error, "Failed to update product.")
      );
    }
  };

  return (
    <AdminLayout title="Products" description="Manage jewellery listings and stock levels.">
      <div className="admin-section-header"><h2>Product inventory</h2><Link to="/admin/add-product" className="admin-primary">Add product</Link></div>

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

      <div className="admin-table-wrap"><table className="admin-table w-full border-collapse">
        <thead>
          <tr className="border-b border-gray-700">
            <th className="p-3 text-left">Name</th>
            <th className="p-3 text-left">Weight</th>
            <th className="p-3 text-left">Category</th>
            <th className="p-3 text-left">Stock</th>
            <th className="p-3 text-left">Image</th>
            <th className="p-3 text-left">Action</th>
          </tr>
        </thead>

        <tbody>
          {products.length === 0 && <tr><td colSpan={6} className="admin-muted">No products to display.</td></tr>}
          {products.map((product) => (
            <tr key={product.id} className="border-b border-gray-800">
              <td className="p-3">{product.name}</td>

              <td className="p-3">
                {product.weightInGrams !== null && product.weightInGrams !== undefined
                  ? `${product.weightInGrams} g`
                  : "—"}
              </td>

              <td className="p-3">{product.category}</td>

              <td className="p-3">{product.stock ?? "—"}</td>

              <td className="p-3">
                <img
                  src={product.imageUrl}
                  alt={product.name}
                  className="w-16 h-16 object-cover rounded"
                />
              </td>

              <td className="p-3">
                <button
                  onClick={() => {
                    setModalError("");
                    setEditingProduct(toProductFormState(product));
                    setShowModal(true);
                  }}
                  className="admin-quiet-button mr-2"
                >
                  Edit
                </button>

                <button
                  onClick={() => deleteProduct(product.id)}
                  className="admin-danger-button"
                >
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table></div>
      {totalPages > 1 && (
        <div className="flex items-center gap-4 my-6">
          <button type="button" disabled={page === 0} onClick={() => setPage((p) => p - 1)} className="border rounded px-4 py-2 disabled:opacity-40">Previous</button>
          <span>Page {page + 1} of {totalPages}</span>
          <button type="button" disabled={page + 1 >= totalPages} onClick={() => setPage((p) => p + 1)} className="border rounded px-4 py-2 disabled:opacity-40">Next</button>
        </div>
      )}


      {/* Edit Modal */}
      {showModal && editingProduct && (
        <div className="admin-modal fixed inset-0 bg-black/70 flex items-center justify-center">
          <div role="dialog" aria-modal="true" aria-label="Edit product" className="admin-modal-panel p-6 rounded-lg w-[400px]">
            <h2 className="text-2xl font-bold mb-4">Edit Product</h2>

            {modalError && (
              <div
                role="alert"
                className="mb-3 rounded border border-red-400 bg-red-50 px-3 py-2 text-sm text-red-700"
              >
                {modalError}
              </div>
            )}

            <input
              type="text"
              value={editingProduct.name}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  name: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Product Name"
            />

            <input
              type="text"
              value={editingProduct.category}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  category: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Category"
            />

            <input
              type="text"
              value={editingProduct.imageUrl}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  imageUrl: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Image URL"
            />
            <label className="block mb-3">Additional gallery image URLs
              <textarea className="border w-full p-2" rows={5} value={editingProduct.galleryImagesText ?? ""}
                onChange={(e) => setEditingProduct({ ...editingProduct, galleryImagesText: e.target.value })}
                placeholder="One image URL per line, up to 5" />
            </label>

            <input
              type="number"
              min="0"
              step="1"
              value={editingProduct.stock}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  stock: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Stock"
            />

            <input
              type="number"
              min="0.01"
              step="any"
              value={editingProduct.weightInGrams}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  weightInGrams: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Weight in Grams"
            />

            <input
              type="number"
              min="0"
              step="any"
              value={editingProduct.makingChargePercent}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  makingChargePercent: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Making Charge (%)"
            />

            <input
              type="number"
              min="1"
              step="1"
              value={editingProduct.purity}
              onChange={(e) =>
                setEditingProduct({
                  ...editingProduct,
                  purity: e.target.value,
                })
              }
              className="border w-full p-2 mb-3"
              placeholder="Purity (optional)"
            />

            <div className="flex gap-3">
              <button
                onClick={updateProduct}
                className="bg-green-500 text-white px-4 py-2 rounded"
              >
                Update
              </button>

              <button
                onClick={() => {
                  setShowModal(false);
                  setModalError("");
                }}
                className="bg-gray-500 text-white px-4 py-2 rounded"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminLayout>
  );
}
