import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Leaf } from "lucide-react";
import { isEcoModeActive, subscribeEcoMode } from "@/lib/ecoMode";
import { cn } from "@/lib/utils";

/**
 * Indicateur discret du mode éco-données : visible seulement quand le
 * mode est actif. Le clic mène au réglage dans Mon profil.
 * À monter par le coordinateur dans App/Header (zone 3 ne touche pas
 * ces fichiers).
 */
export default function EcoIndicator({ className }: { className?: string }) {
  const [active, setActive] = useState<boolean>(() => isEcoModeActive());

  useEffect(() => {
    const refresh = () => setActive(isEcoModeActive());
    refresh();
    return subscribeEcoMode(refresh);
  }, []);

  if (!active) return null;

  return (
    <Link
      to="/my-profile"
      className={cn(
        "inline-flex min-h-9 items-center gap-1.5 rounded-full border border-primary/30 bg-primary/5 px-3 py-1 text-meta font-medium text-primary transition-colors hover:bg-primary/10",
        className,
      )}
      aria-label="Mode éco-données actif. Ouvrir le réglage dans Mon profil."
    >
      <Leaf className="h-3.5 w-3.5" strokeWidth={2} aria-hidden="true" />
      Mode éco-données
    </Link>
  );
}
