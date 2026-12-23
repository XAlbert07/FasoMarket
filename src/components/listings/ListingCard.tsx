import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Check, GitCompareArrows, Heart, MapPin, Star, ImageIcon, Eye } from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { SmartImage } from "@/components/ui/SmartImage";
import { Listing } from "@/types/database";
import { cn, formatPrice } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { listingFreshness } from "@/lib/listingFreshness";
import {
  isInCompare,
  toggleCompare,
  COMPARE_CHANGED_EVENT,
  COMPARE_MAX,
} from "@/lib/compare";

interface ListingCardProps {
  listing: Listing;
  variant?: "grid" | "list";
  showCategory?: boolean;
  showSeller?: boolean;
  showFavorite?: boolean;
  showViews?: boolean;
  showFeatured?: boolean;
  showCompare?: boolean;
  isFavorite?: boolean;
  onToggleFavorite?: (listingId: string) => void;
  href?: string;
  className?: string;
}

function isNewListing(created_at: string): boolean {
  const created = new Date(created_at);
  const now = new Date();
  const diffMs = now.getTime() - created.getTime();
  return diffMs < 24 * 60 * 60 * 1000;
}

/** Date courte pour les cartes : « 3 h », « 2 j »… */
function formatCompactTime(date: string): string {
  const diffMs = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return "à l'instant";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} j`;
  const weeks = Math.floor(days / 7);
  if (weeks < 4) return `${weeks} sem.`;
  const months = Math.floor(days / 30);
  if (months < 12) return `${months} mois`;
  return `${Math.floor(days / 365)} an${days >= 730 ? "s" : ""}`;
}

function formatViewsCount(count: number): string {
  if (count >= 1000) return `${(count / 1000).toFixed(1).replace(".0", "")}k`;
  return String(count);
}

const CONDITION_LABELS: Record<string, string> = {
  new: "Neuf",
  used: "Occasion",
  refurbished: "Reconditionné",
};

/**
 * Carte annonce — l'unité atomique de la marketplace.
 * Hiérarchie par poids de décision : photo, prix (17px/700, chiffres
 * tabulaires), titre (15px/500, 2 lignes à hauteur réservée pour aligner
 * les cartes d'une rangée), puis méta 13px (ville · date, état, vendeur).
 * Un seul badge maximum sur la photo : À la une, sinon Nouveau.
 */
export const ListingCard = ({
  listing,
  variant = "grid",
  showCategory = false,
  showSeller = false,
  showFavorite = true,
  showViews = false,
  showFeatured = true,
  showCompare = true,
  isFavorite = false,
  onToggleFavorite,
  href,
  className,
}: ListingCardProps) => {
  const listingHref = href || `/listing/${listing.id}`;
  const hasImage = Boolean(listing.images?.[0]);
  const categoryLabel = listing.category || listing.categories?.name;
  const isNew = isNewListing(listing.created_at);
  const conditionLabel = listing.condition
    ? CONDITION_LABELS[listing.condition]
    : null;
  const sellerName = listing.profiles?.full_name?.trim();
  const sellerInitial =
    sellerName?.charAt(0).toUpperCase() ||
    listing.profiles?.email?.charAt(0).toUpperCase() ||
    "V";
  const viewCount = listing.views_count || 0;

  /* Comparateur local : état synchronisé entre cartes, barre et détail. */
  const { toast } = useToast();
  const [inCompare, setInCompare] = useState(() => isInCompare(listing.id));
  useEffect(() => {
    const sync = () => setInCompare(isInCompare(listing.id));
    sync();
    window.addEventListener(COMPARE_CHANGED_EVENT, sync);
    return () => window.removeEventListener(COMPARE_CHANGED_EVENT, sync);
  }, [listing.id]);

  const handleToggleCompare = (event: React.MouseEvent) => {
    event.preventDefault();
    event.stopPropagation();
    const result = toggleCompare({
      id: listing.id,
      title: listing.title,
      price: listing.price,
      images: listing.images,
      location: listing.location,
    });
    if (result.full) {
      toast({
        title: "Comparaison pleine",
        description: `Vous comparez déjà ${COMPARE_MAX} annonces. Retirez-en une pour ajouter celle-ci.`,
      });
    }
  };

  /* Prix : montant en gras, devise en plus petit et en gris */
  const priceText = formatPrice(listing.price, listing.currency || "XOF");
  const priceSuffix = priceText.endsWith(" F CFA") ? "F CFA" : null;
  const priceAmount = priceSuffix
    ? priceText.slice(0, -" F CFA".length)
    : priceText;

  const freshness = listingFreshness(listing);
  const badge =
    freshness.state === "stale"
      ? { label: "Disponibilité à confirmer", featured: false }
      : showFeatured && listing.featured && freshness.promotable
        ? { label: "À la une", featured: true }
        : isNew
          ? { label: "Nouveau", featured: false }
          : null;

  const metaExtras = [
    conditionLabel,
    showCategory && categoryLabel ? categoryLabel : null,
  ].filter(Boolean) as string[];

  return (
    <Link
      to={listingHref}
      className={cn(
        "card-lift group flex h-full overflow-hidden rounded-lg border border-border bg-card",
        variant === "list" ? "flex-row" : "flex-col",
        className
      )}
    >
      <div
        className={cn(
          "relative shrink-0 overflow-hidden bg-muted",
          variant === "list" ? "w-28 self-stretch sm:w-52 md:w-[280px]" : ""
        )}
      >
        {hasImage ? (
          <SmartImage
            src={listing.images![0]}
            alt={listing.title}
            context={variant === "list" ? "thumbnail" : "card"}
            className={cn(
              "w-full object-cover",
              variant === "list"
                ? "h-full min-h-[112px] sm:min-h-[160px] md:min-h-[180px]"
                : "aspect-[4/3]"
            )}
            objectFit="cover"
            lazy={true}
            quality="high"
            showLoadingState={true}
          />
        ) : (
          <div
            className={cn(
              "flex w-full flex-col items-center justify-center bg-muted text-muted-foreground",
              variant === "list"
                ? "h-full min-h-[112px] sm:min-h-[160px] md:min-h-[180px]"
                : "aspect-[4/3]"
            )}
          >
            <ImageIcon className="h-7 w-7" strokeWidth={1.5} />
            {categoryLabel && (
              <span className="mt-2 text-meta font-medium">{categoryLabel}</span>
            )}
          </div>
        )}

        {badge && (
          <span
            className={cn(
              "absolute inline-flex items-center gap-1 rounded-md border px-2 py-1 text-caption font-semibold leading-4",
              // En liste, la photo est étroite : badge en bas pour ne pas
              // chevaucher le bouton favori en haut à droite.
              variant === "list" ? "bottom-2 left-2" : "left-2 top-2",
              badge.featured
                ? "border-transparent bg-amber text-amber-foreground"
                : "border-transparent bg-primary text-primary-foreground"
            )}
          >
            {badge.featured && (
              <Star className="h-3 w-3 fill-current" strokeWidth={2} />
            )}
            {badge.label}
          </span>
        )}

        {showFavorite && onToggleFavorite && (
          <button
            type="button"
            aria-label={
              isFavorite ? "Retirer des favoris" : "Ajouter aux favoris"
            }
            aria-pressed={isFavorite}
            className="absolute right-2 top-2 flex h-10 w-10 items-center justify-center rounded-full border border-border bg-card/95 text-muted-foreground shadow-sm transition-colors hover:text-destructive"
            onClick={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onToggleFavorite(listing.id);
            }}
          >
            <Heart
              className={cn(
                "h-[18px] w-[18px]",
                isFavorite ? "fill-destructive text-destructive" : ""
              )}
              strokeWidth={1.75}
            />
          </button>
        )}
      </div>

      <div className={cn("flex min-w-0 flex-1 flex-col p-3", variant === "list" && "sm:p-4")}>
        <p className="tnum text-price font-bold tracking-[-0.01em] text-foreground">
          {priceAmount}
          {priceSuffix && (
            <span className="ml-1 text-meta font-medium tracking-normal text-muted-foreground">
              {priceSuffix}
            </span>
          )}
        </p>

        <h3
          className={cn(
            "mt-1 line-clamp-2 text-card font-medium text-foreground",
            variant === "grid" && "min-h-10"
          )}
        >
          {listing.title}
        </h3>

        {variant === "list" && listing.description?.trim() && (
          <p className="mt-1.5 line-clamp-2 hidden text-ui text-muted-foreground sm:block">
            {listing.description.trim()}
          </p>
        )}

        <div className="mt-auto pt-2">
          <div className="tnum flex items-center justify-between gap-2 text-meta text-muted-foreground">
            <span className="inline-flex min-w-0 items-center gap-1">
              <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
              <span className="truncate">
                {listing.location || "Burkina Faso"}
              </span>
            </span>
            <span className="shrink-0">
              {formatCompactTime(listing.created_at) !== "à l'instant" && (
                <span className="hidden sm:inline">il y a </span>
              )}
              {formatCompactTime(listing.created_at)}
            </span>
          </div>

          {(metaExtras.length > 0 ||
            (showSeller && sellerName) ||
            (showViews && viewCount > 0)) && (
            <div className="mt-1 flex items-center gap-2 text-meta text-muted-foreground">
              {showSeller && sellerName && (
                <span className="inline-flex min-w-0 flex-1 items-center gap-1.5">
                  <Avatar className="h-5 w-5 border border-border">
                    <AvatarImage
                      src={listing.profiles?.avatar_url || undefined}
                      alt=""
                    />
                    <AvatarFallback className="text-caption font-medium">
                      {sellerInitial}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate">{sellerName.split(" ")[0]}</span>
                </span>
              )}
              {metaExtras.length > 0 && (
                <span className="shrink-0">{metaExtras.join(" · ")}</span>
              )}
              {showViews && viewCount > 0 && (
                <span className="tnum ml-auto hidden shrink-0 items-center gap-1 sm:inline-flex">
                  <Eye className="h-3.5 w-3.5" strokeWidth={1.75} />
                  {formatViewsCount(viewCount)}
                </span>
              )}
            </div>
          )}

          {showCompare && (
            <button
              type="button"
              onClick={handleToggleCompare}
              aria-pressed={inCompare}
              aria-label={
                inCompare
                  ? `Retirer « ${listing.title} » de la comparaison`
                  : `Ajouter « ${listing.title} » à la comparaison`
              }
              className={cn(
                "-ml-2 mt-1 inline-flex h-11 items-center gap-1.5 rounded-md px-2 text-ui font-medium transition-colors",
                inCompare
                  ? "bg-primary/10 font-semibold text-primary"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              )}
            >
              {inCompare ? (
                <Check className="h-4 w-4 shrink-0" strokeWidth={2.25} aria-hidden />
              ) : (
                <GitCompareArrows className="h-4 w-4 shrink-0" strokeWidth={2} aria-hidden />
              )}
              {inCompare ? "Dans la comparaison" : "Comparer"}
            </button>
          )}
        </div>
      </div>
    </Link>
  );
};

export default ListingCard;
