import { sb, esc, money, toast, slugify, getUser } from "/assets/js/core.js";

let me = null;
let cats = [];
const TABS = [
  { id: "pulpit", label: "Pulpit", render: renderPulpit },
  { id: "produkty", label: "Produkty", render: renderProducts },
  { id: "kategorie", label: "Kategorie", render: renderCategories },
  { id: "promocje", label: "Promocje", render: renderPromotions },
  { id: "kody", label: "Kody rabatowe", render: renderCoupons },
  { id: "banery", label: "Banery", render: renderBanners },
  { id: "wysyłka", label: "Dostawa", render: renderShipping },
  { id: "opinie", label: "Opinie", render: renderReviews },
  { id: "zamówienia", label: "Zamówienia", render: renderOrders },
  { id: "ustawienia", label: "Ustawienia", render: renderSettings }
];
let current = "pulpit";

/* ---------- LOGOWANIE ---------- */
async function tryLogin() {
  const email = document.getElementById("liEmail").value.trim();
  const pass = document.getElementById("liPass").value;
  const { error } = await sb.auth.signInWithPassword({ email: email, password: pass });
  if (error) throw error;
  const u = await getUser();
  const { data } = await sb.from("profiles").select("is_admin").eq("id", u.id).maybeSingle();
  if (!data || !data.is_admin) {
    await sb.auth.signOut();
    throw new Error("To konto nie ma roli administratora.");
  }
  me = u;
  await start();
}

document.getElementById("liBtn").onclick = async () => {
  const box = document.getElementById("loginMsg");
  box.innerHTML = '<div class="loader-box" style="padding:10px"><div class="spinner sm"></div></div>';
  try { await tryLogin(); box.innerHTML = ""; }
  catch (e) { box.innerHTML = '<div class="alert alert-error">' + esc(e.message) + "</div>"; }
};
document.getElementById("liPass").addEventListener("keydown", (e) => { if (e.key === "Enter") document.getElementById("liBtn").click(); });
document.getElementById("logoutBtn").onclick = async () => { await sb.auth.signOut(); location.reload(); };

async function start() {
  document.getElementById("loginBox").style.display = "none";
  document.getElementById("panel").style.display = "grid";
  const nav = document.getElementById("adminNav");
  nav.innerHTML = TABS.map((t) => '<button data-tab="' + t.id + '">' + t.label + "</button>").join("");
  nav.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => go(b.dataset.tab));
  await reloadCats();
  go(current);
}

async function reloadCats() {
  const { data } = await sb.from("categories").select("*").order("position");
  cats = data || [];
}

function go(id) {
  current = id;
  const t = TABS.find((x) => x.id === id);
  document.getElementById("adminTitle").textContent = t.label;
  document.querySelectorAll("#adminNav button").forEach((b) => b.classList.toggle("active", b.dataset.tab === id));
  document.getElementById("adminBody").innerHTML = '<div class="loader-box"><div class="spinner lg"></div></div>';
  t.render();
}

/* ---------- MODAL / FORMY ---------- */
function openModal(title, html, onSave, wide) {
  const back = document.getElementById("modalBack");
  const box = document.getElementById("modalBox");
  box.className = "modal" + (wide ? " wide" : "");
  box.innerHTML = '<div class="modal-head"><h3>' + esc(title) + '</h3><button class="btn btn-ghost" id="mClose">Zamknij</button></div>' +
    '<div id="mMsg"></div><div id="mBody">' + html + "</div>" +
    '<div style="display:flex;gap:10px;justify-content:flex-end;margin-top:20px"><button class="btn btn-ghost" id="mCancel">Anuluj</button><button class="btn btn-primary" id="mSave">Zapisz</button></div>';
  back.classList.add("open");
  document.getElementById("mClose").onclick = document.getElementById("mCancel").onclick = () => back.classList.remove("open");
  document.getElementById("mSave").onclick = async () => {
    const btn = document.getElementById("mSave");
    btn.disabled = true;
    try { await onSave(); back.classList.remove("open"); }
    catch (e) {
      document.getElementById("mMsg").innerHTML = '<div class="alert alert-error">' + esc(e.message || "Blad zapisu") + "</div>";
    }
    btn.disabled = false;
  };
  return { box: box, msg: document.getElementById("mMsg") };
}

function f(name, label, type, value, opts) {
  const o = opts || {};
  let input = "";
  if (type === "textarea") input = '<textarea class="input" id="f_' + name + '">' + esc(value || "") + "</textarea>";
  else if (type === "select") input = '<select class="input" id="f_' + name + '">' + (o.options || []).map((op) => '<option value="' + esc(op.v) + '"' + (String(op.v) === String(value) ? " selected" : "") + ">" + esc(op.t) + "</option>").join("") + "</select>";
  else if (type === "checkbox") input = '<label style="display:flex;gap:9px;align-items:center;font-weight:600"><input type="checkbox" id="f_' + name + '"' + (value ? " checked" : "") + "> " + esc(o.text || label) + "</label>";
  else input = '<input class="input" id="f_' + name + '" type="' + (type || "text") + '" value="' + esc(value == null ? "" : value) + '"' + (o.placeholder ? ' placeholder="' + esc(o.placeholder) + '"' : "") + ">";
  return '<div class="field"><label>' + esc(label) + "</label>" + input + (o.hint ? '<p class="hint">' + o.hint + "</p>" : "") + "</div>";
}
function gv(name) {
  const el = document.getElementById("f_" + name);
  if (!el) return null;
  if (el.type === "checkbox") return el.checked;
  return el.value;
}
function num(name) { const v = gv(name); return v === null || v === "" ? null : Number(v); }

function catOptions(includeNone) {
  const o = cats.map((c) => ({ v: c.id, t: (c.parent_id ? "— " : "") + c.name }));
  if (includeNone) o.unshift({ v: "", t: "— brak —" });
  return o;
}

