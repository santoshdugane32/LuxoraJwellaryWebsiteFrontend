import { Link } from "react-router-dom";
import { Gem } from "lucide-react";

export default function Footer() {
  return <footer className="store-footer">
    <div className="store-footer-inner">
      <div><Link to="/" className="store-brand"><Gem size={24} strokeWidth={1.4} /> LUXORA</Link>
        <p>Jewellery for everyday moments and celebrations.</p></div>
      <nav aria-label="Footer navigation"><Link to="/products">Collections</Link><Link to="/orders">My orders</Link><Link to="/login">Account</Link></nav>
    </div>
    <div className="store-footer-bottom">© {new Date().getFullYear()} Luxora</div>
  </footer>;
}
