import { sb, initHeader, loadCategories, productCard, loader, esc } from "/assets/js/core.js";

const cats = await loadCategories();
const slug = new URLSearchParams(location.search).get("k");
const root = slug === "wszystko" ? null : cats.find((c) => c.slug === slug);
const title = document.getElementById("catTitle");
const desc = document.getElementById("catDesc");
const list = document.getElementById("list");

if (root) {
  title.textContent = root.name;
  desc.textContent = root.description || "";
  document.getElementById("crumbName").textContent = root.name;
} else {
  title.textContent = "Wszystkie produkty";
  document.getElementById("crumbName").textContent = "Produkty";
}

function descendants(id) {
  const out = [id];
  cats.filter((c) => c.parent_id === id).forEach((c) => out.push(...descendants(c.id)));
  return out;
}
const ids = root ? descendants(root.id) : cats.map((c) => c.id);

loader(list, "Ładowanie produktów...");
let rows = [];
if (ids.length) {
  const { data } = await sb.from("products").select("*").in("category_id", ids).eq("status", "active").order("created_at", { ascending: false });
  rows = data || [];
}
const imgs = await sb.from("product_images").select("*").in("product_id", rows.map((p) => p.id).concat(["00000000-0000-0000-0000-000000000000"]));
const map = {};
(imgs.data || []).forEach((i) => { if (!map[i.product_id]) map[i.product_id] = i.url; });
const low = await sb.from("products_prices").select("*");
const lowMap = {};
(low.data || []).forEach((r) => { lowMap[r.product_id] = Number(r.lowest_price_30d); });

function catName(id) { return (cats.find((c) => c.id === id) || {}).name || ""; }
function paint() {
  const sort = document.getElementById("sort").value;
  let arr = rows.slice();
  if (sort === "price_asc") arr.sort((a, b) => Number(a.base_price) - Number(b.base_price));
  if (sort === "price_desc") arr.sort((a, b) => Number(b.base_price) - Number(a.base_price));
  if (sort === "name") arr.sort((a, b) => a.name.localeCompare(b.name, "pl"));
  document.getElementById("count").textContent = arr.length + " produktów";
  list.innerHTML = arr.map((p) => productCard({ ...p, image_url: map[p.id], category_name: catName(p.category_id), variants: [] }, cats, lowMap[p.id])).join("");
  list.classList.add("fade-in");
}
document.getElementById("sort").addEventListener("change", paint);
paint();
