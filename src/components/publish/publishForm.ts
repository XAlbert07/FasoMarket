/**
 * Modèle partagé du parcours Publier / Éditer (V4, zone C).
 * Champs, catégories et limites repris à l'identique des pages existantes.
 */

export interface ListingFormData {
  title: string;
  description: string;
  price: string;
  category: string; // nom de catégorie (converti en id à l'envoi, comme avant)
  location: string;
  condition: "new" | "used";
  phone: string;
}

export type ListingField = keyof ListingFormData;

/** Une photo du formulaire : nouveau fichier local ou image déjà en ligne. */
export interface PhotoItem {
  id: string;
  previewUrl: string;
  file?: File; // présent si pas encore téléversée
  remoteUrl?: string; // présent si déjà sur le serveur (édition)
}

export const MAX_PHOTOS = 8;
export const TITLE_MAX = 100;
export const DESCRIPTION_MAX = 2000;

export const CATEGORIES = [
  { name: "Véhicules", id: "c47e7448-5f79-4aea-8b72-9cf24f52b280" },
  { name: "Immobilier", id: "bec5720d-20cf-47e2-8b06-e0ae8f0b9ef8" },
  { name: "Électronique", id: "5c06aa04-81c6-4d99-849f-b06f218ca631" },
  { name: "Mode & Beauté", id: "7bb98a94-b7f2-49a8-9e67-69da0487b824" },
  { name: "Maison & Jardin", id: "e2b83b13-dd31-47ae-a9eb-20692599e37d" },
  { name: "Services", id: "5f24e208-935e-4ee7-a27f-9562413d6e11" },
  { name: "Emploi", id: "51f56004-50b0-40cd-9576-1290b9eac09f" },
  { name: "Loisirs & Sports", id: "e22cfdd9-b424-453d-8d37-f1851584f2ab" },
];

export const BURKINA_CITIES = [
  "Ouagadougou", "Bobo-Dioulasso", "Koudougou", "Banfora",
  "Ouahigouya", "Pouytenga", "Dédougou", "Kaya",
  "Fada N'Gourma", "Tenkodogo", "Réo", "Gaoua",
];

export const categoryIdByName = (name: string): string | null =>
  CATEGORIES.find((c) => c.name === name)?.id ?? null;

export const categoryNameById = (id: string | null | undefined): string =>
  CATEGORIES.find((c) => c.id === id)?.name ?? "";

export const newPhotoId = (): string =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `photo-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

/** Erreurs par champ (français plain). `photos` = erreur de l'étape Photos. */
export type FormErrors = Partial<Record<ListingField | "photos", string>>;

export function validateForm(data: ListingFormData, photoCount: number): FormErrors {
  const errors: FormErrors = {};
  if (photoCount === 0) errors.photos = "Ajoutez au moins une photo.";
  if (!data.title.trim()) errors.title = "Donnez un titre à votre annonce.";
  if (!data.description.trim()) errors.description = "Décrivez votre article en quelques mots.";
  if (!data.category) errors.category = "Choisissez une catégorie.";
  if (!data.price.trim()) {
    errors.price = "Indiquez un prix.";
  } else {
    const price = Number(data.price);
    if (!Number.isFinite(price) || price <= 0) {
      errors.price = "Le prix doit être un nombre supérieur à 0.";
    }
  }
  if (!data.location.trim()) errors.location = "Indiquez la ville ou le quartier.";
  if (!data.phone.trim()) {
    errors.phone = "Indiquez un numéro de téléphone.";
  } else if (data.phone.replace(/\D/g, "").length < 8) {
    errors.phone = "Ce numéro semble incomplet (8 chiffres minimum).";
  }
  return errors;
}

/** Champs contrôlés à chaque étape : 0 Photos, 1 Détails, 2 Prix et lieu, 3 Aperçu. */
export const STEP_FIELDS: Array<Array<ListingField | "photos">> = [
  ["photos"],
  ["title", "description", "category"],
  ["price", "location", "phone"],
  [],
];

export const STEP_LABELS = ["Photos", "Détails", "Prix et lieu", "Aperçu"] as const;

export function stepIsValid(errors: FormErrors, step: number): boolean {
  return STEP_FIELDS[step].every((field) => !errors[field]);
}

export function firstInvalidStep(errors: FormErrors): number {
  for (let step = 0; step < 3; step += 1) {
    if (!stepIsValid(errors, step)) return step;
  }
  return 3;
}

/* ------------------------------------------------------------------ */
/* Brouillon local (Publier uniquement — jamais en Édition)            */
/* Format partagé avec « Dupliquer » (zone D, account/publish-draft) : */
/* même clé, même forme. Autosave = source "draft", duplication =      */
/* source "duplicate" avec images déjà hébergées.                      */
/* ------------------------------------------------------------------ */

export const DRAFT_KEY = "fasomarket:publish-draft:v1";

export interface StoredPublishDraft {
  version: 1;
  source: "draft" | "duplicate";
  sourceListingId?: string;
  savedAt: string; // ISO
  form: ListingFormData;
  category_id?: string | null;
  /** URLs de photos déjà hébergées (reprises telles quelles). Les photos
   *  locales non téléversées ne survivent pas au rechargement. */
  images?: string[];
  originalCondition?: string;
}

export function draftHasContent(data: ListingFormData): boolean {
  return Boolean(
    data.title.trim() || data.description.trim() || data.price.trim() ||
    data.category || data.location.trim() || data.phone.trim(),
  );
}

const asString = (value: unknown): string => (typeof value === "string" ? value : "");

export function readDraft(): StoredPublishDraft | null {
  try {
    const raw = window.localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredPublishDraft>;
    if (parsed?.version !== 1 || !parsed.form) return null;
    const form: ListingFormData = {
      title: asString(parsed.form.title),
      description: asString(parsed.form.description),
      price: asString(parsed.form.price),
      category: asString(parsed.form.category),
      location: asString(parsed.form.location),
      condition: parsed.form.condition === "new" ? "new" : "used",
      phone: asString(parsed.form.phone),
    };
    if (!draftHasContent(form)) return null;
    return {
      version: 1,
      source: parsed.source === "duplicate" ? "duplicate" : "draft",
      sourceListingId: parsed.sourceListingId,
      savedAt: asString(parsed.savedAt) || new Date().toISOString(),
      form,
      category_id: parsed.category_id ?? null,
      images: Array.isArray(parsed.images)
        ? parsed.images.filter((u): u is string => typeof u === "string" && u.length > 0)
        : [],
      originalCondition: parsed.originalCondition,
    };
  } catch {
    return null;
  }
}

/** Autosave : seules les photos déjà hébergées (URLs) sont conservées. */
export function writeDraft(data: ListingFormData, hostedImages: string[]): string {
  const savedAt = new Date().toISOString();
  const draft: StoredPublishDraft = {
    version: 1,
    source: "draft",
    savedAt,
    form: data,
    category_id: categoryIdByName(data.category),
    images: hostedImages,
  };
  try {
    window.localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    /* stockage plein ou indisponible : le brouillon est un confort, pas un blocage */
  }
  return savedAt;
}

export function clearDraft(): void {
  try {
    window.localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* rien à faire */
  }
}