/* ---------- IMAGEKIT ---------- */
async function uploadImage(file) {
  const res = await fetch("/api/imagekit-auth", { method: "POST", headers: { Authorization: "Bearer " + (await sb.auth.getSession()).data.session.access_token } });
  const j = await res.json();
  if (!res.ok) throw new Error(j.error || "Brak autoryzacji ImageKit");
  const fd = new FormData();
  fd.append("file", file);
  fd.append("fileName", file.name);
  fd.append("publicKey", j.publicKey);
  fd.append("token", j.token);
  fd.append("folder", "/o3k4rr");
  const up = await fetch("https://upload.imagekit.io/api/v1/files/upload", { method: "POST", body: fd });
  const uj = await up.json();
  if (!up.ok) throw new Error((uj && uj.message) || "Blad wgrania pliku");
  return uj.url;
}

/* ---------- PULPIT ---------- */
async function renderPulpit() {
  const [p, o, c, r, b] = await Promise.all([
    sb.from("products").select("id,status,base_price,stock"),
    sb.from("orders").select("id,status,total,created_at"),
    sb.from("coupons").select("id,is_active,used_count"),
    sb.from("reviews").select("id,status"),
    sb.from("banners").select("id,is_active")
  ]);
  const prods = p.data || [], orders = o.data || [], coupons = c.data || [], revs = r.data || [], banners = b.data || [];
  const paid = orders.filter((x) => x.status !== "awaiting_payment" && x.status !== "cancelled");
  const revenue = paid.reduce((a, x) => a + Number(x.total || 0), 0);
  const body = document.getElementById("adminBody");
  body.innerHTML =
    '<div class="stat-grid">' +
      '<div class="stat"><b>' + prods.length + '</b><span>Produkty</span></div>' +
      '<div class="stat"><b>' + prods.filter((x) => x.status === "active").length + '</b><span>Aktywne</span></div>' +
      '<div class="stat"><b>' + orders.length + '</b><span>Zamówienia</span></div>' +
      '<div class="stat"><b>' + money(revenue) + '</b><span>Sprzedaż</span></div>' +
    "</div>" +
    '<div class="stat-grid">' +
      '<div class="stat"><b>' + coupons.length + '</b><span>Kody rabatowe</span></div>' +
      '<div class="stat"><b>' + revs.filter((x) => x.status === "pending").length + '</b><span>Opinie do akceptacji</span></div>' +
      '<div class="stat"><b>' + banners.filter((x) => x.is_active).length + '</b><span>Aktywne banery</span></div>' +
      '<div class="stat"><b>' + prods.filter((x) => Number(x.stock) <= 0).length + '</b><span>Brak stanu magazynowego</span></div>' +
    "</div>" +
    '<div class="card-panel"><h3 style="font-size:19px;font-weight:800;margin-bottom:12px">Ostatnie zamówienia</h3>' +
    (orders.length ? '<table class="table"><tr><th>Numer</th><th>Data</th><th>Klient</th><th>Suma</th><th>Status</th></tr>' + orders.slice(0, 8).map((x) => "<tr><td><b>" + esc(x.order_number) + '</b></td><td>' + new Date(x.created_at).toLocaleDateString("pl-PL") + "</td><td>" + esc(x.email) + "</td><td>" + money(x.total) + "</td><td>" + statusTag(x.status) + "</td></tr>").join("") + "</table>" : '<p class="hint">Brak zamówień.</p>') + "</div>";
}

function statusTag(s) {
  const map = { awaiting_payment: ["Oczekuje na płatność", "tag-pending"], paid: ["Oplacone", "tag-ok"], preparing: ["Przygotowywane", "tag-pending"], shipped: ["Wyslane", "tag-pending"], completed: ["Zrealizowane", "tag-ok"], cancelled: ["Anulowane", "tag-rej"] };
  const m = map[s] || [s, "tag-mute"];
  return '<span class="tag ' + m[1] + '">' + m[0] + "</span>";
}

/* ---------- PRODUKTY ---------- */
async function renderProducts() {
  await reloadCats();
  const { data } = await sb.from("products").select("*").order("created_at", { ascending: false });
  const rows = data || [];
  const body = document.getElementById("adminBody");
  body.innerHTML =
    '<div class="tabs-admin" style="justify-content:space-between"><input class="input" id="pSearch" placeholder="Szukaj produktu" style="max-width:320px">' +
    '<button class="btn btn-primary" id="addProduct">Dodaj produkt</button></div>' +
    '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Nazwa</th><th>Kategoria</th><th>Cena</th><th>Stan</th><th>Status</th><th></th></tr>' +
    (rows.map((p) => "<tr><td><b>" + esc(p.name) + '</b><div class="mini">' + esc(p.slug) + "</div></td>" +
      "<td>" + esc((cats.find((c) => c.id === p.category_id) || {}).name || "-") + "</td>" +
      "<td>" + money(p.base_price) + "</td><td>" + p.stock + "</td>" +
      "<td>" + productStatus(p) + "</td>" +
      '<td class="row-actions"><button class="btn btn-ghost" data-edit="' + p.id + '">Edytuj</button>' +
      '<button class="btn btn-ghost" data-toggle="' + p.id + '">' + (p.status === "active" ? "Wycofaj" : "Aktywuj") + "</button></td></tr>").join("") || '<tr><td colspan="6"><p class="hint" style="padding:16px">Brak produktów.</p></td></tr>') +
    "</table></div>";

  document.getElementById("pSearch").oninput = (e) => {
    const q = e.target.value.toLowerCase();
    body.querySelectorAll("tbody tr, table tr").forEach((tr) => {
      if (tr.querySelector("input")) return;
      tr.style.display = tr.textContent.toLowerCase().includes(q) ? "" : "none";
    });
  };
  document.getElementById("addProduct").onclick = () => productModal(null);
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => productModal(rows.find((r) => r.id === b.dataset.edit)));
  body.querySelectorAll("[data-toggle]").forEach((b) => b.onclick = async () => {
    const p = rows.find((r) => r.id === b.dataset.toggle);
    const next = p.status === "active" ? "withdrawn" : "active";
    await sb.from("products").update({ status: next, updated_at: new Date().toISOString() }).eq("id", p.id);
    toast("Status zmieniony", "ok");
    renderProducts();
  });
}

