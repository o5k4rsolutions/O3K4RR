import { sb, getUser, getCart, setCart, money, esc, toast, authHeader, cartCount, STRIPE_PK } from "/assets/js/core.js";

const itemsBox = document.getElementById("cartItems");
const formsBox = document.getElementById("cartForms");
const summary = document.getElementById("summary");
const user = await getUser();
let methods = [];
let chosen = null;

function renderItems() {
  const cart = getCart();
  document.getElementById("cartInfo").textContent = cart.length ? cart.length + " pozycji" : "";
  if (!cart.length) {
    itemsBox.innerHTML = '<div class="alert alert-info">Koszyk jest pusty. <a href="/kategoria.html?k=wszystko" style="text-decoration:underline">Przejdź do produktów</a></div>';
    summary.innerHTML = "";
    summary.style.display = "none";
    formsBox.innerHTML = "";
    return;
  }
  summary.style.display = "block";
  itemsBox.innerHTML = cart.map((c, i) =>
    '<div class="cart-item">' +
      '<div>' + (c.image ? '<img src="' + esc(c.image) + '" alt="">' : '<div style="width:96px;height:96px;background:#E9EDF1;border-radius:8px"></div>') + "</div>" +
      "<div><b>" + esc(c.name) + "</b>" + (c.on_order ? '<div class="hint">Produkt na zamówienie</div>' : "") +
      (c.requirements ? '<div class="hint">Dane: ' + esc(c.requirements) + "</div>" : "") +
      '<div style="margin-top:6px"><span class="price" style="font-size:18px">' + money(c.price) + "</span></div></div>" +
      '<div style="text-align:right"><div class="qty" style="margin-bottom:8px"><button data-dec="' + i + '">-</button><input value="' + c.qty + '" data-qty="' + i + '" inputmode="numeric"><button data-inc="' + i + '">+</button></div>' +
      '<button class="btn btn-ghost" data-del="' + i + '" style="padding:6px 14px">Usuń</button></div>' +
    "</div>").join("");
  itemsBox.querySelectorAll("[data-inc]").forEach((b) => b.onclick = () => { const c = getCart(); c[+b.dataset.inc].qty = Math.min(99, c[+b.dataset.inc].qty + 1); setCart(c); renderItems(); });
  itemsBox.querySelectorAll("[data-dec]").forEach((b) => b.onclick = () => { const c = getCart(); c[+b.dataset.dec].qty = Math.max(1, c[+b.dataset.dec].qty - 1); setCart(c); renderItems(); });
  itemsBox.querySelectorAll("[data-del]").forEach((b) => b.onclick = () => { const c = getCart(); c.splice(+b.dataset.del, 1); setCart(c); renderItems(); });
  itemsBox.querySelectorAll("[data-qty]").forEach((inp) => inp.onchange = () => { const c = getCart(); c[+inp.dataset.qty].qty = Math.max(1, Math.min(99, Number(inp.value) || 1)); setCart(c); renderItems(); });
}

async function loadMethods() {
  const { data } = await sb.from("shipping_methods").select("*").eq("is_active", true).order("position");
  methods = data || [];
  chosen = methods[0] || null;
}

