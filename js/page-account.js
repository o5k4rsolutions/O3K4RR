import { sb, getUser, money, esc, toast } from "/assets/js/core.js";

const user = await getUser();
const root = document.getElementById("accRoot");
if (!user) {
  root.innerHTML = '<div class="alert alert-info">Musisz być zalogowany. <a href="/logowanie.html?next=/konto.html" style="text-decoration:underline">Zaloguj się</a></div>';
} else {
  const { data: prof } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  const { data: orders } = await sb.from("orders").select("*").eq("user_id", user.id).order("created_at", { ascending: false });
  const p = prof || {};
  const statusMap = { awaiting_payment: "Oczekuje na płatność", paid: "Oplacone", preparing: "Przygotowywane", shipped: "Wyslane", completed: "Zrealizowane", cancelled: "Anulowane" };
  root.innerHTML =
    '<div class="grid2" style="align-items:start">' +
      '<div class="card-panel"><h3 style="font-size:20px;font-weight:800;margin-bottom:14px">Dane konta</h3>' +
      '<div id="accMsg" style="margin-bottom:12px"></div>' +
      '<div class="field"><label>Imię</label><input class="input" id="pFirst" value="' + esc(p.first_name || "") + '"></div>' +
      '<div class="field"><label>Nazwisko</label><input class="input" id="pLast" value="' + esc(p.last_name || "") + '"></div>' +
      '<div class="field"><label>Telefon</label><input class="input" id="pPhone" value="' + esc(p.phone || "") + '"></div>' +
      '<div class="field"><label>Adres</label><input class="input" id="pAddr" value="' + esc(p.address_line1 || "") + '"></div>' +
      '<div class="grid2"><div class="field"><label>Kod pocztowy</label><input class="input" id="pZip" value="' + esc(p.postal_code || "") + '"></div>' +
      '<div class="field"><label>Miejscowość</label><input class="input" id="pCity" value="' + esc(p.city || "") + '"></div></div>' +
      '<button class="btn btn-primary btn-block" id="saveProfile">Zapisz dane</button></div>' +
      '<div>' +
        '<div class="card-panel"><h3 style="font-size:20px;font-weight:800;margin-bottom:14px">Zmiana hasła</h3>' +
        '<div id="passMsg" style="margin-bottom:12px"></div>' +
        '<div class="field"><label>Nowe hasło</label><input class="input" type="password" id="np1"></div>' +
        '<div class="field"><label>Powtórz hasło</label><input class="input" type="password" id="np2"></div>' +
        '<button class="btn btn-dark btn-block" id="savePass">Zmień hasło</button></div>' +
        '<div class="card-panel" style="margin-top:18px"><h3 style="font-size:20px;font-weight:800;margin-bottom:8px">Moje zamówienia</h3>' +
        ((orders && orders.length) ? '<table class="table"><tr><th>Numer</th><th>Data</th><th>Suma</th><th>Status</th></tr>' + orders.map((o) => "<tr><td><b>" + esc(o.order_number) + '</b></td><td>' + new Date(o.created_at).toLocaleDateString("pl-PL") + "</td><td>" + money(o.total) + '</td><td><span class="tag tag-mute">' + (statusMap[o.status] || o.status) + "</span></td></tr>").join("") + "</table>"
          : '<p class="hint">Brak zamówień.</p>') +
        '</div></div>' +
    "</div>";

  document.getElementById("saveProfile").onclick = async () => {
    const { error } = await sb.from("profiles").update({
      first_name: document.getElementById("pFirst").value.trim(),
      last_name: document.getElementById("pLast").value.trim(),
      phone: document.getElementById("pPhone").value.trim(),
      address_line1: document.getElementById("pAddr").value.trim(),
      postal_code: document.getElementById("pZip").value.trim(),
      city: document.getElementById("pCity").value.trim(),
      updated_at: new Date().toISOString()
    }).eq("id", user.id);
    document.getElementById("accMsg").innerHTML = '<div class="alert ' + (error ? "alert-error" : "alert-ok") + '">' + (error ? error.message : "Zapisano zmiany.") + "</div>";
  };

  document.getElementById("savePass").onclick = async () => {
    const a = document.getElementById("np1").value, b = document.getElementById("np2").value;
    const box = document.getElementById("passMsg");
    if (a.length < 8) { box.innerHTML = '<div class="alert alert-error">Hasło min. 8 znaków.</div>'; return; }
    if (a !== b) { box.innerHTML = '<div class="alert alert-error">Hasła nie są takie same.</div>'; return; }
    const { error } = await sb.auth.updateUser({ password: a });
    box.innerHTML = '<div class="alert ' + (error ? "alert-error" : "alert-ok") + '">' + (error ? error.message : "Hasło zmienione.") + "</div>";
  };
}
