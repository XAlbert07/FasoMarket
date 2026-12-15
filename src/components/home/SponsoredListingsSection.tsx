import ListingCard from "@/components/listings/ListingCard";
import { SectionHeader } from "@/components/home/SectionHeader";
import { useFavorites } from "@/hooks/useFavorites";

interface SponsoredListingsSectionProps {
  listings: any[];
}

/** Annonces mises en avant (featured), même grille que les autres. */
const SponsoredListingsSection = ({ listings }: SponsoredListingsSectionProps) => {
  const { toggleFavorite, isFavorite } = useFavorites();

  if (!Array.isArray(listings) || listings.length === 0) return null;

  return (
    <section className="container mx-auto px-4 pt-8 md:pt-10">
      <SectionHeader title="À la une" href="/listings" />
      <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
        {listings.map((listing) => (
          <ListingCard
            key={listing.id}
            listing={listing}
            isFavorite={isFavorite(listing.id)}
            onToggleFavorite={toggleFavorite}
            showCategory={false}
            showSeller={true}
            showFeatured={true}
          />
        ))}
      </div>
    </section>
  );
};

export default SponsoredListingsSection;
