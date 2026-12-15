/**
 * Score qualité d'annonce (V5, zone 4) + détection de doublon probable
 * avant publication. Fonctions pures, lecture seule : aucune écriture
 * en base, aucun chiffre de performance. Le score décrit uniquement
 * le contenu renseigné (photos, textes, prix, contact…), il ne prédit
 * ni vues ni messages et ne bloque jamais la publication.
 *
 * Barème (100 points quand la médiane de catégorie est disponible,
 * 95 sinon — la part « cohérence du prix » est alors exclue du total,
 * jamais comptée comme un échec) :
 * - Photos ............ 25 pts : 0 photo = 0, 1 = 10, 2 = 18, 3 et + = 25
 * - Titre ............. 15 pts : longueur utile du titre nettoyé
 *                       (< 10 car. = 5, 10–19 = 10, 20 et + = 15) ;
 *                       un titre tout en majuscules est plafonné à 7
 * - Description ....... 20 pts : < 40 car. = 6, 40–119 = 12,
 *                       120–249 = 17, 250 et + = 20
 * - Prix .............. 10 pts si renseigné et > 0, + 5 pts de cohérence
 *                       si une médiane de catégorie réelle est fournie
 *                       (rapport prix/médiane entre 0,5 et 2 = 5,
 *                       entre 1/3 et 3 = 2, au-delà = 0). Sans médiane,
 *                       le critère vaut 10 points maximum.
 * - Contact ........... 10 pts : numéro d'au moins 8 chiffres
 *                       (4 pts si un numéro incomplet est saisi)
 * - Ville ............. 5 pts si renseignée
 * - Catégorie ......... 5 pts si choisie
 * - État .............. 5 pts si renseigné (neuf / occasion / reconditionné)
 * Le score affiché est normalisé sur 100 : points obtenus / maximum
 * applicable, arrondi à l'entier.
 */

export interface ListingQualityInput {
  photoCount: number;
  title: string;
  description: string;
  /** Prix en F CFA ; null/undefined/≤ 0 = non renseigné. */
  price?: number | null;
  /**
   * Médiane réelle des prix des annonces actives de la catégorie
   * (même source que l'aide au prix, calculée seulement si N ≥ 3).
   * Absente : la cohérence du prix n'est pas évaluée.
   */
  categoryMedian?: number | null;
  /** Téléphone (ou WhatsApp) de contact affiché sur l'annonce. */
  phone?: string | null;
  location?: string | null;
  category?: string | null;
  condition?: string | null;
}

export interface ListingQualityCriterion {
  key: "photos" | "title" | "description" | "price" | "contact" | "location" | "category" | "condition";
  label: string;
  points: number;
  max: number;
  ok: boolean;
  /** Conseil actionnable lié au champ ; chaîne vide si le critère est rempli. */
  advice: string;
}

export interface ListingQualityResult {
  /** 0–100, normalisé sur le maximum applicable. */
  score: number;
  points: number;
  maxPoints: number;
  criteria: ListingQualityCriterion[];
}

const clean = (value: string | null | undefined): string => (value ?? "").trim();

/** Titre « crié » : au moins 8 lettres, dont plus de 80 % en majuscules. */
function isShouting(title: string): boolean {
  const letters = title.replace(/[^\p{L}]/gu, "");
  if (letters.length < 8) return false;
  const upper = letters.replace(/[^\p{Lu}]/gu, "").length;
  return upper / letters.length > 0.8;
}

