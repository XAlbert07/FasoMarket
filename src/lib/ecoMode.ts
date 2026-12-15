/**
 * Mode éco-données (V5, terrain Burkina).
 *
 * Préférence persistée en localStorage : "auto" | "on" | "off".
 * - "on"   : toujours actif.
 * - "off"  : jamais actif.
 * - "auto" : actif si le navigateur signale une connexion lente ou
 *            l'économie de données (navigator.connection : saveData,
 *            effectiveType "slow-2g" ou "2g"). Les changements de
 *            connexion sont écoutés et rediffusés.
 *
 * Quand le mode est actif, les images Supabase Storage publiques sont
 * demandées en version réduite via la transformation d'image Storage
 * (/storage/v1/render/image/public/…?width=…&quality=…&resize=contain),
 * ce qui ne requiert aucun changement de base de données : c'est le CDN
 * Storage qui redimensionne à la volée. Toute URL non reconnue comme
 * URL publique Storage est retournée inchangée.
 *
 * Événement diffusé à chaque changement d'état effectif ou de
 * préférence : "fasomarket:eco-changed" sur window.
 */

export type EcoPreference = "auto" | "on" | "off";

export const ECO_CHANGED_EVENT = "fasomarket:eco-changed";

const STORAGE_KEY = "fasomarket:eco-mode:v1";

/** Largeur par défaut demandée en mode éco quand l'appelant n'en précise pas. */
export const ECO_DEFAULT_WIDTH = 480;
/** Qualité JPEG/WebP demandée à la transformation Storage en mode éco. */
export const ECO_IMAGE_QUALITY = 55;

interface NetworkInformationLike extends EventTarget {
  saveData?: boolean;
  effectiveType?: string;
}

const getConnection = (): NetworkInformationLike | null => {
  if (typeof navigator === "undefined") return null;
  const nav = navigator as Navigator & {
    connection?: NetworkInformationLike;
    mozConnection?: NetworkInformationLike;
    webkitConnection?: NetworkInformationLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection ?? null;
};

export function getEcoPreference(): EcoPreference {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === "on" || raw === "off" || raw === "auto") return raw;
  } catch {
    /* stockage indisponible : préférence par défaut */
  }
  return "auto";
}

export function setEcoPreference(preference: EcoPreference): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, preference);
  } catch {
    /* stockage indisponible : la préférence vaut pour la session via l'événement */
  }
  notifyEcoChanged();
}

/** La connexion actuelle justifie-t-elle le mode éco en réglage "auto" ? */
export function connectionLooksSlow(): boolean {
  const connection = getConnection();
  if (!connection) return false;
  if (connection.saveData) return true;
  const type = connection.effectiveType;
  return type === "slow-2g" || type === "2g";
}

export function isEcoModeActive(): boolean {
  const preference = getEcoPreference();
  if (preference === "on") return true;
  if (preference === "off") return false;
  return connectionLooksSlow();
}

const notifyEcoChanged = (): void => {
  try {
    window.dispatchEvent(new Event(ECO_CHANGED_EVENT));
  } catch {
    /* environnement sans window : rien à diffuser */
  }
};

/**
 * S'abonne aux changements (préférence, connexion, autre onglet).
 * Retourne la fonction de désabonnement.
 */
export function subscribeEcoMode(callback: () => void): () => void {
  if (typeof window === "undefined") return () => undefined;

  const onEvent = () => callback();
  window.addEventListener(ECO_CHANGED_EVENT, onEvent);

  const onStorage = (event: StorageEvent) => {
    if (event.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);

  const connection = getConnection();
  const onConnectionChange = () => {
    // En "auto", un changement de connexion peut activer/couper le mode.
    notifyEcoChanged();
  };
  connection?.addEventListener?.("change", onConnectionChange);

  return () => {
    window.removeEventListener(ECO_CHANGED_EVENT, onEvent);
    window.removeEventListener("storage", onStorage);
    connection?.removeEventListener?.("change", onConnectionChange);
  };
}

/**
 * Version éco d'une URL d'image.
 *
 * Reconnaît les URLs publiques Supabase Storage :
 *   https://<projet>.supabase.co/storage/v1/object/public/<bucket>/<chemin>
 * et les réécrit vers la transformation d'image :
 *   https://<projet>.supabase.co/storage/v1/render/image/public/<bucket>/<chemin>
 *     ?width=<width>&quality=55&resize=contain
 *
 * Toute autre URL (blob:, data:, autre hébergeur, URL déjà transformée)
 * est retournée inchangée. Ne vérifie pas si le mode éco est actif :
 * c'est à l'appelant de décider (voir OptimizedImageDisplay).
 */
export function ecoImageUrl(url: string, width: number = ECO_DEFAULT_WIDTH): string {
  if (!url) return url;
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return url; // URL relative, blob:, data:… : inchangée
  }
  const marker = "/storage/v1/object/public/";
  const index = parsed.pathname.indexOf(marker);
  if (index === -1) return url;

  const objectPath = parsed.pathname.slice(index + marker.length);
  if (!objectPath) return url;

  const safeWidth = Math.max(80, Math.round(width) || ECO_DEFAULT_WIDTH);
  const render = new URL(
    `${parsed.origin}/storage/v1/render/image/public/${objectPath}`,
  );
  render.searchParams.set("width", String(safeWidth));
  render.searchParams.set("quality", String(ECO_IMAGE_QUALITY));
  render.searchParams.set("resize", "contain");
  return render.toString();
}
