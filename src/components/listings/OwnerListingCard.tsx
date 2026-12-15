import { ReactNode } from "react";
import { Link } from "react-router-dom";
import { Eye, Heart, ImageIcon, MapPin } from "lucide-react";
import { SmartImage } from "@/components/ui/SmartImage";
import { Listing } from "@/types/database";
import { cn, formatPrice } from "@/lib/utils";

interface OwnerListingCardProps {
  listing: Listing;
  statusBadge: ReactNode;
  /** Menu secondaire (coin haut droit de la photo), optionnel. */
  actionMenu?: ReactNode;
  /** Actions principales affichées en pied de carte. */
  footerActions?: ReactNode;
  /** Nombre réel de favoris reçus, si connu. */
  favoritesCount?: number;
  suspensionExplanation?: string;
  adminHint?: boolean;
}

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });

/**
 * Carte d'une annonce du propriétaire — même hiérarchie que ListingCard
 * (photo, prix 17/700 tabular, titre 15/500), statut lisible sur la photo,
 * chiffres réels (vues, favoris reçus) et actions en pied de carte.
 */
export const OwnerListingCard = ({
  listing,
  statusBadge,
  actionMenu,
  footerActions,
  favoritesCount,
  suspensionExplanation,
  adminHint = false,
}: OwnerListingCardProps) => {
  const hasImage = Boolean(listing.images?.[0]);
  const priceText = formatPrice(listing.price, listing.currency || "XOF");
  const priceSuffix = priceText.endsWith(" F CFA") ? "F CFA" : null;
  const priceAmount = priceSuffix ? priceText.slice(0, -" F CFA".length) : priceText;
  const dimmed = listing.status === "suspended" || listing.status === "expired";

  return (
    <article className="card-lift flex h-full flex-col overflow-hidden rounded-lg border border-border bg-card">
      <div className="relative shrink-0 bg-muted">
        <Link to={`/listing/${listing.id}`} aria-label={`Voir ${listing.title}`} className="block">
          {hasImage ? (
            <SmartImage
              src={listing.images![0]}
              alt={listing.title}
              context="card"
              className={cn("aspect-[4/3] w-full object-cover", dimmed && "opacity-70")}
              objectFit="cover"
              lazy={true}
              quality="high"
              showLoadingState={true}
            />
          ) : (
            <span className="flex aspect-[4/3] w-full flex-col items-center justify-center text-muted-foreground">
              <ImageIcon className="h-7 w-7" strokeWidth={1.5} />
              <span className="mt-2 text-meta font-medium">Sans photo</span>
            </span>
          )}
        </Link>
        <div className="absolute left-2 top-2">{statusBadge}</div>
        {actionMenu && <div className="absolute right-2 top-2">{actionMenu}</div>}
      </div>

      <div className="flex flex-1 flex-col p-3">
        <p className="tnum text-price font-bold tracking-[-0.01em] text-foreground">
          {priceAmount}
          {priceSuffix && (
            <span className="ml-1 text-meta font-medium tracking-normal text-muted-foreground">
              {priceSuffix}
            </span>
          )}
        </p>

        <h3 className="mt-1 line-clamp-2 min-h-10 text-card font-medium text-foreground">
          <Link to={`/listing/${listing.id}`} className="hover:text-primary">
            {listing.title}
          </Link>
        </h3>

        <div className="tnum mt-2 flex items-center gap-3 text-meta text-muted-foreground">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
            <span className="truncate">{listing.location || "Ville non précisée"}</span>
          </span>
          <span className="ml-auto inline-flex shrink-0 items-center gap-1" title="Vues">
            <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
            {(listing.views_count || 0).toLocaleString("fr-FR")}
          </span>
          {typeof favoritesCount === "number" && (
            <span className="inline-flex shrink-0 items-center gap-1" title="Favoris reçus">
              <Heart className="h-3.5 w-3.5" strokeWidth={1.75} />
              {favoritesCount.toLocaleString("fr-FR")}
            </span>
          )}
        </div>

        <p className="tnum mt-1 text-meta text-muted-foreground">
          Publiée le {formatDate(listing.created_at)}
          {listing.expires_at && listing.status === "active" && (
            <> · expire le {formatDate(listing.expires_at)}</>
          )}
        </p>

        {suspensionExplanation && (
          <div className="mt-2.5 rounded-md border border-border bg-background px-2.5 py-2">
            <p className="text-meta text-foreground">{suspensionExplanation}</p>
            {adminHint && (
              <p className="mt-1 text-meta font-medium text-destructive">
                Contactez le support pour plus d'informations.
              </p>
            )}
          </div>
        )}

        {footerActions && <div className="mt-auto pt-3">{footerActions}</div>}
      </div>
    </article>
  );
};

export default OwnerListingCard;