export function computeListingQuality(input: ListingQualityInput): ListingQualityResult {
  const criteria: ListingQualityCriterion[] = [];
  const add = (
    key: ListingQualityCriterion["key"],
    label: string,
    points: number,
    max: number,
    advice: string,
  ) => {
    criteria.push({ key, label, points, max, ok: points >= max, advice: points >= max ? "" : advice });
  };

  /* Photos — 25 pts */
  const photos = Math.max(0, Math.floor(input.photoCount || 0));
  add(
    "photos",
    "Photos",
    photos === 0 ? 0 : photos === 1 ? 10 : photos === 2 ? 18 : 25,
    25,
    photos === 0
      ? "Ajoutez au moins 3 photos : vue d'ensemble, détail et défauts éventuels."
      : `Ajoutez encore ${3 - photos} photo${3 - photos > 1 ? "s" : ""} pour atteindre 3 photos.`,
  );

  /* Titre — 15 pts */
  const title = clean(input.title);
  let titlePoints = title.length === 0 ? 0 : title.length < 10 ? 5 : title.length < 20 ? 10 : 15;
  const shouting = isShouting(title);
  if (shouting) titlePoints = Math.min(titlePoints, 7);
  add(
    "title",
    "Titre",
    titlePoints,
    15,
    shouting
      ? "Écrivez le titre en minuscules, avec une majuscule au début seulement."
      : "Précisez le titre : marque, modèle, taille ou capacité (20 caractères et plus).",
  );

  /* Description — 20 pts */
  const descriptionLength = clean(input.description).length;
  add(
    "description",
    "Description",
    descriptionLength === 0 ? 0 : descriptionLength < 40 ? 6 : descriptionLength < 120 ? 12 : descriptionLength < 250 ? 17 : 20,
    20,
    "Décrivez l'état, les caractéristiques et les accessoires inclus.",
  );

  /* Prix — 10 pts, + 5 de cohérence si médiane réelle disponible */
  const price = typeof input.price === "number" && Number.isFinite(input.price) && input.price > 0
    ? input.price
    : null;
  const median = typeof input.categoryMedian === "number" && Number.isFinite(input.categoryMedian) && input.categoryMedian > 0
    ? input.categoryMedian
    : null;
  if (median === null) {
    add("price", "Prix", price === null ? 0 : 10, 10, "Indiquez un prix en F CFA.");
  } else if (price === null) {
    add("price", "Prix", 0, 15, "Indiquez un prix en F CFA.");
  } else {
    const ratio = price / median;
    const coherence = ratio >= 0.5 && ratio <= 2 ? 5 : ratio >= 1 / 3 && ratio <= 3 ? 2 : 0;
    add(
      "price",
      "Prix",
      10 + coherence,
      15,
      ratio < 1
        ? "Votre prix est très inférieur au prix médian de la catégorie : vérifiez qu'il ne manque pas un zéro."
        : "Votre prix est très supérieur au prix médian de la catégorie : vérifiez le montant saisi.",
    );
  }

  /* Contact — 10 pts */
  const phoneDigits = clean(input.phone).replace(/\D/g, "").length;
  add(
    "contact",
    "Numéro de contact",
    phoneDigits >= 8 ? 10 : phoneDigits > 0 ? 4 : 0,
    10,
    phoneDigits > 0
      ? "Complétez le numéro de téléphone (8 chiffres minimum)."
      : "Ajoutez un numéro de téléphone où les acheteurs peuvent vous joindre.",
  );

  /* Ville, catégorie, état — 5 pts chacun */
  add("location", "Ville", clean(input.location).length >= 2 ? 5 : 0, 5,
    "Indiquez la ville ou le quartier où se trouve l'article.");
  add("category", "Catégorie", clean(input.category) ? 5 : 0, 5,
    "Choisissez la catégorie qui correspond à l'article.");
  add("condition", "État de l'article", clean(input.condition) ? 5 : 0, 5,
    "Précisez si l'article est neuf ou d'occasion.");

  const points = criteria.reduce((sum, c) => sum + c.points, 0);
  const maxPoints = criteria.reduce((sum, c) => sum + c.max, 0);
  return {
    score: maxPoints > 0 ? Math.round((points / maxPoints) * 100) : 0,
    points,
    maxPoints,
    criteria,
  };
}

/* ------------------------------------------------------------------ */
/* Doublon probable avant publication (lecture seule)                  */
/*                                                                     */
/* Seuil documenté : une annonce active du même vendeur est signalée   */
/* comme doublon probable si elle est dans la même catégorie ET si :   */
/* - similarité de titre ≥ 0,80 et prix proche (écart ≤ 20 %), ou     */
/* - similarité de titre ≥ 0,90 (quel que soit le prix), ou            */
/* - similarité de titre ≥ 0,65, similarité de description ≥ 0,70      */
/*   et prix proche (écart ≤ 10 %).                                    */
/* Similarité = coefficient de Dice sur les mots normalisés            */
/* (minuscules, accents retirés, mots-outils français ignorés).        */
/* L'avertissement ne bloque jamais : le vendeur choisit de publier    */
/* quand même ou de retourner modifier.                                */
/* ------------------------------------------------------------------ */

