// Backend-ul aplicatiei: autentificare, roluri, profil, recenzii, favorite, propuneri.
// Toate apelurile merg la Supabase; Functiile arunca Error
import { supabase } from "./supabaseClient.js";

export const ROLES = Object.freeze({ USER: "user", ADMIN: "admin" });

// Utilizatorul curent: { id, email, name, role, is_active, max_price_level, radius_km }
let currentUser = null;

// Erori
const AUTH_MESSAGES = {
  "Invalid login credentials": "Email sau parolă greșite.",
  "Email not confirmed": "Contul nu este confirmat. Verifică emailul primit.",
  "User already registered": "Există deja un cont cu acest email."
};

function myError(error, fallback = "A apărut o eroare. Încearcă din nou.") {
  const msg = error?.message ?? "";
  if (AUTH_MESSAGES[msg])
    return new Error(AUTH_MESSAGES[msg]);
  if (msg.includes("Password should be at least"))
    return new Error("Parola trebuie să aibă cel puțin 6 caractere.");
  if (error?.code === "42501" || msg.includes("row-level security"))
    return new Error("Nu ai dreptul să faci această operație.");
  if (msg.includes("Failed to fetch"))
    return new Error("Nu mă pot conecta la server. Verifică internetul.");
  console.error(error);
  return new Error(fallback);
}

// Anunta restul aplicatiei ca s-a schimbat contul (main.js reseteaza harta)
function announceSessionChange() {
  if (typeof document !== "undefined") 
    document.dispatchEvent(new CustomEvent("crave-session-changed"));
}

function requireUser() {
  if (!currentUser) 
    throw new Error("Trebuie să fii autentificat.");
  return currentUser;
}

// Autentificare si roluri
async function loadProfile(authUser) {
  const { data, error } = await supabase
    .from("profiles")
    .select("id, name, role, is_active, max_price_level, radius_km")
    .eq("id", authUser.id)
    .single();
  if (error) throw myError(error, "Nu am putut încărca profilul.");
  currentUser = {
    ...data,
    email: authUser.email,
    radius_km: data.radius_km != null ? Number(data.radius_km) : null
  };
  return currentUser;
}

//Se apeleaza o singura data la pornirea aplicatiei (main.js), inainte de afisarea paginilor
export async function initAuth() {
  const { data } = await supabase.auth.getSession();
  const authUser = data.session?.user;

  if (authUser) {
    try {
      const user = await loadProfile(authUser);
      if (!user.is_active) 
        await signOut();
    } catch (err) {
      console.error(err);
      await signOut();
    }
  }

  // Sesiunea a expirat sau utilizatorul s-a delogat din alt tab -> inapoi la login
  supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      currentUser = null;
      favoriteIds = null;
      if (!["#/login", "#/register"].includes(location.hash)) 
        location.hash = "#/login";
    }
  });

  return currentUser;
}

// Utilizatorul autentificat sau null (sincron)
export function getCurrentUser() {
  return currentUser;
}

export function isAdmin() {
  return currentUser?.role === ROLES.ADMIN;
}

// Logare spre cont deja existent
export async function signIn(email, password) {
  email = (email ?? "").trim().toLowerCase();
  if (!email || !password) 
    throw new Error("Completează emailul și parola.");

  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) 
    throw myError(error, "Nu te-am putut autentifica.");

  const user = await loadProfile(data.user);
  if (!user.is_active) {
    await signOut();
    throw new Error("Contul tău a fost dezactivat.");
  }
  favoriteIds = null;
  announceSessionChange();
  return user;
}

/** Creeaza un cont nou cu rolul "user";
    Intoarce utilizatorul autentificat sau null daca Supabase cere confirmarea emailului.*/
