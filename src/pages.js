// Formularele de login, register si profil 
import { signIn, signUp, getCurrentUser, updateProfile, getFavorites, getMyProposals } from "./api.js";

function showError(form, message) {
  const p = form.querySelector(".form-error");
  p.textContent = message;
  p.hidden = !message;
}

export function setupPages() {
  const login = document.getElementById("loginForm");
  login.addEventListener("submit", async (e) => {
    e.preventDefault();
    try {
      await signIn(login.email.value, login.password.value);
      sessionStorage.setItem("crave.showRecommendation", "1"); // recomandarea zilei apare dupa login
      location.hash = "#/harta";
    } catch (err) {
      showError(login, err.message);
    }
  });

  const register = document.getElementById("registerForm");
  register.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (register.password.value !== register.confirm.value) {
      return showError(register, "Parolele nu coincid.");
    }
    await signUp(register.name.value, register.email.value, register.password.value);
    sessionStorage.setItem("crave.showRecommendation", "1");
    location.hash = "#/harta";
  });

  const profile = document.getElementById("profileForm");
  profile.addEventListener("submit", async (e) => {
    e.preventDefault();
    await updateProfile({
      name: profile.name.value,
      max_price_level: profile.max_price_level.value ? Number(profile.max_price_level.value) : null,
      radius_km: Number(profile.radius_km.value) || null
    });
    document.getElementById("profileSaved").hidden = false;
  });
}

const STATUS = { pending: "în așteptare", approved: "aprobată", rejected: "respinsă" };

export async function loadProfilePage() {
  const user = getCurrentUser();
  const form = document.getElementById("profileForm");
  form.name.value = user.name;
  form.max_price_level.value = user.max_price_level ?? "";
  form.radius_km.value = user.radius_km ?? "";
  document.getElementById("profileSaved").hidden = true;

  const favorites = await getFavorites();
  document.getElementById("favoritesList").innerHTML = favorites.length
    ? favorites.map((f) => `<li>${f.name}</li>`).join("")
    : `<li class="muted">Încă nu ai favorite.</li>`;

  const proposals = await getMyProposals();
  document.getElementById("proposalsList").innerHTML = proposals
    .map((p) => `<li>${p.name} – <span class="status status-${p.status}">${STATUS[p.status]}</span></li>`)
    .join("");
}