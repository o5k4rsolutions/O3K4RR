import { sb, initHeader, loadCategories, getProductBySlug, productWithExtras, addToCart, money, esc, toast, getUser, toggleWishlist, productUrl } from "/assets/js/core.js";

const cats = await loadCategories();
const parts = location.pathname.split("/").filter(Boolean);
const slug = parts[parts.length - 1] || "";
const root = document.getElementById("pdp");
const info = await getProductBySlug(slug);
const user = await getUser();

if (!info || info.status === "withdrawn") {
  root.innerHTML = '<div class="err404"><div class="code">404</div><h1>Produkt nie istnieje lub zostal wycofany</h1><a class="btn btn-primary" style="margin-top:20px" href="/">Wróć na strone główna</a></div>';
  document.getElementById("tabs").style.display = "none";
} else {
  const { product: p, images, variants, lowest30 } = await productWithExtras(info);
  const cat = cats.find((c) => c.id === p.category_id);
  const mainImg = images[0] ? images[0].url : "";
  const price = variants.length ? Math.min.apply(null, variants.map((v) => Number(v.price))) : Number(p.base_price);
  const isPromo = Number(price) < Number(lowest30);
  document.title = p.name + " - O3K4RR";
  document.getElementById("crumbName").textContent = p.name;
  const cc = document.getElementById("crumbCat");
  if (cat) { cc.textContent = cat.name; cc.href = "/kategoria.html?k=" + encodeURIComponent(cat.slug); }

  const flags = [];
  if (p.status === "temporarily_unavailable") flags.push('<span class="flag flag-navy">Chwilowo niedostępny</span>');
  else if (isPromo) flags.push('<span class="flag">Promocja</span>');
  if (p.is_on_order) flags.push('<span class="flag flag-amber">Na zamówienie</span>');

  const variantHtml = variants.length ? variants.map((v, i) =>
    '<label class="variant"><input type="radio" name="var" value="' + v.id + '" data-price="' + v.price + '" data-stock="' + v.stock + '"' + (i === 0 ? " checked" : "") + (v.stock <= 0 ? " disabled" : "") + '><span>' + esc(v.name) + " - " + money(v.price) + "</span></label>").join("") : "";

  root.innerHTML =
    '<div class="pdp fade-in">' +
      '<div class="pdp-gallery"><div class="pdp-main" id="pdpMain">' + (mainImg ? '<img id="mainImg" src="' + esc(mainImg) + '" alt="' + esc(p.name) + '">' : '<div class="ph" style="display:grid;place-items:center;height:100%;color:#A9B6C4">Miniaturka towaru</div>') + "</div>" +
      (images.length > 1 ? '<div class="thumbs">' + images.map((im, i) => '<div class="thumb' + (i === 0 ? " active" : "") + '" data-url="' + esc(im.url) + '"><img src="' + esc(im.url) + '" alt="' + esc(im.alt || p.name) + '"></div>').join("") + "</div>" : "") +
      "</div>" +
      '<div class="pdp-info">' +
        "<div>" + flags.join("") + "</div>" +
        '<h1 style="margin-top:10px">' + esc(p.name) + "</h1>" +
        (p.short_description ? '<p style="color:var(--muted)">' + esc(p.short_description) + "</p>" : "") +
        '<div class="pdp-price"><span class="price' + (isPromo ? "" : " price-normal") + '" id="curPrice">' + money(price) + "</span>" +
          (isPromo ? '<span class="price-old">' + money(lowest30) + "</span>" : "") + "</div>" +
        (isPromo ? '<div class="price-note">Cena przed obniżeniem: ' + money(lowest30) + " PLN. Najniejsza cena z 30 dni: " + money(lowest30) + " PLN.</div>" : "") +
        (variants.length ? '<div style="margin-top:18px"><b>Wariant</b><div class="variant-list">' + variantHtml + "</div></div>" : "") +
        (p.stock > 0 && !p.is_on_order ? '<div class="hint" style="margin:10px 0">Dostępne: ' + p.stock + " szt.</div>" : "") +
        '<div style="display:flex;gap:12px;align-items:center;margin:22px 0 14px">' +
          '<div class="qty"><button type="button" id="qMinus">-</button><input id="qInput" value="1" inputmode="numeric"><button type="button" id="qPlus">+</button></div>' +
          '<button class="btn btn-primary btn-lg" id="addBtn"' + (p.status === "temporarily_unavailable" ? " disabled" : "") + ">Dodaj do koszyka</button>" +
          '<button class="btn btn-ghost" id="wishBtn" title="Ulubione"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#018D9B" stroke-width="1.8"><path d="M12 20s-7-4.6-7-9.5A3.9 3.9 0 0 1 12 8a3.9 3.9 0 0 1 7 2.5C19 15.4 12 20 12 20z"/></svg></button>' +
        "</div>" +
        (p.is_on_order ? '<div class="card-panel" style="background:var(--teal-light);border-color:#BFEDF2">' +
          "<h3 style='font-weight:800;margin-bottom:8px'>Produkt na zamówienie</h3>" +
          "<p style='font-size:14px;margin-bottom:12px'>Aby zamowic ten produkt, podaj wymagane informacje. Koszt wysyłki zostanie doliczony po przygotowaniu zamówienia.</p>" +
          '<div class="field"><label>Wymagane dane</label><textarea class="input" id="orderReq" placeholder="' + esc(p.order_requirements || "np. kolor, rozmiar, adres") + '"></textarea></div>' +
          (p.order_instructions ? '<p class="hint">' + esc(p.order_instructions) + "</p>" : "") + "</div>" : "") +
        '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px">' +
          '<span class="tag tag-mute">Bezpieczna płatność (Stripe)</span><span class="tag tag-mute">InPost / DPD</span><span class="tag tag-mute">Zwrot 14 dni</span>' +
        "</div>" +
      "</div>" +
    "</div>";

  document.querySelectorAll(".thumb").forEach((t) => t.addEventListener("click", () => {
    document.getElementById("mainImg").src = t.dataset.url;
    document.querySelectorAll(".thumb").forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
  }));

  const q = document.getElementById("qInput");
  document.getElementById("qMinus").onclick = () => { q.value = Math.max(1, Number(q.value || 1) - 1); };
  document.getElementById("qPlus").onclick = () => { q.value = Math.min(99, Number(q.value || 1) + 1); };
  document.querySelectorAll('input[name="var"]').forEach((r) => r.addEventListener("change", () => {
    document.getElementById("curPrice").textContent = money(r.dataset.price);
  }));

  document.getElementById("addBtn").onclick = () => {
    const sel = document.querySelector('input[name="var"]:checked');
    const req = document.getElementById("orderReq");
    if (p.is_on_order && req && !req.value.trim()) { toast("Uzupelnij wymagane dane", "err"); req.focus(); return; }
    const priceNow = sel ? Number(sel.dataset.price) : Number(p.base_price);
    addToCart({
      product_id: p.id,
      variant_id: sel ? sel.value : null,
      name: p.name + (sel ? " / " + sel.parentElement.querySelector("span").textContent.split(" - ")[0] : ""),
      slug: p.slug,
      price: priceNow,
      image: mainImg,
      on_order: !!p.is_on_order,
      requirements: req ? req.value.trim() : ""
    });
  };
  document.getElementById("wishBtn").onclick = () => toggleWishlist(p.id, user);

  document.getElementById("panel-opis").innerHTML = (p.description || p.short_description || "Brak opisu.");
  document.getElementById("panel-specyfikacja").innerHTML = '<table class="spec-table">' +
    "<tr><td>SKU</td><td>" + esc(p.sku || "-") + "</td></tr>" +
    "<tr><td>Kategoria</td><td>" + esc(cat ? cat.name : "-") + "</td></tr>" +
    "<tr><td>Dostepnosc</td><td>" + (p.status === "temporarily_unavailable" ? "Chwilowo niedostępny" : (p.is_on_order ? "Na zamówienie" : p.stock + " szt.")) + "</td></tr>" +
    (variants.length ? "<tr><td>Warianty</td><td>" + variants.map((v) => esc(v.name) + " (" + money(v.price) + ")").join(", ") + "</td></tr>" : "") +
    "<tr><td>Najniższa cena z 30 dni</td><td>" + money(lowest30) + "</td></tr>" +
    "</table>";
  document.getElementById("panel-dostawa").innerHTML = "<p>InPost Kurier, InPost Paczkomaty, DPD Kurier, DPD PickUp. Ceny metod dostawy sa prezentowane w koszyku. Zwrot towaru w ciągu 14 dni od otrzymania.</p>";

  const { data: revs } = await sb.from("reviews").select("*").eq("product_id", p.id).eq("status", "approved").order("created_at", { ascending: false });
  document.getElementById("panel-opinie").innerHTML = revs && revs.length
    ? revs.map((r) => '<div class="card-panel" style="margin-bottom:12px"><div class="rating"><span class="stars">' + "*****".slice(0, r.rating) + "</span></div>" + (r.title ? "<b>" + esc(r.title) + "</b>" : "") + "<p>" + esc(r.body) + '</p><span class="hint">' + esc(r.author || "Klient") + "</span></div>").join("")
    : '<p class="hint">Brak zatwierdzonych opinii.</p>';

  document.querySelectorAll(".tab").forEach((t) => t.addEventListener("click", () => {
    document.querySelectorAll(".tab").forEach((x) => x.classList.remove("active"));
    document.querySelectorAll(".panel").forEach((x) => x.classList.remove("active"));
    t.classList.add("active");
    document.getElementById("panel-" + t.dataset.tab).classList.add("active");
  }));
}
