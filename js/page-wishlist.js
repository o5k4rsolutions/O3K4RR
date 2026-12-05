import { sb, initHeader, loadCategories, productCard, getUser, loader } from "/assets/js/core.js";
const cats = await loadCategories();
const user = await getUser();
const list = document.getElementById("list");
if (!user) {
  list.innerHTML = '<div class="alert alert-info">Zaloguj sie, aby zobaczyć ulubione produkty.</div>';
} else {
  loader(list, "Ładowanie...");
  const { data } = await sb.from("wishlists").select("product_id").eq("user_id", user.id);
  const ids = (data || []).map((r) => r.product_id);
  if (!ids.length) { list.innerHTML = '<div class="alert alert-info">Lista ulubionych jest pusta.</div>'; }
  else {
    const { data: prods } = await sb.from("products").select("*").in("id", ids);
    const imgs = await sb.from("product_images").select("*").in("product_id", ids);
    const map = {};
    (imgs.data || []).forEach((i) => { if (!map[i.product_id]) map[i.product_id] = i.url; });
    list.innerHTML = (prods || []).map((p) => productCard({ ...p, image_url: map[p.id], variants: [] }, cats, null)).join("");
  }
}
