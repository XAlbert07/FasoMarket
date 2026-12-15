import type { Listing } from "@/types/database";
import {
  clearDraftPhotos,
  countDraftPhotos,
  draftRecordToFile,
  loadDraftPhotos,
  saveDraftPhotos,
  type DraftDbResult,
} from "@/lib/draftDb";
import {
  MAX_PHOTOS,
  newPhotoId,
  type PhotoItem,
} from "@/components/publish/publishForm";

/**
 * Brouillon de publication local, écrit par « Dupliquer » (Mes annonces)
 * et destiné à être relu par la page /publish pour pré-remplir le formulaire.
 *
 * Clé localStorage : `fasomarket:publish-draft:v1`
 * Le champ `form` reprend exactement la forme du formData de PublishListing
 * (title, description, price en chaîne, category = nom de catégorie,
 * location, condition "new" | "used", phone). Les champs hors formulaire
 * (category_id, images déjà hébergées, annonce source) sont à côté pour
 * que la zone Publier puisse les exploiter sans deviner.
 */
export const PUBLISH_DRAFT_KEY = "fasomarket:publish-draft:v1";

export interface PublishDraft {
  version: 1;
  source: "duplicate";
  sourceListingId: string;
  savedAt: string;
  form: {
    title: string;
    description: string;
    price: string;
    category: string;
    location: string;
    condition: "new" | "used";
    phone: string;
  };
  category_id: string | null;
  /** URLs des photos déjà hébergées de l'annonce source. */
  images: string[];
  /** État d'origine complet (new | used | refurbished). */
  originalCondition: Listing["condition"];
}

export const saveDuplicateDraft = (listing: Listing): PublishDraft => {
  const draft: PublishDraft = {
    version: 1,
    source: "duplicate",
    sourceListingId: listing.id,
    savedAt: new Date().toISOString(),
    form: {
      title: listing.title,
      description: listing.description ?? "",
      price: String(listing.price ?? ""),
      category: listing.categories?.name ?? listing.category ?? "",
      location: listing.location ?? "",
      // Le formulaire de publication ne connaît que new/used.
      condition: listing.condition === "new" ? "new" : "used",
      phone: listing.contact_phone ?? listing.contact_whatsapp ?? "",
    },
    category_id: listing.category_id ?? null,
    images: listing.images ?? [],
    originalCondition: listing.condition,
  };
  try {
    localStorage.setItem(PUBLISH_DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Stockage indisponible : la navigation vers /publish reste utile.
  }
  return draft;
};

/* ------------------------------------------------------------------ */
/* Photos locales du brouillon (V5) : IndexedDB, voir src/lib/draftDb  */
/* Le texte reste dans la clé localStorage V4 ci-dessus ; seules les    */
/* photos de l'appareil vivent en IndexedDB (blobs + métadonnées).     */
/* ------------------------------------------------------------------ */

export { clearDraftPhotos, countDraftPhotos };
export type { DraftDbResult };

/** Sauvegarde les photos locales (avec leur rang dans la grille complète). */
export const saveLocalDraftPhotos = (
  photos: PhotoItem[],
): Promise<DraftDbResult> =>
  saveDraftPhotos(
    photos.flatMap((photo, position) =>
      photo.file ? [{ id: photo.id, file: photo.file, position }] : [],
    ),
  );

export interface RestoredDraftPhoto {
  item: PhotoItem;
  position: number;
}

/** Photos locales restaurées, URLs d'aperçu recréées. */
export const loadRestoredDraftPhotos = async (): Promise<
  RestoredDraftPhoto[]
> => {
  const records = await loadDraftPhotos();
  return records.map((record) => {
    const file = draftRecordToFile(record);
    return {
      position: record.position,
      item: {
        id: record.id,
        previewUrl: URL.createObjectURL(file),
        file,
      },
    };
  });
};

/**
 * Fusionne photos déjà hébergées (URLs du brouillon texte) et photos
 * locales restaurées (IndexedDB) en gardant l'ordre d'origine :
 * les locales reprennent leur rang, les hébergées comblent les places
 * restantes dans leur ordre.
 */
export const mergeDraftPhotoItems = (
  hostedUrls: string[],
  restored: RestoredDraftPhoto[],
): PhotoItem[] => {
  const total = Math.min(MAX_PHOTOS, hostedUrls.length + restored.length);
  const slots: Array<PhotoItem | null> = Array.from({ length: total }, () => null);
  for (const { item, position } of restored) {
    let index = Math.min(Math.max(position, 0), total - 1);
    while (index < total && slots[index]) index += 1;
    if (index >= total) {
      index = slots.findIndex((slot) => slot === null);
    }
    if (index >= 0) slots[index] = item;
  }
  let hostedIndex = 0;
  return slots.map((slot) => {
    if (slot) return slot;
    const url = hostedUrls[hostedIndex];
    hostedIndex += 1;
    return { id: newPhotoId(), previewUrl: url, remoteUrl: url };
  });
};
