import { Link } from "react-router-dom";
import ListingCard from "@/components/listings/ListingCard";
import { ListingCardSkeletonRow } from "@/components/home/ListingCardSkeleton";
import { Listing } from "@/types/database";

interface SimilarListingsSectionProps {
  listings: Listing[];
  loading: boolean;
  categoryName?: string | null;
  categoryHref?: string;
}

const SimilarListingsSection = ({
  listings,
  loading,
  categoryName,
  categoryHref,
}: SimilarListingsSectionProps) => {
  if (!loading && listings.length === 0) return null;

  return (
    <section aria-labelledby="similar-listings-title" className="mt-10">
      <div className="section-rule flex items-end justify-between gap-3">
        <h2 id="similar-listings-title" className="text-section font-semibold text-foreground">
          Annonces similaires
        </h2>
        {categoryName && categoryHref && (
          <Link
            to={categoryHref}
            className="shrink-0 pb-0.5 text-ui font-medium text-foreground underline-offset-4 transition-colors hover:text-primary hover:underline"
          >
            Tout voir
          </Link>
        )}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {loading ? (
          <ListingCardSkeletonRow count={4} />
        ) : (
          listings.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              showFavorite={false}
              showCategory={false}
              showSeller={true}
              showViews={true}
            />
          ))
        )}
      </div>
    </section>
  );
};

export default SimilarListingsSection;
