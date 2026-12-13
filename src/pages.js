// Formularele de login, register si profil
import { signIn, signUp, getCurrentUser, updateProfile, getFavorites, getMyProposals } from "./api.js";
import { safeSession } from "./safeStorage.js";

const escapeHtml = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

function showError(form, message) {
  const p = form.querySelector(".form-error");
  p.textContent = message ?? "";
  p.hidden = !message;
}

// dezactiveaza butonul cat timp se asteapta raspunsul de la server
async function withBusyButton(form, action) {
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    await action();
  } finally {
    button.disabled = false;
  }
}

export function setupPages() {
  const login = document.getElementById("loginForm");
  login.addEventListener("submit", (e) => {
    e.preventDefault();
    showError(login, "");
    withBusyButton(login, async () => {
      try {
        await signIn(login.email.value, login.password.value);
        login.reset();
        safeSession.set("crave.showRecommendation", "1"); // recomandarea zilei apare dupa login
        location.hash = "#/harta";
      } catch (err) {
        showError(login, err.message);
      }
    });
  });

  const register = document.getElementById("registerForm");
  register.addEventListener("submit", (e) => {
    e.preventDefault();
    showError(register, "");
    if (register.password.value !== register.confirm.value) {
      return showError(register, "Parolele nu coincid.");
    }
    withBusyButton(register, async () => {
      try {
        const user = await signUp(register.name.value, register.email.value, register.password.value);
        register.reset();
        if (!user) {
          // Supabase cere confirmarea emailului inainte de primul login
          alert("Contul a fost creat. Confirmă adresa de email, apoi autentifică-te.");
          location.hash = "#/login";
          return;
        }
        safeSession.set("crave.showRecommendation", "1");
        location.hash = "#/harta";
      } catch (err) {
        showError(register, err.message);
      }
    });
  });

  const profile = document.getElementById("profileForm");
  profile.addEventListener("submit", (e) => {
    e.preventDefault();
    const saved = document.getElementById("profileSaved");
    saved.hidden = true;
    withBusyButton(profile, async () => {
      try {
        await updateProfile({
          name: profile.name.value,
          max_price_level: profile.max_price_level.value ? Number(profile.max_price_level.value) : null,
          radius_km: profile.radius_km.value ? Number(profile.radius_km.value) : null
        });
        saved.textContent = "Salvat";
        saved.classList.remove("form-error");
      } catch (err) {
        saved.textContent = err.message;
        saved.classList.add("form-error");
      }
      saved.hidden = false;
    });
  });
}

const STATUS = { pending: "în așteptare", approved: "aprobată", rejected: "respinsă" };

export async function loadProfilePage() {
  const user = getCurrentUser();
  if (!user) return;
  const form = document.getElementById("profileForm");
  form.name.value = user.name;
  form.max_price_level.value = user.max_price_level ?? "";
  form.radius_km.value = user.radius_km ?? "";
  document.getElementById("profileSaved").hidden = true;

  const favoritesList = document.getElementById("favoritesList");
  const proposalsList = document.getElementById("proposalsList");
  favoritesList.innerHTML = proposalsList.innerHTML = `<li class="muted">Se încarcă…</li>`;

  try {
    const favorites = await getFavorites();
    favoritesList.innerHTML = favorites.length
      ? favorites
          .map((f) => `<li>${escapeHtml(f.name)}${f.review_count > 0 ? ` <span class="muted">★ ${f.avg_rating}</span>` : ""}</li>`)
          .join("")
      : `<li class="muted">Încă nu ai favorite.</li>`;
  } catch (err) {
    favoritesList.innerHTML = `<li class="form-error">${escapeHtml(err.message)}</li>`;
  }

  try {
    const proposals = await getMyProposals();
    proposalsList.innerHTML = proposals.length
      ? proposals
          .map((p) => `<li>${escapeHtml(p.name)} – <span class="status status-${p.status}">${STATUS[p.status]}</span></li>`)
          .join("")
      : `<li class="muted">Nu ai trimis încă propuneri.</li>`;
  } catch (err) {
    proposalsList.innerHTML = `<li class="form-error">${escapeHtml(err.message)}</li>`;
  }
}
