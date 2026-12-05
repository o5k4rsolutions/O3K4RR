import { esc, money } from "/assets/js/core.js";

const params = new URLSearchParams(location.search);
if (params.get("order")) document.getElementById("ordNum").value = params.get("order");
if (params.get("email")) document.getElementById("ordMail").value = params.get("email");

const map = { awaiting_payment: "Oczekuje na płatność", paid: "Opłacone", preparing: "Przygotowywane", shipped: "Wysłane", completed: "Zrealizowane", cancelled: "Anulowane" };
document.getElementById("checkBtn").onclick = async () => {
  const num = document.getElementById("ordNum").value.trim();
  const mail = document.getElementById("ordMail").value.trim();
  const box = document.getElementById("result");
  const msg = document.getElementById("msg");
  if (!num || !mail) { msg.innerHTML = '<div class="alert alert-error">Podaj numer zamówienia i e-mail.</div>'; return; }
  msg.innerHTML = "";
  box.innerHTML = '<div class="loader-box" style="padding:20px"><div class="spinner"></div></div>';
  try {
    const res = await fetch("/api/check-payment", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ order_number: num, email: mail }) });
    const j = await res.json();
    if (!res.ok) { box.innerHTML = '<div class="alert alert-error">' + esc(j.error || "Nie znaleziono zamówienia.") + "</div>"; return; }
    const o = j.order;
    const items = (o.items || []).map((i) => "<tr><td>" + esc(i.name) + "</td><td>" + i.qty + " x " + money(i.price) + "</td><td>" + money(i.price * i.qty) + "</td></tr>").join("");
    box.innerHTML = '<div class="card-panel fade-in" style="margin-top:18px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px"><h3 style="font-size:20px;font-weight:800">Zamówienie ' + esc(o.order_number) + '</h3><span class="tag tag-ok">' + (map[o.status] || o.status) + "</span></div>" +
      '<p class="hint" style="margin:6px 0 14px">Data: ' + new Date(o.created_at).toLocaleString("pl-PL") + "</p>" +
      '<table class="table"><tr><th>Produkt</th><th>Ilość</th><th>Suma</th></tr>' + items + "</table>" +
      '<div class="sum-row" style="margin-top:10px"><span>Dostawa</span><b>' + money(o.shipping_total) + "</b></div>" +
      (o.discount ? '<div class="sum-row"><span>Rabat</span><b>-' + money(o.discount) + "</b></div>" : "") +
      '<div class="sum-row total"><span>Razem</span><span>' + money(o.total) + "</span></div>" +
      "</div>";
  } catch (e) {
    box.innerHTML = '<div class="alert alert-error">Błąd połączenia z serwerem.</div>';
  }
};
if (params.get("order") && params.get("email")) document.getElementById("checkBtn").click();