export const DUPLICATE_THRESHOLDS = {
  titleStrong: 0.9,
  titleWithClosePrice: 0.8,
  priceCloseRatio: 0.2,
  titleWithDescription: 0.65,
  descriptionWithTitle: 0.7,
  priceVeryCloseRatio: 0.1,
} as const;

const STOPWORDS = new Set([
  "a", "au", "aux", "avec", "ce", "ces", "cette", "d", "dans", "de", "des",
  "du", "en", "est", "et", "l", "la", "le", "les", "ne", "par", "pas",
  "pour", "qui", "se", "sur", "un", "une", "vendre", "vente",
]);

/** Minuscules, accents retirés, ponctuation en espaces. */
export function normalizeForComparison(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function tokenSet(text: string): Set<string> {
  return new Set(
    normalizeForComparison(text)
      .split(" ")
      .filter((word) => word.length > 1 && !STOPWORDS.has(word)),
  );
}

/** Coefficient de Dice sur les mots : 0 (rien en commun) à 1 (identiques). */
export function textSimilarity(a: string, b: string): number {
  const setA = tokenSet(a);
  const setB = tokenSet(b);
  if (setA.size === 0 || setB.size === 0) return 0;
  let common = 0;
  setA.forEach((word) => {
    if (setB.has(word)) common += 1;
  });
  return (2 * common) / (setA.size + setB.size);
}

export interface DuplicateCandidate {
  title: string;
  description: string;
  price: number | null;
  categoryId: string | null;
}

export interface ExistingListingForDuplicate {
  id: string;
  title: string;
  description: string | null;
  price: number | null;
  category_id: string | null;
  location: string | null;
  created_at: string | null;
}

export interface ProbableDuplicate {
  listing: ExistingListingForDuplicate;
  titleSimilarity: number;
  /** Raisons factuelles affichées au vendeur. */
  reasons: string[];
}

/** Écart relatif entre deux prix, ou null si l'un est inconnu. */
function priceGapRatio(a: number | null, b: number | null): number | null {
  if (!a || !b || a <= 0 || b <= 0) return null;
  return Math.abs(a - b) / Math.max(a, b);
}

export function findProbableDuplicates(
  candidate: DuplicateCandidate,
  existing: ExistingListingForDuplicate[],
): ProbableDuplicate[] {
  if (!candidate.title.trim() || !candidate.categoryId) return [];
  const matches: ProbableDuplicate[] = [];

  for (const listing of existing) {
    if (!listing.category_id || listing.category_id !== candidate.categoryId) continue;

    const titleSimilarity = textSimilarity(candidate.title, listing.title);
    const gap = priceGapRatio(candidate.price, listing.price);
    const descriptionSimilarity = textSimilarity(candidate.description, listing.description ?? "");

    const probable =
      titleSimilarity >= DUPLICATE_THRESHOLDS.titleStrong ||
      (titleSimilarity >= DUPLICATE_THRESHOLDS.titleWithClosePrice &&
        gap !== null && gap <= DUPLICATE_THRESHOLDS.priceCloseRatio) ||
      (titleSimilarity >= DUPLICATE_THRESHOLDS.titleWithDescription &&
        descriptionSimilarity >= DUPLICATE_THRESHOLDS.descriptionWithTitle &&
        gap !== null && gap <= DUPLICATE_THRESHOLDS.priceVeryCloseRatio);
    if (!probable) continue;

    const reasons = ["Titre très proche", "Même catégorie"];
    if (gap !== null && gap <= DUPLICATE_THRESHOLDS.priceCloseRatio) reasons.push("Prix proche");
    if (descriptionSimilarity >= DUPLICATE_THRESHOLDS.descriptionWithTitle) {
      reasons.push("Description proche");
    }
    matches.push({ listing, titleSimilarity, reasons });
  }

  return matches.sort((a, b) => b.titleSimilarity - a.titleSimilarity);
}