function productStatus(p) {
  if (p.status === "withdrawn") return '<span class="tag tag-rej">Wycofany</span>';
  if (p.status === "temporarily_unavailable") return '<span class="tag tag-pending">Chwilowo niedostępny</span>';
  if (p.is_on_order) return '<span class="tag tag-pending">Na zamówienie</span>';
  return '<span class="tag tag-ok">Aktywny</span>';
}

async function productModal(p) {
  await reloadCats();
  const isNew = !p;
  const { data: imgs } = p ? await sb.from("product_images").select("*").eq("product_id", p.id).order("position") : { data: [] };
  const { data: vars } = p ? await sb.from("product_variants").select("*").eq("product_id", p.id).order("position") : { data: [] };
  let images = (imgs || []).map((i) => ({ url: i.url, alt: i.alt || "" }));
  let variants = (vars || []).map((v) => ({ id: v.id, name: v.name, price: v.price, stock: v.stock, sku: v.sku || "" }));

  const html =
    '<div class="grid2">' +
      f("name", "Nazwa", "text", p ? p.name : "") +
      f("slug", "Slug (URL)", "text", p ? p.slug : "", { hint: "Adres produktu: /kategoria/slug" }) +
      f("category_id", "Kategoria", "select", p ? p.category_id : "", { options: catOptions(true) }) +
      f("sku", "SKU", "text", p ? p.sku : "") +
      f("base_price", "Cena bazowa (PLN)", "number", p ? p.base_price : 0) +
      f("stock", "Stan magazynowy", "number", p ? p.stock : 0) +
    "</div>" +
    '<div class="grid2">' +
      f("status", "Status", "select", p ? p.status : "active", { options: [{ v: "active", t: "Aktywny" }, { v: "temporarily_unavailable", t: "Chwilowo niedostępny" }, { v: "withdrawn", t: "Wycofany ze sprzedaży" }] }) +
      f("is_bestseller", "Bestseller", "checkbox", p ? p.is_bestseller : false, { text: "Pokazuj w sekcji Bestsellery" }) +
    "</div>" +
    f("short_description", "Krotki opis", "text", p ? p.short_description : "") +
    f("description", "Opis", "textarea", p ? p.description : "") +
    '<div class="grid2">' +
      f("is_on_order", "Produkt na zamówienie", "checkbox", p ? p.is_on_order : false, { text: "Wymaga danych od klienta" }) +
      f("is_featured", "Wyróżniony", "checkbox", p ? p.is_featured : false, { text: "Pokaż na stronie głównej" }) +
    "</div>" +
    f("order_requirements", "Wymagane dane (opis)", "text", p ? p.order_requirements : "", { placeholder: "np. Numer seryjny, kolor, konfiguracja" }) +
    f("order_instructions", "Instrukcja dla klienta", "textarea", p ? p.order_instructions : "") +
    '<h4 style="font-size:17px;font-weight:800;margin:18px 0 10px">Zdjęcia</h4>' +
    '<div id="imgList" class="img-picker"></div>' +
    '<div class="img-up" style="margin-top:12px"><input type="file" id="imgFile" accept="image/*"><button class="btn btn-outline" id="imgUpload">Wgraj zdjęcie</button>' +
    '<input class="input" id="imgUrl" placeholder="lub wklej URL obrazu" style="max-width:320px"><button class="btn btn-ghost" id="imgAddUrl">Dodaj</button></div>' +
    '<h4 style="font-size:17px;font-weight:800;margin:22px 0 10px">Warianty</h4>' +
    '<div id="varList"></div>' +
    '<button class="btn btn-ghost" id="addVar" style="margin-top:6px">Dodaj wariant</button>';

  openModal(isNew ? "Nowy produkt" : "Edytuj produkt", html, async () => {
    const name = String(gv("name") || "").trim();
    if (!name) throw new Error("Nazwa jest wymagana.");
    const slug = slugify(gv("slug") || name);
    const payload = {
      name: name, slug: slug, category_id: gv("category_id") || null, sku: gv("sku") || null,
      base_price: num("base_price") || 0, stock: num("stock") || 0, status: gv("status"),
      short_description: gv("short_description"), description: gv("description"),
      is_bestseller: !!gv("is_bestseller"), is_featured: !!gv("is_featured"),
      is_on_order: !!gv("is_on_order"), order_requirements: gv("order_requirements"), order_instructions: gv("order_instructions"),
      updated_at: new Date().toISOString()
    };
    let pid = p ? p.id : null;
    if (p) await sb.from("products").update(payload).eq("id", p.id);
    else {
      const { data, error } = await sb.from("products").insert(payload).select().single();
      if (error) throw error;
      pid = data.id;
    }
    await sb.from("product_images").delete().eq("product_id", pid);
    if (images.length) await sb.from("product_images").insert(images.map((im, i) => ({ product_id: pid, url: im.url, alt: im.alt || name, position: i })));
    await sb.from("product_variants").delete().eq("product_id", pid);
    const valid = variants.filter((v) => v.name && String(v.name).trim());
    if (valid.length) await sb.from("product_variants").insert(valid.map((v, i) => ({ product_id: pid, name: v.name, price: Number(v.price) || 0, stock: Number(v.stock) || 0, sku: v.sku || null, position: i, is_active: true })));
    toast("Zapisano produkt", "ok");
    renderProducts();
  }, true);

  const drawImgs = () => {
    document.getElementById("imgList").innerHTML = images.map((im, i) =>
      '<div class="cell sel" data-i="' + i + '"><img src="' + esc(im.url) + '"><button data-rm="' + i + '" style="position:absolute;top:2px;right:2px;background:#E0152B;color:#fff;border-radius:50%;width:20px;height:20px;font-size:12px;line-height:1">&times;</button></div>').join("");
    document.getElementById("imgList").querySelectorAll("[data-rm]").forEach((b) => b.onclick = () => { images.splice(+b.dataset.rm, 1); drawImgs(); });
  };
  drawImgs();
  document.getElementById("imgUpload").onclick = async () => {
    const file = document.getElementById("imgFile").files[0];
    if (!file) { toast("Wybierz plik", "err"); return; }
    try { const url = await uploadImage(file); images.push({ url: url, alt: file.name }); drawImgs(); toast("Wgrano", "ok"); }
    catch (e) { toast(e.message, "err"); }
  };
  document.getElementById("imgAddUrl").onclick = () => {
    const v = document.getElementById("imgUrl").value.trim();
    if (!v) return;
    images.push({ url: v, alt: "" }); document.getElementById("imgUrl").value = ""; drawImgs();
  };

  const drawVars = () => {
    document.getElementById("varList").innerHTML = variants.map((v, i) =>
      '<div class="var-row" data-i="' + i + '">' +
      '<input class="input" data-v="name" value="' + esc(v.name) + '" placeholder="Nazwa wariantu">' +
      '<input class="input" data-v="price" type="number" value="' + esc(v.price) + '" placeholder="Cena">' +
      '<input class="input" data-v="stock" type="number" value="' + esc(v.stock) + '" placeholder="Stan">' +
      '<button class="btn btn-ghost" data-rmv="' + i + '">Usun</button></div>').join("");
    document.getElementById("varList").querySelectorAll("[data-v]").forEach((inp) => inp.oninput = () => {
      const i = Number(inp.closest("[data-i]").dataset.i);
      variants[i][inp.dataset.v] = inp.value;
    });
    document.getElementById("varList").querySelectorAll("[data-rmv]").forEach((b) => b.onclick = () => { variants.splice(+b.dataset.rmv, 1); drawVars(); });
  };
  drawVars();
  document.getElementById("addVar").onclick = () => { variants.push({ name: "", price: 0, stock: 0 }); drawVars(); };
}

