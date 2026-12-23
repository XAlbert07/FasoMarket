import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import ListingCard from "@/components/listings/ListingCard";
import { ListingCardSkeletonRow } from "@/components/home/ListingCardSkeleton";
import { SectionHeader } from "@/components/home/SectionHeader";
import { Listing } from "@/types/database";
import PublishButton from "@/components/PublishButton";
import { listingFreshness } from "@/lib/listingFreshness";

interface CategoryItem {
  id: string;
  name: string;
  count: string;
  listing_count: number;
  href: string;
  color: string;
}

interface ListingsFeedProps {
  listings: Listing[];
  loading: boolean;
  categories: CategoryItem[];
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
}

export const ListingsFeed = ({
  listings,
  loading,
  categories: _categories,
  isFavorite,
  onToggleFavorite,
}: ListingsFeedProps) => {
  const hasListings = listings.length > 0;
  const hasFresh = listings.some((listing) => listingFreshness(listing).state === "fresh");

  return (
    <section className="container mx-auto px-4 pt-8 md:pt-10">
      <SectionHeader
        title={hasFresh ? "Annonces récentes" : "Annonces en ligne"}
        href={hasListings ? "/listings" : undefined}
      />

      {loading ? (
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
          <ListingCardSkeletonRow count={10} />
        </div>
      ) : hasListings ? (
        <>
          <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                isFavorite={isFavorite(listing.id)}
                onToggleFavorite={onToggleFavorite}
                showCategory={false}
                showSeller={true}
                showFeatured={true}
              />
            ))}
          </div>
          <div className="mt-8 text-center">
            <Button variant="outline" className="h-11 px-6" asChild>
              <Link to="/listings">Voir toutes les annonces</Link>
            </Button>
          </div>
        </>
      ) : (
        <div className="rounded-lg border border-border bg-card px-6 py-10 text-center">
          <p className="text-body font-semibold text-foreground">
            Aucune annonce pour le moment
          </p>
          <p className="mt-1 text-ui text-muted-foreground">
            Les nouvelles annonces apparaîtront ici.
          </p>
          <PublishButton variant="amber" className="mt-5 h-11 px-6">
            Publier une annonce
          </PublishButton>
        </div>
      )}
    </section>
  );
};
