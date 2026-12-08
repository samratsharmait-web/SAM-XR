import { Link, NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  Search,
  Layers,
  Route,
  Bookmark,
  Sun,
  Moon,
  ArrowUpRight,
  Settings,
  LogOut,
  Sparkles,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { useState } from "react";
import { useApp } from "../context/AppContext";
export default function Shell() {
  const { user, theme, toggleTheme, logout, notify } = useApp();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  return (
    <div className={`app-shell ${collapsed ? "sidebar-collapsed" : ""}`}>
      <aside className="sidebar">
        <Link to="/" className="brand" aria-label="SAM-XR home">
          SAM-XR<img
  src="/samxr-symbol.svg"
  alt=""
  width={32}
  height={26}
  style={{ objectFit: "contain", flexShrink: 0 }}
/>
        </Link>
        <button className="new-search" onClick={() => navigate("/")}>
          <Search size={18} />
          <span>New search</span>
          <kbd>⌘ K</kbd>
        </button>
        <div className="nav-caption">YOUR SPACE</div>
        <nav>
          <NavLink to="/" end>
            <Search size={18} />
            <span>Discover</span>
          </NavLink>
          <NavLink to="/dashboard">
            <Layers size={18} />
            <span>My workspace</span>
          </NavLink>
          <NavLink to="/journeys">
            <Route size={18} />
            <span>Search journeys</span>
          </NavLink>
          <NavLink to="/saved">
            <Bookmark size={18} />
            <span>Saved for later</span>
          </NavLink>
        </nav>
        <div className="sidebar-note">
          <Sparkles size={19} />
          <strong>A thought worth following.</strong>
          <p>Turn a search into your next discovery.</p>
          <Link to="/search?q=The+future+of+human+creativity&mode=research&focus=web">
            Explore research <ArrowUpRight size={15} />
          </Link>
        </div>
        <div className="sidebar-bottom">
          <NavLink to="/settings">
            <Settings size={18} />
            <span>Settings & privacy</span>
          </NavLink>
          <button
            className="collapse-button"
            onClick={() => setCollapsed(!collapsed)}
            aria-label="Toggle sidebar"
          >
            {collapsed ? (
              <PanelLeftOpen size={18} />
            ) : (
              <PanelLeftClose size={18} />
            )}
            <span>Collapse sidebar</span>
          </button>
        </div>
      </aside>
      <div className="main-shell">
        <header className="topbar">
          <Link to="/" className="mobile-brand">
            SAM-XR
<img
  src="/samxr-symbol.svg"
  alt=""
  width={28}
  height={23}
  style={{ objectFit: "contain", flexShrink: 0 }}
/>
          </Link>
          <div className="topbar-label">
            A little more curious.<span className="beta-label">BETA</span>
          </div>
          <div className="header-actions">
            <button
              className="icon-button"
              onClick={toggleTheme}
              aria-label={
                theme === "dark"
                  ? "Switch to light mode"
                  : "Switch to dark mode"
              }
            >
              {theme === "dark" ? <Sun size={19} /> : <Moon size={19} />}
            </button>
            {user ? (
              <>
                <Link
                  className="profile-avatar"
                  to="/profile"
                  aria-label="Your profile"
                >
                  {user.name[0].toUpperCase()}
                </Link>
                <button
                  className="icon-button logout-button"
                  aria-label="Log out"
                  onClick={() =>
                    logout()
                      .then(() => navigate("/"))
                      .catch((e) => notify(e.message))
                  }
                >
                  <LogOut size={18} />
                </button>
              </>
            ) : (
              <Link className="button small" to="/login">
                Sign in <ArrowUpRight size={15} />
              </Link>
            )}
          </div>
        </header>
        <main id="main-content">
          <Outlet />
        </main>
        <footer className="footer">
          <span>SAM-XR © {new Date().getFullYear()}</span>
          <span>Follow your curiosity.</span>
          <Link to="/settings">
            Privacy & controls <ArrowUpRight size={13} />
          </Link>
        </footer>
      </div>
      <nav className="mobile-nav">
        <NavLink to="/" end>
          <Search size={20} />
          Discover
        </NavLink>
        <NavLink to="/dashboard">
          <Layers size={20} />
          Workspace
        </NavLink>
        <NavLink to="/journeys">
          <Route size={20} />
          Journeys
        </NavLink>
        <NavLink to="/saved">
          <Bookmark size={20} />
          Saved
        </NavLink>
      </nav>
    </div>
  );
}