function renderForms() {
  const cart = getCart();
  if (!cart.length) return;
  formsBox.innerHTML =
    '<div class="card-panel" style="margin-top:22px"><h3 style="font-size:20px;font-weight:800;margin-bottom:14px">Dane dostawy</h3>' +
    '<div class="grid2">' +
    '<div class="field"><label>Imię i nazwisko</label><input class="input" id="afName" required></div>' +
    '<div class="field"><label>Telefon</label><input class="input" id="afPhone"></div>' +
    '<div class="field"><label>Adres</label><input class="input" id="afAddr"></div>' +
    '<div class="field"><label>Kod pocztowy</label><input class="input" id="afZip"></div>' +
    '<div class="field"><label>Miejscowość</label><input class="input" id="afCity"></div>' +
    '<div class="field"><label>Kraj</label><input class="input" id="afCountry" value="Polska"></div>' +
    "</div></div>" +
    '<div class="card-panel" style="margin-top:18px"><h3 style="font-size:20px;font-weight:800;margin-bottom:14px">Metoda dostawy</h3>' +
    methods.map((m, i) => '<label class="pay-method"><input type="radio" name="ship" value="' + m.id + '"' + (i === 0 ? " checked" : "") + '><span style="flex:1"><b>' + esc(m.name) + '</b><div class="hint">' + esc(m.description || "") + "</div></span><b>" + money(m.price) + "</b></label>").join("") +
    '<div id="shipCodeWrap" style="display:none;margin-top:10px"><div class="field"><label id="shipCodeLabel">Numer punktu</label><input class="input" id="shipCode" placeholder="np. APA-12345"></div></div>' +
    "</div>" +
    '<div class="card-panel" style="margin-top:18px"><h3 style="font-size:20px;font-weight:800;margin-bottom:14px">Kod rabatowy</h3>' +
    '<div style="display:flex;gap:10px"><input class="input" id="couponCode" placeholder="Wpisz kod rabatowy"><button class="btn btn-outline" id="couponBtn">Zastosuj</button></div>' +
    '<div id="couponMsg" style="margin-top:10px"></div></div>';

  const shipRadios = formsBox.querySelectorAll('input[name="ship"]');
  const sync = () => {
    const id = formsBox.querySelector('input[name="ship"]:checked').value;
    const m = methods.find((x) => x.id === id);
    chosen = m;
    const wrap = document.getElementById("shipCodeWrap");
    wrap.style.display = m && m.requires_code ? "block" : "none";
    if (m && m.code_label) document.getElementById("shipCodeLabel").textContent = m.code_label;
    renderSummary();
  };
  shipRadios.forEach((r) => r.addEventListener("change", sync));
  sync();

  document.getElementById("couponBtn").onclick = async () => {
    const code = document.getElementById("couponCode").value.trim().toUpperCase();
    const msg = document.getElementById("couponMsg");
    if (!code) { msg.innerHTML = '<div class="alert alert-info">Wpisz kod.</div>'; return; }
    msg.innerHTML = '<div class="loader-box" style="padding:14px"><div class="spinner sm"></div></div>';
    try {
      const r = await fetch("/api/check-coupon", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify({ code: code, cart: getCart() }) });
      const j = await r.json();
      if (!r.ok) { msg.innerHTML = '<div class="alert alert-error">' + esc(j.error || "Kod nieprawidlowy") + "</div>"; window.__discount = 0; window.__coupon = ""; renderSummary(); return; }
      window.__discount = Number(j.discount);
      window.__coupon = code;
      msg.innerHTML = '<div class="alert alert-ok">Kod zastosowany. Rabat: ' + money(j.discount) + "</div>";
      renderSummary();
    } catch (e) {
      msg.innerHTML = '<div class="alert alert-error">Blad komunikacji z serwerem.</div>';
    }
  };
}

function renderSummary() {
  const cart = getCart();
  if (!cart.length) return;
  const subtotal = cart.reduce((a, x) => a + Number(x.price) * x.qty, 0);
  const ship = chosen ? Number(chosen.price) : 0;
  const discount = Number(window.__discount || 0);
  const total = Math.max(0, subtotal - discount) + ship;
  summary.innerHTML =
    "<h3 style='font-size:20px;font-weight:800;margin-bottom:14px'>Podsumowanie</h3>" +
    '<div class="sum-row"><span>Produkty</span><b>' + money(subtotal) + "</b></div>" +
    (discount ? '<div class="sum-row"><span>Rabat (' + esc(window.__coupon || "") + ")</span><b style='color:var(--red)'>-" + money(discount) + "</b></div>" : "") +
    '<div class="sum-row"><span>Dostawa</span><b>' + money(ship) + "</b></div>" +
    '<div class="sum-row total"><span>Do zapłaty</span><span>' + money(total) + "</span></div>" +
    '<button class="btn btn-primary btn-block btn-lg" id="checkoutBtn" style="margin-top:16px">Zamów i zapłać</button>' +
    '<p class="hint" style="margin-top:12px">Zamówienie wymaga zalogowania. Płatność obsługuje Stripe.</p>';
  document.getElementById("checkoutBtn").onclick = startCheckout;
}

