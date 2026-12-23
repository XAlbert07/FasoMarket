import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { ChevronDown, GitCompareArrows, ImageIcon, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  clearCompare,
  getCompareItems,
  removeFromCompare,
  COMPARE_CHANGED_EVENT,
  COMPARE_MAX,
  type CompareSnapshot,
} from "@/lib/compare";
import CompareDialog from "./CompareDialog";

/**
 * Barre flottante du comparateur, montée une fois par le coordinateur
 * (App). Visible dès 1 annonce sélectionnée, masquable en pastille.
 *
 * Position : au-dessus de la barre de navigation basse mobile
 * (h-16, z-50) et de la barre d'action du détail annonce (z-40),
 * avec un z-index de 40 pour rester sous le header et les dialogues.
 */
const CompareBar = () => {
  const { pathname } = useLocation();
  const [items, setItems] = useState<CompareSnapshot[]>(() => getCompareItems());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [needSecond, setNeedSecond] = useState(false);
  const barRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => {
      setItems(getCompareItems());
      setNeedSecond(false);
    };
    window.addEventListener(COMPARE_CHANGED_EVENT, sync);
    // Sélection modifiée dans un autre onglet.
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(COMPARE_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  /* Masquée là où elle gênerait une action en cours (compositeur
     Messages, publication, authentification, admin). */
  const hidden =
    items.length === 0 ||
    ["/messages", "/publish", "/edit-listing", "/login", "/admin"].some((p) =>
      pathname.startsWith(p)
    );

  /* La barre est fixe : sans réserve en bas de page, elle recouvre
     le pied de page une fois arrivé tout en bas, et ses liens
     deviennent inatteignables. On réserve donc sous le contenu
     la hauteur mesurée de la barre + son décalage bas + une marge,
     le temps qu'elle est visible. */
  useEffect(() => {
    const bar = barRef.current;
    if (hidden || !bar) {
      document.body.style.paddingBottom = "";
      return;
    }
    const reserve = () => {
      const bottomOffset = Number.parseFloat(getComputedStyle(bar).bottom) || 0;
      document.body.style.paddingBottom = `${bar.offsetHeight + bottomOffset + 16}px`;
    };
    reserve();
    const observer = new ResizeObserver(reserve);
    observer.observe(bar);
    window.addEventListener("resize", reserve);
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", reserve);
      document.body.style.paddingBottom = "";
    };
  }, [hidden, collapsed, items.length]);

  if (hidden) return null;

  const positionClass =
    "fixed inset-x-3 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-40 sm:inset-x-auto sm:right-5 md:bottom-6";

  if (collapsed) {
    return (
      <div ref={barRef} className={cn(positionClass, "flex justify-end")}>
        <button
          type="button"
          onClick={() => setCollapsed(false)}
          aria-label={`Afficher la comparaison, ${items.length} annonce${items.length > 1 ? "s" : ""} sélectionnée${items.length > 1 ? "s" : ""}`}
          className="tnum inline-flex h-11 items-center gap-2 rounded-full border border-border bg-card px-4 text-ui font-semibold text-foreground shadow-md transition-colors hover:border-primary hover:text-primary"
        >
          <GitCompareArrows className="h-[18px] w-[18px] text-primary" strokeWidth={2} aria-hidden />
          Comparaison ({items.length})
        </button>
      </div>
    );
  }

  return (
    <>
      <div
        ref={barRef}
        className={cn(
          positionClass,
          "rounded-[10px] border border-border bg-card p-2.5 shadow-lg sm:w-[26rem]",
        )}
        role="region"
        aria-label="Annonces à comparer"
      >
        <div className="flex items-center gap-2.5">
          <ul className="flex shrink-0 items-center gap-1.5" aria-label="Sélection">
            {items.map((item) => (
              <li key={item.id} className="relative">
                {item.image ? (
                  <img
                    src={item.image}
                    alt=""
                    className="h-11 w-11 rounded-md border border-border object-cover"
                    loading="lazy"
                  />
                ) : (
                  <span className="flex h-11 w-11 items-center justify-center rounded-md border border-border bg-muted text-muted-foreground">
                    <ImageIcon className="h-5 w-5" strokeWidth={1.5} aria-hidden />
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => removeFromCompare(item.id)}
                  aria-label={`Retirer « ${item.title} » de la comparaison`}
                  className="absolute -right-1.5 -top-1.5 flex h-6 w-6 items-center justify-center rounded-full border border-border bg-card text-muted-foreground shadow-sm transition-colors hover:text-destructive"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
                </button>
              </li>
            ))}
          </ul>

          <div className="min-w-0 flex-1">
            <p className="tnum truncate text-ui font-semibold text-foreground">
              {items.length}/{COMPARE_MAX} à comparer
            </p>
            <p className="truncate text-meta text-muted-foreground" aria-live="polite">
              {needSecond
                ? "Ajoutez une deuxième annonce pour comparer."
                : items.length < 2
                  ? "Encore une annonce pour comparer."
                  : "Prêt à comparer."}
            </p>
          </div>

          <Button
            type="button"
            className="tnum h-11 shrink-0 px-3.5"
            onClick={() => {
              if (items.length < 2) {
                setNeedSecond(true);
                return;
              }
              setDialogOpen(true);
            }}
          >
            <GitCompareArrows className="h-[18px] w-[18px]" strokeWidth={2} aria-hidden />
            Comparer ({items.length})
          </Button>

          <div className="flex shrink-0 flex-col">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Masquer la barre de comparaison"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <ChevronDown className="h-4 w-4" strokeWidth={2} aria-hidden />
            </button>
            <button
              type="button"
              onClick={() => clearCompare()}
              aria-label="Tout effacer de la comparaison"
              className="flex h-8 w-8 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
            >
              <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden />
            </button>
          </div>
        </div>
      </div>

      <CompareDialog open={dialogOpen} onOpenChange={setDialogOpen} />
    </>
  );
};

export default CompareBar;