/* ---------- KATEGORIE ---------- */
async function renderCategories() {
  await reloadCats();
  const body = document.getElementById("adminBody");
  const flat = [];
  const walk = (parent, lvl) => {
    cats.filter((c) => (parent ? c.parent_id === parent : !c.parent_id)).forEach((c) => {
      flat.push({ c: c, lvl: lvl });
      walk(c.id, lvl + 1);
    });
  };
  walk(null, 1);
  body.innerHTML = '<div class="tabs-admin" style="justify-content:flex-end"><button class="btn btn-primary" id="addCat">Dodaj kategorie</button></div>' +
    flat.map((x) => '<div class="tree-node lvl-' + x.lvl + '"><div style="display:flex;justify-content:space-between;gap:12px;flex-wrap:wrap">' +
      "<div><b>" + esc(x.c.name) + '</b> <span class="mini">/' + esc(x.c.slug) + "</span>" + (x.c.is_visible ? "" : ' <span class="pill">ukryta</span>') + "</div>" +
      '<div class="row-actions"><button class="btn btn-ghost" data-edit="' + x.c.id + '">Edytuj</button><button class="btn btn-ghost" data-del="' + x.c.id + '">Usun</button></div>' +
      "</div></div>").join("");
  document.getElementById("addCat").onclick = () => catModal(null);
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => catModal(cats.find((c) => c.id === b.dataset.edit)));
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Usunac kategorie? Produkty w niej zostana bez kategorii.")) return;
    await sb.from("categories").delete().eq("id", b.dataset.del);
    toast("Usunięto", "ok"); renderCategories();
  });
}

async function catModal(c) {
  await reloadCats();
  const isNew = !c;
  const html = f("name", "Nazwa", "text", c ? c.name : "") +
    f("slug", "Slug", "text", c ? c.slug : "", { hint: "np. peryferia-i-akcesoria" }) +
    f("parent_id", "Kategoria nadrzedna", "select", c ? c.parent_id : "", { options: catOptions(true) }) +
    f("position", "Kolejność", "number", c ? c.position : 0) +
    f("is_visible", "Widoczna", "checkbox", c ? c.is_visible : true, { text: "Widoczna w menu" }) +
    f("description", "Opis", "textarea", c ? c.description : "");
  openModal(isNew ? "Nowa kategoria" : "Edytuj kategorie", html, async () => {
    const name = String(gv("name") || "").trim();
    if (!name) throw new Error("Nazwa jest wymagana.");
    const payload = { name: name, slug: slugify(gv("slug") || name), parent_id: gv("parent_id") || null, position: num("position") || 0, is_visible: !!gv("is_visible"), description: gv("description") };
    if (c) await sb.from("categories").update(payload).eq("id", c.id);
    else {
      const { error } = await sb.from("categories").insert(payload);
      if (error) throw error;
    }
    toast("Zapisano", "ok"); renderCategories();
  });
}

/* ---------- PROMOCJE ---------- */
async function renderPromotions() {
  const { data } = await sb.from("promotions").select("*").order("created_at", { ascending: false });
  const rows = data || [];
  const body = document.getElementById("adminBody");
  const typeName = { percent: "Procent", fixed: "Kwota PLN", spend_get: "X za wydane X PLN", bogo: "1+1 gratis" };
  body.innerHTML = '<div class="tabs-admin" style="justify-content:flex-end"><button class="btn btn-primary" id="addPromo">Dodaj promocje</button></div>' +
    '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Nazwa</th><th>Typ</th><th>Wartość</th><th>Zakres</th><th>Okres</th><th>Aktywna</th><th></th></tr>' +
    (rows.map((p) => "<tr><td><b>" + esc(p.name) + '</b><div class="mini">' + esc(p.description || "") + "</div></td>" +
      "<td>" + (typeName[p.type] || p.type) + "</td><td>" + promoValue(p) + "</td><td>" + esc(p.scope) + "</td>" +
      "<td class='mini'>" + (p.starts_at ? new Date(p.starts_at).toLocaleDateString("pl-PL") : "-") + " - " + (p.ends_at ? new Date(p.ends_at).toLocaleDateString("pl-PL") : "-") + "</td>" +
      "<td>" + (p.is_active ? '<span class="tag tag-ok">tak</span>' : '<span class="tag tag-mute">nie</span>') + "</td>" +
      '<td class="row-actions"><button class="btn btn-ghost" data-edit="' + p.id + '">Edytuj</button><button class="btn btn-ghost" data-del="' + p.id + '">Usun</button></td></tr>').join("") || '<tr><td colspan="7"><p class="hint" style="padding:16px">Brak promocji.</p></td></tr>') +
    "</table></div>";
  document.getElementById("addPromo").onclick = () => promoModal(null);
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => promoModal(rows.find((r) => r.id === b.dataset.edit)));
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Usunac promocje wraz z powiazanymi kodami?")) return;
    await sb.from("promotions").delete().eq("id", b.dataset.del);
    toast("Usunięto", "ok"); renderPromotions();
  });
}

