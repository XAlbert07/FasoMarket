/**
 * Rétention acheteurs (V5, zone 1) — stockage local uniquement.
 *
 * Niveau réel : localStorage du navigateur de l'utilisateur. Aucune
 * donnée n'est envoyée au serveur, aucune table n'est créée ni modifiée.
 * Les clés sont versionnées pour pouvoir faire évoluer le format.
 *
 * Après chaque mutation, un événement `fasomarket:retention-changed`
 * est émis sur `window` pour que les sections de l'accueil et la page
 * Favoris se rafraîchissent sans rechargement.
 */

export const RETENTION_CHANGED_EVENT = "fasomarket:retention-changed";

const FOLLOWED_SELLERS_KEY = "fasomarket:followed-sellers:v1";
const RECENTLY_VIEWED_KEY = "fasomarket:recently-viewed:v1";
const FAVORITE_PRICES_KEY = "fasomarket:favorite-prices:v1";
const COLLECTIONS_KEY = "fasomarket:favorite-collections:v1";
const SAVED_SEARCH_CHECKS_KEY = "fasomarket:saved-search-checks:v1";

const MAX_RECENTLY_VIEWED = 20;
const MAX_NOTE_LENGTH = 500;
const MAX_COLLECTION_NAME_LENGTH = 60;

function readJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === "undefined") return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    if (typeof window === "undefined") return;
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Stockage plein ou bloqué : la fonctionnalité se dégrade en silence.
  }
}

