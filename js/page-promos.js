import { sb, money, esc, loader } from "/assets/js/core.js";

const root = document.getElementById("promoRoot");
loader(root, "Ładowanie promocji...");
const { data } = await sb.from("promotions").select("*").eq("is_active", true).order("created_at", { ascending: false });
const now = new Date().toISOString();
const list = (data || []).filter((p) => (!p.starts_at || p.starts_at <= now) && (!p.ends_at || p.ends_at >= now));

function desc(p) {
  if (p.type === "percent") return "Rabat " + p.percent + "%";
  if (p.type === "fixed") return "Rabat " + money(p.amount);
  if (p.type === "spend_get") return money(p.threshold) + " zaplata - rabat " + money(p.amount);
  if (p.type === "bogo") return (p.get_qty || 1) + " gratis przy zakupie " + (p.buy_qty || 2);
  return "";
}
root.innerHTML = list.length ? '<div class="grid2">' + list.map((p) =>
  '<div class="card-panel fade-in" style="border-left:5px solid var(--teal)"><h3 style="font-size:20px;font-weight:800;margin-bottom:6px">' + esc(p.name) + "</h3>" +
  '<div class="tag tag-pending" style="margin-bottom:10px">' + desc(p) + "</div>" +
  (p.description ? "<p>" + esc(p.description) + "</p>" : "") +
  (p.ends_at ? '<p class="hint" style="margin-top:10px">Ważne do ' + new Date(p.ends_at).toLocaleDateString("pl-PL") + "</p>" : "") +
  "</div>").join("") + "</div>" : '<div class="alert alert-info">Brak aktywnych promocji. Zapisz sie do newslettera, aby nie przegapić nowych ofert.</div>';
