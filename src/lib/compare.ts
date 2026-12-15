/**
 * Comparateur d'annonces — sélection 100 % locale (localStorage).
 *
 * Aucune donnée n'est envoyée au serveur : on stocke au maximum
 * {@link COMPARE_MAX} annonces, chacune avec un snapshot minimal
 * (titre, prix, photo, ville) qui sert de repli si la lecture fraîche
 * Supabase échoue dans le tableau de comparaison.
 *
 * Toute mutation émet l'événement `fasomarket:compare-changed` sur
 * `window` pour que la barre flottante, les cartes et le détail
 * restent synchronisés sans état global.
 */

export const COMPARE_MAX = 4;
export const COMPARE_CHANGED_EVENT = "fasomarket:compare-changed";

const STORAGE_KEY = "fasomarket:compare:v1";

export interface CompareSnapshot {
  id: string;
  title: string;
  price: number;
  image: string | null;
  location: string | null;
}

/** Forme minimale acceptée à l'ajout (carte, détail, ligne Supabase…). */
export interface CompareListingInput {
  id: string;
  title?: string | null;
  price?: number | null;
  images?: Array<string | { url?: string | null } | null> | null;
  image?: string | null;
  location?: string | null;
}

function firstImage(listing: CompareListingInput): string | null {
  if (listing.image) return listing.image;
  const first = listing.images?.[0];
  if (typeof first === "string" && first) return first;
  if (first && typeof first === "object" && first.url) return first.url;
  return null;
}

function isSnapshot(value: unknown): value is CompareSnapshot {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.id === "string" &&
    item.id.length > 0 &&
    typeof item.title === "string" &&
    typeof item.price === "number" &&
    Number.isFinite(item.price)
  );
}

function readSnapshots(): CompareSnapshot[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set<string>();
    return parsed
      .filter(isSnapshot)
      .filter((item) => {
        if (seen.has(item.id)) return false;
        seen.add(item.id);
        return true;
      })
      .slice(0, COMPARE_MAX)
      .map((item) => ({
        id: item.id,
        title: item.title,
        price: item.price,
        image: typeof item.image === "string" ? item.image : null,
        location: typeof item.location === "string" ? item.location : null,
      }));
  } catch {
    return [];
  }
}

function writeSnapshots(items: CompareSnapshot[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Stockage plein ou indisponible : la sélection reste en mémoire
    // le temps de l'événement, sans casser l'interface.
  }
  window.dispatchEvent(
    new CustomEvent(COMPARE_CHANGED_EVENT, { detail: { ids: items.map((i) => i.id) } }),
  );
}

/** Snapshots persistés, dans l'ordre d'ajout. */
export function getCompareItems(): CompareSnapshot[] {
  return readSnapshots();
}

/** Identifiants sélectionnés, dans l'ordre d'ajout. */
export function getCompareIds(): string[] {
  return readSnapshots().map((item) => item.id);
}

export function isInCompare(id: string): boolean {
  return readSnapshots().some((item) => item.id === id);
}

/**
 * Ajoute l'annonce si elle n'y est pas, la retire sinon.
 * `full: true` quand la sélection est déjà au maximum (4) et que
 * l'annonce n'a pas pu être ajoutée.
 */
export function toggleCompare(
  listing: CompareListingInput,
): { added: boolean; full?: boolean } {
  const items = readSnapshots();
  const existingIndex = items.findIndex((item) => item.id === listing.id);
  if (existingIndex >= 0) {
    items.splice(existingIndex, 1);
    writeSnapshots(items);
    return { added: false };
  }
  if (items.length >= COMPARE_MAX) {
    return { added: false, full: true };
  }
  items.push({
    id: listing.id,
    title: listing.title?.trim() || "Annonce",
    price: Number(listing.price ?? 0) || 0,
    image: firstImage(listing),
    location: listing.location?.trim() || null,
  });
  writeSnapshots(items);
  return { added: true };
}

export function removeFromCompare(id: string): void {
  const items = readSnapshots();
  const next = items.filter((item) => item.id !== id);
  if (next.length !== items.length) writeSnapshots(next);
}

export function clearCompare(): void {
  if (readSnapshots().length === 0) return;
  writeSnapshots([]);
}
