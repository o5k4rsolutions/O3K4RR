import { sb, initHeader, loadCategories, productCard, money, loader, esc } from "/assets/js/core.js";

const cats = await loadCategories();

async function loadBanners() {
  const box = document.getElementById("banner");
  const { data } = await sb.from("banners").select("*").eq("is_active", true).order("position");
  const list = data || [];
  const empty = document.getElementById("bannerEmpty");
  const dots = document.getElementById("bannerDots");
  if (!list.length) { if (empty) empty.style.display = "grid"; return; }
  if (empty) empty.remove();
  let html = "";
  list.forEach((b, i) => {
    html += '<div class="slide" style="position:absolute;inset:0;opacity:' + (i === 0 ? "1" : "0") + ';transition:opacity .6s">' +
      '<img src="' + esc(b.image_url) + '" alt="' + esc(b.title || "Baner") + '"' + (b.link_url ? ' data-href="' + esc(b.link_url) + '"' : "") + "></div>";
  });
  box.insertAdjacentHTML("afterbegin", html);
  let cur = 0;
  const slides = box.querySelectorAll(".slide");
  const go = (i) => {
    cur = (i + slides.length) % slides.length;
    slides.forEach((s, k) => s.style.opacity = k === cur ? "1" : "0");
    if (dots) Array.from(dots.children).forEach((d, k) => d.classList.toggle("active", k === cur));
  };
  if (dots) {
    dots.innerHTML = list.map((b, i) => '<span class="dot' + (i === 0 ? " active" : "") + '"></span>').join("");
    Array.from(dots.children).forEach((d, i) => d.addEventListener("click", () => go(i)));
  }
  box.querySelector(".arrow.prev").addEventListener("click", () => go(cur - 1));
  box.querySelector(".arrow.next").addEventListener("click", () => go(cur + 1));
  box.addEventListener("click", (e) => {
    const img = e.target.closest(".slide img");
    if (img && img.dataset.href) location.href = img.dataset.href;
  });
  setInterval(() => go(cur + 1), 6000);
}

async function loadProducts() {
  const b = document.getElementById("bestsellers");
  const n = document.getElementById("news");
  loader(b, "Ładowanie produktów...");
  loader(n, "Ładowanie produktów...");
  const { data } = await sb.from("products").select("*").eq("status", "active").order("created_at", { ascending: false }).limit(20);
  const list = data || [];
  const withCats = list.map((p) => ({ ...p, category_name: (cats.find((c) => c.id === p.category_id) || {}).name || "" }));
  const imgs = await sb.from("product_images").select("*").in("product_id", list.map((p) => p.id));
  const map = {};
  (imgs.data || []).forEach((i) => { if (!map[i.product_id]) map[i.product_id] = i.url; });
  const low = await sb.from("products_prices").select("*");
  const lowMap = {};
  (low.data || []).forEach((r) => { lowMap[r.product_id] = Number(r.lowest_price_30d); });
  const best = withCats.filter((p) => p.is_bestseller).slice(0, 5);
  const news = withCats.slice(0, 5);
  const render = (arr) => arr.map((p) => productCard({ ...p, image_url: map[p.id], variants: [] }, cats, lowMap[p.id])).join("");
  b.innerHTML = best.length ? render(best) : render(withCats.slice(0, 5));
  n.innerHTML = render(news);
  b.classList.add("fade-in");
  n.classList.add("fade-in");
}

await loadBanners();
await loadProducts();
