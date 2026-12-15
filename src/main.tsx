import React, {
  useState,
  useEffect,
  useRef,
  createContext,
  useContext,
  lazy,
  Suspense,
} from "react";
import { createRoot } from "react-dom/client";
import {
  BrowserRouter,
  Routes,
  Route,
  Link,
  useLocation,
  useNavigate,
  useParams,
} from "react-router-dom";
import {
  ShoppingBag,
  Menu,
  X,
  Search,
  SlidersHorizontal,
  Minus,
  Plus,
  Trash2,
} from "lucide-react";
import { motion, MotionConfig } from "framer-motion";
import {
  archive,
  db,
  defaults,
  loadStore,
  money,
  api,
  type Piece,
} from "./store";
import { About, Contact, Footer } from "./BrandPages";
import "./style.css";
const Admin = lazy(() => import("./Admin"));
const ShopContext = createContext<any>({});
const useShop = () => useContext(ShopContext);
function IconButton({ label, children, ...props }: any) {
  return (
    <button aria-label={label} title={label} {...props}>
      {children}
    </button>
  );
}
function Images({
  piece,
  view = "front",
  ...props
}: {
  piece: Piece;
  view?: string;
  [key: string]: any;
}) {
  const url =
    piece.images[view] || piece.images.front || Object.values(piece.images)[0];
  return url ? (
    <img
      src={url}
      alt={piece.name + " · " + piece.color + " · " + view}
      {...props}
    />
  ) : (
    <span>Image coming soon</span>
  );
}
function App() {
  const [data, setData] = useState<any>({
      pieces: db ? [] : archive,
      sections: db ? [] : ["Campaign", "Collection", "Lookbook"],
      config: defaults,
      links: [],
    }),
    [err, error] = useState(""),
    [menu, showMenu] = useState(false),
    [bag, setBag] = useState<any[]>(() => {
      try {
        const b = JSON.parse(localStorage.getItem("jeen.bag") || "[]");
        return Array.isArray(b) ? b : [];
      } catch {
        return [];
      }
    });
  const loc = useLocation();
  function refresh() {
    loadStore()
      .then(setData)
      .catch((e) => error(e.message));
  }
  useEffect(refresh, []);
  useEffect(() => {
    localStorage.setItem("jeen.bag", JSON.stringify(bag));
  }, [bag]);
  useEffect(() => {
    showMenu(false);
    document.title =
      (loc.pathname === "/"
        ? "Egyptian streetwear"
        : decodeURIComponent(
            loc.pathname.split("/").filter(Boolean).pop() || "Store",
          )) +
      " | " +
      data.config.brand;
    if (loc.hash && loc.pathname === "/")
      requestAnimationFrame(() =>
        document.querySelector("#lookbook")?.scrollIntoView(),
      );
    else window.scrollTo(0, 0);
  }, [loc.pathname, loc.hash, data.config.brand]);
  const links = (
    <>
      <Link to="/shop">Shop</Link>
      {data.sections.includes("Lookbook") && (
        <Link to="/#lookbook">Lookbook</Link>
      )}
      <Link to="/about">About</Link>
      <Link to="/contact">Contact</Link>
      {db && <Link to="/track">Track order</Link>}
      {data.links.map((l) => (
        <Link key={l.id} to={l.path}>
          {l.name}
        </Link>
      ))}
    </>
  );
  return (
    <MotionConfig reducedMotion="user">
      <ShopContext.Provider value={{ ...data, bag, setBag, refresh }}>
        <div
          dir={data.config.rtl ? "rtl" : "ltr"}
          style={{
            backgroundColor: data.config.background,
            color: data.config.primary,
            fontFamily: data.config.font,
          }}
        >
          {data.config.announcement && (
            <aside className="announce">{data.config.announcement}</aside>
          )}
          <header className={loc.pathname === "/checkout" ? "checkoutHeader" : undefined}>
            <Link className="logo" to="/">
              {data.config.logo ? (
                <img src={data.config.logo} alt={data.config.brand} />
              ) : (
                data.config.brand
              )}
            </Link>
            {loc.pathname === "/checkout" ? (
              <Link className="checkoutBack" to="/bag">Back to bag</Link>
            ) : (
              <>
                <nav>{links}</nav>
                <div className="tools">
                  <Link aria-label="Search collection" to="/shop?search=1">
                    <Search size={19} />
                  </Link>
                  <Link to="/bag" aria-label="Shopping bag">
                    <ShoppingBag size={19} />
                    <small>{bag.reduce((a, l) => a + l.qty, 0)}</small>
                  </Link>
                  <IconButton
                    className="menu"
                    label="Toggle navigation"
                    onClick={() => showMenu(!menu)}
                  >
                    {menu ? <X /> : <Menu />}
                  </IconButton>
                </div>
              </>
            )}
          </header>
          {menu && loc.pathname !== "/checkout" && <nav className="drawer">{links}</nav>}
          {err && (
            <p role="alert" className="wrap">
              Store data could not load. {err}
            </p>
          )}
          {data.config.maintenance ? (
            <main className="wrap">
              <h1>Back soon</h1>
            </main>
          ) : (
            <Suspense fallback={<main className="wrap">Loading…</main>}>
              <div key={loc.pathname} className="pageTransition">
                <Routes>
                  <Route path="/" element={<Home />} />
                  <Route path="/shop" element={<Shop />} />
                  <Route path="/collections/:collection" element={<Shop />} />
                  <Route path="/products/:slug" element={<Product />} />
                  <Route path="/bag" element={<Bag />} />
                  <Route path="/checkout" element={<Checkout />} />
                  <Route path="/track" element={<Track />} />
                  <Route path="/confirmation/:id" element={<Track />} />
                  <Route
                    path="/about"
                    element={<About config={data.config} />}
                  />
                  <Route
                    path="/pages/about"
                    element={<About config={data.config} />}
                  />
                  <Route
                    path="/contact"
                    element={<Contact config={data.config} />}
                  />
                  <Route
                    path="/pages/contact"
                    element={<Contact config={data.config} />}
                  />
                  <Route path="/pages/:slug" element={<Page />} />
                  <Route
                    path="*"
                    element={
                      <main className="wrap">
                        <h1>Page not found</h1>
                        <Link to="/">Return home</Link>
                      </main>
                    }
                  />
                </Routes>
              </div>
            </Suspense>
          )}
          {loc.pathname === "/checkout" ? (
            <footer className="checkoutFooter">
              <small>© {new Date().getFullYear()} {data.config.brand}</small>
              <small>Egypt · EGP · Secure checkout</small>
            </footer>
          ) : (
            <Footer
              config={data.config}
              links={data.links}
              pages={data.pages}
              sections={data.sections}
            />
          )}
        </div>
      </ShopContext.Provider>
    </MotionConfig>
  );
}
function Hero() {
  const { config: c } = useShop();
  return (
    <section className="hero">
      <div className="heroText">
        <span className="kicker">
          <i /> EGYPTIAN STREETWEAR
        </span>
        <h1>{c.headline}</h1>
        <p>{c.hero_description || "The DNA collection"}</p>
        <Link className="btn light" to={c.destination || "/shop"}>
          {c.button}
        </Link>
      </div>
      <div className="heroPhoto">
        {c.hero_video ? (
          <video
            autoPlay
            muted
            loop
            playsInline
            poster={c.hero}
            src={c.hero_video}
          />
        ) : (
          <picture>
            {c.mobile_hero && (
              <source media="(max-width: 650px)" srcSet={c.mobile_hero} />
            )}
            <img
              fetchPriority="high"
              alt="JEEN DNA collection campaign"
              src={c.hero}
            />
          </picture>
        )}
      </div>
    </section>
  );
}
function Home() {
  const { pieces, sections, groups, config } = useShop();
  return (
    <main>
      {sections.map((s: string) =>
        s === "Campaign" ? (
          <Hero key={s} />
        ) : s === "Collection" ? (
          <section key={s} className="wrap">
            <div className="sectionHead">
              <div>
                <h2>The collection</h2>
              </div>
              <Link className="underline" to="/shop">
                Shop all
              </Link>
            </div>
            <Cards pieces={pieces.slice(0, 3)} />
          </section>
        ) : s === "Lookbook" ? (
          <section id="lookbook" key={s} className="wrap look">
            <h2>Lookbook</h2>
            <div className="lookGrid">
              {pieces
                .filter((v) => v.images.back)
                .slice(0, 3)
                .map((v) => (
                  <Link key={v.slug} to={"/products/" + v.slug}>
                    <Images
                      piece={v}
                      view={v.images.walk ? "walk" : "back"}
                      loading="lazy"
                    />
                    <span>
                      {v.name} / {v.color}
                    </span>
                  </Link>
                ))}
            </div>
          </section>
        ) : s === "Brand story" ? (
          <section key={s} className="wrap short">
            <h2>{s}</h2>
            <p>{config.story}</p>
          </section>
        ) : s === "Featured collections" ? (
          <section key={s} className="wrap">
            <h2>{s}</h2>
            <div className="lookGrid">
              {groups?.map((g) => (
                <Link
                  key={g.id}
                  to={"/collections/" + encodeURIComponent(g.name)}
                >
                  {g.cover && <img src={g.cover} alt={g.name} />}
                  <h3>{g.name}</h3>
                </Link>
              ))}
            </div>
          </section>
        ) : s === "Newsletter" ? (
          <Newsletter key={s} />
        ) : (
          <section className="wrap" key={s}>
            <h2>{s}</h2>
            <Cards
              pieces={
                s === "Best sellers"
                  ? [...pieces]
                      .filter((v) => v.popularity > 0)
                      .sort((a, b) => b.popularity - a.popularity)
                  : pieces.filter((v) =>
                      s === "New arrivals" ? v.new_arrival : v.featured,
                    )
              }
            />
          </section>
        ),
      )}
    </main>
  );
}
function Newsletter() {
  const [msg, set] = useState("");
  return (
    <form
      className="wrap news"
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          await api("subscribe", {
            email: new FormData(e.currentTarget).get("email"),
          });
          set("You’re on the list.");
        } catch (e: any) {
          set(e.message);
        }
      }}
    >
      <h2>Drop updates</h2>
      <label>
        Email address
        <input name="email" required type="email" />
      </label>
      <button className="btn">Subscribe</button>
      <p role="status">{msg}</p>
    </form>
  );
}
function Cards({ pieces }: { pieces: Piece[] }) {
  const [quick, setQuick] = useState<Piece | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (quick) dialog.current?.showModal();
  }, [quick]);
  return (
    <>
      <div className="grid">
        {pieces.map((p) => (
          <article key={p.id}>
            <Link to={"/products/" + p.slug}>
              <div className="tile">
                <Images piece={p} loading="lazy" />
                {p.images.back && (
                  <Images
                    className="alternate"
                    piece={p}
                    view="back"
                    loading="lazy"
                  />
                )}
              </div>
              <div className="cardText">
                <div>
                  <h3>{p.name}</h3>
                  <small>{p.color}</small>
                </div>
                <span>{p.price == null ? "Lookbook" : money(p.price)}</span>
              </div>
            </Link>
            <button className="underline quick" onClick={() => setQuick(p)}>
              Quick view
            </button>
          </article>
        ))}
      </div>
      <dialog ref={dialog} onClose={() => setQuick(null)}>
        {quick && (
          <div className="quickBody">
            <Images piece={quick} />
            <div>
              <button
                autoFocus
                aria-label="Close preview"
                onClick={() => dialog.current?.close()}
              >
                <X />
              </button>
              <p>{quick.color}</p>
              <h3>{quick.name}</h3>
              <p>
                {quick.price !== null ? money(quick.price) : "Lookbook piece"}
              </p>
              <Link
                className="btn"
                to={"/products/" + quick.slug}
                onClick={() => dialog.current?.close()}
              >
                View piece
              </Link>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
function Shop() {
  const { pieces } = useShop(),
    { collection } = useParams();
  const [q, query] = useState(""),
    [cat, category] = useState(""),
    [colour, color] = useState(""),
    [sz, size] = useState(""),
    [max, price] = useState(""),
    [avail, stock] = useState(false),
    [sort, order] = useState("Featured order"),
    [filters, toggle] = useState(false),
    [coll, group] = useState(collection || "");
  const matches = (pieces as Piece[])
    .filter(
      (p) =>
        (!coll || p.collections?.includes(coll)) &&
        (!cat || p.category === cat) &&
        (!colour || p.color.includes(colour)) &&
        (!sz || p.variants.some((v) => v.size === sz)) &&
        (!avail || p.variants.some((v) => v.stock > 0)) &&
        (!max || (p.price !== null && p.price <= Number(max))) &&
        (p.name + " " + p.color).toLowerCase().includes(q.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "Price: low first"
        ? (a.price || 0) - (b.price || 0)
        : sort === "Price: high first"
          ? (b.price || 0) - (a.price || 0)
          : sort === "Popularity"
            ? (b.popularity || 0) - (a.popularity || 0)
            : sort === "Newest"
              ? String(b.created_at).localeCompare(String(a.created_at))
              : 0,
    );
  function dropdown(title: string, vals: string[], val: string, fn: any) {
    return (
      <label>
        {title}
        <select value={val} onChange={(e) => fn(e.target.value)}>
          <option value="">All</option>
          {[...new Set(vals)].filter(Boolean).map((v) => (
            <option key={v}>{v}</option>
          ))}
        </select>
      </label>
    );
  }
  return (
    <main className="wrap">
      <p className="kicker">JEEN / SHOP</p>
      <h1>The collection</h1>
      <div className="bar">
        <label className="search">
          <Search size={17} />
          <input
            autoFocus={location.search.includes("search")}
            aria-label="Search pieces"
            placeholder="Search pieces"
            value={q}
            onChange={(e) => query(e.target.value)}
          />
        </label>
        <button onClick={() => toggle(!filters)}>
          <SlidersHorizontal size={17} /> Filters
        </button>
      </div>
      {filters && (
        <div className="formGrid">
          {dropdown(
            "Category",
            pieces.map((p) => p.category),
            cat,
            category,
          )}
          {dropdown(
            "Colour",
            pieces.flatMap((p) => p.color.split(", ")),
            colour,
            color,
          )}
          {dropdown(
            "Size",
            pieces.flatMap((p) => p.variants.map((v) => v.size)),
            sz,
            size,
          )}
          {dropdown(
            "Collection",
            pieces.flatMap((p) => p.collections || []),
            coll,
            group,
          )}
          <label>
            Maximum EGP
            <input
              type="number"
              value={max}
              onChange={(e) => price(e.target.value)}
            />
          </label>
          <label>
            Sort
            <select value={sort} onChange={(e) => order(e.target.value)}>
              {[
                "Featured order",
                "Newest",
                "Popularity",
                "Price: low first",
                "Price: high first",
              ].map((x) => (
                <option key={x}>{x}</option>
              ))}
            </select>
          </label>
          <label>
            <input
              type="checkbox"
              checked={avail}
              onChange={(e) => stock(e.target.checked)}
            />{" "}
            In stock
          </label>
        </div>
      )}
      <p>{matches.length} pieces</p>
      <Cards pieces={matches} />
    </main>
  );
}
function Product() {
  const { slug } = useParams(),
    { pieces } = useShop(),
    p = pieces.find((i) => i.slug === slug);
  return p ? (
    <Detail key={slug} p={p} />
  ) : (
    <main className="wrap">
      <h1>Piece unavailable</h1>
      <Link to="/shop">Browse collection</Link>
    </main>
  );
}
function Detail({ p }: { p: Piece }) {
  const { bag, setBag, pieces, config } = useShop(),
    [view, set] = useState("front"),
    [variant, select] = useState(""),
    [qty, quantity] = useState(1),
    [msg, notice] = useState(""),
    nav = useNavigate(),
    v = p.variants.find((v) => v.id === variant);
  function add(buy: boolean) {
    if (!v) return;
    const old = bag.find((l) => l.id === v.id);
    if (qty + (old?.qty || 0) > v.stock) {
      notice("Quantity exceeds available stock");
      return;
    }
    setBag([
      ...bag.filter((l) => l.id !== v.id),
      {
        id: v.id,
        qty: qty + (old?.qty || 0),
        name: p.name,
        size: v.size,
        color: v.color,
        price: p.price,
        image: p.images.front,
      },
    ]);
    if (buy) nav("/checkout");
    else notice("Added to your bag");
  }
  return (
    <main className="wrap">
      <Link className="underline" to="/shop">
        Collection
      </Link>
      <div className="detail">
        <div>
          <motion.div
            key={view}
            initial={{ opacity: 0.7 }}
            animate={{ opacity: 1 }}
          >
            {view === "video" ? (
              <video controls src={p.images.video} />
            ) : (
              <Images piece={p} view={view} />
            )}
          </motion.div>
          <div className="thumbs">
            {Object.keys(p.images)
              .filter((k) => !k.startsWith("rack"))
              .map((k) => (
                <button
                  key={k}
                  aria-label={"Show " + k + " view"}
                  aria-pressed={k === view}
                  onClick={() => set(k)}
                >
                  {k === "video" ? (
                    <span aria-hidden="true">▷</span>
                  ) : (
                    <img src={p.images[k]} alt="" loading="lazy" />
                  )}
                </button>
              ))}
          </div>
        </div>
        <div>
          <p className="kicker">
            {p.category} / {p.color}
          </p>
          <h1>{p.name}</h1>
          {p.price !== null && (
            <h3>
              {p.original && <del>{money(p.original)} </del>}
              {money(p.price)}
            </h3>
          )}
          <p>{p.description}</p>
          <fieldset className="sizePicker">
            <legend>Size</legend>
            {p.variants.map((option) => (
              <button
                type="button"
                key={option.id}
                aria-pressed={option.id === variant}
                disabled={p.price !== null && !option.stock}
                onClick={() => {
                  select(option.id);
                  quantity(1);
                  notice("");
                }}
              >
                {option.size}
                {new Set(p.variants.map((v) => v.color)).size > 1
                  ? " / " + option.color
                  : ""}
              </button>
            ))}
          </fieldset>
          {p.price === null ? (
            <p className="notice">Lookbook piece · Sales have not opened.</p>
          ) : (
            <>
              <label>
                Quantity
                <input
                  type="number"
                  min="1"
                  max={v?.stock || 1}
                  value={qty}
                  onChange={(e) =>
                    quantity(
                      Math.max(
                        1,
                        Math.min(v?.stock || 1, Math.floor(+e.target.value)),
                      ),
                    )
                  }
                />
              </label>
              <button className="btn" disabled={!v} onClick={() => add(false)}>
                Add to bag
              </button>{" "}
              <button
                className="btn outline"
                disabled={!v}
                onClick={() => add(true)}
              >
                Buy now
              </button>
              <p role="status">{msg}</p>
            </>
          )}
          {[
            ["Fit & sizing", p.size_guide],
            ["Fabric", p.material],
            ["Care", p.care],
            ["Shipping", config.shipping_policy],
            ["Returns & exchanges", config.return_policy],
          ].map(
            ([k, v]) =>
              v && (
                <details key={k}>
                  <summary>{k}</summary>
                  <p>{v}</p>
                </details>
              ),
          )}
        </div>
      </div>
      <h2>More pieces</h2>
      <Cards pieces={pieces.filter((x) => x.id !== p.id).slice(0, 3)} />
    </main>
  );
}
function Bag() {
  const { bag, setBag } = useShop();
  function update(id, n) {
    setBag(
      bag
        .map((i) => (i.id === id ? { ...i, qty: n } : i))
        .filter((i) => i.qty > 0),
    );
  }
  return (
    <main className="wrap short">
      <h1>Your bag</h1>
      {bag.map((l) => (
        <div className="line" key={l.id}>
          <img src={l.image} alt="" />
          <div>
            <b>{l.name}</b>
            <p>
              {l.size} / {l.color}
            </p>
            {money(l.price)}
          </div>
          <div className="controls">
            <IconButton
              label="Decrease"
              onClick={() => update(l.id, l.qty - 1)}
            >
              <Minus />
            </IconButton>
            {l.qty}
            <IconButton
              label="Increase"
              onClick={() => update(l.id, Math.min(99, l.qty + 1))}
            >
              <Plus />
            </IconButton>
            <IconButton label="Remove" onClick={() => update(l.id, 0)}>
              <Trash2 />
            </IconButton>
          </div>
        </div>
      ))}
      {bag.length ? (
        <>
          <h3>
            Subtotal {money(bag.reduce((s, l) => s + l.qty * l.price, 0))}
          </h3>
          <Estimate bag={bag} />
          <Link className="btn" to="/checkout">
            Checkout
          </Link>
        </>
      ) : (
        <p>Your bag is empty.</p>
      )}{" "}
      <Link className="underline" to="/shop">
        Continue shopping
      </Link>
    </main>
  );
}
function Estimate({ bag }) {
  const [zones, z] = useState<any[]>([]),
    [code, c] = useState(sessionStorage.getItem("jeen.code") || ""),
    [zone, set] = useState(sessionStorage.getItem("jeen.zone") || ""),
    [msg, m] = useState("");
  useEffect(() => {
    db?.from("shipping_zones")
      .select("*")
      .order("name")
      .then((r) => z(r.data || []));
  }, []);
  useEffect(() => {
    m("");
  }, [bag, zone, code]);
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        try {
          const q = await api("quote", {
            items: bag.map((i) => ({ id: i.id, qty: i.qty })),
            code,
            zone,
          });
          sessionStorage.setItem("jeen.zone", zone);
          sessionStorage.setItem("jeen.code", code);
          m(
            "Shipping " +
              money(q.shipping) +
              " · Discount " +
              money(q.discount) +
              " · Total " +
              money(q.total),
          );
        } catch (e: any) {
          m(e.message);
        }
      }}
    >
      <div className="formGrid">
        <label>
          Governorate
          <select required value={zone} onChange={(e) => set(e.target.value)}>
            <option value="">Select</option>
            {zones.map((v) => (
              <option key={v.id} value={v.id}>
                {v.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Discount code
          <input value={code} onChange={(e) => c(e.target.value)} />
        </label>
      </div>
      <button className="underline">Calculate total</button>
      <p role="status">{msg}</p>
    </form>
  );
}
function Checkout() {
  const { bag, setBag, config } = useShop(),
    [zones, z] = useState<any[]>([]),
    [zone, setZone] = useState(sessionStorage.getItem("jeen.zone") || ""),
    [method, pay] = useState("cod"),
    [code, coupon] = useState(sessionStorage.getItem("jeen.code") || ""),
    [quote, setQuote] = useState<any>(),
    [err, error] = useState(""),
    [busy, working] = useState(false),
    nav = useNavigate();
  const items = bag.map((l) => ({ id: l.id, qty: l.qty }));
  const paymentMethods = [
    {
      value: "cod",
      title: "Cash on delivery",
      description: "Pay when your order arrives",
      enabled: !!config.cod,
    },
    {
      value: "instapay",
      title: "InstaPay",
      description: "Transfer securely using InstaPay",
      enabled: !!config.instapay,
    },
    {
      value: "vodafone",
      title: "Vodafone Cash",
      description: "Transfer using Vodafone Cash",
      enabled: !!config.vodafone,
    },
  ].filter((option) => option.enabled);

  useEffect(() => {
    db?.from("shipping_zones")
      .select("*")
      .order("name")
      .then((r) => z(r.data || []));
  }, []);

  useEffect(() => {
    if (
      paymentMethods.length &&
      !paymentMethods.some((option) => option.value === method)
    ) {
      pay(paymentMethods[0].value);
    }
  }, [config.cod, config.instapay, config.vodafone, method]);

  useEffect(() => {
    let active = true;
    setQuote(null);
    error("");
    if (zone && bag.length) {
      api("quote", { zone, code, items })
        .then((x) => active && setQuote(x))
        .catch((e) => active && error(e.message));
    }
    return () => {
      active = false;
    };
  }, [zone, code, bag]);

  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    working(true);
    error("");
    try {
      const f = new FormData(e.currentTarget),
        file = f.get("proof") as File;
      let data: string | undefined;
      if (file?.size) {
        if (file.size > 1500000) throw Error("Maximum proof size is 1.5 MB");
        data = await new Promise((resolve, reject) => {
          const r = new FileReader();
          r.onload = () => resolve(String(r.result).split(",")[1]);
          r.onerror = reject;
          r.readAsDataURL(file);
        });
      }
      let token = sessionStorage.getItem("jeen.request");
      if (!token) {
        token = crypto.randomUUID();
        sessionStorage.setItem("jeen.request", token);
      }
      const delivery = Object.fromEntries(
        [...f].filter(
          ([k]) => !["reference", "proof", "paymentChoice"].includes(k),
        ),
      );
      const r = await api("checkout", {
        zone,
        code,
        items,
        method,
        delivery,
        reference: f.get("reference"),
        file: data,
        token,
        expected_total: quote.total,
      });
      sessionStorage.setItem("jeen.track." + r.id, token);
      sessionStorage.removeItem("jeen.request");
      sessionStorage.removeItem("jeen.zone");
      sessionStorage.removeItem("jeen.code");
      setBag([]);
      nav("/confirmation/" + r.id);
    } catch (e: any) {
      error(e.message);
    } finally {
      working(false);
    }
  }

  if (!bag.length) return <Bag />;

  return (
    <main className="checkoutPage">
      <div className="checkoutIntro">
        <p className="kicker">JEEN / CHECKOUT</p>
        <h1>Complete your order</h1>
        <p>Enter your delivery details and choose how you would like to pay.</p>
      </div>

      <div className="checkoutLayout">
        <form className="checkoutForm" onSubmit={submit}>
          <section className="checkoutSection">
            <div className="checkoutSectionHead">
              <span className="checkoutStep">01</span>
              <div>
                <h2>Delivery details</h2>
                <p>Where should we deliver your order?</p>
              </div>
            </div>

            <div className="checkoutFields">
              <label className="full">
                Full name *
                <input
                  name="name"
                  required
                  autoComplete="name"
                  placeholder="Your full name"
                />
              </label>
              <label>
                Egyptian mobile *
                <input
                  name="phone"
                  type="tel"
                  required
                  autoComplete="tel"
                  inputMode="tel"
                  placeholder="01xxxxxxxxx"
                />
              </label>
              <label>
                Governorate *
                <select
                  required
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                >
                  <option value="">Choose governorate</option>
                  {zones.map((z) => (
                    <option key={z.id} value={z.id}>
                      {z.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                City *
                <input name="city" required autoComplete="address-level2" />
              </label>
              <label>
                Area *
                <input name="area" required />
              </label>
              <label className="full">
                Street *
                <input name="street" required autoComplete="street-address" />
              </label>
              <label>
                Building *
                <input name="building" required />
              </label>
            </div>

            <details className="checkoutOptional">
              <summary>Additional details (optional)</summary>
              <div className="checkoutFields">
                <label>
                  Apartment
                  <input name="apartment" />
                </label>
                <label>
                  Alternative phone
                  <input name="alternative" type="tel" inputMode="tel" />
                </label>
                <label className="full">
                  Email
                  <input name="email" type="email" autoComplete="email" />
                </label>
                <label className="full">
                  Delivery instructions
                  <textarea name="instructions" rows={3} />
                </label>
              </div>
            </details>

            <details className="checkoutOptional" open={!!code}>
              <summary>Have a discount code?</summary>
              <label>
                Discount code
                <input
                  value={code}
                  onChange={(e) => coupon(e.target.value)}
                  placeholder="Enter code"
                  autoComplete="off"
                />
              </label>
            </details>
          </section>

          <section className="checkoutSection">
            <div className="checkoutSectionHead">
              <span className="checkoutStep">02</span>
              <div>
                <h2>Payment method</h2>
                <p>Choose the payment option that suits you.</p>
              </div>
            </div>

            {paymentMethods.length ? (
              <div className="checkoutPaymentOptions">
                {paymentMethods.map((option) => (
                  <label
                    className={
                      "checkoutPaymentOption" +
                      (method === option.value ? " selected" : "")
                    }
                    key={option.value}
                  >
                    <input
                      type="radio"
                      name="paymentChoice"
                      value={option.value}
                      checked={method === option.value}
                      onChange={() => pay(option.value)}
                    />
                    <span>
                      <strong>{option.title}</strong>
                      <small>{option.description}</small>
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p role="alert">No payment methods are currently available.</p>
            )}

            {method !== "cod" && paymentMethods.length > 0 && (
              <div className="checkoutTransfer">
                <p>
                  Transfer to <strong>{config[method]}</strong>. Your payment
                  will be reviewed before the order is confirmed.
                </p>
                <label>
                  Transfer reference *
                  <input name="reference" required />
                </label>
                <label>
                  Receipt image (optional)
                  <input
                    name="proof"
                    type="file"
                    accept="image/png,image/jpeg"
                  />
                  <small>PNG or JPEG, maximum 1.5 MB.</small>
                </label>
              </div>
            )}
          </section>

          <button
            className="btn checkoutPlaceOrder"
            disabled={busy || !quote || !paymentMethods.length}
          >
            {busy ? "Placing order…" : "Place order"}
          </button>
          <p className="checkoutError" role="alert">{err}</p>
        </form>

        <aside className="checkoutSummary">
          <h2>Order summary</h2>
          <p className="checkoutSummaryCount">
            {bag.reduce((total, item) => total + item.qty, 0)} items
          </p>
          <div className="checkoutItems">
            {bag.map((item) => (
              <div className="checkoutItem" key={item.id}>
                <img src={item.image} alt="" />
                <div>
                  <strong>{item.name}</strong>
                  <small>{item.size} / {item.color}</small>
                  <small>Qty: {item.qty}</small>
                </div>
                <span>{money(item.price * item.qty)}</span>
              </div>
            ))}
          </div>
          {quote ? (
            <div className="checkoutTotals">
              <div><span>Subtotal</span><span>{money(quote.subtotal)}</span></div>
              <div><span>Shipping</span><span>{money(quote.shipping)}</span></div>
              {quote.discount > 0 && (
                <div><span>Discount</span><span>-{money(quote.discount)}</span></div>
              )}
              <div className="checkoutTotal">
                <span>Total</span><span>{money(quote.total)}</span>
              </div>
            </div>
          ) : (
            <p className="checkoutHint">
              Choose your governorate to calculate shipping and your final total.
            </p>
          )}
          <p className="checkoutSummaryNote">
            Your order is only submitted when you press “Place order”.
          </p>
        </aside>
      </div>
    </main>
  );
}
function Track() {
  const { id } = useParams(),
    [num, n] = useState(id || ""),
    [token, t] = useState(
      id ? sessionStorage.getItem("jeen.track." + id) || "" : "",
    ),
    [result, set] = useState<any>(),
    [msg, m] = useState("");
  async function find() {
    m("");
    set(null);
    try {
      set(await api("track", { id: num, token }));
    } catch (e: any) {
      m(e.message);
    }
  }
  useEffect(() => {
    if (id && token && db) find();
  }, [id]);
  return (
    <main className="wrap short">
      <h1>{id ? "Order confirmation" : "Track an order"}</h1>
      {id && <p>Save your order number and private tracking key below.</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          find();
        }}
      >
        <label>
          Order number
          <input required value={num} onChange={(e) => n(e.target.value)} />
        </label>
        <label>
          Private tracking key
          <input required value={token} onChange={(e) => t(e.target.value)} />
        </label>
        <button className="btn">Track order</button>
      </form>
      <p role="status">{msg}</p>
      {result && (
        <section>
          <h2>{result.status}</h2>
          <p>
            {money(result.total)} · {result.shipment}
          </p>
        </section>
      )}
    </main>
  );
}
function Page() {
  const { slug } = useParams(),
    [p, set] = useState<any>();
  useEffect(() => {
    set(null);
    db?.from("content_pages")
      .select("*")
      .eq("id", slug!)
      .eq("published", true)
      .maybeSingle()
      .then((r) => set(r.data));
  }, [slug]);
  return (
    <main className="wrap short">
      <h1>{p?.title || "Page unavailable"}</h1>
      <p style={{ whiteSpace: "pre-line" }}>{p?.body}</p>
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <BrowserRouter>
    <Routes>
      <Route
        path="/admin/*"
        element={
          <Suspense fallback={<main className="wrap">Loading…</main>}>
            <Admin />
          </Suspense>
        }
      />
      <Route path="*" element={<App />} />
    </Routes>
  </BrowserRouter>,
);
