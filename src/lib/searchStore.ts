/**
 * Recherches récentes et recherches sauvegardées — stockage local.
 *
 * Niveau réel : localStorage du navigateur de l'utilisateur. Aucune
 * donnée n'est envoyée au serveur. Les clés sont versionnées pour
 * pouvoir faire évoluer le format sans casser l'existant.
 */

export interface SavedSearch {
  id: string;
  label: string;
  /** Chaîne de paramètres d'URL, ex. "q=moto&location=Koudougou" */
  params: string;
  createdAt: number;
}

const RECENT_KEY = "fasomarket:recent-searches:v1";
const SAVED_KEY = "fasomarket:saved-searches:v1";
const VIEW_KEY = "fasomarket:listings-view:v1";
const MAX_RECENT = 8;

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou bloqué : la fonctionnalité se dégrade en silence.
  }
}

/* ---------- Recherches récentes ---------- */

export function getRecentSearches(): string[] {
  const list = readJson<string[]>(RECENT_KEY, []);
  return Array.isArray(list) ? list.filter((q) => typeof q === "string" && q.trim()) : [];
}

export function addRecentSearch(query: string): string[] {
  const q = query.trim();
  if (!q) return getRecentSearches();
  const next = [q, ...getRecentSearches().filter((x) => x.toLowerCase() !== q.toLowerCase())].slice(
    0,
    MAX_RECENT
  );
  writeJson(RECENT_KEY, next);
  return next;
}

export function removeRecentSearch(query: string): string[] {
  const next = getRecentSearches().filter((x) => x !== query);
  writeJson(RECENT_KEY, next);
  return next;
}

export function clearRecentSearches(): void {
  writeJson(RECENT_KEY, []);
}

/* ---------- Recherches sauvegardées ---------- */

export function getSavedSearches(): SavedSearch[] {
  const list = readJson<SavedSearch[]>(SAVED_KEY, []);
  return Array.isArray(list) ? list.filter((s) => s && typeof s.params === "string") : [];
}

export function saveSearch(label: string, params: string): SavedSearch[] {
  const cleanLabel = label.trim() || "Recherche sauvegardée";
  const existing = getSavedSearches();
  if (existing.some((s) => s.params === params)) return existing;
  const entry: SavedSearch = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    label: cleanLabel,
    params,
    createdAt: Date.now(),
  };
  const next = [entry, ...existing];
  writeJson(SAVED_KEY, next);
  return next;
}

export function removeSavedSearch(id: string): SavedSearch[] {
  const next = getSavedSearches().filter((s) => s.id !== id);
  writeJson(SAVED_KEY, next);
  return next;
}

/* ---------- Préférence d'affichage grille / liste ---------- */

export type ListingsView = "grid" | "list";

export function getListingsView(): ListingsView {
  return readJson<ListingsView>(VIEW_KEY, "grid") === "list" ? "list" : "grid";
}

export function setListingsView(view: ListingsView): void {
  writeJson(VIEW_KEY, view);
}
