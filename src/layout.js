// navigarea intre pagini (#/harta, #/login, #/register, #/profil) si meniul utilizatorului
import { getCurrentUser, signOut } from "./api.js";

const PAGES = ["harta", "login", "register", "profil"];
const PUBLIC_PAGES = ["login", "register"];

function renderUserMenu(user) {
  const menu = document.getElementById("userMenu");
  if (!user) {
    menu.innerHTML = `<a href="#/login">Autentificare</a> <a href="#/register" class="btn">Cont nou</a>`;
    return;
  }
  menu.innerHTML = `
    <a href="#/harta" data-page="harta">Hartă</a>
    <a href="#/profil" data-page="profil">${user.name}${user.role === "admin" ? " (admin)" : ""}</a>
    <button class="btn" id="logoutBtn">Delogare</button>`;
  document.getElementById("logoutBtn").onclick = async () => {
    await signOut();
    location.hash = "#/login";
  };
}

export function setupLayout(onPageShown) {
  document.getElementById("filtersToggle").onclick = () => {
    document.getElementById("sidebar").classList.toggle("open");
  };
  document.getElementById("listToggle").onclick = () => {
    document.getElementById("listPanel").classList.toggle("open");
  };

  function showPage() {
    const user = getCurrentUser();
    let name = location.hash.replace("#/", "") || "harta";
    if (!PAGES.includes(name)) name = "harta";

    if (!user && !PUBLIC_PAGES.includes(name)) return (location.hash = "#/login");
    if (user && PUBLIC_PAGES.includes(name)) return (location.hash = "#/harta");

    PAGES.forEach((p) => (document.getElementById(`page-${p}`).hidden = p !== name));
    document.getElementById("searchBox").hidden = name !== "harta";
    document.getElementById("filtersToggle").hidden = name !== "harta";
    document.getElementById("listToggle").hidden = name !== "harta";
    document.querySelector(".brand").hidden = PUBLIC_PAGES.includes(name); 

    renderUserMenu(user);
    document.querySelectorAll("[data-page]").forEach((a) => a.classList.toggle("active", a.dataset.page === name));
    onPageShown?.(name);
  }

  window.addEventListener("hashchange", showPage);
  showPage();
}