function promoValue(p) {
  if (p.type === "percent") return p.percent + "%";
  if (p.type === "fixed") return money(p.amount);
  if (p.type === "spend_get") return money(p.threshold) + " -> -" + money(p.amount);
  if (p.type === "bogo") return p.buy_qty + " + " + p.get_qty + " gratis";
  return "-";
}

async function promoModal(p) {
  await reloadCats();
  const { data: prods } = await sb.from("products").select("id,name");
  const isNew = !p;
  const typeOpts = [{ v: "percent", t: "Procent obnizenka" }, { v: "fixed", t: "Obnizenka kwota PLN" }, { v: "spend_get", t: "X za każde wydane X PLN" }, { v: "bogo", t: "1+1 gratis (ilosc)" }];
  const scopeOpts = [{ v: "all", t: "Caly sklep" }, { v: "category", t: "Wybrane kategorie" }, { v: "product", t: "Wybrane produkty" }];
  const catSel = cats.map((c) => '<option value="' + c.id + '"' + ((p && p.target_ids || []).includes(c.id) ? " selected" : "") + ">" + esc(c.name) + "</option>").join("");
  const prodSel = (prods || []).map((c) => '<option value="' + c.id + '"' + ((p && p.target_ids || []).includes(c.id) ? " selected" : "") + ">" + esc(c.name) + "</option>").join("");

  const html = f("name", "Nazwa promocji", "text", p ? p.name : "") +
    f("description", "Opis (widoczny w sklepie)", "textarea", p ? p.description : "") +
    '<div class="grid2">' + f("type", "Typ", "select", p ? p.type : "percent", { options: typeOpts }) +
    f("scope", "Zakres", "select", p ? p.scope : "all", { options: scopeOpts }) + "</div>" +
    '<div class="grid3">' +
      f("percent", "Procent (tylko %)", "number", p ? p.percent : "", { hint: "np. 10 = 10%" }) +
      f("amount", "Kwota rabatu PLN", "number", p ? p.amount : "") +
      f("threshold", "Próg wydanej kwoty", "number", p ? p.threshold : "", { hint: "tylko X za X" }) +
    "</div>" +
    '<div class="grid2">' +
      f("buy_qty", "Ilosc do kupna (1+1)", "number", p ? p.buy_qty : "", { hint: "np. 2" }) +
      f("get_qty", "Ilosc gratis (1+1)", "number", p ? p.get_qty : "", { hint: "np. 1" }) +
    "</div>" +
    '<div class="grid2">' +
      f("starts_at", "Obowiązuje od", "datetime-local", p && p.starts_at ? new Date(p.starts_at).toISOString().slice(0, 16) : "") +
      f("ends_at", "Obowiązuje do", "datetime-local", p && p.ends_at ? new Date(p.ends_at).toISOString().slice(0, 16) : "") +
    "</div>" +
    f("is_active", "Aktywna", "checkbox", p ? p.is_active : true, { text: "Promocja aktywna" }) +
    '<div class="field" id="catTargets"><label>Kategorie objęte promocja</label><select class="input" id="f_targets_cat" multiple size="6">' + catSel + "</select></div>" +
    '<div class="field" id="prodTargets"><label>Produkty objęte promocja</label><select class="input" id="f_targets_prod" multiple size="6">' + prodSel + "</select></div>";

  openModal(isNew ? "Nowa promocja" : "Edytuj promocje", html, async () => {
    const name = String(gv("name") || "").trim();
    if (!name) throw new Error("Nazwa jest wymagana.");
    const scope = gv("scope");
    let targets = [];
    if (scope === "category") targets = Array.from(document.getElementById("f_targets_cat").selectedOptions).map((o) => o.value);
    if (scope === "product") targets = Array.from(document.getElementById("f_targets_prod").selectedOptions).map((o) => o.value);
    const payload = {
      name: name, description: gv("description"), type: gv("type"), scope: scope, target_ids: targets,
      percent: num("percent"), amount: num("amount"), threshold: num("threshold"), buy_qty: num("buy_qty"), get_qty: num("get_qty"),
      starts_at: gv("starts_at") ? new Date(gv("starts_at")).toISOString() : null,
      ends_at: gv("ends_at") ? new Date(gv("ends_at")).toISOString() : null,
      is_active: !!gv("is_active")
    };
    if (p) await sb.from("promotions").update(payload).eq("id", p.id);
    else {
      const { error } = await sb.from("promotions").insert(payload);
      if (error) throw error;
    }
    toast("Zapisano", "ok"); renderPromotions();
  }, true);
}

/* ---------- KODY RABATOWE ---------- */
async function renderCoupons() {
  const [{ data: coupons }, { data: promos }] = await Promise.all([
    sb.from("coupons").select("*").order("created_at", { ascending: false }),
    sb.from("promotions").select("id,name,type")
  ]);
  const rows = coupons || [];
  const promoMap = {};
  (promos || []).forEach((p) => { promoMap[p.id] = p; });
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="tabs-admin" style="justify-content:flex-end"><button class="btn btn-primary" id="addCoupon">Dodaj kod</button></div>' +
    '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Kod</th><th>Promocja</th><th>Użycia</th><th>Przypisany</th><th>Ważny</th><th>Aktywny</th><th></th></tr>' +
    (rows.map((c) => "<tr><td><b>" + esc(c.code) + "</b>" + (c.is_single_use ? ' <span class="pill">jednorazowy</span>' : "") + "</td>" +
      "<td>" + esc((promoMap[c.promotion_id] || {}).name || "-") + "</td>" +
      "<td>" + c.used_count + (c.max_uses ? " / " + c.max_uses : "") + "</td>" +
      "<td class='mini'>" + esc(c.assigned_email || "-") + "</td>" +
      "<td class='mini'>" + (c.ends_at ? new Date(c.ends_at).toLocaleDateString("pl-PL") : "bezterminowo") + "</td>" +
      "<td>" + (c.is_active ? '<span class="tag tag-ok">tak</span>' : '<span class="tag tag-mute">nie</span>') + "</td>" +
      '<td class="row-actions"><button class="btn btn-ghost" data-edit="' + c.id + '">Edytuj</button><button class="btn btn-ghost" data-del="' + c.id + '">Usun</button></td></tr>').join("") || '<tr><td colspan="7"><p class="hint" style="padding:16px">Brak kodow.</p></td></tr>') +
    "</table></div>";
  document.getElementById("addCoupon").onclick = () => couponModal(null, promos || []);
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => couponModal(rows.find((r) => r.id === b.dataset.edit), promos || []));
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Usunac kod rabatowy?")) return;
    await sb.from("coupons").delete().eq("id", b.dataset.del);
    toast("Usunięto", "ok"); renderCoupons();
  });
}

