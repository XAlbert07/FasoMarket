/**
 * Catalogue en deux régimes (décision Albert, 23/12/2026).
 *
 * Régime « amorcage » (actif par défaut) : le marché est mince, aucune
 * annonce ne disparaît par simple ancienneté. Les annonces non fraîches
 * sont étiquetées « Disponibilité à confirmer », déclassées après les
 * fraîches, exclues de l'accueil, des recommandations et du « À la une »,
 * avec une date de retrait absolue longue.
 * Régime « actif » : expiration dure à la fin de la fenêtre de fraîcheur.
 * Le passage d'un régime à l'autre est un changement de la constante
 * CATALOGUE_REGIME ci-dessous, décidé par Albert sur le tableau de bord
 * hebdomadaire (seuil soutenu : 30 annonces fraîches, 10 vendeurs actifs,
 * 5 nouvelles par semaine, 4 semaines), pas une refonte.
 *
 * Ancre de fraîcheur : expires_at porte la date de retrait. À la
 * publication et à chaque renouvellement confirmé, expires_at vaut
 * maintenant + durée absolue du groupe ; le dernier renouvellement se
 * déduit donc de expires_at moins la durée absolue. updated_at n'est
 * jamais l'ancre : vues et éditions mineures rafraîchiraient
 * artificiellement une annonce morte.
 */

export type CatalogueRegime = "amorcage" | "actif";
export const CATALOGUE_REGIME: CatalogueRegime = "amorcage";

/**
 * Annonces legacy (expires_at nul, les 17 annonces d'avant ce chantier) :
 * ancre = jour de la relance vendeurs. À ajuster au déploiement si la
 * relance part plus tard. Aucune ne disparaît le jour du déploiement :
 * leur retrait absolu vaut ancre + durée absolue du groupe.
 */
export const LEGACY_RELANCE_ANCHOR = "2026-12-23T00:00:00.000Z";

export type FreshnessGroup = "perissable" | "biens" | "vehicules";

const DAY = 24 * 60 * 60 * 1000;

/** Fenêtre de fraîcheur par groupe, en jours. */
export const FRESHNESS_WINDOW_DAYS: Record<FreshnessGroup, number> = {
  perissable: 30,
  biens: 60,
  vehicules: 90,
};

/** Retrait absolu en amorçage, en jours après le dernier renouvellement. */
export const ABSOLUTE_REMOVAL_DAYS: Record<FreshnessGroup, number> = {
  perissable: 90,
  biens: 182,
  vehicules: 365,
};

const normalize = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/** Groupe de fraîcheur d'une catégorie, par slug ou nom normalisé. */
export function freshnessGroup(category: string | null | undefined): FreshnessGroup {
  const key = normalize(category ?? "");
  if (/(vehicule|auto|moto|camion)/.test(key)) return "vehicules";
  if (/(service|denree|aliment|restaurant|traiteur|agriculture|elevage)/.test(key)) {
    return "perissable";
  }
  return "biens";
}

export interface FreshnessInput {
  status?: string | null;
  expires_at?: string | null;
  category?: string | null;
  categories?: { name?: string | null; slug?: string | null } | null;
  featured?: boolean | null;
}

export type FreshnessState = "fresh" | "stale" | "removed";

export interface Freshness {
  state: FreshnessState;
  group: FreshnessGroup;
  legacy: boolean;
  /** Date du dernier renouvellement confirmé déduite, ISO. */
  renewedAt: string;
  /** Fin de la fenêtre de fraîcheur, ISO. */
  freshUntil: string;
  /** Date de retrait public selon le régime, ISO. */
  removalAt: string;
  /** Éligible accueil, recommandations et « À la une ». */
  promotable: boolean;
}

export function listingFreshness(
  listing: FreshnessInput,
  now: Date = new Date(),
  regime: CatalogueRegime = CATALOGUE_REGIME,
): Freshness {
  const group = freshnessGroup(listing.categories?.slug || listing.categories?.name || listing.category);
  const absoluteMs = ABSOLUTE_REMOVAL_DAYS[group] * DAY;
  const legacy = !listing.expires_at;
  const removalMs = legacy
    ? new Date(LEGACY_RELANCE_ANCHOR).getTime() + absoluteMs
    : new Date(listing.expires_at as string).getTime();
  const renewedMs = legacy
    ? new Date(LEGACY_RELANCE_ANCHOR).getTime()
    : removalMs - absoluteMs;
  const freshUntilMs = renewedMs + FRESHNESS_WINDOW_DAYS[group] * DAY;
  const effectiveRemovalMs = regime === "actif" ? freshUntilMs : removalMs;
  const nowMs = now.getTime();
  const state: FreshnessState =
    nowMs >= effectiveRemovalMs ? "removed" : legacy || nowMs >= freshUntilMs ? "stale" : "fresh";
  return {
    state,
    group,
    legacy,
    renewedAt: new Date(renewedMs).toISOString(),
    freshUntil: new Date(freshUntilMs).toISOString(),
    removalAt: new Date(effectiveRemovalMs).toISOString(),
    promotable: state === "fresh",
  };
}

/** Visible côté public : active et non retirée par la date du régime. */
export function isPubliclyVisible(
  listing: FreshnessInput,
  now: Date = new Date(),
  regime: CatalogueRegime = CATALOGUE_REGIME,
): boolean {
  return listing.status === "active" && listingFreshness(listing, now, regime).state !== "removed";
}

export function filterPublicListings<T extends FreshnessInput>(
  listings: T[],
  now: Date = new Date(),
  regime: CatalogueRegime = CATALOGUE_REGIME,
): T[] {
  return listings.filter((listing) => isPubliclyVisible(listing, now, regime));
}

/**
 * Tri par défaut : fraîches d'abord, non fraîches après, ordre d'origine
 * conservé dans chaque groupe (tri stable). Ne retire rien.
 */
export function sortFreshFirst<T extends FreshnessInput>(
  listings: T[],
  now: Date = new Date(),
  regime: CatalogueRegime = CATALOGUE_REGIME,
): T[] {
  return listings
    .map((listing, index) => ({ listing, index, state: listingFreshness(listing, now, regime).state }))
    .sort((a, b) => {
      const rank = (s: FreshnessState) => (s === "fresh" ? 0 : 1);
      return rank(a.state) - rank(b.state) || a.index - b.index;
    })
    .map(({ listing }) => listing);
}

/** expires_at à écrire à la publication et à chaque renouvellement. */
export function expiresAtForCategory(
  category: string | null | undefined,
  now: Date = new Date(),
): string {
  const group = freshnessGroup(category);
  return new Date(now.getTime() + ABSOLUTE_REMOVAL_DAYS[group] * DAY).toISOString();
}
