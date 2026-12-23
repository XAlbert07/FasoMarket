import { FormEvent, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useCategories } from "@/hooks/useCategories";
import { useListings } from "@/hooks/useListings";
import { useFavorites } from "@/hooks/useFavorites";
import { HomeHero } from "@/components/home/HomeHero";
import { CategoryBento } from "@/components/home/CategoryBento";
import { ListingsFeed } from "@/components/home/ListingsFeed";
import SponsoredListingsSection from "@/components/home/SponsoredListingsSection";
import {
  FollowedSellersSection,
  RecentlyViewedSection,
  SavedSearchAlerts,
} from "@/components/home/RetentionSections";
import { PublishStrip } from "@/components/home/PublishStrip";
import { addRecentSearch } from "@/lib/searchStore";
import { listingFreshness } from "@/lib/listingFreshness";
import { SearchCategoryOption } from "@/components/search/SearchCombobox";

/**
 * Page d'accueil : recherche, rail de catégories, annonces.
 * Les annonces arrivent tôt, y compris sur mobile : rien entre la
 * recherche et le contenu. Toute la logique de données est inchangée.
 */
export const PremiumHome = () => {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [location, setLocation] = useState("");

  const { categories } = useCategories();
  const { listings, loading, fetchListings } = useListings();
  const { toggleFavorite, isFavorite } = useFavorites();

  useEffect(() => {
    fetchListings({ sortBy: "date" });
  }, [fetchListings]);

  const sortedCategories = useMemo(
    () => [...categories].sort((a, b) => b.listing_count - a.listing_count),
    [categories]
  );

  /**
   * Nombre total réel d'annonces : somme des compteurs par catégorie.
   * (Le nombre d'annonces récupérées pour l'accueil est plafonné par la
   * pagination, il ne doit pas être présenté comme un total.)
   */
  const totalListings = useMemo(
    () => categories.reduce((sum, c) => sum + (c.listing_count || 0), 0),
    [categories]
  );

  const sponsoredListings = useMemo(
    () => listings.filter((listing) => Boolean(listing.featured) && listingFreshness(listing).promotable).slice(0, 5),
    [listings]
  );
  const recentListings = useMemo(() => {
    const featuredIds = new Set(sponsoredListings.map((l) => l.id));
    const rest = listings.filter((l) => !featuredIds.has(l.id));
    return (rest.length > 0 ? rest : listings).slice(0, 10);
  }, [listings, sponsoredListings]);

  const launchSearch = (rawQuery: string) => {
    const params = new URLSearchParams();
    if (rawQuery.trim()) {
      params.set("q", rawQuery.trim());
      addRecentSearch(rawQuery.trim());
    }
    if (location.trim()) params.set("location", location.trim());
    navigate(`/listings?${params.toString()}`);
  };

  const handleSearch = (event: FormEvent) => {
    event.preventDefault();
    launchSearch(query);
  };

  const handleSelectCategory = (category: SearchCategoryOption) => {
    const params = new URLSearchParams();
    if (location.trim()) params.set("location", location.trim());
    const suffix = params.toString() ? `?${params.toString()}` : "";
    navigate(
      category.slug
        ? `/category/${category.slug}${suffix}`
        : `/listings?q=${encodeURIComponent(category.name)}${suffix ? `&${params.toString()}` : ""}`
    );
  };

  return (
    <div className="bg-background">
      <HomeHero
        query={query}
        location={location}
        onQueryChange={setQuery}
        onLocationChange={setLocation}
        onSubmit={handleSearch}
        onSearch={launchSearch}
        onSelectCategory={handleSelectCategory}
        categories={sortedCategories}
        listingCount={totalListings}
      />
      <CategoryBento categories={sortedCategories} />

      {/* Rétention (V5) : alertes et historique, compacts, avant le flux ;
          chaque section disparaît quand elle n'a rien de réel à montrer. */}
      <SavedSearchAlerts />
      <RecentlyViewedSection />

      {sponsoredListings.length > 0 && (
        <SponsoredListingsSection listings={sponsoredListings} />
      )}
      <ListingsFeed
        listings={recentListings}
        loading={loading}
        categories={sortedCategories}
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
      />

      {/* Nouveautés des vendeurs suivis : après les annonces récentes,
          pour garder les annonces tôt sur mobile (principe V4). */}
      <FollowedSellersSection
        isFavorite={isFavorite}
        onToggleFavorite={toggleFavorite}
      />

      <PublishStrip />
    </div>
  );
};

export default PremiumHome;