export async function signUp(name, email, password) {
  name = (name ?? "").trim();
  email = (email ?? "").trim().toLowerCase();
  if (!name) 
    throw new Error("Completează numele.");
  if (!email) 
    throw new Error("Completează emailul.");
  if (!password || password.length < 6) 
    throw new Error("Parola trebuie să aibă cel puțin 6 caractere.");

  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name } }
  });
  if (error) 
    throw myError(error, "Nu am putut crea contul.");

  // Daca "Confirm email" este activ in Supabase, nu exista sesiune pana la confirmare.
  if (!data.session) 
    return null;

  favoriteIds = null;
  const user = await loadProfile(data.user);
  announceSessionChange();
  return user;
}

// Delogare
export async function signOut() {
  currentUser = null;
  favoriteIds = null;
  const { error } = await supabase.auth.signOut();
  if (error) 
    console.error(error);

  announceSessionChange();
}

// Profil si preferinte (tabela profiles)
// Utilizatorul poate modifica doar name, max_price_level si radius_km.
export const DEFAULT_PREFERENCES = Object.freeze({ max_price_level: null, radius_km: 2 });

export async function updateProfile(changes) {
  const user = requireUser();
  const update = {};

  if ("name" in changes) {
    const name = (changes.name ?? "").trim();
    if (!name) 
      throw new Error("Numele nu poate fi gol.");
    if (name.length > 50) 
      throw new Error("Numele poate avea cel mult 50 de caractere.");
    update.name = name;
  }
  if ("max_price_level" in changes) {
    const level = changes.max_price_level;
    if (level !== null && ![1, 2, 3].includes(Number(level)))
      throw new Error("Nivelul de preț trebuie să fie 1, 2 sau 3.");

    update.max_price_level = level === null ? null : Number(level);
  }
  if ("radius_km" in changes) {
    const radius = changes.radius_km;
    if (radius !== null && !(Number(radius) > 0 && Number(radius) <= 50))
      throw new Error("Raza trebuie să fie între 0 și 50 km.");

    update.radius_km = radius === null ? null : Number(radius);
  }

  const { error } = await supabase.from("profiles").update(update).eq("id", user.id);
  if (error) 
    throw myError(error, "Nu am putut salva profilul.");

  return loadProfile({ id: user.id, email: user.email });
}

// Recenzii (tabela reviews)
// Recenziile publice ale unui restaurant
export async function getReviews(restaurantId) {
  const { data, error } = await supabase
    .from("reviews")
    .select("id, user_id, rating, comment, created_at, author:profiles(name)")
    .eq("restaurant_id", restaurantId)
    .eq("status", "visible")
    .order("created_at", { ascending: false });
  if (error) 
    throw myError(error, "Nu am putut încărca recenziile.");

  return data.map((r) => ({
    id: r.id,
    user: r.author?.name ?? "Utilizator",
    user_id: r.user_id,
    rating: r.rating,
    comment: r.comment ?? "",
    date: r.created_at.slice(0, 10),
    isMine: r.user_id === currentUser?.id
  }));
}

// Recenzia utilizatorului curent pentru un restaurant
export async function getMyReview(restaurantId) {
  const user = requireUser();
  const { data, error } = await supabase
    .from("reviews")
    .select("id, rating, comment, created_at")
    .eq("restaurant_id", restaurantId)
    .eq("user_id", user.id)
    .maybeSingle();
  if (error) 
    throw myError(error);

  return data;
}

// Adauga o recenzie sau o modifica pe cea existenta (o recenzie per utilizator per restaurant)
// Returneaza noul rating al restaurantului
export async function saveReview(restaurantId, { rating, comment = "" }) {
  const user = requireUser();
  rating = Number(rating);
  comment = (comment ?? "").trim();
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw new Error("Alege un rating între 1 și 5 stele.");
  if (comment.length > 1000) 
    throw new Error("Comentariul poate avea cel mult 1000 de caractere.");

  const { error } = await supabase
    .from("reviews")
    .upsert(
      { user_id: user.id, restaurant_id: restaurantId, rating, comment: comment || null },
      { onConflict: "user_id,restaurant_id" }
    );
  if (error) 
    throw myError(error, "Nu am putut salva recenzia.");

  return getRestaurantRating(restaurantId);
}

