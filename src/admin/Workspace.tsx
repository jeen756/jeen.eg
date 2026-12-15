import { useState, useEffect, useRef, type ReactNode } from "react";
import {
  Link,
  NavLink,
  Routes,
  Route,
  useLocation,
  Navigate,
} from "react-router-dom";
import {
  LayoutDashboard,
  ShoppingBag,
  Package,
  Boxes,
  Users,
  Layers,
  TicketPercent,
  Truck,
  Store,
  Mail,
  MailOpen,
  ArrowUpRight,
  Search,
  ChevronDown,
  LogOut,
  Menu,
  X,
  PanelLeft,
  type LucideIcon,
} from "lucide-react";
import type { User } from "@supabase/supabase-js";
import { client } from "./data";
import { Dialog, SearchField } from "./ui";
import Catalog, { entities } from "./Catalog";
import Operations from "./Operations";
import Overview from "./Overview";
import Website from "./Website";

type Destination = { label: string; path: string };
type Item = Destination & { icon: LucideIcon; children?: Destination[] };
const groups: { label: string; items: Item[] }[] = [
  {
    label: "Workspace",
    items: [
      { label: "Overview", path: "", icon: LayoutDashboard },
      { label: "Orders", path: "orders", icon: ShoppingBag },
      {
        label: "Products",
        path: "products",
        icon: Package,
        children: [
          { label: "Media", path: "media" },
          { label: "Categories", path: "categories" },
        ],
      },
      { label: "Inventory", path: "inventory", icon: Boxes },
      { label: "Customers", path: "customers", icon: Users },
    ],
  },
  {
    label: "Store",
    items: [
      {
        label: "Collections",
        path: "collections",
        icon: Layers,
        children: [{ label: "Collection items", path: "collection-products" }],
      },
      { label: "Discounts", path: "discount-codes", icon: TicketPercent },
      { label: "Shipping", path: "shipping-zones", icon: Truck },
      {
        label: "Website",
        path: "website",
        icon: Store,
        children: [
          { label: "Homepage sections", path: "homepage-sections" },
          { label: "Navigation links", path: "navigation-links" },
          { label: "Content pages", path: "content-pages" },
        ],
      },
    ],
  },
  {
    label: "Communication",
    items: [
      { label: "Messages", path: "messages", icon: Mail },
      { label: "Newsletter", path: "newsletter", icon: MailOpen },
    ],
  },
];
const destinations = groups.flatMap((group) =>
  group.items.flatMap((item) => [item, ...(item.children ?? [])]),
);
function path(slug: string) {
  return slug ? "/admin/" + slug : "/admin";
}
function MenuItem({ item }: { item: Item }) {
  const { pathname } = useLocation();
  const nested = item.children?.some((child) => path(child.path) === pathname);
  const [open, toggle] = useState(!!nested);
  useEffect(() => {
    if (nested) toggle(true);
  }, [nested]);
  return (
    <>
      <div className="nav-row">
        <NavLink end={!item.path} to={path(item.path)}>
          <item.icon size={18} />
          {item.label}
        </NavLink>
        {item.children && (
          <button
            className="plain"
            aria-label={"More " + item.label}
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            <ChevronDown size={15} />
          </button>
        )}
      </div>
      {open && (
        <div className="sub-pages">
          {item.children?.map((child) => (
            <NavLink key={child.path} to={path(child.path)}>
              {child.label}
            </NavLink>
          ))}
        </div>
      )}
    </>
  );
}
function Sidebar({ close }: { close?: () => void }) {
  return (
    <div className="side-content">
      <div className="studio-brand">
        <Link to="/admin" className="wordmark">
          JEEN
        </Link>
        <span>Admin</span>
        {close && (
          <button
            aria-label="Close navigation"
            className="plain"
            onClick={close}
          >
            <X size={18} />
          </button>
        )}
      </div>
      <nav aria-label="Admin">
        {groups.map((group) => (
          <div className="nav-group" key={group.label}>
            <p>{group.label}</p>
            {group.items.map((item) => (
              <MenuItem key={item.path} item={item} />
            ))}
          </div>
        ))}
      </nav>
      <div className="side-art" aria-hidden="true" />
    </div>
  );
}
function MobileNav({ close }: { close: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog
      aria-label="Navigation"
      className="mobile-nav"
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === e.currentTarget || (e.target as Element).closest("a"))
          close();
      }}
    >
      <Sidebar close={close} />
    </dialog>
  );
}
function FindPage({ close }: { close: () => void }) {
  const [query, set] = useState("");
  const filtered = destinations.filter((item) =>
    item.label.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog title="Search admin" onClose={close}>
      <SearchField placeholder="Find a page…" value={query} onChange={set} />
      <div className="search-results">
        {filtered.map((item) => (
          <Link key={item.path} onClick={close} to={path(item.path)}>
            {item.label}
            <ArrowUpRight size={15} />
          </Link>
        ))}
        {!filtered.length && <p className="muted">No pages found.</p>}
      </div>
    </Dialog>
  );
}
function Account({ user }: { user: User }) {
  const name = user.user_metadata?.full_name || "Store owner";
  const [msg, set] = useState("");
  return (
    <details
      className="account"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node))
          e.currentTarget.open = false;
      }}
      onKeyDown={(e) => {
        if (e.key === "Escape") e.currentTarget.open = false;
      }}
    >
      <summary aria-label="Account">
        <span>{name.slice(0, 1).toUpperCase()}</span>
        <strong>{name}</strong>
        <ChevronDown size={15} />
      </summary>
      <div className="panel">
        <p>{user.email}</p>
        <button
          className="plain"
          onClick={async () => {
            const { error } = await client.auth.signOut();
            if (error) set(error.message);
          }}
        >
          <LogOut size={16} />
          Sign out
        </button>
        {msg && <p role="alert">{msg}</p>}
      </div>
    </details>
  );
}
const aliases: Record<string, string> = {
  product_variants: "inventory",
  product_images: "media",
};
function AdminPages() {
  const [revision, bump] = useState(0);
  const refresh = () => bump((n) => n + 1);
  return (
    <Routes>
      <Route index element={<Overview key={revision} />} />
      {(["Orders", "Customers", "Messages", "Newsletter"] as const).map(
        (tab) => (
          <Route
            key={tab}
            path={tab.toLowerCase()}
            element={<Operations key={tab} tab={tab} />}
          />
        ),
      )}
      <Route path="orders/:id" element={<Operations tab="Orders" />} />
      <Route path="website" element={<Website refresh={refresh} />} />
      {Object.keys(entities).map((table) => (
        <Route
          key={table}
          path={aliases[table] || table.replaceAll("_", "-")}
          element={<Catalog key={table} table={table} refresh={refresh} />}
        />
      ))}
      <Route path="*" element={<Navigate to="/admin" replace />} />
    </Routes>
  );
}

