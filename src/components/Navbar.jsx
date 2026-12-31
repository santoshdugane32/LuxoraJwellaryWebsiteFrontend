import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { Menu, X, ShoppingBag, UserRound, Gem } from "lucide-react";
import { getAuthToken } from "../utils/api";

export default function Navbar() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const signedIn = Boolean(getAuthToken());
  const close = () => setOpen(false);
  const logout = () => {
    localStorage.removeItem("user");
    localStorage.removeItem("cart");
    close();
    navigate("/");
  };
  const links = [["/", "Home"], ["/products", "Collections"], ...(signedIn ? [["/orders", "Track order"]] : [])];
  return <header className="store-header">
    <div className="store-nav">
      <Link to="/" onClick={close} className="store-brand" aria-label="Luxora home"><Gem size={25} strokeWidth={1.4} /> <span>LUXORA</span></Link>
      <nav className="store-desktop-nav" aria-label="Main navigation">
        {links.map(([path, title]) => <NavLink key={path} to={path} end={path === "/"}>{title}</NavLink>)}
      </nav>
      <div className="store-nav-actions">
        <Link to="/cart" onClick={close} className="store-icon-button" aria-label="Shopping bag"><ShoppingBag size={21} strokeWidth={1.6} /></Link>
        <details className="store-account">
          <summary className="store-icon-button" aria-label="Account menu"><UserRound size={21} strokeWidth={1.6} /></summary>
          <div className="store-account-menu">
            {signedIn ? <><Link to="/orders">My orders</Link><button onClick={logout}>Sign out</button></> : <><Link to="/login">Sign in</Link><Link to="/register">Create account</Link></>}
          </div>
        </details>
        <button type="button" className="store-mobile-toggle store-icon-button" aria-label={open ? "Close navigation" : "Open navigation"}
          aria-expanded={open} aria-controls="store-mobile-menu" onClick={() => setOpen(!open)}>{open ? <X size={22} /> : <Menu size={22} />}</button>
      </div>
    </div>
    {open && <nav id="store-mobile-menu" className="store-mobile-menu" aria-label="Mobile navigation">
      {links.map(([path, title]) => <NavLink key={path} to={path} end={path === "/"} onClick={close}>{title}</NavLink>)}
      {!signedIn && <Link to="/login" onClick={close}>Sign in</Link>}
    </nav>}
  </header>;
}