// Sterge o recenzie (proprie; adminul poate sterge orice recenzie); Intoarce noul rating
export async function deleteReview(reviewId, restaurantId) {
  requireUser();
  const { error, count } = await supabase
    .from("reviews")
    .delete({ count: "exact" })
    .eq("id", reviewId);
  if (error) 
    throw myError(error, "Nu am putut șterge recenzia.");
  if (count === 0) 
    throw new Error("Recenzia nu există sau nu ai dreptul s-o ștergi.");

  return restaurantId != null ? getRestaurantRating(restaurantId) : null;
}

// Rating-ul mediu si numarul de recenzii
export async function getRestaurantRating(restaurantId) {
  const { data, error } = await supabase
    .from("restaurants")
    .select("avg_rating, review_count")
    .eq("id", restaurantId)
    .single();
  if (error) 
    throw myError(error);

  return { avg_rating: Number(data.avg_rating), review_count: data.review_count };
}

// Favorite (tabela favorites)
// ID-urile favoritelor sunt tinute in memorie, ca popup-ul sa nu interogheze baza la fiecare deschidere.
let favoriteIds = null; // Promise<Set<number>>

function loadFavoriteIds() {
  if (!favoriteIds) {
    favoriteIds = (async () => {
      const user = requireUser();
      const { data, error } = await supabase.from("favorites").select("restaurant_id").eq("user_id", user.id);
      if (error) {
        favoriteIds = null;
        throw myError(error);
      }

      return new Set(data.map((f) => Number(f.restaurant_id)));
    })();
  }

  return favoriteIds;
}

// Lista de favorite
export async function getFavorites() {
  const user = requireUser();
  const { data, error } = await supabase
    .from("favorites")
    .select("created_at, restaurant:restaurants(id, name, address, avg_rating, review_count)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error) 
    throw myError(error, "Nu am putut încărca favoritele.");

  return data.filter((f) => f.restaurant).map((f) => f.restaurant);
}

export async function isFavorite(restaurantId) {
  if (!currentUser) 
    return false;

  return (await loadFavoriteIds()).has(Number(restaurantId));
}

// Adauga un restaurant la favorite
export async function addFavorite(restaurant) {
  const user = requireUser();
  const id = Number(typeof restaurant === "object" ? restaurant.id : restaurant);
  const { error } = await supabase
    .from("favorites")
    .upsert({ user_id: user.id, restaurant_id: id }, { onConflict: "user_id,restaurant_id", ignoreDuplicates: true });
  if (error) 
    throw myError(error, "Nu am putut salva favoritul.");

  (await loadFavoriteIds()).add(id);
}

// Sterge un restaurant de la favorite
export async function removeFavorite(restaurantId) {
  const user = requireUser();
  const id = Number(restaurantId);
  const { error } = await supabase.from("favorites").delete().eq("user_id", user.id).eq("restaurant_id", id);
  if (error)
    throw myError(error, "Nu am putut șterge favoritul.");

  (await loadFavoriteIds()).delete(id);
}

// Propuneri (tabela proposals) - doar citirea propriilor propuneri, pentru pagina de profil
export async function getMyProposals() {
  const user = requireUser();
  const { data, error } = await supabase
    .from("proposals")
    .select("id, name, address, status, created_at")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });
  if (error) 
    throw myError(error, "Nu am putut încărca propunerile.");

  return data;
}

// Recomandarea zilei; va fi inlocuita de Crave Score in (M3)
export async function getRecommendationOfTheDay() {
  const names = ["City Grill Primăverii", "Restaurant Pescăruș", "Matheos Restaurant", "2Nice Caffe", "4 Brothers"];
  return { name: names[new Date().getDate() % names.length] };
}