export default function Workspace({ user }: { user: User }) {
  const { pathname } = useLocation();
  const [menu, setMenu] = useState(false);
  const [collapsed, collapse] = useState(false);
  const [search, showSearch] = useState(false);
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      if (
        (event.ctrlKey || event.metaKey) &&
        event.key.toLowerCase() === "k" &&
        !document.querySelector("dialog[open]")
      ) {
        event.preventDefault();
        showSearch(true);
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => {
    window.scrollTo(0, 0);
    const page =
      destinations.find((item) => path(item.path) === pathname)?.label ||
      "Store admin";
    document.title = page + " · JEEN";
    setMenu(false);
    showSearch(false);
  }, [pathname]);
  return (
    <div className={"studio workspace" + (collapsed ? " collapsed" : "")}>
      <aside className="studio-side">
        <Sidebar />
      </aside>
      {menu && <MobileNav close={() => setMenu(false)} />}
      {search && <FindPage close={() => showSearch(false)} />}
      <div className="studio-body">
        <div className="top-bar">
          <button
            className="plain toggle-desktop"
            onClick={() => collapse(!collapsed)}
            aria-label="Toggle sidebar"
            aria-expanded={!collapsed}
          >
            <PanelLeft size={19} />
          </button>
          <button
            className="plain toggle-mobile"
            onClick={() => setMenu(true)}
            aria-label="Open navigation"
          >
            <Menu size={21} />
          </button>
          <Link to="/admin" className="wordmark">
            JEEN
          </Link>
          <button
            className="search-admin"
            onClick={() => showSearch(true)}
            aria-label="Search admin"
          >
            <Search size={17} />
            <span>Search admin</span>
            <kbd>{navigator.platform.includes("Mac") ? "⌘" : "Ctrl"} K</kbd>
          </button>
          <Link className="store-link" to="/" target="_blank" rel="noopener">
            View store <ArrowUpRight size={16} />
          </Link>
          <Account user={user} />
        </div>
        <main className="studio-main">
          <AdminPages />
        </main>
      </div>
    </div>
  );
}
