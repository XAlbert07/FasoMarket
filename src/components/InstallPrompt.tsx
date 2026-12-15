import { useCallback, useEffect, useState } from "react";
import { useLocation } from "react-router-dom";
import { Share, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  INSTALL_ENGAGEMENT_MS,
  INSTALL_MIN_DELAY_MS,
  dismissInstall,
  hasDeferredInstallPrompt,
  isInstallDismissed,
  isIosSafari,
  isStandalone,
  promptInstall,
  recordVisit,
  subscribeInstallPrompt,
  wasInstalled,
} from "@/lib/pwa";

/**
 * Invitation à installer FasoMarket (V5).
 *
 * Quand : jamais au premier écran. L'invitation n'apparaît qu'après un
 * signe d'engagement — 2e visite (et 8 secondes minimum dans la
 * session) ou 45 secondes passées dès la première visite. Un refus
 * (bouton, croix ou prompt natif refusé) est mémorisé 14 jours.
 * Une installation confirmée (`appinstalled` ou prompt accepté) fait
 * disparaître l'invitation définitivement, tout comme le mode
 * standalone détecté au chargement.
 *
 * Où : carte discrète en bas d'écran, au-dessus de la barre de
 * navigation basse mobile (4rem + zone sûre, z-40 sous son z-50),
 * en bas à droite sur desktop. Masquée sur l'authentification,
 * l'admin, la publication/édition, la messagerie et les écrans qui
 * ont leur propre barre d'action basse (détail annonce, vendeur) :
 * elle ne recouvre jamais une action en cours. Si le délai
 * d'engagement tombe sur un de ces écrans, elle attend le suivant.
 *
 * iOS Safari n'émet pas `beforeinstallprompt` : mêmes règles de
 * délai, mais des instructions sobres Partager → Sur l'écran
 * d'accueil, fermables, sans bouton d'installation.
 */
const HIDDEN_PREFIXES = [
  "/login",
  "/forgot-password",
  "/reset-password",
  "/auth",
  "/admin",
  "/publish",
  "/edit-listing",
  "/messages",
  "/listing/",
  "/seller-profile/",
];

export default function InstallPrompt() {
  const { pathname } = useLocation();
  const [promptReady, setPromptReady] = useState(hasDeferredInstallPrompt);
  const [engaged, setEngaged] = useState(false);
  const [closed, setClosed] = useState(false);
  const [ios] = useState(isIosSafari);

  /* L'événement peut arriver avant ou après le délai d'engagement. */
  useEffect(
    () =>
      subscribeInstallPrompt(() =>
        setPromptReady(hasDeferredInstallPrompt())
      ),
    []
  );

  useEffect(() => {
    const visits = recordVisit();
    if (isStandalone() || wasInstalled() || isInstallDismissed()) return;
    const delay = visits >= 2 ? INSTALL_MIN_DELAY_MS : INSTALL_ENGAGEMENT_MS;
    const timer = window.setTimeout(() => setEngaged(true), delay);
    return () => window.clearTimeout(timer);
  }, []);

  const dismiss = useCallback(() => {
    dismissInstall();
    setClosed(true);
  }, []);

  const install = useCallback(async () => {
    const outcome = await promptInstall();
    if (outcome === "dismissed") {
      /* Refus dans le prompt natif : même délai de 14 jours. */
      dismiss();
    } else {
      setClosed(true);
    }
  }, [dismiss]);

  if (closed || !engaged) return null;
  if (isStandalone() || wasInstalled()) return null;
  if (HIDDEN_PREFIXES.some((prefix) => pathname.startsWith(prefix))) {
    return null;
  }
  /* Sans prompt natif ni iOS Safari, il n'y a rien à proposer. */
  if (!promptReady && !ios) return null;

  const showIosInstructions = ios && !promptReady;

  return (
    <div
      role="dialog"
      aria-label="Installer FasoMarket"
      className="fixed inset-x-3 bottom-[calc(4.5rem+env(safe-area-inset-bottom,0px))] z-40 animate-in fade-in slide-in-from-bottom-3 duration-300 md:inset-x-auto md:bottom-6 md:right-6 md:w-[22rem]"
    >
      <div className="relative rounded-xl border border-border bg-card p-4 shadow-lg">
        <button
          type="button"
          onClick={dismiss}
          aria-label="Fermer"
          className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden />
        </button>

        <div className="flex items-start gap-3 pr-7">
          <img
            src="/icons/icon-192.png"
            alt=""
            className="h-11 w-11 shrink-0 rounded-lg border border-border"
          />
          <div>
            <p className="text-body font-semibold text-foreground">
              Installer FasoMarket
            </p>
            <p className="mt-0.5 text-meta text-muted-foreground">
              Accès direct depuis l'écran d'accueil, sans passer par le
              navigateur.
            </p>
          </div>
        </div>

        {showIosInstructions ? (
          <>
            <p className="mt-3 flex items-center gap-2 text-ui text-foreground">
              <Share className="h-4 w-4 shrink-0 text-primary" aria-hidden />
              <span>
                Touchez <strong className="font-semibold">Partager</strong>,
                puis{" "}
                <strong className="font-semibold">
                  « Sur l'écran d'accueil »
                </strong>
                .
              </span>
            </p>
            <div className="mt-3 flex justify-end">
              <Button type="button" size="sm" onClick={dismiss}>
                Compris
              </Button>
            </div>
          </>
        ) : (
          <div className="mt-3 flex items-center justify-end gap-2">
            <Button type="button" variant="ghost" size="sm" onClick={dismiss}>
              Plus tard
            </Button>
            <Button type="button" size="sm" onClick={install}>
              Installer
            </Button>
          </div>
        )}
      </div>
    </div>
  );
}
