import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, MapPin, Phone, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FormDataForPreview {
  title: string;
  description: string;
  price: string;
  category: string;
  location: string;
  condition: "new" | "used";
  phone: string;
  imageUrls: string[];
}

interface ListingPreviewProps {
  formData: FormDataForPreview;
  isOpen: boolean;
  onClose: () => void;
  userFullName?: string;
}

/**
 * Aperçu plein écran de l'annonce telle que la verront les acheteurs (V4).
 * Aucune donnée inventée : seuls les champs saisis sont affichés.
 */
const ListingPreview = ({ formData, isOpen, onClose, userFullName }: ListingPreviewProps) => {
  const [currentImageIndex, setCurrentImageIndex] = useState(0);
  const [phoneRevealed, setPhoneRevealed] = useState(false);

  const images = formData.imageUrls;
  const safeIndex = Math.min(currentImageIndex, Math.max(images.length - 1, 0));

  useEffect(() => {
    if (!isOpen) return;
    setPhoneRevealed(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const price = Number(formData.price);
  const hasPrice = formData.price.trim() !== "" && Number.isFinite(price) && price > 0;

  return (
    <div
      className="fixed inset-0 z-50 overflow-y-auto bg-background"
      role="dialog"
      aria-modal="true"
      aria-label="Aperçu de votre annonce"
    >
      <div className="sticky top-0 z-10 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="container mx-auto flex max-w-5xl items-center justify-between gap-4 px-4 py-3">
          <div className="min-w-0">
            <h2 className="truncate text-section font-semibold text-foreground">
              Aperçu de votre annonce
            </h2>
            <p className="text-meta text-muted-foreground">
              Voici comment elle apparaîtra aux acheteurs.
            </p>
          </div>
          <Button
            type="button"
            variant="outline"
            onClick={onClose}
            className="h-11 shrink-0 font-semibold"
          >
            <X className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
            Fermer l'aperçu
          </Button>
        </div>
      </div>

      <main className="container mx-auto max-w-5xl px-4 py-6">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="space-y-6">
            {/* Galerie */}
            <section className="overflow-hidden rounded-lg border border-border bg-card shadow-sm">
              <div className="relative aspect-[4/3] bg-muted">
                {images.length > 0 ? (
                  <img
                    src={images[safeIndex]}
                    alt={formData.title.trim() || "Photo de l'annonce"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center text-meta text-muted-foreground">
                    Aucune photo pour le moment
                  </div>
                )}
                {images.length > 1 && (
                  <>
                    <button
                      type="button"
                      aria-label="Photo précédente"
                      onClick={() =>
                        setCurrentImageIndex((safeIndex - 1 + images.length) % images.length)
                      }
                      className="absolute left-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-card/95 text-foreground shadow-sm"
                    >
                      <ChevronLeft className="h-5 w-5" strokeWidth={2} />
                    </button>
                    <button
                      type="button"
                      aria-label="Photo suivante"
                      onClick={() => setCurrentImageIndex((safeIndex + 1) % images.length)}
                      className="absolute right-2 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-card/95 text-foreground shadow-sm"
                    >
                      <ChevronRight className="h-5 w-5" strokeWidth={2} />
                    </button>
                    <span className="tnum absolute bottom-2 right-2 rounded bg-pine/85 px-1.5 py-0.5 text-caption font-medium text-pine-foreground">
                      {safeIndex + 1}/{images.length}
                    </span>
                  </>
                )}
              </div>
              {images.length > 1 && (
                <div className="flex gap-2 overflow-x-auto p-3 scrollbar-none">
                  {images.map((image, index) => (
                    <button
                      key={`${image}-${index}`}
                      type="button"
                      onClick={() => setCurrentImageIndex(index)}
                      aria-label={`Voir la photo ${index + 1}`}
                      className={cn(
                        "h-16 w-16 shrink-0 overflow-hidden rounded-md border-2",
                        index === safeIndex ? "border-primary" : "border-transparent",
                      )}
                    >
                      <img src={image} alt="" className="h-full w-full object-cover" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {/* Détails */}
            <section className="rounded-lg border border-border bg-card p-4 shadow-sm sm:p-6">
              <p className="tnum text-page font-bold text-foreground">
                {hasPrice ? (
                  <>
                    {price.toLocaleString("fr-FR").replace(/,/g, " ")}{" "}
                    <span className="text-meta font-medium text-muted-foreground">F CFA</span>
                  </>
                ) : (
                  <span className="text-muted-foreground">Prix à indiquer</span>
                )}
              </p>
              <h3 className="mt-1 text-section font-semibold text-foreground">
                {formData.title.trim() || "Titre de votre annonce"}
              </h3>
              <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta text-muted-foreground">
                <span className="flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {formData.location.trim() || "Ville à indiquer"}
                </span>
                {formData.category && <span>{formData.category}</span>}
                <span>{formData.condition === "new" ? "Neuf" : "Occasion"}</span>
              </p>
              <div className="mt-5 border-t border-border pt-4">
                <h4 className="mb-1.5 text-ui font-semibold text-foreground">Description</h4>
                <p className="whitespace-pre-wrap text-body text-muted-foreground">
                  {formData.description.trim() || "Aucune description pour le moment."}
                </p>
              </div>
            </section>
          </div>

          {/* Vendeur et contact */}
          <aside className="space-y-4 lg:sticky lg:top-24">
            <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <h4 className="section-rule mb-3 text-ui font-semibold text-foreground">Vendeur</h4>
              <div className="flex items-center gap-3">
                <span
                  aria-hidden
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-pine text-body font-bold text-pine-foreground"
                >
                  {(userFullName?.trim().charAt(0) || "V").toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-body font-semibold text-foreground">
                    {userFullName?.trim() || "Vous"}
                  </p>
                  {formData.location.trim() && (
                    <p className="truncate text-meta text-muted-foreground">
                      {formData.location.trim()}
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-4">
                {formData.phone.trim() ? (
                  phoneRevealed ? (
                    <p className="tnum flex h-11 items-center justify-center gap-2 rounded-md border border-border bg-muted/50 text-body font-semibold text-foreground">
                      <Phone className="h-4 w-4" strokeWidth={1.75} />
                      {formData.phone.trim()}
                    </p>
                  ) : (
                    <Button
                      type="button"
                      className="h-11 w-full font-semibold"
                      onClick={() => setPhoneRevealed(true)}
                    >
                      <Phone className="mr-2 h-4 w-4" strokeWidth={1.75} />
                      Afficher le numéro
                    </Button>
                  )
                ) : (
                  <p className="text-meta text-muted-foreground">Numéro non renseigné.</p>
                )}
              </div>
            </section>

            <section className="rounded-lg border border-border bg-card p-4 shadow-sm">
              <h4 className="mb-2 text-ui font-semibold text-foreground">Conseils de sécurité</h4>
              <ul className="list-disc space-y-1 pl-4 text-meta text-muted-foreground">
                <li>Rencontrez l'acheteur dans un lieu public.</li>
                <li>Vérifiez le paiement avant de remettre l'article.</li>
                <li>Ne partagez jamais vos codes de paiement mobile.</li>
              </ul>
            </section>

            <Button
              type="button"
              variant="outline"
              onClick={onClose}
              className="h-11 w-full font-semibold"
            >
              Retour au formulaire
            </Button>
          </aside>
        </div>
      </main>
    </div>
  );
};

export default ListingPreview;