async function couponModal(c, promos) {
  const isNew = !c;
  const html = f("code", "Kod", "text", c ? c.code : "", { hint: "Wielkie litery, np. BLACKFRIDAY" }) +
    f("promotion_id", "Promocja", "select", c ? c.promotion_id : (promos[0] ? promos[0].id : ""), { options: promos.map((p) => ({ v: p.id, t: p.name })) }) +
    '<div class="grid2">' + f("max_uses", "Maksymalna liczba użyć (0 = bez limitu)", "number", c ? c.max_uses : "") +
    f("used_count", "Licznik użyć", "number", c ? c.used_count : 0) + "</div>" +
    f("assigned_email", "Przypisany do e-mail (opcjonalnie)", "email", c ? c.assigned_email : "", { hint: "Kod indywidualny - tylko dla tego adresu" }) +
    '<div class="grid2">' + f("starts_at", "Obowiązuje od", "datetime-local", c && c.starts_at ? new Date(c.starts_at).toISOString().slice(0, 16) : "") +
    f("ends_at", "Obowiązuje do", "datetime-local", c && c.ends_at ? new Date(c.ends_at).toISOString().slice(0, 16) : "") + "</div>" +
    '<div class="grid2">' + f("is_single_use", "Jednorazowy", "checkbox", c ? c.is_single_use : false, { text: "Jednorazowy kod" }) +
    f("is_active", "Aktywny", "checkbox", c ? c.is_active : true, { text: "Kod aktywny" }) + "</div>";
  openModal(isNew ? "Nowy kod rabatowy" : "Edytuj kod", html, async () => {
    const code = String(gv("code") || "").trim().toUpperCase();
    if (!code) throw new Error("Kod jest wymagany.");
    const payload = {
      code: code, promotion_id: gv("promotion_id"), max_uses: num("max_uses") || null,
      used_count: num("used_count") || 0, assigned_email: gv("assigned_email") || null,
      is_single_use: !!gv("is_single_use"), is_active: !!gv("is_active"),
      starts_at: gv("starts_at") ? new Date(gv("starts_at")).toISOString() : null,
      ends_at: gv("ends_at") ? new Date(gv("ends_at")).toISOString() : null
    };
    if (c) await sb.from("coupons").update(payload).eq("id", c.id);
    else {
      const { error } = await sb.from("coupons").insert(payload);
      if (error) throw error;
    }
    toast("Zapisano", "ok"); renderCoupons();
  });
}

/* ---------- BANNERY ---------- */
async function renderBanners() {
  const { data } = await sb.from("banners").select("*").order("position");
  const rows = data || [];
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="tabs-admin" style="justify-content:flex-end"><button class="btn btn-primary" id="addBanner">Dodaj baner</button></div>' +
    '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Baner</th><th>Link</th><th>Kolejność</th><th>Aktywny</th><th></th></tr>' +
    (rows.map((b) => "<tr><td><div style='display:flex;gap:12px;align-items:center'><img src='" + esc(b.image_url) + "' style='width:120px;height:52px;object-fit:cover;border-radius:6px'><b>" + esc(b.title || "") + "</b></div></td>" +
      "<td class='mini'>" + esc(b.link_url || "-") + "</td><td>" + b.position + "</td>" +
      "<td>" + (b.is_active ? '<span class="tag tag-ok">tak</span>' : '<span class="tag tag-mute">nie</span>') + "</td>" +
      '<td class="row-actions"><button class="btn btn-ghost" data-edit="' + b.id + '">Edytuj</button><button class="btn btn-ghost" data-del="' + b.id + '">Usun</button></td></tr>').join("") || '<tr><td colspan="5"><p class="hint" style="padding:16px">Brak bannerow.</p></td></tr>') +
    "</table></div>";
  document.getElementById("addBanner").onclick = () => bannerModal(null);
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => bannerModal(rows.find((r) => r.id === b.dataset.edit)));
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => {
    if (!confirm("Usunac baner?")) return;
    await sb.from("banners").delete().eq("id", b.dataset.del);
    toast("Usunięto", "ok"); renderBanners();
  });
}

