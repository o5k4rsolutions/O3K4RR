import { sb } from "/assets/js/core.js";
document.getElementById("contactForm").onsubmit = async (e) => {
  e.preventDefault();
  const btn = e.target.querySelector("button");
  btn.disabled = true; btn.textContent = "Wysyłanie...";
  const { error } = await sb.from("contact_messages").insert({
    name: document.getElementById("cname").value.trim(),
    email: document.getElementById("cemail").value.trim(),
    subject: document.getElementById("csubject").value.trim(),
    message: document.getElementById("cmessage").value.trim()
  });
  document.getElementById("msg").innerHTML = '<div class="alert ' + (error ? "alert-error" : "alert-ok") + '">' + (error ? error.message : "Wiadomość wysłana. Odpowiemy najszybciej jak to możliwe.") + "</div>";
  if (!error) e.target.reset();
  btn.disabled = false; btn.textContent = "Wyślij wiadomość";
};
