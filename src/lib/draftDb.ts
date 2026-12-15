/**
 * Photos locales du brouillon de publication, stockées en IndexedDB (V5).
 *
 * Le brouillon texte reste en localStorage sous la clé V4
 * `fasomarket:publish-draft:v1` (rétrocompatible, inchangée). Seules les
 * photos choisies sur l'appareil — impossibles à mettre en localStorage —
 * vivent ici, pour survivre à un rechargement ou une coupure.
 *
 * Schéma IndexedDB
 * ----------------
 * Base : "fasomarket-drafts" (version 1)
 * Magasin d'objets : "draft-photos", clé primaire `id` (l'id de PhotoItem).
 * Index : "by-position" sur `position` (ordre d'affichage, 0 = couverture).
 * Enregistrement :
 *   {
 *     id: string,            // id de la photo dans le formulaire
 *     position: number,      // ordre dans la grille
 *     blob: Blob,            // le fichier photo (déjà compressé si possible)
 *     name: string,          // nom de fichier d'origine
 *     type: string,          // type MIME
 *     size: number,          // octets
 *     lastModified: number,  // horodatage du fichier
 *     savedAt: string,       // ISO, dernière écriture du brouillon photos
 *   }
 *
 * Un seul brouillon de publication à la fois (comme la clé localStorage) :
 * chaque sauvegarde remplace l'ensemble des photos. Toutes les fonctions
 * sont tolérantes aux erreurs (quota, navigation privée, IDB absent) :
 * elles retournent un résultat explicite au lieu de lever, pour ne jamais
 * bloquer la publication ni perdre le brouillon texte.
 */

export interface DraftPhotoRecord {
  id: string;
  position: number;
  blob: Blob;
  name: string;
  type: string;
  size: number;
  lastModified: number;
  savedAt: string;
}

export interface DraftPhotoInput {
  id: string;
  file: File;
  /** Rang dans la grille complète (photos hébergées comprises), pour
   *  restaurer l'ordre exact. Par défaut : rang dans la liste fournie. */
  position?: number;
}

export type DraftDbResult =
  | { ok: true; count: number }
  | { ok: false; reason: "unavailable" | "quota" | "error"; message: string };

const DB_NAME = "fasomarket-drafts";
const DB_VERSION = 1;
const STORE_NAME = "draft-photos";

const UNAVAILABLE: DraftDbResult = {
  ok: false,
  reason: "unavailable",
  message:
    "Le stockage des photos du brouillon n'est pas disponible sur ce navigateur. Le texte du brouillon reste enregistré.",
};

let dbPromise: Promise<IDBDatabase> | null = null;

const openDb = (): Promise<IDBDatabase> => {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB indisponible"));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
        store.createIndex("by-position", "position", { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      // Si une autre page demande une montée de version, ne pas bloquer.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => reject(request.error ?? new Error("IndexedDB"));
    request.onblocked = () => reject(new Error("IndexedDB bloqué"));
  });
  // Ne pas garder en cache un échec : un nouvel essai reste possible.
  dbPromise.catch(() => {
    dbPromise = null;
  });
  return dbPromise;
};

const runTransaction = async <T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T> | void,
): Promise<T | undefined> => {
  const db = await openDb();
  return new Promise<T | undefined>((resolve, reject) => {
    const transaction = db.transaction(STORE_NAME, mode);
    const store = transaction.objectStore(STORE_NAME);
    let request: IDBRequest<T> | void;
    try {
      request = work(store);
    } catch (error) {
      reject(error);
      return;
    }
    let result: T | undefined;
    if (request) {
      request.onsuccess = () => {
        result = request.result;
      };
      request.onerror = () =>
        reject(request.error ?? new Error("IndexedDB"));
    }
    transaction.oncomplete = () => resolve(result);
    transaction.onerror = () =>
      reject(transaction.error ?? new Error("IndexedDB"));
    transaction.onabort = () =>
      reject(transaction.error ?? new Error("IndexedDB annulé"));
  });
};

const toResult = (error: unknown): DraftDbResult => {
  const name =
    error instanceof DOMException ? error.name : "";
  if (name === "QuotaExceededError") {
    return {
      ok: false,
      reason: "quota",
      message:
        "Espace de stockage insuffisant pour garder les photos du brouillon sur cet appareil. Le texte du brouillon reste enregistré ; les photos devront être rajoutées.",
    };
  }
  if (typeof indexedDB === "undefined") return UNAVAILABLE;
  return {
    ok: false,
    reason: "error",
    message:
      "Les photos du brouillon n'ont pas pu être gardées sur cet appareil. Le texte du brouillon reste enregistré.",
  };
};

/**
 * Remplace l'ensemble des photos locales du brouillon par la liste donnée,
 * dans l'ordre (position 0 = couverture). Liste vide = magasin vidé.
 */
export async function saveDraftPhotos(
  photos: DraftPhotoInput[],
): Promise<DraftDbResult> {
  try {
    const savedAt = new Date().toISOString();
    await runTransaction("readwrite", (store) => {
      store.clear();
      photos.forEach((photo, index) => {
        const record: DraftPhotoRecord = {
          id: photo.id,
          position: photo.position ?? index,
          blob: photo.file,
          name: photo.file.name,
          type: photo.file.type,
          size: photo.file.size,
          lastModified: photo.file.lastModified,
          savedAt,
        };
        store.put(record);
      });
    });
    return { ok: true, count: photos.length };
  } catch (error) {
    return toResult(error);
  }
}

/** Photos locales du brouillon, triées par position. [] si aucune/erreur. */
export async function loadDraftPhotos(): Promise<DraftPhotoRecord[]> {
  try {
    const records = await runTransaction<DraftPhotoRecord[]>(
      "readonly",
      (store) => store.getAll() as IDBRequest<DraftPhotoRecord[]>,
    );
    return (records ?? [])
      .filter((record) => record && record.blob instanceof Blob)
      .sort((a, b) => a.position - b.position);
  } catch {
    return [];
  }
}

/** Nombre de photos locales gardées, sans charger les blobs en mémoire UI. */
export async function countDraftPhotos(): Promise<number> {
  try {
    const count = await runTransaction<number>("readonly", (store) =>
      store.count(),
    );
    return count ?? 0;
  } catch {
    return 0;
  }
}

/** Supprime les photos du brouillon (publication réussie ou abandon). */
export async function clearDraftPhotos(): Promise<DraftDbResult> {
  try {
    await runTransaction("readwrite", (store) => {
      store.clear();
    });
    return { ok: true, count: 0 };
  } catch (error) {
    return toResult(error);
  }
}

/** Reconstruit un File utilisable par le formulaire depuis un enregistrement. */
export function draftRecordToFile(record: DraftPhotoRecord): File {
  return new File([record.blob], record.name || "photo.jpg", {
    type: record.type || record.blob.type || "image/jpeg",
    lastModified: record.lastModified || Date.now(),
  });
}
