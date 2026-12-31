import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { ArrowRight, Gem, PackageCheck, Sparkles } from "lucide-react";
import Navbar from "../components/Navbar";
import Footer from "../components/Footer";
import GoldRateBox from "../components/GoldRateBox";
import { apiUrl } from "../utils/api";

export default function Home() {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  useEffect(() => {
    let cancelled = false;
    axios.get(apiUrl("/api/products/catalog"), { params: { page: 0, size: 3 } })
      .then(({ data }) => { if (!cancelled) setItems(data?.items || []); })
      .catch(() => { if (!cancelled) setError(true); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, []);
  return <div className="storefront">
    <Navbar />
    <main>
      <section className="store-hero">
        <div className="store-hero-copy">
          <p className="store-eyebrow">The Luxora collection</p>
          <h1>Jewellery for <em>every moment.</em></h1>
          <p className="store-hero-description">Discover jewellery for everyday rituals, meaningful gifts and celebrations.</p>
          <Link to="/products" className="store-primary">Explore collection <ArrowRight size={18} /></Link>
        </div>
        <div className="store-hero-image" role="img" aria-label="Jewellery presented in a jewellery box" />
      </section>
      <div className="store-benefits">
        <div><Gem size={22} /><span>Gold jewellery</span></div>
        <div><Sparkles size={22} /><span>Contemporary designs</span></div>
        <div><PackageCheck size={22} /><span>Order tracking</span></div>
      </div>
      <section className="store-section">
        <div className="store-section-heading">
          <div><p className="store-eyebrow">Explore Luxora</p><h2>Featured jewellery</h2></div>
          <Link to="/products" className="store-text-link">View collection <ArrowRight size={17} /></Link>
        </div>
        {loading ? <p className="store-muted">Loading the collection…</p> : error ? <p className="store-muted">Collection preview is temporarily unavailable.</p> : items.length === 0 ? <p className="store-muted">New pieces will appear here when available.</p> :
          <div className="store-product-grid">{items.map((item) => <article key={item.id} className="store-feature-card">
            <Link to="/products" className="store-feature-image">{item.imageUrl ? <img src={item.imageUrl} alt={item.name} loading="lazy" /> : <span>Luxora jewellery</span>}</Link>
            <div className="store-feature-copy"><p className="store-eyebrow">{item.category}</p><h3>{item.name}</h3>
              <p className="store-muted">{item.price != null ? `₹${Number(item.price).toLocaleString("en-IN")}` : "Price unavailable"}</p></div>
          </article>)}</div>}
      </section>
      <section className="store-section store-rate-section">
        <p className="store-eyebrow">Market information</p><h2>Gold rates</h2>
        <GoldRateBox />
      </section>
    </main>
    <Footer />
  </div>;
}