async function bannerModal(b) {
  const isNew = !b;
  const html = f("title", "Tytul (opis alt)", "text", b ? b.title : "") +
    '<div class="field"><label>Obraz banera</label>' +
    '<div class="img-up"><img id="bPreview" src="' + esc(b ? b.image_url : "") + '" style="width:220px;height:74px;object-fit:cover;border-radius:6px;background:#EEF2F6">' +
    '<input type="file" id="bFile" accept="image/*"><button class="btn btn-outline" id="bUpload">Wgraj</button></div>' +
    '<input class="input" id="bUrl" style="margin-top:10px" placeholder="URL obrazu" value="' + esc(b ? b.image_url : "") + '"></div>' +
    f("link_url", "Link po kliknieciu", "text", b ? b.link_url : "") +
    f("position", "Kolejność", "number", b ? b.position : 0) +
    f("is_active", "Aktywny", "checkbox", b ? b.is_active : true, { text: "Baner widoczny" }) +
    '<p class="hint">Zalecany wymiar banera: <b>1200 x 380 px</b> (format 24:7,1). Działa również 1600 x 500 px.</p>';
  openModal(isNew ? "Nowy baner" : "Edytuj baner", html, async () => {
    const url = document.getElementById("bUrl").value.trim();
    if (!url) throw new Error("Obraz banera jest wymagany.");
    const payload = { title: gv("title"), image_url: url, link_url: gv("link_url") || null, position: num("position") || 0, is_active: !!gv("is_active") };
    if (b) await sb.from("banners").update(payload).eq("id", b.id);
    else {
      const { error } = await sb.from("banners").insert(payload);
      if (error) throw error;
    }
    toast("Zapisano", "ok"); renderBanners();
  });
  document.getElementById("bUpload").onclick = async () => {
    const file = document.getElementById("bFile").files[0];
    if (!file) { toast("Wybierz plik", "err"); return; }
    try {
      const u = await uploadImage(file);
      document.getElementById("bUrl").value = u;
      document.getElementById("bPreview").src = u;
      toast("Wgrano", "ok");
    } catch (e) { toast(e.message, "err"); }
  };
}

/* ---------- DOSTAWA ---------- */
async function renderShipping() {
  const { data } = await sb.from("shipping_methods").select("*").order("position");
  const rows = data || [];
  const body = document.getElementById("adminBody");
  const carriers = { inpost_kurier: "InPost Kurier", inpost_paczkomat: "InPost Paczkomaty", dpd_kurier: "DPD Kurier", dpd_pickup: "DPD PickUp" };
  body.innerHTML = '<div class="tabs-admin" style="justify-content:flex-end"><button class="btn btn-primary" id="addShip">Dodaj metode</button></div>' +
    '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Nazwa</th><th>Przewoznik</th><th>Cena</th><th>Wymaga kodu</th><th>Aktywna</th><th></th></tr>' +
    (rows.map((m) => "<tr><td><b>" + esc(m.name) + '</b><div class="mini">' + esc(m.description || "") + "</div></td>" +
      "<td>" + esc(carriers[m.carrier] || m.carrier) + "</td><td>" + money(m.price) + "</td>" +
      "<td>" + (m.requires_code ? esc(m.code_label || "tak") : "nie") + "</td>" +
      "<td>" + (m.is_active ? '<span class="tag tag-ok">tak</span>' : '<span class="tag tag-mute">nie</span>') + "</td>" +
      '<td class="row-actions"><button class="btn btn-ghost" data-edit="' + m.id + '">Edytuj</button></td></tr>').join("") || '<tr><td colspan="6"><p class="hint" style="padding:16px">Brak metod dostawy.</p></td></tr>') +
    "</table></div>";
  document.getElementById("addShip").onclick = () => shipModal(null);
  body.querySelectorAll("[data-edit]").forEach((b) => b.onclick = () => shipModal(rows.find((r) => r.id === b.dataset.edit)));
}

async function shipModal(m) {
  const isNew = !m;
  const carrierOpts = [
    { v: "inpost_kurier", t: "InPost Kurier" },
    { v: "inpost_paczkomat", t: "InPost Paczkomaty" },
    { v: "dpd_kurier", t: "DPD Kurier" },
    { v: "dpd_pickup", t: "DPD PickUp" }
  ];
  const html = f("name", "Nazwa metody", "text", m ? m.name : "") +
    f("carrier", "Przewoznik", "select", m ? m.carrier : "inpost_kurier", { options: carrierOpts }) +
    f("description", "Opis", "text", m ? m.description : "") +
    f("price", "Cena (PLN)", "number", m ? m.price : 0) +
    f("requires_code", "Wymaga kodu", "checkbox", m ? m.requires_code : false, { text: "Klient musi wpisac kod / punkt odbioru" }) +
    f("code_label", "Etykieta pola (np. Numer paczkomatu)", "text", m ? m.code_label : "") +
    f("code_hint", "Podpowiedz (np. Wpisz numer punktu, np. APA-12345)", "text", m ? m.code_hint : "") +
    f("position", "Kolejność", "number", m ? m.position : 0) +
    f("is_active", "Aktywna", "checkbox", m ? m.is_active : true, { text: "Dostepna w koszyku" });
  openModal(isNew ? "Nowa metoda dostawy" : "Edytuj metode", html, async () => {
    const name = String(gv("name") || "").trim();
    if (!name) throw new Error("Nazwa jest wymagana.");
    const payload = {
      name: name, carrier: gv("carrier"), description: gv("description"), price: num("price") || 0,
      requires_code: !!gv("requires_code"), code_label: gv("code_label") || null, code_hint: gv("code_hint") || null,
      position: num("position") || 0, is_active: !!gv("is_active")
    };
    if (m) await sb.from("shipping_methods").update(payload).eq("id", m.id);
    else {
      const { error } = await sb.from("shipping_methods").insert(payload);
      if (error) throw error;
    }
    toast("Zapisano", "ok"); renderShipping();
  });
}

/* ---------- OPINIE ---------- */
async function renderReviews() {
  const { data } = await sb.from("reviews").select("*").order("created_at", { ascending: false });
  const rows = data || [];
  const body = document.getElementById("adminBody");
  body.innerHTML = '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Produkt</th><th>Autor</th><th>Ocena</th><th>Treść</th><th>Status</th><th></th></tr>' +
    (rows.map((r) => "<tr><td class='mini'>" + esc((r.product_id || "").slice(0, 8)) + "</td><td>" + esc(r.author || "-") + "</td><td>" + r.rating + "/5</td>" +
      "<td><b>" + esc(r.title || "") + '</b><div class="mini">' + esc(r.body || "") + "</div></td>" +
      "<td>" + (r.status === "approved" ? '<span class="tag tag-ok">zatwierdzona</span>' : r.status === "rejected" ? '<span class="tag tag-rej">odrzucona</span>' : '<span class="tag tag-pending">oczekuje</span>') + "</td>" +
      '<td class="row-actions">' + (r.status !== "approved" ? '<button class="btn btn-primary" data-ok="' + r.id + '">Zatwierdz</button>' : "") +
      (r.status !== "rejected" ? '<button class="btn btn-ghost" data-no="' + r.id + '">Odrzuc</button>' : "") +
      '<button class="btn btn-ghost" data-del="' + r.id + '">Usun</button></td></tr>').join("") || '<tr><td colspan="6"><p class="hint" style="padding:16px">Brak opinii.</p></td></tr>') +
    "</table></div>";
  body.querySelectorAll("[data-ok]").forEach((b) => b.onclick = async () => { await sb.from("reviews").update({ status: "approved" }).eq("id", b.dataset.ok); toast("Zatwierdzono", "ok"); renderReviews(); });
  body.querySelectorAll("[data-no]").forEach((b) => b.onclick = async () => { await sb.from("reviews").update({ status: "rejected" }).eq("id", b.dataset.no); toast("Odrzucono"); renderReviews(); });
  body.querySelectorAll("[data-del]").forEach((b) => b.onclick = async () => { if (!confirm("Usunac opinie?")) return; await sb.from("reviews").delete().eq("id", b.dataset.del); renderReviews(); });
}