function notifyRetentionChanged(): void {
  try {
    if (typeof window === "undefined") return;
    window.dispatchEvent(new CustomEvent(RETENTION_CHANGED_EVENT));
  } catch {
    // Environnement sans CustomEvent : rien à notifier.
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/* ---------- Vendeurs suivis ---------- */

export interface FollowedSeller {
  id: string;
  name: string;
  avatarUrl?: string | null;
  followedAt: number;
}

export function getFollowedSellers(): FollowedSeller[] {
  const list = readJson<unknown>(FOLLOWED_SELLERS_KEY, []);
  if (!Array.isArray(list)) return [];
  return list
    .filter(
      (s): s is FollowedSeller =>
        isRecord(s) &&
        typeof s.id === "string" &&
        s.id.length > 0 &&
        typeof s.name === "string"
    )
    .map((s) => ({
      id: s.id,
      name: s.name,
      avatarUrl: typeof s.avatarUrl === "string" ? s.avatarUrl : null,
      followedAt: typeof s.followedAt === "number" ? s.followedAt : 0,
    }))
    .sort((a, b) => b.followedAt - a.followedAt);
}

export function isFollowingSeller(id: string): boolean {
  return getFollowedSellers().some((s) => s.id === id);
}

/**
 * Suit ou cesse de suivre un vendeur. Retourne le nouvel état :
 * `true` si le vendeur est maintenant suivi, `false` sinon.
 */
export function toggleFollowSeller(seller: {
  id: string;
  name: string;
  avatarUrl?: string | null;
}): boolean {
  if (!seller.id) return false;
  const current = getFollowedSellers();
  const already = current.some((s) => s.id === seller.id);
  const next = already
    ? current.filter((s) => s.id !== seller.id)
    : [
        {
          id: seller.id,
          name: seller.name.trim() || "Vendeur",
          avatarUrl: seller.avatarUrl ?? null,
          followedAt: Date.now(),
        },
        ...current,
      ];
  writeJson(FOLLOWED_SELLERS_KEY, next);
  notifyRetentionChanged();
  return !already;
}

/* ---------- Récemment consultées ---------- */

export interface RecentlyViewedListing {
  id: string;
  title: string;
  price: number;
  image: string | null;
  location: string | null;
  viewedAt: number;
}

/**
 * Enregistre une annonce consultée (appelé à l'ouverture du détail).
 * Dédupliqué par id, plus récent d'abord, plafonné à 20 entrées.
 */
export function recordRecentlyViewed(listing: {
  id: string;
  title: string;
  price: number;
  image?: string | null;
  location?: string | null;
}): void {
  if (!listing.id) return;
  const entry: RecentlyViewedListing = {
    id: listing.id,
    title: listing.title,
    price: typeof listing.price === "number" ? listing.price : 0,
    image: listing.image ?? null,
    location: listing.location ?? null,
    viewedAt: Date.now(),
  };
  const next = [
    entry,
    ...getRecentlyViewed().filter((item) => item.id !== listing.id),
  ].slice(0, MAX_RECENTLY_VIEWED);
  writeJson(RECENTLY_VIEWED_KEY, next);
  notifyRetentionChanged();
}

export function getRecentlyViewed(): RecentlyViewedListing[] {
  const list = readJson<unknown>(RECENTLY_VIEWED_KEY, []);
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  const result: RecentlyViewedListing[] = [];
  for (const item of list) {
    if (
      !isRecord(item) ||
      typeof item.id !== "string" ||
      !item.id ||
      typeof item.title !== "string" ||
      seen.has(item.id)
    ) {
      continue;
    }
    seen.add(item.id);
    result.push({
      id: item.id,
      title: item.title,
      price: typeof item.price === "number" ? item.price : 0,
      image: typeof item.image === "string" ? item.image : null,
      location: typeof item.location === "string" ? item.location : null,
      viewedAt: typeof item.viewedAt === "number" ? item.viewedAt : 0,
    });
    if (result.length >= MAX_RECENTLY_VIEWED) break;
  }
  return result.sort((a, b) => b.viewedAt - a.viewedAt);
}

export function clearRecentlyViewed(): void {
  writeJson(RECENTLY_VIEWED_KEY, []);
  notifyRetentionChanged();
}

/* ---------- Prix de référence des favoris (baisses de prix) ---------- */

type FavoritePrices = Record<string, number>;

function readFavoritePrices(): FavoritePrices {
  const raw = readJson<unknown>(FAVORITE_PRICES_KEY, {});
  if (!isRecord(raw)) return {};
  const result: FavoritePrices = {};
  for (const [id, price] of Object.entries(raw)) {
    if (typeof price === "number" && Number.isFinite(price) && price > 0) {
      result[id] = price;
    }
  }
  return result;
}

/**
 * Enregistre le prix de référence d'un favori, au moment de la mise en
 * favori. Sert ensuite à détecter une baisse de prix.
 */
export function recordFavoritePrice(id: string, price: number): void {
  if (!id || !Number.isFinite(price) || price <= 0) return;
  const prices = readFavoritePrices();
  prices[id] = price;
  writeJson(FAVORITE_PRICES_KEY, prices);
  notifyRetentionChanged();
}

export function getFavoritePriceSnapshot(id: string): number | null {
  const price = readFavoritePrices()[id];
  return typeof price === "number" ? price : null;
}

/**
 * Marque une baisse de prix comme vue : le prix actuel devient la
 * nouvelle référence, le badge disparaît jusqu'à une prochaine baisse.
 */
export function acknowledgePriceDrop(id: string, currentPrice: number): void {
  recordFavoritePrice(id, currentPrice);
}

/** Retire le prix de référence (au retrait du favori). */
export function removeFavoritePrice(id: string): void {
  const prices = readFavoritePrices();
  if (!(id in prices)) return;
  delete prices[id];
  writeJson(FAVORITE_PRICES_KEY, prices);
  notifyRetentionChanged();
}

/* ---------- Collections et notes privées des favoris ---------- */

export interface FavoriteCollection {
  id: string;
  name: string;
}

interface CollectionsStore {
  collections: FavoriteCollection[];
  /** listingId -> collectionId */
  assignments: Record<string, string>;
  /** listingId -> note privée */
  notes: Record<string, string>;
}

function readCollectionsStore(): CollectionsStore {
  const raw = readJson<unknown>(COLLECTIONS_KEY, null);
  if (!isRecord(raw)) return { collections: [], assignments: {}, notes: {} };

  const collections: FavoriteCollection[] = Array.isArray(raw.collections)
    ? raw.collections
        .filter(
          (c): c is FavoriteCollection =>
            isRecord(c) &&
            typeof c.id === "string" &&
            c.id.length > 0 &&
            typeof c.name === "string" &&
            c.name.trim().length > 0
        )
        .map((c) => ({ id: c.id, name: c.name }))
    : [];

  const validIds = new Set(collections.map((c) => c.id));
  const assignments: Record<string, string> = {};
  if (isRecord(raw.assignments)) {
    for (const [listingId, collectionId] of Object.entries(raw.assignments)) {
      if (typeof collectionId === "string" && validIds.has(collectionId)) {
        assignments[listingId] = collectionId;
      }
    }
  }

  const notes: Record<string, string> = {};
  if (isRecord(raw.notes)) {
    for (const [listingId, note] of Object.entries(raw.notes)) {
      if (typeof note === "string" && note.trim()) notes[listingId] = note;
    }
  }

  return { collections, assignments, notes };
}

function writeCollectionsStore(store: CollectionsStore): void {
  writeJson(COLLECTIONS_KEY, store);
  notifyRetentionChanged();
}

export function getCollections(): FavoriteCollection[] {
  return readCollectionsStore().collections;
}

/**
 * Crée une collection. Retourne `null` si le nom est vide. Si une
 * collection du même nom existe déjà (casse ignorée), elle est
 * retournée telle quelle plutôt que d'en créer un doublon.
 */
export function createCollection(
  name: string
): { id: string; name: string } | null {
  const clean = name.trim().slice(0, MAX_COLLECTION_NAME_LENGTH);
  if (!clean) return null;
  const store = readCollectionsStore();
  const existing = store.collections.find(
    (c) => c.name.toLowerCase() === clean.toLowerCase()
  );
  if (existing) return existing;
  const collection: FavoriteCollection = {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    name: clean,
  };
  store.collections = [...store.collections, collection];
  writeCollectionsStore(store);
  return collection;
}

export function renameCollection(id: string, name: string): void {
  const clean = name.trim().slice(0, MAX_COLLECTION_NAME_LENGTH);
  if (!clean) return;
  const store = readCollectionsStore();
  if (!store.collections.some((c) => c.id === id)) return;
  store.collections = store.collections.map((c) =>
    c.id === id ? { ...c, name: clean } : c
  );
  writeCollectionsStore(store);
}

/**
 * Supprime une collection. Les favoris rangés dedans ne sont pas
 * supprimés : ils redeviennent simplement sans collection. Les notes
 * privées sont conservées.
 */
export function deleteCollection(id: string): void {
  const store = readCollectionsStore();
  if (!store.collections.some((c) => c.id === id)) return;
  store.collections = store.collections.filter((c) => c.id !== id);
  for (const [listingId, collectionId] of Object.entries(store.assignments)) {
    if (collectionId === id) delete store.assignments[listingId];
  }
  writeCollectionsStore(store);
}

export function getFavoriteCollection(listingId: string): string | null {
  return readCollectionsStore().assignments[listingId] ?? null;
}

/**
 * Range un favori dans une collection, ou le sort de toute collection
 * avec `null`. Un id de collection inconnu est traité comme `null`.
 */
export function setFavoriteCollection(
  listingId: string,
  collectionId: string | null
): void {
  const store = readCollectionsStore();
  if (
    collectionId &&
    store.collections.some((c) => c.id === collectionId)
  ) {
    store.assignments[listingId] = collectionId;
  } else {
    delete store.assignments[listingId];
  }
  writeCollectionsStore(store);
}

export function getFavoriteNote(listingId: string): string {
  return readCollectionsStore().notes[listingId] ?? "";
}

/**
 * Note privée d'un favori : visible uniquement sur cet appareil,
 * jamais envoyée au serveur. Une note vide supprime la note.
 */
export function setFavoriteNote(listingId: string, note: string): void {
  const store = readCollectionsStore();
  const clean = note.trim().slice(0, MAX_NOTE_LENGTH);
  if (clean) {
    store.notes[listingId] = clean;
  } else {
    delete store.notes[listingId];
  }
  writeCollectionsStore(store);
}

/* ---------- Alertes recherches sauvegardées ---------- */

/**
 * Horodatage de dernière vérification d'une recherche sauvegardée
 * (voir searchStore.ts). `null` si la recherche n'a jamais été
 * vérifiée : dans ce cas, on initialise à maintenant sans alerte,
 * pour ne pas signaler tout l'existant au premier passage.
 */
export function getSavedSearchLastChecked(searchId: string): number | null {
  const raw = readJson<unknown>(SAVED_SEARCH_CHECKS_KEY, {});
  if (!isRecord(raw)) return null;
  const value = raw[searchId];
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

export function markSavedSearchChecked(
  searchId: string,
  checkedAt: number = Date.now()
): void {
  const raw = readJson<unknown>(SAVED_SEARCH_CHECKS_KEY, {});
  const checks: Record<string, number> = isRecord(raw)
    ? Object.fromEntries(
        Object.entries(raw).filter(
          (entry): entry is [string, number] =>
            typeof entry[1] === "number" && Number.isFinite(entry[1])
        )
      )
    : {};
  checks[searchId] = checkedAt;
  writeJson(SAVED_SEARCH_CHECKS_KEY, checks);
  notifyRetentionChanged();
}
