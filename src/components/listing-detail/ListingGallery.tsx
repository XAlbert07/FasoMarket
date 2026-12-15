import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ChevronLeft, ChevronRight, Expand, ImageOff, X } from "lucide-react";
import { OptimizedImageDisplay } from "@/components/OptimizedImageDisplay";

interface ListingGalleryProps {
  title: string;
  images: string[];
  index: number;
  onIndexChange: (index: number) => void;
}

/** Variante pleine résolution quand l'URL porte un suffixe de variante. */
function originalUrl(url: string): string {
  return url.replace(/-(?:thumbnail|medium|large|original)\.webp$/i, "-original.webp");
}

const arrowClass =
  "absolute top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-foreground/60 text-background transition-colors hover:bg-foreground/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

const ListingGallery = ({ title, images, index, onIndexChange }: ListingGalleryProps) => {
  const [fullscreen, setFullscreen] = useState(false);
  const touchStartX = useRef<number | null>(null);
  const count = images.length;
  const safeIndex = count === 0 ? 0 : Math.min(index, count - 1);

  const go = useCallback(
    (direction: "prev" | "next") => {
      if (count <= 1) return;
      onIndexChange(
        direction === "next"
          ? (safeIndex + 1) % count
          : (safeIndex - 1 + count) % count,
      );
    },
    [count, safeIndex, onIndexChange],
  );

  // Plein écran : clavier (flèches, Échap) et blocage du défilement de fond.
  useEffect(() => {
    if (!fullscreen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFullscreen(false);
      if (e.key === "ArrowRight") go("next");
      if (e.key === "ArrowLeft") go("prev");
    };
    document.addEventListener("keydown", onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [fullscreen, go]);

  const onTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0].clientX;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    const delta = e.changedTouches[0].clientX - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(delta) < 40) return;
    go(delta < 0 ? "next" : "prev");
  };

  if (count === 0) {
    return (
      <div className="flex aspect-[4/3] flex-col items-center justify-center gap-2 rounded-[10px] border border-border bg-card text-muted-foreground sm:aspect-[16/10]">
        <ImageOff className="h-10 w-10" strokeWidth={1.5} />
        <p className="text-ui">Aucune photo pour cette annonce</p>
      </div>
    );
  }

  return (
    <div>
      <div
        className="relative aspect-[4/3] overflow-hidden rounded-[10px] border border-border bg-muted sm:aspect-[16/10]"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        <button
          type="button"
          onClick={() => setFullscreen(true)}
          className="block h-full w-full cursor-zoom-in focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"
          aria-label={`Voir la photo ${safeIndex + 1} en plein écran`}
        >
          <OptimizedImageDisplay
            key={images[safeIndex]}
            src={images[safeIndex]}
            alt={`${title} — photo ${safeIndex + 1} sur ${count}`}
            className="h-full w-full"
            aspectRatio="auto"
            quality="large"
            priority={safeIndex === 0}
          />
        </button>

        {count > 1 && (
          <>
            <button
              type="button"
              onClick={() => go("prev")}
              className={`${arrowClass} left-3`}
              aria-label="Photo précédente"
            >
              <ChevronLeft className="h-6 w-6" strokeWidth={2} />
            </button>
            <button
              type="button"
              onClick={() => go("next")}
              className={`${arrowClass} right-3`}
              aria-label="Photo suivante"
            >
              <ChevronRight className="h-6 w-6" strokeWidth={2} />
            </button>
          </>
        )}

        <span className="tnum absolute bottom-3 right-3 rounded-md bg-foreground/60 px-2 py-1 text-meta font-medium text-background">
          {safeIndex + 1} / {count}
        </span>
        <span className="pointer-events-none absolute bottom-3 left-3 hidden items-center gap-1.5 rounded-md bg-foreground/60 px-2 py-1 text-meta text-background md:flex">
          <Expand className="h-3.5 w-3.5" strokeWidth={2} />
          Plein écran
        </span>

        {count > 1 && (
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 items-center md:hidden">
            {images.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => onIndexChange(i)}
                aria-label={`Photo ${i + 1}`}
                aria-current={i === safeIndex}
                className="flex h-6 w-6 items-center justify-center"
              >
                <span
                  className={`h-1.5 rounded-full transition-all ${
                    i === safeIndex ? "w-5 bg-background" : "w-1.5 bg-background/50"
                  }`}
                />
              </button>
            ))}
          </div>
        )}
      </div>

      {count > 1 && (
        <div className="scrollbar-none mt-2.5 hidden gap-2 overflow-x-auto md:flex">
          {images.map((image, i) => (
            <button
              key={`${image}-${i}`}
              type="button"
              onClick={() => onIndexChange(i)}
              aria-label={`Afficher la photo ${i + 1}`}
              aria-current={i === safeIndex}
              className={`h-16 w-20 shrink-0 overflow-hidden rounded-md border-2 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                i === safeIndex
                  ? "border-primary opacity-100"
                  : "border-transparent opacity-60 hover:opacity-100"
              }`}
            >
              <OptimizedImageDisplay
                src={image}
                alt=""
                className="h-full w-full"
                aspectRatio="auto"
                quality="thumbnail"
              />
            </button>
          ))}
        </div>
      )}

      {fullscreen &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Photos de l'annonce : ${title}`}
            className="fixed inset-0 z-[100] flex flex-col bg-foreground"
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <div className="flex items-center justify-between px-4 py-3 text-background">
              <span className="tnum text-ui font-medium">
                {safeIndex + 1} / {count}
              </span>
              <button
                type="button"
                onClick={() => setFullscreen(false)}
                className="flex h-11 w-11 items-center justify-center rounded-full transition-colors hover:bg-background/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-background"
                aria-label="Fermer le plein écran"
                autoFocus
              >
                <X className="h-6 w-6" strokeWidth={2} />
              </button>
            </div>

            <div className="relative flex flex-1 items-center justify-center overflow-hidden px-2 pb-6 sm:px-16">
              <img
                key={images[safeIndex]}
                src={originalUrl(images[safeIndex])}
                alt={`${title} — photo ${safeIndex + 1} sur ${count}`}
                className="max-h-full max-w-full object-contain"
                draggable={false}
              />
              {count > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() => go("prev")}
                    className={`${arrowClass} left-2 bg-background/10 text-background hover:bg-background/20 sm:left-4`}
                    aria-label="Photo précédente"
                  >
                    <ChevronLeft className="h-6 w-6" strokeWidth={2} />
                  </button>
                  <button
                    type="button"
                    onClick={() => go("next")}
                    className={`${arrowClass} right-2 bg-background/10 text-background hover:bg-background/20 sm:right-4`}
                    aria-label="Photo suivante"
                  >
                    <ChevronRight className="h-6 w-6" strokeWidth={2} />
                  </button>
                </>
              )}
            </div>

            {count > 1 && (
              <div className="scrollbar-none flex justify-start gap-2 overflow-x-auto px-4 pb-5 sm:justify-center">
                {images.map((image, i) => (
                  <button
                    key={`${image}-${i}`}
                    type="button"
                    onClick={() => onIndexChange(i)}
                    aria-label={`Afficher la photo ${i + 1}`}
                    aria-current={i === safeIndex}
                    className={`h-14 w-[4.5rem] shrink-0 overflow-hidden rounded-md border-2 transition-opacity ${
                      i === safeIndex
                        ? "border-amber opacity-100"
                        : "border-transparent opacity-50 hover:opacity-100"
                    }`}
                  >
                    <img src={image} alt="" className="h-full w-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
};

export default ListingGallery;