async function startCheckout() {
  if (!user) { location.href = "/logowanie.html?next=" + encodeURIComponent("/koszyk.html"); return; }
  const cart = getCart();
  if (!cart.length) return;
  const btn = document.getElementById("checkoutBtn");
  btn.disabled = true;
  btn.textContent = "Przygotowywanie...";
  try {
    const body = {
      items: cart.map((c) => ({ product_id: c.product_id, variant_id: c.variant_id, qty: c.qty, requirements: c.requirements || "" })),
      coupon_code: window.__coupon || "",
      shipping_method_id: chosen ? chosen.id : null,
      shipping_code: (document.getElementById("shipCode") || {}).value || "",
      shipping_address: {
        name: document.getElementById("afName").value.trim(),
        phone: document.getElementById("afPhone").value.trim(),
        address_line1: document.getElementById("afAddr").value.trim(),
        postal_code: document.getElementById("afZip").value.trim(),
        city: document.getElementById("afCity").value.trim(),
        country: document.getElementById("afCountry").value.trim()
      }
    };
    if (!body.shipping_address.name || !body.shipping_address.address_line1 || !body.shipping_address.postal_code || !body.shipping_address.city) {
      toast("Uzupelnij dane dostawy", "err");
      btn.disabled = false; btn.textContent = "Zamów i zapłać";
      return;
    }
    const res = await fetch("/api/create-payment-intent", { method: "POST", headers: { "Content-Type": "application/json", ...(await authHeader()) }, body: JSON.stringify(body) });
    const j = await res.json();
    if (!res.ok) { toast(j.error || "Blad tworzenia płatności", "err"); btn.disabled = false; btn.textContent = "Zamów i zapłać"; return; }
    window.__orderNumber = j.order_number;
    openStripe(j.client_secret, j.order_number);
  } catch (e) {
    toast("Blad polaczenia z serwerem", "err");
  }
  btn.disabled = false; btn.textContent = "Zamów i zapłać";
}

function loadStripeJs() {
  return new Promise((res, rej) => {
    if (window.Stripe) return res(window.Stripe);
    const s = document.createElement("script");
    s.src = "https://js.stripe.com/v3/";
    s.onload = () => res(window.Stripe);
    s.onerror = rej;
    document.head.appendChild(s);
  });
}

async function openStripe(clientSecret, orderNumber) {
  const Stripe = await loadStripeJs();
  const stripe = Stripe(STRIPE_PK);
  const elements = stripe.elements({
    clientSecret: clientSecret,
    appearance: {
      theme: "stripe",
      variables: {
        colorPrimary: "#018D9B",
        colorBackground: "#FFFFFF",
        colorText: "#0B1F33",
        colorDanger: "#E0152B",
        fontFamily: "Inter, system-ui, -apple-system, sans-serif",
        borderRadius: "8px",
        spacingUnit: "4px"
      },
      rules: {
        ".Input": { border: "1px solid #E3E8EE", boxShadow: "none" },
        ".Input:focus": { border: "1px solid #018D9B", boxShadow: "0 0 0 3px rgba(1,141,155,.12)" },
        ".Label": { color: "#0B1F33", fontWeight: "600" }
      }
    }
  });
  const paymentElement = elements.create("payment", {
    layout: { type: "accordion", defaultCollapsed: false, radios: true, spacedAccordionItems: false },
    fields: { billingDetails: "never" },
    defaultValues: { billingDetails: { email: user.email } }
  });
  const box = document.getElementById("stripeBox");
  const pe = document.getElementById("paymentElement");
  pe.innerHTML = "";
  paymentElement.mount(pe);
  box.classList.add("open");
  const errBox = document.getElementById("stripeError");
  errBox.style.display = "none";
  const payBtn = document.getElementById("payBtn");
  payBtn.disabled = false;
  payBtn.onclick = async () => {
    payBtn.disabled = true; payBtn.textContent = "Przetwarzanie...";
    const { error } = await stripe.confirmPayment({
      elements: elements,
      confirmParams: { return_url: location.origin + "/status-zamowienia.html?order=" + encodeURIComponent(orderNumber) + "&email=" + encodeURIComponent(user.email) }
    });
    if (error) {
      errBox.textContent = error.message || "Blad płatności";
      errBox.style.display = "block";
      payBtn.disabled = false; payBtn.textContent = "Zapłać";
    }
  };
}

document.getElementById("closeStripe").onclick = () => document.getElementById("stripeBox").classList.remove("open");

await loadMethods();
renderItems();
renderForms();
renderSummary();
