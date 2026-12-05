import { sb, toast, getUser } from "/assets/js/core.js";

const next = new URLSearchParams(location.search).get("next") || "/";
const title = document.getElementById("authTitle");
const sub = document.getElementById("authSub");
const submit = document.getElementById("authSubmit");
const switchLink = document.getElementById("switchMode");
const forgot = document.getElementById("forgot");
const passField = document.getElementById("passField");
const pass2Field = document.getElementById("pass2Field");
const nameField = document.getElementById("nameField");
const msgBox = document.getElementById("authMsg");
let mode = "login";

const u = await getUser();
if (u) { location.href = next; }

function setMode(m) {
  mode = m;
  if (m === "login") {
    title.textContent = "Logowanie"; sub.textContent = "Zaloguj sie, aby składać zamówienia.";
    passField.style.display = "block"; pass2Field.style.display = "none"; nameField.style.display = "none";
    submit.textContent = "Zaloguj sie"; switchLink.textContent = "Rejestracja";
  } else {
    title.textContent = "Rejestracja"; sub.textContent = "Zaloz konto - zajmuje chwile.";
    passField.style.display = "block"; pass2Field.style.display = "block"; nameField.style.display = "block";
    submit.textContent = "Zaloz konto"; switchLink.textContent = "Mam juz konto - zaloguj";
  }
  msgBox.innerHTML = "";
}
switchLink.onclick = (e) => { e.preventDefault(); setMode(mode === "login" ? "register" : "login"); };
forgot.onclick = (e) => {
  e.preventDefault();
  document.getElementById("authForm").style.display = "none";
  document.getElementById("resetForm").style.display = "block";
  msgBox.innerHTML = "";
};
document.getElementById("backToLogin").onclick = (e) => {
  e.preventDefault();
  document.getElementById("authForm").style.display = "block";
  document.getElementById("resetForm").style.display = "none";
};

submit.onclick = async () => {
  const email = document.getElementById("email").value.trim();
  const pass = document.getElementById("pass").value;
  const fname = document.getElementById("fname").value.trim();
  msgBox.innerHTML = '<div class="loader-box" style="padding:10px"><div class="spinner sm"></div></div>';
  try {
    if (mode === "login") {
      const { error } = await sb.auth.signInWithPassword({ email: email, password: pass });
      if (error) throw error;
      toast("Zalogowano", "ok");
      location.href = next;
    } else {
      if (pass.length < 8) { msgBox.innerHTML = '<div class="alert alert-error">Haslo musi miec min. 8 znakow.</div>'; return; }
      if (pass !== document.getElementById("pass2").value) { msgBox.innerHTML = '<div class="alert alert-error">Hasla nie sa takie same.</div>'; return; }
      const { data, error } = await sb.auth.signUp({ email: email, password: pass, options: { data: { first_name: fname } } });
      if (error) throw error;
      if (data.session) { toast("Konto utworzone", "ok"); location.href = next; }
      else { msgBox.innerHTML = '<div class="alert alert-ok">Konto utworzone. Sprawdź e-mail i potwierdź adres, a następnie sie zaloguj.</div>'; setMode("login"); }
    }
  } catch (e) {
    const map = {
      "Invalid login credentials": "Nieprawidlowy e-mail lub haslo.",
      "User already registered": "Konto z tym adresem juz istnieje.",
      "Email not confirmed": "Adres e-mail nie jest potwierdzony."
    };
    msgBox.innerHTML = '<div class="alert alert-error">' + (map[e.message] || e.message || "Blad logowania") + "</div>";
  }
};

document.getElementById("resetBtn").onclick = async () => {
  const email = document.getElementById("resetEmail").value.trim();
  const { error } = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + "/logowanie.html" });
  const box = document.getElementById("authMsg");
  box.innerHTML = '<div class="alert ' + (error ? "alert-error" : "alert-ok") + '">' + (error ? error.message : "Jesli konto istnieje, wyslaliśmy link resetujacy.") + "</div>";
};
