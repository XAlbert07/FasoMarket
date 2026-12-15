import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  CalendarDays,
  Check,
  ChevronRight,
  Eye,
  Flag,
  GitCompareArrows,
  Heart,
  MapPin,
  Share2,
  Tag,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { EnhancedReportDialog } from "@/components/EnhancedReportDialog";
import { formatRelativeTime } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import {
  isInCompare,
  toggleCompare,
  COMPARE_CHANGED_EVENT,
  COMPARE_MAX,
} from "@/lib/compare";
import QrPosterButton from "@/components/listing-detail/QrPosterButton";
import ReadAloudButton from "@/components/listing-detail/ReadAloudButton";

export const conditionLabels: Record<string, string> = {
  new: "Neuf",
  refurbished: "Reconditionné",
  used: "Occasion",
};

export type ShareFeedback = "idle" | "copied" | "shared" | "failed";

function categoryHref(listing: any): string {
  const slug = listing.categories?.slug;
  if (slug) return `/category/${slug}`;
  const name = listing.categories?.name || listing.category;
  if (name) return `/listings?category=${encodeURIComponent(name)}`;
  return "/listings";
}

function categoryName(listing: any): string | null {
  return listing.categories?.name || listing.category || null;
}

export const ListingBreadcrumb = ({ listing }: { listing: any }) => {
  const category = categoryName(listing);
  return (
    <nav aria-label="Fil d'Ariane" className="flex min-w-0 items-center gap-1 text-meta text-muted-foreground">
      <Link to="/" className="shrink-0 py-1 transition-colors hover:text-foreground">
        Accueil
      </Link>
      <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
      {category ? (
        <Link
          to={categoryHref(listing)}
          className="shrink-0 py-1 transition-colors hover:text-foreground"
        >
          {category}
        </Link>
      ) : (
        <Link to="/listings" className="shrink-0 py-1 transition-colors hover:text-foreground">
          Annonces
        </Link>
      )}
      <ChevronRight className="h-3.5 w-3.5 shrink-0" strokeWidth={2} aria-hidden />
      <span aria-current="page" className="truncate py-1 font-medium text-foreground">
        {listing.title}
      </span>
    </nav>
  );
};

interface DecisionBlockProps {
  listing: any;
  isFavorite: boolean;
  favLoading: boolean;
  shareFeedback: ShareFeedback;
  onToggleFavorite: () => void;
  onShare: () => void;
}

