import { FormEvent, useMemo } from "react";
import { MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { usePopularSearches } from "@/hooks/usePopularSearches";
import {
  SearchCombobox,
  SearchCategoryOption,
} from "@/components/search/SearchCombobox";

interface HomeHeroProps {
  query: string;
  location: string;
  onQueryChange: (value: string) => void;
  onLocationChange: (value: string) => void;
  onSubmit: (event: FormEvent) => void;
  /** Recherche lancée depuis une suggestion ou une chip (texte donné). */
  onSearch: (query: string) => void;
  /** Catégorie choisie dans les suggestions. */
  onSelectCategory: (category: SearchCategoryOption) => void;
  /** Catégories réelles pour les suggestions. */
  categories: SearchCategoryOption[];
  /** Nombre réel d'annonces (somme des compteurs catégories), 0 si inconnu. */
  listingCount: number;
}

const FALLBACK_TRENDS = ["Immobilier", "Véhicules", "Téléphones", "Services"];

/**
 * Bloc de recherche de l'accueil : l'élément dominant de la page.
 * Titre factuel, formulaire quoi + ville, recherches fréquentes en chips
 * neutres. Pas de paragraphe marketing, pas de ligne « Villes » (la ville
 * est dans le formulaire et dans les filtres de /listings).
 */
export const HomeHero = ({
  query,
  location,
  onQueryChange,
  onLocationChange,
  onSubmit,
  onSearch,
  onSelectCategory,
  categories,
  listingCount,
}: HomeHeroProps) => {
  const { popularSearches, loading: trendsLoading } = usePopularSearches({
    maxItems: 6,
    timeRange: "month",
    minSearches: 1,
    enableDebugLogs: false,
  });

  const trends = useMemo(() => {
    if (popularSearches.length > 0) {
      return popularSearches.map((s) => s.display_query);
    }
    return FALLBACK_TRENDS;
  }, [popularSearches]);

  return (
    <section className="container mx-auto px-4 pt-5 md:pt-8">
      <h1 className="text-page font-bold text-foreground md:text-page-lg">
        Acheter et vendre au Burkina Faso
      </h1>
      {listingCount > 0 && (
        <p className="tnum mt-1.5 flex items-center gap-2 text-ui text-muted-foreground">
          <span className="h-2 w-2 shrink-0 rounded-full bg-primary" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-foreground">
              {listingCount.toLocaleString("fr-FR")}
            </strong>{" "}
            annonce{listingCount !== 1 ? "s" : ""} en ligne au Burkina Faso.
          </span>
        </p>
      )}

      <form
        onSubmit={onSubmit}
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        role="search"
      >
        <SearchCombobox
          value={query}
          onValueChange={onQueryChange}
          onSearch={onSearch}
          onSelectCategory={onSelectCategory}
          categories={categories}
          className="min-w-0 flex-1"
          inputClassName="h-12 rounded-lg border-input bg-card shadow-sm focus-visible:ring-1"
        />
        <div className="flex gap-2">
          <div className="relative min-w-0 flex-1 sm:w-64 sm:flex-none">
            <MapPin
              className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-muted-foreground"
              strokeWidth={1.75}
            />
            <Input
              value={location}
              onChange={(e) => onLocationChange(e.target.value)}
              placeholder="Ville"
              aria-label="Ville"
              className="h-12 rounded-lg border-input bg-card pl-10 shadow-sm focus-visible:ring-1"
              enterKeyHint="search"
              autoComplete="off"
            />
          </div>
          <Button type="submit" className="h-12 shrink-0 px-6">
            Rechercher
          </Button>
        </div>
      </form>

      <div className="-mx-4 mt-3 flex items-center gap-2 overflow-x-auto px-4 pb-1 scrollbar-none sm:mx-0 sm:flex-wrap sm:px-0">
        <span className="shrink-0 text-meta text-muted-foreground">
          Recherches fréquentes
        </span>
        {(trendsLoading ? FALLBACK_TRENDS : trends).map((term) => (
          <button
            key={term}
            type="button"
            disabled={trendsLoading}
            className="h-10 shrink-0 rounded-full border border-border bg-card px-3.5 text-ui font-medium text-foreground transition-colors hover:border-foreground/40 disabled:opacity-60"
            onClick={() => onSearch(term)}
          >
            {term}
          </button>
        ))}
      </div>
    </section>
  );
};
