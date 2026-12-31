import { Link, NavLink, useLocation, useNavigate } from "react-router-dom";
import { LayoutDashboard, Gem, Package, ShoppingBag, CircleDollarSign, ExternalLink, LogOut, ChevronDown } from "lucide-react";

const NAV = [
  ["/admin", "Overview", LayoutDashboard], ["/admin/products", "Products", Package],
  ["/admin/add-product", "Add product", Gem], ["/admin/orders", "Orders", ShoppingBag],
  ["/admin/gold-rate", "Gold benchmark", CircleDollarSign],
];

export default function AdminLayout({ title, description, children }) {
  const navigate = useNavigate();
  const location = useLocation();
  const current = NAV.find(([path]) => path === location.pathname)?.[1] || "Workspace";
  function signOut() {
    localStorage.removeItem("user");
    localStorage.removeItem("cart");
    navigate("/login");
  }
  return <div className="admin-shell">
    <aside className="admin-sidebar">
      <Link to="/admin" className="admin-brand"><Gem size={26} strokeWidth={1.4} /><span>LUXORA<small>Store management</small></span></Link>
      <p className="admin-nav-label">Workspace</p>
      <nav className="admin-nav" aria-label="Admin navigation">
        {NAV.map(([path, label, Icon]) => <NavLink key={path} to={path} end={path === "/admin"}><Icon size={19} strokeWidth={1.7} />{label}</NavLink>)}
      </nav>
      <details className="admin-mobile-nav">
        <summary><span>Navigation · {current}</span><ChevronDown size={16} /></summary>
        <nav aria-label="Mobile admin navigation">{NAV.map(([path, label, Icon]) => <NavLink key={path} to={path}
          end={path === "/admin"} onClick={(event) => { event.currentTarget.closest("details").open = false; }}>
          <Icon size={17} />{label}</NavLink>)}</nav>
      </details>
      <div className="admin-sidebar-bottom">
        <Link to="/"><ExternalLink size={17} /> View storefront</Link>
        <button type="button" onClick={signOut}><LogOut size={17} /> Sign out</button>
      </div>
    </aside>
    <div className="admin-main">
      <header className="admin-topbar"><span>Luxora workspace</span><Link to="/" className="admin-store-link"><ExternalLink size={15} /> Storefront</Link></header>
      <main className="admin-content">
        <div className="admin-page-heading"><p className="store-eyebrow">Store management</p><h1>{title}</h1>{description && <p>{description}</p>}</div>
        {children}
      </main>
    </div>
  </div>;
}