/** Premier bloc de décision : badge, titre, prix, repères, favori/partage/signalement. */
export const ListingDecisionBlock = ({
  listing,
  isFavorite,
  favLoading,
  shareFeedback,
  onToggleFavorite,
  onShare,
}: DecisionBlockProps) => {
  const condition = listing.condition ? conditionLabels[listing.condition] : null;

  /* Comparateur local, synchronisé avec les cartes et la barre flottante. */
  const { toast } = useToast();
  const [inCompare, setInCompare] = useState(() => isInCompare(listing.id));
  useEffect(() => {
    const sync = () => setInCompare(isInCompare(listing.id));
    sync();
    window.addEventListener(COMPARE_CHANGED_EVENT, sync);
    return () => window.removeEventListener(COMPARE_CHANGED_EVENT, sync);
  }, [listing.id]);

  const handleToggleCompare = () => {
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
  const isXof = !listing.currency || listing.currency === "XOF";
  const amount = Number(listing.price ?? 0)
    .toLocaleString("fr-FR")
    .replace(/[  ]/g, " ");

  return (
    <section className="rounded-[10px] border border-border bg-card p-4 shadow-sm sm:p-5">
      {listing.featured && (
        <span className="mb-2.5 inline-flex items-center rounded-md bg-amber px-2 py-0.5 text-caption font-semibold text-amber-foreground">
          À la une
        </span>
      )}

      <h1 className="text-page font-bold leading-tight text-foreground lg:text-page-lg">
        {listing.title}
      </h1>

      <p className="tnum mt-2.5 text-page-lg font-bold leading-none text-foreground">
        {amount}{" "}
        <span className="text-meta font-medium text-muted-foreground">
          {isXof ? "F CFA" : listing.currency}
        </span>
      </p>

      <ul className="mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-meta text-muted-foreground">
        {listing.location && (
          <li className="inline-flex items-center gap-1.5">
            <MapPin className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {listing.location}
          </li>
        )}
        {listing.created_at && (
          <li className="inline-flex items-center gap-1.5">
            <CalendarDays className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {formatRelativeTime(listing.created_at)}
          </li>
        )}
        {condition && (
          <li className="inline-flex items-center gap-1.5">
            <Tag className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {condition}
          </li>
        )}
        {typeof listing.views_count === "number" && (
          <li className="tnum inline-flex items-center gap-1.5">
            <Eye className="h-4 w-4" strokeWidth={1.75} aria-hidden />
            {listing.views_count.toLocaleString("fr-FR")} vue{listing.views_count > 1 ? "s" : ""}
          </li>
        )}
      </ul>

      <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <Button
          type="button"
          variant="outline"
          onClick={onToggleFavorite}
          disabled={favLoading}
          aria-pressed={isFavorite}
          className={`h-11 flex-1 sm:flex-none ${isFavorite ? "border-destructive/40 text-destructive hover:text-destructive" : ""}`}
        >
          <Heart
            className={`h-[18px] w-[18px] ${isFavorite ? "fill-current" : ""}`}
            strokeWidth={2}
          />
          {isFavorite ? "Dans vos favoris" : "Ajouter aux favoris"}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={onShare}
          className="h-11 flex-1 sm:flex-none"
          aria-live="polite"
        >
          {shareFeedback === "copied" ? (
            <>
              <Check className="h-[18px] w-[18px] text-primary" strokeWidth={2} />
              Lien copié
            </>
          ) : shareFeedback === "failed" ? (
            "Partage impossible"
          ) : (
            <>
              <Share2 className="h-[18px] w-[18px]" strokeWidth={2} />
              Partager
            </>
          )}
        </Button>

        <Button
          type="button"
          variant="outline"
          onClick={handleToggleCompare}
          aria-pressed={inCompare}
          className={`h-11 flex-1 sm:flex-none ${inCompare ? "border-primary/50 bg-primary/10 font-semibold text-primary hover:bg-primary/10 hover:text-primary" : ""}`}
        >
          {inCompare ? (
            <Check className="h-[18px] w-[18px]" strokeWidth={2.25} />
          ) : (
            <GitCompareArrows className="h-[18px] w-[18px]" strokeWidth={2} />
          )}
          {inCompare ? "Dans la comparaison" : "Comparer"}
        </Button>

        <QrPosterButton listing={listing} />

        <ReadAloudButton
          title={listing.title}
          price={Number(listing.price ?? 0) || 0}
          location={listing.location ?? null}
          description={listing.description ?? null}
        />

        <EnhancedReportDialog
          listingId={listing.id}
          listingTitle={listing.title}
          trigger={
            <Button
              type="button"
              variant="ghost"
              className="h-11 text-muted-foreground hover:text-destructive"
            >
              <Flag className="h-[18px] w-[18px]" strokeWidth={2} />
              Signaler
            </Button>
          }
        />
      </div>
    </section>
  );
};

function formatDateFr(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });
}

/** Caractéristiques (champs réels uniquement) et description. */
export const ListingDetailsSection = ({ listing }: { listing: any }) => {
  const rows: Array<[string, string]> = [];
  const category = categoryName(listing);
  if (category) rows.push(["Catégorie", category]);
  if (listing.condition && conditionLabels[listing.condition]) {
    rows.push(["État", conditionLabels[listing.condition]]);
  }
  if (listing.location) rows.push(["Localisation", listing.location]);
  const published = formatDateFr(listing.created_at);
  if (published) rows.push(["Publiée le", published]);
  if (typeof listing.views_count === "number") {
    rows.push(["Vues", listing.views_count.toLocaleString("fr-FR")]);
  }
  const expires = formatDateFr(listing.expires_at);
  if (expires && new Date(listing.expires_at).getTime() > Date.now()) {
    rows.push(["Expire le", expires]);
  }
  if (listing.id) rows.push(["Référence", String(listing.id).slice(0, 8).toUpperCase()]);

  return (
    <div className="space-y-8">
      {rows.length > 0 && (
        <section aria-labelledby="listing-specs-title">
          <h2 id="listing-specs-title" className="section-rule text-section font-semibold text-foreground">
            Caractéristiques
          </h2>
          <dl className="mt-1">
            {rows.map(([label, value]) => (
              <div
                key={label}
                className="grid grid-cols-[8.5rem_1fr] gap-3 border-b border-border py-2.5 text-ui sm:grid-cols-[12rem_1fr]"
              >
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="tnum font-medium text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}

      <section aria-labelledby="listing-description-title">
        <h2 id="listing-description-title" className="section-rule text-section font-semibold text-foreground">
          Description
        </h2>
        {listing.description?.trim() ? (
          <p className="mt-3 max-w-[65ch] whitespace-pre-wrap text-body text-foreground">
            {listing.description.trim()}
          </p>
        ) : (
          <p className="mt-3 text-body text-muted-foreground">
            Le vendeur n&apos;a pas ajouté de description. Posez-lui vos questions par message.
          </p>
        )}
      </section>
    </div>
  );
};
