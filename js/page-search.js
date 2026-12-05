import { sb, loadCategories, productCard, loader } from "/assets/js/core.js";
const cats = await loadCategories();
const q = (new URLSearchParams(location.search).get("q") || "").trim();
document.getElementById("searchTitle").textContent = 'Wyniki dla: "' + q + '"';
const list = document.getElementById("list");
loader(list, "Szukanie...");
if (q) {
  const { data } = await sb.from("products").select("*").eq("status", "active").or("name.ilike.*" + q + "*,short_description.ilike.*" + q + "*");
  const rows = data || [];
  const imgs = await sb.from("product_images").select("*").in("product_id", rows.map((p) => p.id).concat(["00000000-0000-0000-0000-000000000000"]));
  const map = {};
  (imgs.data || []).forEach((i) => { if (!map[i.product_id]) map[i.product_id] = i.url; });
  document.getElementById("searchCount").textContent = rows.length + " produktów";
  list.innerHTML = rows.map((p) => productCard({ ...p, image_url: map[p.id], variants: [] }, cats, null)).join("");
}
