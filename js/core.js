import { createClient } from "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm";

export const SB_URL = "https://zjvhsfkrhhzkkmzolwsa.supabase.co";
export const SB_KEY = "sb_publishable_C3kYLSD0Q_Gwq4p3dKwHxA_ZcYZr4Gb";
export const STRIPE_PK = "pk_live_51Uhcg3486hDKWvK7eWo9nRzbIzTkSPGwvwpA5TafdqSDVh4fVqHwZ3g1OFET5jNaLnqKFFVtKsYULKn5jCCGO4R200IJkYn9mq";
export const LOGO = "https://o3k4rr.pages.dev/themes/o3k4rr-logo-full.svg";
export const LOGO_MONO = "https://o3k4rr.pages.dev/themes/o3k4rr-logo-mono-white.svg";
export const FAVICON = "https://o3k4rr.pages.dev/themes/favicon.svg";
export const DISCORD_INVITE = "https://discord.gg/a4Q4w8kBpk";

export const sb = createClient(SB_URL, SB_KEY, { auth: { persistSession: true, autoRefreshToken: true } });

export const money = (v) => new Intl.NumberFormat("pl-PL", { style: "currency", currency: "PLN" }).format(Number(v || 0));
export const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const qs = (k) => new URLSearchParams(location.search).get(k);
export const slugify = (s) => String(s || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function toast(msg, kind) {
  let box = document.getElementById("toasts");
  if (!box) { box = document.createElement("div"); box.id = "toasts"; document.body.appendChild(box); }
  const t = document.createElement("div");
  t.className = "toast" + (kind ? " " + kind : "");
  t.textContent = msg;
  box.appendChild(t);
  setTimeout(() => { t.style.opacity = "0"; t.style.transform = "translateY(10px)"; t.style.transition = ".3s"; setTimeout(() => t.remove(), 320); }, 3200);
}

export function loader(target, text) {
  const el = typeof target === "string" ? document.querySelector(target) : target;
  if (!el) return;
  el.innerHTML = '<div class="loader-box"><div class="spinner lg"></div><div>' + (text || "Ładowanie...") + "</div></div>";
}

export async function getUser() {
  const { data } = await sb.auth.getSession();
  return data && data.session ? data.session.user : null;
}

export async function authHeader() {
  const { data } = await sb.auth.getSession();
  const t = data && data.session ? data.session.access_token : null;
  return t ? { Authorization: "Bearer " + t } : {};
}

/* ---------- KOSZYK (localStorage) ---------- */
const CART_KEY = "o3k4rr_cart_v1";
export function getCart() { try { return JSON.parse(localStorage.getItem(CART_KEY)) || []; } catch (e) { return []; } }
export function setCart(c) { localStorage.setItem(CART_KEY, JSON.stringify(c)); cartCount(); }
export function cartCount() {
  const n = getCart().reduce((a, x) => a + (x.qty || 0), 0);
  document.querySelectorAll("[data-cart-count]").forEach((b) => { b.textContent = n; b.style.display = n ? "grid" : "none"; });
  return n;
}
export function addToCart(item) {
  const c = getCart();
  const key = item.product_id + "|" + (item.variant_id || "");
  const found = c.find((x) => x.key === key);
  if (found) found.qty = Math.min(99, found.qty + (item.qty || 1));
  else c.push(Object.assign({ key: key, qty: 1 }, item));
  setCart(c);
  toast("Dodano do koszyka", "ok");
}
export function cartSubtotal() { return getCart().reduce((a, x) => a + Number(x.price || 0) * x.qty, 0); }

/* ---------- NAGLOWEK ---------- */
export async function initHeader(active) {
  const head = document.querySelector(".site-header");
  const onScroll = () => { if (head) head.classList.toggle("scrolled", window.scrollY > 90); };
  onScroll();
  window.addEventListener("scroll", onScroll, { passive: true });

  const burger = document.querySelector(".hamburger");
  const drawer = document.querySelector(".drawer");
  const backdrop = document.querySelector(".drawer-backdrop");
  const toggle = (open) => {
    if (!drawer) return;
    drawer.classList.toggle("open", open);
    if (backdrop) backdrop.classList.toggle("open", open);
    if (burger) burger.classList.toggle("open", open);
    document.body.style.overflow = open ? "hidden" : "";
  };
  if (burger) burger.addEventListener("click", () => toggle(!drawer.classList.contains("open")));
  if (backdrop) backdrop.addEventListener("click", () => toggle(false));
  document.querySelectorAll("[data-open-drawer]").forEach((b) => b.addEventListener("click", () => toggle(true)));
  document.querySelectorAll("[data-close-drawer]").forEach((b) => b.addEventListener("click", () => toggle(false)));

  cartCount();
  document.querySelectorAll("[data-cart-count]").forEach((b) => { b.style.display = "none"; });

  const cats = await loadCategories();
  renderDrawer(cats);
  if (active) {
    const link = document.querySelector('[data-nav="' + active + '"]');
    if (link) link.classList.add("active");
  }
  const u = await getUser();
  if (u) {
    const mk = document.querySelector("[data-account-name]");
    if (mk) mk.textContent = (u.user_metadata && u.user_metadata.first_name) || "Moje konto";
  }
}

export async function loadCategories() {
  const { data, error } = await sb.from("categories").select("*").order("position");
  if (error || !data) return [];
  return data;
}

export function categoryPath(catId, cats) {
  const parts = [];
  let cur = cats.find((c) => c.id === catId);
  let guard = 0;
  while (cur && guard++ < 10) { parts.unshift(cur.slug); cur = cur.parent_id ? cats.find((c) => c.id === cur.parent_id) : null; }
  return parts.join("/");
}

export function productUrl(product, cats) {
  const p = categoryPath(product.category_id, cats);
  return "/" + (p ? p + "/" : "") + product.slug;
}

function renderDrawer(cats) {
  const body = document.querySelector(".drawer-body .cattree");
  if (!body) return;
  const roots = cats.filter((c) => !c.parent_id);
  let html = "";
  const walk = (parent, lvl) => {
    cats.filter((c) => c.parent_id === parent).forEach((c) => {
      const child = cats.filter((x) => x.parent_id === c.id);
      html += '<a class="lvl' + lvl + '" href="/kategoria.html?k=' + encodeURIComponent(c.slug) + '">' + esc(c.name) + "</a>";
      if (child.length) walk(c.id, lvl + 1);
    });
  };
  roots.forEach((r) => {
    html += '<a href="/kategoria.html?k=' + encodeURIComponent(r.slug) + '">' + esc(r.name) + "</a>";
    walk(r.id, 2);
  });
  body.innerHTML = html || '<p style="padding:16px 22px;color:#5A6B7B">Brak kategorii.</p>';
}

/* ---------- ULUBIONE ---------- */
export async function toggleWishlist(productId, user) {
  if (!user) { toast("Zaloguj sie, aby dodac do ulubionych", "err"); location.href = "/logowanie.html?next=" + encodeURIComponent(location.pathname + location.search); return; }
  const { data } = await sb.from("wishlists").select("id").eq("user_id", user.id).eq("product_id", productId).maybeSingle();
  if (data) { await sb.from("wishlists").delete().eq("id", data.id); toast("Usunięto z ulubionych"); }
  else { await sb.from("wishlists").insert({ user_id: user.id, product_id: productId }); toast("Dodano do ulubionych", "ok"); }
}

/* ---------- PRODUKTY ---------- */
export async function getProductBySlug(slug) {
  const { data } = await sb.from("products").select("*").eq("slug", slug).maybeSingle();
  return data;
}

export async function productWithExtras(product) {
  if (!product) return null;
  const [imgs, vars, priceRow] = await Promise.all([
    sb.from("product_images").select("*").eq("product_id", product.id).order("position"),
    sb.from("product_variants").select("*").eq("product_id", product.id).eq("is_active", true).order("position"),
    sb.from("products_prices").select("lowest_price_30d").eq("product_id", product.id).maybeSingle()
  ]);
  const lowest = priceRow && priceRow.data ? Number(priceRow.data.lowest_price_30d) : Number(product.base_price);
  return { product: product, images: imgs.data || [], variants: vars.data || [], lowest30: lowest };
}

export function productCard(p, cats, lowest30) {
  const img = p.image_url;
  const old = lowest30 && Number(p.base_price) > Number(lowest30) ? lowest30 : null;
  const flag = p.status === "temporarily_unavailable"
    ? '<span class="flag flag-navy">Chwilowo niedostępny</span>'
    : (old ? '<span class="flag">Promocja</span>' : (p.is_on_order ? '<span class="flag flag-amber">Na zamówienie</span>' : ""));
  const variants = p.variants || [];
  const vmin = variants.length ? Math.min.apply(null, variants.map((v) => Number(v.price))) : Number(p.base_price);
  const price = p.status === "temporarily_unavailable" ? vmin : Number(p.base_price);
  const priceHtml = old
    ? '<div class="price" style="color:var(--red)">' + money(price) + '</div><div class="price-old">' + money(old) + '</div>'
    : '<div class="price">' + money(price) + "</div>";
  return '<a class="card" href="' + productUrl(p, cats) + '">' +
    '<div class="card-img">' + flag + (img ? '<img src="' + esc(img) + '" alt="' + esc(p.name) + '" loading="lazy">' : '<span class="ph">Miniaturka towaru</span>') + "</div>" +
    '<div class="card-body">' +
    '<div class="card-cat">' + esc(p.category_name || "Produkt") + "</div>" +
    '<div class="card-name">' + esc(p.name) + "</div>" +
    '<div class="rating"><span class="stars">' + stars(p.rating || 0) + '</span><span>(' + (p.review_count || 0) + ")</span></div>" +
    priceHtml +
    (variants.length > 1 ? '<div><span class="variant-chip">' + variants.length + " wariantow</span></div>" : "") +
    (old ? '<div class="price-note">Cena przed obniżka: ' + money(old) + " PLN<br>Najniejsza cena z 30 dni: " + money(lowest30) + " PLN</div>" : "") +
    "</div></a>";
}

export function stars(n) {
  const full = Math.round(n);
  let s = "";
  for (let i = 1; i <= 5; i++) s += i <= full ? "*" : "-";
  return s;
}

/* ---------- LINK DO PRODUKTU W ADMINIE ---------- */
export function buildProductUrlBySlug(product, cats) {
  const p = categoryPath(product.category_id, cats);
  return "/" + (p ? p + "/" : "") + product.slug;
}
