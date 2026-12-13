// sessionStorage care nu blocheaza aplicatia cand browserul refuza accesul la stocare
// In acest caz valorile se tin doar in memorie, pana la refresh.
const memory = new Map();

function storage() {
  try {
    return window.sessionStorage;
  } catch {
    return null;
  }
}

export const safeSession = {
  get(key) {
    try {
      return storage()?.getItem(key) ?? memory.get(key) ?? null;
    } catch {
      return memory.get(key) ?? null;
    }
  },
  set(key, value) {
    memory.set(key, String(value));
    try {
      storage()?.setItem(key, String(value));
    } catch {
      // stocarea e blocata; ramane valoarea din memorie
    }
  },
  remove(key) {
    memory.delete(key);
    try {
      storage()?.removeItem(key);
    } catch {
      // stocarea e blocata
    }
  }
};
