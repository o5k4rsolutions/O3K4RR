import { sb, esc } from "/assets/js/core.js";
const { data } = await sb.from("settings").select("*").eq("key", "company").maybeSingle();
const c = (data && data.value) || {};
const txt = [c.legal_name || c.name, c.address, c.nip ? "NIP: " + c.nip : "", c.email].filter(Boolean).join(", ");
const box = document.getElementById("companyBox");
if (box) box.innerHTML = "<p><b>" + esc(c.name || "O3K4RR") + "</b></p><p>" + esc(txt) + "</p>";
const alert = document.getElementById("legalCompany");
if (alert) { alert.className = "alert alert-info"; alert.textContent = "Sprzedawca: " + (txt || "O3K4RR") + ". Kontakt: " + (c.email || "kontakt.o3k4rr@o3k4rr.int.pl"); }
