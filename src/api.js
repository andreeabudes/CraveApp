// cand terminam backendul aici trb modificat continutul functiilor cu apeluri supabase => TEODORA

const wait = (ms = 300) => new Promise((r) => setTimeout(r, ms));
const read = (key, fallback) => JSON.parse(localStorage.getItem(key) ?? "null") ?? fallback;
const save = (key, value) => localStorage.setItem(key, JSON.stringify(value));

// autentificare: utilizatorul are aceleasi campuri ca tabela profiles
export function getCurrentUser() {
  return read("crave.user", null);
}

export async function signIn(email, password) {
  await wait();
  if (password.length < 6) throw new Error("Email sau parolă greșite.");
  const role = email.startsWith("admin") ? "admin" : "user"; // doar pentru test
  const user = { id: "test", email, name: email.split("@")[0], role, max_price_level: null, radius_km: 2 };
  save("crave.user", user);
  return user;
}

export async function signUp(name, email, password) {
  await wait();
  const user = { id: "test", email, name, role: "user", max_price_level: null, radius_km: 2 };
  save("crave.user", user);
  return user;
}

export async function signOut() {
  localStorage.removeItem("crave.user");
}

// Profil (tabela profiles) 
export async function updateProfile(changes) {
  await wait();
  const user = { ...getCurrentUser(), ...changes };
  save("crave.user", user);
  return user;
}

// Recenzii (tabela reviews)
export async function getReviews(restaurantId) {
  await wait();
  return [
    { user: "Maria", rating: 5, comment: "Foarte bun!", date: "2026-12-01" },
    { user: "Andrei", rating: 4, comment: "Ok, dar aglomerat.", date: "2026-12-05" }
  ];
}

// Favorite (tabela favorites) 
export async function getFavorites() {
  return read("crave.favorites", []);
}

export async function addFavorite(restaurant) {
  const favorites = read("crave.favorites", []);
  if (!favorites.some((f) => f.id === restaurant.id)) favorites.push(restaurant);
  save("crave.favorites", favorites);
}

export async function removeFavorite(restaurantId) {
  save("crave.favorites", read("crave.favorites", []).filter((f) => f.id !== restaurantId));
}

export async function isFavorite(restaurantId) {
  return read("crave.favorites", []).some((f) => f.id === restaurantId);
}

// recomandarea zilei
export async function getRecommendationOfTheDay() {
  await wait();
  const names = ["City Grill Primăverii", "Restaurant Pescăruș", "Matheos Restaurant", "2Nice Caffe", "4 Brothers"];
  return { name: names[new Date().getDate() % names.length] };
}

//  Propuneri (tabela proposals) 
export async function getMyProposals() {
  return [
    { name: "Bistro Exemplu", status: "pending" },
    { name: "Pizzeria Test", status: "approved" }
  ];
}