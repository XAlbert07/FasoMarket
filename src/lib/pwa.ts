/**
 * PWA FasoMarket (V5, zone application installée).
 *
 * Trois responsabilités, aucune requête réseau, aucune donnée envoyée :
 * 1. Badge d'icône (Badging API) synchronisé avec les messages non lus.
 * 2. Capture de `beforeinstallprompt` dès l'import du module, pour ne
 *    pas rater l'événement s'il arrive avant le montage de React, et
 *    pour empêcher la mini-infobar du navigateur : l'invitation est
 *    proposée par InstallPrompt, au bon moment.
 * 3. Mémoire locale de l'invitation : visites, refus (14 jours),
 *    installation définitive. Uniquement localStorage/sessionStorage.
 */

/* ------------------------------------------------------------------ */
/* Badge d'icône                                                       */
/* ------------------------------------------------------------------ */

/* Badging API : absente de certains lib.dom, toujours optionnelle. */
interface NavigatorWithBadge {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
}

/**
 * Reflète le compteur de messages non lus sur l'icône de l'application
 * installée. Effacé à zéro. Silencieux partout où l'API n'existe pas
 * (Firefox, Safari iOS < 16.4, navigateur sans application installée…)
 * ou si le navigateur refuse (promesse rejetée ignorée).
 *
 * Source du compteur : le `unreadCount` du Header V4 (count head sur
 * `messages`, receiver_id + read=false + message_type=user), rafraîchi
 * au changement de page et au retour sur l'onglet. Aucune requête
 * supplémentaire, pas de polling.
 */
export function syncAppBadge(count: number): void {
  if (typeof navigator === "undefined") return;
  const nav = navigator as Navigator & NavigatorWithBadge;
  try {
    if (count > 0) {
      void nav.setAppBadge?.(count)?.catch(() => undefined);
    } else {
      void nav.clearAppBadge?.()?.catch(() => undefined);
    }
  } catch {
    /* API absente ou refusée : on ne dit rien, l'app continue. */
  }
}

/* ------------------------------------------------------------------ */
/* État local de l'invitation à installer                              */
/* ------------------------------------------------------------------ */

const DISMISSED_KEY = "fasomarket:install-dismissed-at:v1";
const VISITS_KEY = "fasomarket:install-visits:v1";
const INSTALLED_KEY = "fasomarket:installed:v1";
const SESSION_COUNTED_KEY = "fasomarket:install-session-counted:v1";

/** Après un refus, on ne repropose pas avant ce délai. */
export const INSTALL_DISMISS_DAYS = 14;
/** Première visite : engagement = 45 secondes passées dans la session. */
export const INSTALL_ENGAGEMENT_MS = 45_000;
/** À partir de la 2e visite : jamais sur le premier écran, 8 s minimum. */
export const INSTALL_MIN_DELAY_MS = 8_000;

function storageGet(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function storageSet(key: string, value: string): void {
  try {
    window.localStorage.setItem(key, value);
  } catch {
    /* Stockage indisponible (navigation privée stricte) : sans effet. */
  }
}

/**
 * Compte une visite par session d'onglet et renvoie le total.
 * Sert de signe d'engagement : la 2e visite vaut intention de revenir.
 */
export function recordVisit(): number {
  const current = Number(storageGet(VISITS_KEY) ?? 0) || 0;
  try {
    if (window.sessionStorage.getItem(SESSION_COUNTED_KEY)) return current;
    window.sessionStorage.setItem(SESSION_COUNTED_KEY, "1");
  } catch {
    return current + 1;
  }
  const next = current + 1;
  storageSet(VISITS_KEY, String(next));
  return next;
}

/** Vrai si l'utilisateur a refusé il y a moins de 14 jours. */
export function isInstallDismissed(): boolean {
  const at = Number(storageGet(DISMISSED_KEY) ?? 0);
  if (!at) return false;
  return Date.now() - at < INSTALL_DISMISS_DAYS * 24 * 60 * 60 * 1000;
}

export function dismissInstall(): void {
  storageSet(DISMISSED_KEY, String(Date.now()));
}

/** Installation confirmée : ne plus jamais proposer. */
export function markInstalled(): void {
  storageSet(INSTALLED_KEY, "1");
}

export function wasInstalled(): boolean {
  return storageGet(INSTALLED_KEY) === "1";
}

/** L'app tourne déjà en mode installé (plein écran, sans navigateur). */
export function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const iosStandalone =
    (navigator as Navigator & { standalone?: boolean }).standalone === true;
  return (
    iosStandalone ||
    window.matchMedia?.("(display-mode: standalone)").matches === true
  );
}

/**
 * Safari iOS/iPadOS : pas de `beforeinstallprompt`, l'ajout passe par
 * Partager → « Sur l'écran d'accueil ». On exclut les autres navigateurs
 * iOS et les webviews d'applications, où ce chemin n'existe pas ou
 * n'aboutit pas au même endroit.
 */
export function isIosSafari(): boolean {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  const appleMobile = /iPhone|iPad|iPod/.test(ua);
  /* iPadOS récent se présente comme un Mac, mais avec un écran tactile. */
  const ipadDesktopUa =
    navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;
  if (!appleMobile && !ipadDesktopUa) return false;
  if (/CriOS|FxiOS|EdgiOS|OPiOS|FBAN|FBAV|Instagram|Line\//.test(ua)) {
    return false;
  }
  return /Safari/.test(ua);
}

/* ------------------------------------------------------------------ */
/* Capture de beforeinstallprompt                                      */
/* ------------------------------------------------------------------ */

export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

let deferredPrompt: BeforeInstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function notifyInstallListeners(): void {
  listeners.forEach((listener) => listener());
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (event) => {
    /* Pas de prompt navigateur par défaut : on garde l'événement et
       InstallPrompt le déclenche après un signe d'engagement. */
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notifyInstallListeners();
  });
  window.addEventListener("appinstalled", () => {
    deferredPrompt = null;
    markInstalled();
    notifyInstallListeners();
  });
}

export function hasDeferredInstallPrompt(): boolean {
  return deferredPrompt !== null;
}

/** S'abonner aux changements (événement capté, installation faite). */
export function subscribeInstallPrompt(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Déclenche le prompt natif d'installation. L'événement capturé ne
 * sert qu'une fois : il est consommé quel que soit le résultat.
 */
export async function promptInstall(): Promise<
  "accepted" | "dismissed" | "unavailable"
> {
  if (!deferredPrompt) return "unavailable";
  const event = deferredPrompt;
  deferredPrompt = null;
  notifyInstallListeners();
  try {
    await event.prompt();
    const choice = await event.userChoice;
    if (choice.outcome === "accepted") markInstalled();
    return choice.outcome;
  } catch {
    return "unavailable";
  }
}
