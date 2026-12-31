import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { X, BadgeCheck } from "lucide-react";
import axios from "axios";
import { apiUrl, getAuthHeaders, getAuthToken } from "../utils/api";

export default function ProductReviews({ product, onClose }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState(null);
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const signedIn = Boolean(getAuthToken());

  useEffect(() => {
    let cancelled = false;
    axios.get(apiUrl(`/api/products/${product.id}/reviews`), { params: { page } })
      .then(({ data: result }) => { if (!cancelled) { setData(result); setError(""); } })
      .catch(() => { if (!cancelled) setError("Unable to load reviews. Please try again."); });
    return () => { cancelled = true; };
  }, [product.id, page, revision]);

  useEffect(() => {
    if (!signedIn) return;
    let cancelled = false;
    axios.get(apiUrl(`/api/reviews/products/${product.id}/mine`), { headers: getAuthHeaders() })
      .then(({ data: mine }) => {
        if (!cancelled && mine?.id) { setRating(mine.rating); setComment(mine.comment); }
      }).catch(() => {});
    return () => { cancelled = true; };
  }, [product.id, signedIn]);

  useEffect(() => {
    const handleKey = (event) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  async function submit(event) {
    event.preventDefault();
    setSaving(true); setError(""); setMessage("");
    try {
      await axios.post(apiUrl(`/api/reviews/products/${product.id}`), { rating, comment }, { headers: getAuthHeaders() });
      setMessage("Your review was saved."); setPage(0); setRevision((v) => v + 1);
    } catch (err) {
      setError(err.response?.status === 403 ? "Only customers with a delivered purchase can review this product." :
        err.response?.status === 401 ? "Please sign in again." : "Could not save your review. Please try again.");
    } finally { setSaving(false); }
  }

  return (
    <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4" onClick={onClose}>
      <section role="dialog" aria-modal="true" aria-label={`Reviews for ${product.name}`}
        onClick={(event) => event.stopPropagation()}
        className="review-dialog bg-zinc-950 text-white border border-yellow-500/40 rounded-2xl p-6 w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="review-header">
          {product.imageUrl && <img src={product.imageUrl} alt="" />}
          <div><p className="store-eyebrow">Customer reviews</p><h2>{product.name}</h2></div>
          <button type="button" onClick={onClose} aria-label="Close reviews" className="store-icon-button"><X size={18} /></button>
        </div>
        {data && <div className="review-summary"><strong>{data.total ? Number(data.averageRating).toFixed(1) : "—"}</strong>
          <div><div className="review-average-stars" aria-label={`${data.averageRating} out of 5 stars`}>
            <span aria-hidden="true">☆☆☆☆☆</span><span aria-hidden="true" style={{ width: `${Math.min(100, Number(data.averageRating) * 20)}%` }}>★★★★★</span>
          </div><p>{data.total} customer reviews</p></div></div>}
        {error && <p role="alert" className="text-red-300 my-3">{error}</p>}
        {message && <p role="status" className="text-green-300 my-3">{message}</p>}
        {!data && !error && <p>Loading reviews…</p>}
        {data?.reviews?.content?.length === 0 && <p className="text-gray-400 my-3">No reviews yet.</p>}
        {data?.reviews?.content?.map((review) => (
          <article key={review.id} className="border-t border-white/15 py-3">
            <div className="review-meta"><span className="review-stars" aria-label={`${review.rating} out of 5 stars`}>{"★".repeat(review.rating)}{"☆".repeat(5 - review.rating)}</span>
              <span><BadgeCheck size={15} /> Verified buyer</span></div>
            <p className="break-words whitespace-pre-wrap">{review.comment}</p>
            <time className="text-xs text-gray-400">{new Date(review.updatedAt).toLocaleDateString()}</time>
          </article>
        ))}
        {data?.totalPages > 1 && <div className="flex gap-3 items-center my-3">
          <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
          <span>{page + 1} / {data.totalPages}</span>
          <button disabled={page + 1 >= data.totalPages} onClick={() => setPage(page + 1)}>Next</button>
        </div>}
        {signedIn ? <form onSubmit={submit} className="mt-4 space-y-3 border-t border-white/15 pt-4">
          <h3 className="font-bold">Write or update your review</h3>
          <div role="group" aria-label="Your rating" className="review-rating">{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button"
            aria-label={`${n} stars`} aria-pressed={rating === n} onClick={() => setRating(n)}>{n <= rating ? "★" : "☆"}</button>)}</div>
          <label className="block">Comment <textarea required maxLength={2000} value={comment} onChange={(e) => setComment(e.target.value)}
            className="block w-full bg-zinc-800 border rounded p-2" /></label>
          <p className="text-sm text-gray-400">Reviews are available after delivery.</p>
          <button disabled={saving || !comment.trim()} className="bg-yellow-500 text-black px-4 py-2 rounded font-bold disabled:opacity-50">{saving ? "Saving…" : "Save review"}</button>
        </form> : <p className="mt-4"><Link to="/login" className="text-yellow-400 underline">Sign in</Link> to review a delivered purchase.</p>}
      </section>
    </div>
  );
}
