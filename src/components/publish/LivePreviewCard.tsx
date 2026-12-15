import { ImageOff, MapPin } from "lucide-react";
import type { ListingFormData, PhotoItem } from "./publishForm";

interface LivePreviewCardProps {
  formData: ListingFormData;
  photos: PhotoItem[];
  sellerName?: string;
}

/**
 * Carte annonce telle qu'elle apparaît dans les listes, mise à jour en direct
 * pendant la saisie. Mêmes tokens/typographie que les cartes V4 (photo d'abord,
 * prix 17/700 tabular, vendeur + ville visibles).
 */
const LivePreviewCard = ({ formData, photos, sellerName }: LivePreviewCardProps) => {
  const price = Number(formData.price);
  const hasPrice = formData.price.trim() !== "" && Number.isFinite(price) && price > 0;
  const cover = photos[0]?.previewUrl;

  return (
    <article className="card-lift overflow-hidden rounded-lg border border-border bg-card shadow-sm">
      <div className="relative aspect-[4/3] bg-muted">
        {cover ? (
          <img
            src={cover}
            alt={formData.title.trim() || "Photo de couverture de l'annonce"}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 text-muted-foreground">
            <ImageOff className="h-7 w-7" strokeWidth={1.75} />
            <span className="text-meta">Votre photo de couverture</span>
          </div>
        )}
        {photos.length > 1 && (
          <span className="tnum absolute bottom-2 right-2 rounded bg-pine/85 px-1.5 py-0.5 text-caption font-medium text-pine-foreground">
            {photos.length} photos
          </span>
        )}
      </div>

      <div className="space-y-1 p-3">
        <p className="tnum text-price font-bold text-foreground">
          {hasPrice ? (
            <>
              {price.toLocaleString("fr-FR").replace(/,/g, " ")}{" "}
              <span className="text-meta font-medium text-muted-foreground">F CFA</span>
            </>
          ) : (
            <span className="text-muted-foreground">Prix à indiquer</span>
          )}
        </p>
        <h3 className="line-clamp-2 min-h-10 text-card font-medium text-foreground">
          {formData.title.trim() || <span className="text-muted-foreground">Titre de votre annonce</span>}
        </h3>
        <p className="flex items-center gap-1 text-meta text-muted-foreground">
          <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
          <span className="truncate">
            {formData.location.trim() || "Ville à indiquer"}
            {formData.category ? ` · ${formData.category}` : ""}
            {` · ${formData.condition === "new" ? "Neuf" : "Occasion"}`}
          </span>
        </p>
        {sellerName && (
          <p className="truncate text-meta text-muted-foreground">Par {sellerName}</p>
        )}
      </div>
    </article>
  );
};

export default LivePreviewCard;
