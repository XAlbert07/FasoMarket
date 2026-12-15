import { useEffect, useState } from "react";
import { WifiOff } from "lucide-react";

/**
 * Bandeau hors-ligne discret : apparaît quand la connexion tombe,
 * disparaît dès son retour. Écoute les événements online/offline
 * du navigateur, aucune requête réseau.
 */
export const OfflineBanner = () => {
  const [offline, setOffline] = useState(
    () => typeof navigator !== "undefined" && !navigator.onLine
  );

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener("offline", goOffline);
    window.addEventListener("online", goOnline);
    return () => {
      window.removeEventListener("offline", goOffline);
      window.removeEventListener("online", goOnline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div
      role="status"
      className="fixed inset-x-0 top-0 z-[100] flex items-center justify-center gap-2 bg-foreground px-4 py-2 text-center text-ui font-medium text-background"
    >
      <WifiOff className="h-4 w-4 shrink-0" aria-hidden />
      <span>Pas de connexion. Vérifiez votre réseau, vos données restent sur l'appareil.</span>
    </div>
  );
};

export default OfflineBanner;