/* ---------- ZAMOWIENIA ---------- */
async function renderOrders() {
  const { data } = await sb.from("orders").select("*").order("created_at", { ascending: false });
  const rows = data || [];
  const body = document.getElementById("adminBody");
  const opts = ["awaiting_payment", "paid", "preparing", "shipped", "completed", "cancelled"].map((s) => '<option value="' + s + '"' + (s === "paid" ? " selected" : "") + ">" + s + "</option>").join("");
  body.innerHTML = '<div class="card-panel" style="padding:0"><table class="table"><tr><th>Numer</th><th>Data</th><th>Klient</th><th>Suma</th><th>Dostawa</th><th>Status</th><th></th></tr>' +
    (rows.map((o) => "<tr><td><b>" + esc(o.order_number) + '</b><div class="mini">' + esc(o.email) + "</div></td>" +
      "<td class='mini'>" + new Date(o.created_at).toLocaleString("pl-PL") + "</td>" +
      "<td class='mini'>" + esc((o.shipping_address || {}).name || "-") + "</td>" +
      "<td>" + money(o.total) + "</td><td class='mini'>" + esc((o.shipping_method_id || "").slice(0, 8)) + (o.shipping_code ? " / " + esc(o.shipping_code) : "") + "</td>" +
      "<td>" + statusTag(o.status) + "</td>" +
      '<td><select class="select-plain" data-status="' + o.id + '">' + opts.replace(" selected", "") + "</select></td></tr>").join("") || '<tr><td colspan="7"><p class="hint" style="padding:16px">Brak zamówień.</p></td></tr>') +
    "</table></div>";
  body.querySelectorAll("[data-status]").forEach((s) => s.onchange = async () => {
    await sb.from("orders").update({ status: s.value }).eq("id", s.dataset.status);
    toast("Status zamówienia zmieniony", "ok");
  });
}

/* ---------- USTAWIENIA ---------- */
async function renderSettings() {
  const { data } = await sb.from("settings").select("*");
  const map = {};
  (data || []).forEach((s) => { map[s.key] = s.value; });
  const c = map.company || {};
  const s = map.shop || {};
  const body = document.getElementById("adminBody");
  body.innerHTML =
    '<div class="grid2" style="align-items:start">' +
      '<div class="card-panel"><h3 style="font-size:19px;font-weight:800;margin-bottom:14px">Dane sprzedawcy</h3>' +
        f("c_name", "Nazwa sklepu", "text", c.name || "O3K4RR") +
        f("c_legal", "Nazwa firmy (do regulaminu)", "text", c.legal_name || "") +
        f("c_address", "Adres siedziby", "text", c.address || "") +
        f("c_nip", "NIP", "text", c.nip || "") +
        f("c_email", "E-mail kontaktowy", "email", c.email || "kontakt.o3k4rr@o3k4rr.int.pl") +
        f("c_phone", "Telefon", "text", c.phone || "") +
        '<button class="btn btn-primary btn-block" id="saveCompany">Zapisz dane</button></div>' +
      '<div class="card-panel"><h3 style="font-size:19px;font-weight:800;margin-bottom:14px">Ustawienia sklepu</h3>' +
        f("s_slogan", "Pasek gorny (tekst)", "text", s.slogan || "OD 7 LAT NA RYNKU") +
        f("s_about", "Opis w stopce", "textarea", c.about || "O3K4RR to marka ze sprzętem i akcesoriami, budowana od 7 lat.") +
        f("s_bw", "Szerokosc banera (px)", "number", s.banner_width || 1200) +
        f("s_bh", "Wysokość banera (px)", "number", s.banner_height || 380) +
        '<button class="btn btn-primary btn-block" id="saveShop">Zapisz ustawienia</button>' +
        '<p class="hint" style="margin-top:14px">Zmienne w stopce i pasku sa wczytywane automatycznie na stronie.</p></div>' +
    "</div>";
  document.getElementById("saveCompany").onclick = async () => {
    const payload = { name: gv("c_name"), legal_name: gv("c_legal"), address: gv("c_address"), nip: gv("c_nip"), email: gv("c_email"), phone: gv("c_phone"), about: gv("s_about") };
    const { error } = await sb.from("settings").upsert({ key: "company", value: payload, updated_at: new Date().toISOString() });
    toast(error ? error.message : "Zapisano dane sprzedawcy", error ? "err" : "ok");
  };
  document.getElementById("saveShop").onclick = async () => {
    const payload = { slogan: gv("s_slogan"), currency: "PLN", banner_width: num("s_bw") || 1200, banner_height: num("s_bh") || 380 };
    const { error } = await sb.from("settings").upsert({ key: "shop", value: payload, updated_at: new Date().toISOString() });
    toast(error ? error.message : "Zapisano ustawienia", error ? "err" : "ok");
  };
}

/* ---------- START ---------- */
const u = await getUser();
if (u) {
  const { data } = await sb.from("profiles").select("is_admin").eq("id", u.id).maybeSingle();
  if (data && data.is_admin) { me = u; await start(); }
}
