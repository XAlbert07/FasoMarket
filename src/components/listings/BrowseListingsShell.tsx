import { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Bookmark,
  BookmarkCheck,
  Filter,
  LayoutGrid,
  List,
  X,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import ListingCard from "@/components/listings/ListingCard";
import { ListingCardSkeletonRow } from "@/components/home/ListingCardSkeleton";
import { SearchCombobox } from "@/components/search/SearchCombobox";
import { useListings } from "@/hooks/useListings";
import { useFavorites } from "@/hooks/useFavorites";
import { useCategories } from "@/hooks/useCategories";
import { SearchFilters } from "@/types/database";
import {
  addRecentSearch,
  getListingsView,
  getSavedSearches,
  ListingsView,
  removeSavedSearch,
  SavedSearch,
  saveSearch,
  setListingsView,
} from "@/lib/searchStore";
import { cn } from "@/lib/utils";

const LOCATIONS = [
  "Ouagadougou",
  "Bobo-Dioulasso",
  "Koudougou",
  "Banfora",
  "Ouahigouya",
  "Pouytenga",
  "Dédougou",
  "Kaya",
];

const SORT_LABELS: Record<NonNullable<SearchFilters["sortBy"]>, string> = {
  date: "Plus récent",
  price_asc: "Prix croissant",
  price_desc: "Prix décroissant",
  views: "Plus vues",
};

function filtersFromSearchParams(
  searchParams: URLSearchParams,
  lockedCategoryName?: string
): SearchFilters {
  const priceMinRaw = searchParams.get("priceMin");
  const priceMaxRaw = searchParams.get("priceMax");
  const condition = searchParams.get("condition");
  const sort = searchParams.get("sort") || "date";

  return {
    query: searchParams.get("q") || "",
    category: lockedCategoryName || searchParams.get("category") || "",
    location: searchParams.get("location") || "",
    condition:
      condition === "new" || condition === "used" || condition === "refurbished"
        ? condition
        : undefined,
    priceMin: priceMinRaw ? parseInt(priceMinRaw, 10) : undefined,
    priceMax: priceMaxRaw ? parseInt(priceMaxRaw, 10) : undefined,
    sortBy:
      sort === "price_asc" || sort === "price_desc" || sort === "views" || sort === "date"
        ? sort
        : "date",
  };
}

function filtersToSearchParams(
  filters: SearchFilters,
  options?: { omitCategory?: boolean }
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.category && !options?.omitCategory) params.set("category", filters.category);
  if (filters.location) params.set("location", filters.location);
  if (filters.condition) params.set("condition", filters.condition);
  if (filters.sortBy && filters.sortBy !== "date") params.set("sort", filters.sortBy);
  if (filters.priceMin != null) params.set("priceMin", String(filters.priceMin));
  if (filters.priceMax != null) params.set("priceMax", String(filters.priceMax));
  return params;
}

export interface BrowseListingsShellProps {
  /** When set (category page), lock category filter to this display name */
  lockedCategoryName?: string;
  /** Page title override */
  title?: string;
  /** Hide category select (category route) */
  lockCategory?: boolean;
}

type RemovableFilter = "query" | "category" | "location" | "condition" | "price";

/**
 * Page annonces (/listings et /category/*) : recherche avec suggestions,
 * chips catégories, filtres actifs retirables, tri visible, bascule
 * grille/liste persistée et recherches sauvegardées (local).
 * La logique de données (useListings, URL comme source de vérité) est
 * inchangée par rapport à la V3.
 */
export const BrowseListingsShell = ({
  lockedCategoryName,
  title,
  lockCategory = false,
}: BrowseListingsShellProps) => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const { categories } = useCategories();
  const { listings, loading, loadingMore, hasMore, fetchListings, loadMoreListings } = useListings();
  const { toggleFavorite, isFavorite } = useFavorites();
  const [showFilters, setShowFilters] = useState(false);
  const [view, setView] = useState<ListingsView>(() => getListingsView());
  const [savedSearches, setSavedSearches] = useState<SavedSearch[]>(() =>
    getSavedSearches()
  );

  const urlFilters = useMemo(
    () => filtersFromSearchParams(searchParams, lockedCategoryName),
    [searchParams, lockedCategoryName]
  );

  const [draft, setDraft] = useState<SearchFilters>(urlFilters);

  // Keep draft in sync when URL / locked category changes (back/forward, category route)
  useEffect(() => {
    setDraft(urlFilters);
  }, [urlFilters]);

  // Fetch whenever URL filters change
  const urlKey = searchParams.toString() + "|" + (lockedCategoryName || "");

  useEffect(() => {
    fetchListings({
      query: urlFilters.query || undefined,
      category: urlFilters.category || undefined,
      location: urlFilters.location || undefined,
      condition: urlFilters.condition,
      priceMin: urlFilters.priceMin,
      priceMax: urlFilters.priceMax,
      sortBy: urlFilters.sortBy || "date",
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- intentional: refetch on URL key only
  }, [urlKey]);

  const updateDraft = useCallback((key: keyof SearchFilters, value: unknown) => {
    const processed =
      value === "all" || value === "none" || value === "" ? (key === "sortBy" ? "date" : undefined) : value;
    setDraft((prev) => ({ ...prev, [key]: processed }));
  }, []);

  const applySearch = useCallback(
    (queryOverride?: string) => {
      const query = queryOverride ?? draft.query ?? "";
      if (query.trim()) addRecentSearch(query.trim());
      const next = {
        ...draft,
        query,
        category: lockCategory ? lockedCategoryName || draft.category : draft.category,
      };
      setSearchParams(filtersToSearchParams(next, { omitCategory: lockCategory }));
    },
    [draft, lockCategory, lockedCategoryName, setSearchParams]
  );

  const resetFilters = useCallback(() => {
    const empty: SearchFilters = {
      query: "",
      category: lockCategory ? lockedCategoryName || "" : "",
      location: "",
      priceMin: undefined,
      priceMax: undefined,
      condition: undefined,
      sortBy: "date",
    };
    setDraft(empty);
    setSearchParams(filtersToSearchParams(empty, { omitCategory: lockCategory }));
  }, [lockCategory, lockedCategoryName, setSearchParams]);

  const applyCategory = useCallback(
    (categoryName: string) => {
      setSearchParams(
        filtersToSearchParams({ ...urlFilters, category: categoryName })
      );
    },
    [setSearchParams, urlFilters]
  );

  /** Catégorie choisie dans les suggestions : elle remplace le texte tapé. */
  const applyCategorySuggestion = useCallback(
    (categoryName: string) => {
      setSearchParams(
        filtersToSearchParams(
          { ...urlFilters, category: categoryName, query: "" },
          { omitCategory: lockCategory }
        )
      );
    },
    [setSearchParams, urlFilters, lockCategory]
  );

  const applySort = useCallback(
    (sortBy: SearchFilters["sortBy"]) => {
      setSearchParams(
        filtersToSearchParams({ ...urlFilters, sortBy }, { omitCategory: lockCategory })
      );
    },
    [setSearchParams, urlFilters, lockCategory]
  );

  const removeFilter = useCallback(
    (key: RemovableFilter) => {
      const next: SearchFilters = { ...urlFilters };
      if (key === "query") next.query = "";
      if (key === "category") next.category = "";
      if (key === "location") next.location = "";
      if (key === "condition") next.condition = undefined;
      if (key === "price") {
        next.priceMin = undefined;
        next.priceMax = undefined;
      }
      setSearchParams(filtersToSearchParams(next, { omitCategory: lockCategory }));
    },
    [setSearchParams, urlFilters, lockCategory]
  );

  const changeView = useCallback((next: ListingsView) => {
    setView(next);
    setListingsView(next);
  }, []);

  const conditionLabel =
    urlFilters.condition === "new"
      ? "Neuf"
      : urlFilters.condition === "used"
        ? "Occasion"
        : urlFilters.condition === "refurbished"
          ? "Reconditionné"
          : null;

  const activeFilterChips: { key: RemovableFilter; label: string }[] = [
    ...(urlFilters.query
      ? [{ key: "query" as const, label: `Recherche : « ${urlFilters.query} »` }]
      : []),
    ...(urlFilters.category && !lockCategory
      ? [{ key: "category" as const, label: `Catégorie : ${urlFilters.category}` }]
      : []),
    ...(urlFilters.location
      ? [{ key: "location" as const, label: `Ville : ${urlFilters.location}` }]
      : []),
    ...(conditionLabel
      ? [{ key: "condition" as const, label: `État : ${conditionLabel}` }]
      : []),
    ...(urlFilters.priceMin != null || urlFilters.priceMax != null
      ? [
          {
            key: "price" as const,
            label: `Prix : ${urlFilters.priceMin?.toLocaleString("fr-FR") ?? "0"} – ${
              urlFilters.priceMax?.toLocaleString("fr-FR") ?? "∞"
            } F CFA`,
          },
        ]
      : []),
  ];

  /* ---------- Recherches sauvegardées (local) ---------- */
  const hasActiveSearch =
    activeFilterChips.length > 0 ||
    Boolean(lockCategory && urlFilters.category) ||
    (urlFilters.sortBy != null && urlFilters.sortBy !== "date");

  /** Paramètres complets (catégorie incluse) pour relancer depuis /listings. */
  const currentSavedParams = filtersToSearchParams(urlFilters).toString();
  const isCurrentSaved = savedSearches.some((s) => s.params === currentSavedParams);

  const savedSearchLabel = useMemo(() => {
    const parts: string[] = [];
    if (urlFilters.query) parts.push(`« ${urlFilters.query} »`);
    if (urlFilters.category) parts.push(urlFilters.category);
    if (urlFilters.location) parts.push(urlFilters.location);
    if (conditionLabel) parts.push(conditionLabel);
    if (urlFilters.priceMin != null || urlFilters.priceMax != null) {
      parts.push(
        `${urlFilters.priceMin?.toLocaleString("fr-FR") ?? "0"} – ${
          urlFilters.priceMax?.toLocaleString("fr-FR") ?? "∞"
        } F CFA`
      );
    }
    if (urlFilters.sortBy && urlFilters.sortBy !== "date") {
      parts.push(SORT_LABELS[urlFilters.sortBy]);
    }
    return parts.join(" · ") || "Toutes les annonces";
  }, [urlFilters, conditionLabel]);

  const handleSaveSearch = useCallback(() => {
    setSavedSearches(saveSearch(savedSearchLabel, currentSavedParams));
  }, [savedSearchLabel, currentSavedParams]);

  const chipCategories = categories.some((c) => c.listing_count > 0)
    ? categories.filter((c) => c.listing_count > 0)
    : categories;

  const pageTitle =
    title ||
    (urlFilters.query
      ? `Résultats pour « ${urlFilters.query} »`
      : urlFilters.category
        ? urlFilters.category
        : "Toutes les annonces");

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-5 md:py-8">
        <div className="mb-4 flex flex-wrap items-center gap-x-4 gap-y-2">
          <div className="flex min-w-0 flex-wrap items-baseline gap-x-3 gap-y-1">
            <h1 className="text-page font-bold text-foreground md:text-page-lg">
              {pageTitle}
            </h1>
            <span className="tnum text-ui text-muted-foreground">
              {loading && listings.length === 0
                ? "Chargement…"
                : `${listings.length}${hasMore ? "+" : ""} annonce${listings.length !== 1 ? "s" : ""}`}
            </span>
          </div>

          <div className="flex w-full items-center justify-between gap-2 sm:ml-auto sm:w-auto sm:justify-end">
            <label htmlFor="sort-listings" className="text-meta text-muted-foreground">
              Trier
            </label>
            <Select
              value={urlFilters.sortBy || "date"}
              onValueChange={(value) => applySort(value as SearchFilters["sortBy"])}
            >
              <SelectTrigger id="sort-listings" className="h-10 w-[168px] rounded-lg bg-card text-ui">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="date">Plus récent</SelectItem>
                <SelectItem value="price_asc">Prix croissant</SelectItem>
                <SelectItem value="price_desc">Prix décroissant</SelectItem>
                <SelectItem value="views">Plus vues</SelectItem>
              </SelectContent>
            </Select>

            {/* Bascule grille / liste, préférence conservée localement */}
            <div
              className="flex shrink-0 items-center gap-0.5 rounded-lg border border-border bg-card p-0.5"
              role="group"
              aria-label="Affichage des annonces"
            >
              <button
                type="button"
                aria-pressed={view === "grid"}
                aria-label="Affichage en grille"
                title="Grille"
                onClick={() => changeView("grid")}
                className={cn(
                  "flex h-9 w-10 items-center justify-center rounded-md transition-colors",
                  view === "grid"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <LayoutGrid className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </button>
              <button
                type="button"
                aria-pressed={view === "list"}
                aria-label="Affichage en liste"
                title="Liste"
                onClick={() => changeView("list")}
                className={cn(
                  "flex h-9 w-10 items-center justify-center rounded-md transition-colors",
                  view === "list"
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <List className="h-[18px] w-[18px]" strokeWidth={1.75} />
              </button>
            </div>
          </div>
        </div>

        <div className="mb-3 flex gap-2">
          <SearchCombobox
            value={draft.query || ""}
            onValueChange={(value) => updateDraft("query", value)}
            onSearch={(query) => applySearch(query)}
            onSelectCategory={(cat) => applyCategorySuggestion(cat.name)}
            categories={categories}
            className="min-w-0 flex-1"
            inputClassName="h-12 rounded-lg border-input bg-card shadow-sm focus-visible:ring-1"
          />
          <Button
            variant="outline"
            className="h-12 shrink-0 px-3.5 md:hidden"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
          >
            <Filter className="h-[18px] w-[18px]" strokeWidth={1.75} />
            Filtres
            {activeFilterChips.length > 0 && (
              <span className="tnum rounded-full bg-primary px-1.5 text-caption font-semibold leading-4 text-primary-foreground">
                {activeFilterChips.length}
              </span>
            )}
          </Button>
          <Button onClick={() => applySearch()} className="hidden h-12 px-6 md:inline-flex">
            Rechercher
          </Button>
        </div>

        {!lockCategory && categories.length > 0 && (
          <div className="-mx-4 mb-4 flex gap-2 overflow-x-auto px-4 pb-1 scrollbar-none md:mx-0 md:px-0">
            <button
              type="button"
              onClick={() => applyCategory("")}
              className={cn(
                "h-10 shrink-0 rounded-full border px-3.5 text-ui font-medium transition-colors",
                !urlFilters.category
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground hover:border-foreground/40"
              )}
            >
              Toutes
            </button>
            {chipCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => applyCategory(cat.name)}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-3.5 text-ui font-medium transition-colors",
                  urlFilters.category === cat.name
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card text-foreground hover:border-foreground/40"
                )}
              >
                {cat.name}
                {cat.listing_count > 0 && (
                  <span className="tnum ml-1.5 text-meta opacity-75">
                    {cat.count}
                  </span>
                )}
              </button>
            ))}
          </div>
        )}

        {(activeFilterChips.length > 0 || hasActiveSearch) && (
          <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Filtres actifs">
            {activeFilterChips.map((chip) => (
              <span
                key={chip.key}
                className="tnum inline-flex h-9 items-center gap-1.5 rounded-md border border-border bg-card pl-2.5 pr-1 text-meta font-medium text-foreground"
              >
                {chip.label}
                <button
                  type="button"
                  onClick={() => removeFilter(chip.key)}
                  aria-label={`Retirer le filtre ${chip.label}`}
                  className="flex h-7 w-7 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </span>
            ))}
            {activeFilterChips.length > 0 && (
              <button
                type="button"
                onClick={resetFilters}
                className="text-ui font-medium text-foreground underline-offset-4 hover:underline"
              >
                Tout effacer
              </button>
            )}
            {hasActiveSearch && (
              <Button
                variant="outline"
                size="sm"
                className="ml-auto h-9 shrink-0"
                onClick={handleSaveSearch}
                disabled={isCurrentSaved}
              >
                {isCurrentSaved ? (
                  <BookmarkCheck className="h-4 w-4 text-primary" strokeWidth={1.75} />
                ) : (
                  <Bookmark className="h-4 w-4" strokeWidth={1.75} />
                )}
                {isCurrentSaved ? "Recherche sauvegardée" : "Sauvegarder cette recherche"}
              </Button>
            )}
          </div>
        )}

        {savedSearches.length > 0 && (
          <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Recherches sauvegardées">
            <span className="text-meta font-medium text-muted-foreground">
              Recherches sauvegardées
            </span>
            {savedSearches.map((saved) => (
              <span
                key={saved.id}
                className={cn(
                  "inline-flex h-9 max-w-full items-center gap-1 rounded-full border pl-3 pr-1 text-meta font-medium transition-colors",
                  saved.params === currentSavedParams
                    ? "border-primary bg-secondary text-foreground"
                    : "border-border bg-card text-foreground"
                )}
              >
                <button
                  type="button"
                  className="min-w-0 truncate py-1 text-left hover:underline hover:underline-offset-4"
                  title={saved.label}
                  onClick={() => setSearchParams(new URLSearchParams(saved.params))}
                >
                  {saved.label}
                </button>
                <button
                  type="button"
                  aria-label={`Supprimer la recherche sauvegardée ${saved.label}`}
                  className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  onClick={() => setSavedSearches(removeSavedSearch(saved.id))}
                >
                  <X className="h-3.5 w-3.5" strokeWidth={2} />
                </button>
              </span>
            ))}
          </div>
        )}

        <div
          className={`mb-6 rounded-lg border border-border bg-card p-4 md:block ${
            showFilters ? "block" : "hidden"
          }`}
        >
          <div className="grid grid-cols-2 items-end gap-3 lg:grid-cols-[1fr_1fr_160px_160px_auto_auto]">
            <div className="col-span-2 sm:col-span-1">
              <p className="mb-1.5 text-meta font-medium text-foreground">Ville</p>
              <Select
                value={draft.location || "all"}
                onValueChange={(value) => updateDraft("location", value)}
              >
                <SelectTrigger className="h-11 rounded-lg bg-card text-ui">
                  <SelectValue placeholder="Ville" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les villes</SelectItem>
                  {LOCATIONS.map((loc) => (
                    <SelectItem key={loc} value={loc}>
                      {loc}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="col-span-2 sm:col-span-1">
              <p className="mb-1.5 text-meta font-medium text-foreground">État</p>
              <Select
                value={draft.condition || "all"}
                onValueChange={(value) => updateDraft("condition", value)}
              >
                <SelectTrigger className="h-11 rounded-lg bg-card text-ui">
                  <SelectValue placeholder="État" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Tous les états</SelectItem>
                  <SelectItem value="new">Neuf</SelectItem>
                  <SelectItem value="used">Occasion</SelectItem>
                  <SelectItem value="refurbished">Reconditionné</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div>
              <p className="mb-1.5 text-meta font-medium text-foreground">Prix minimum (F CFA)</p>
              <Input
                type="number"
                inputMode="numeric"
                placeholder="0"
                value={draft.priceMin ?? ""}
                onChange={(e) =>
                  updateDraft("priceMin", e.target.value ? parseInt(e.target.value, 10) : undefined)
                }
                className="tnum h-11 rounded-lg bg-card"
              />
            </div>
            <div>
              <p className="mb-1.5 text-meta font-medium text-foreground">Prix maximum (F CFA)</p>
              <Input
                type="number"
                inputMode="numeric"
                placeholder="Sans limite"
                value={draft.priceMax ?? ""}
                onChange={(e) =>
                  updateDraft("priceMax", e.target.value ? parseInt(e.target.value, 10) : undefined)
                }
                className="tnum h-11 rounded-lg bg-card"
              />
            </div>
            <Button variant="outline" onClick={() => applySearch()} className="h-11 px-6">
              Appliquer
            </Button>
            <Button variant="ghost" onClick={resetFilters} className="h-11">
              Réinitialiser
            </Button>
          </div>
        </div>

        {loading && listings.length === 0 ? (
          view === "list" ? (
            <div className="flex flex-col gap-3" aria-hidden="true">
              {Array.from({ length: 5 }).map((_, i) => (
                <div
                  key={i}
                  className="skeleton-pulse flex overflow-hidden rounded-lg border border-border bg-card"
                >
                  <div className="min-h-[112px] w-28 shrink-0 bg-muted sm:w-52 md:w-[280px]" />
                  <div className="flex-1 space-y-2 p-4">
                    <div className="h-[22px] w-32 rounded bg-muted" />
                    <div className="h-4 w-2/3 rounded bg-muted" />
                    <div className="h-4 w-1/3 rounded bg-muted" />
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
              <ListingCardSkeletonRow count={10} />
            </div>
          )
        ) : listings.length === 0 ? (
          <div className="rounded-lg border border-border bg-card px-6 py-12 text-center">
            <h2 className="text-body font-semibold text-foreground">
              Aucune annonce trouvée
            </h2>
            <p className="mx-auto mt-1 max-w-md text-ui text-muted-foreground">
              Aucune annonce ne correspond à ces critères. Modifiez la
              recherche, réinitialisez les filtres ou parcourez une catégorie.
            </p>
            <Button variant="outline" onClick={resetFilters} className="mt-5 h-11 px-6">
              Réinitialiser les filtres
            </Button>
            {chipCategories.length > 0 && (
              <div className="mt-6 flex flex-wrap justify-center gap-2">
                {chipCategories.slice(0, 6).map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      lockCategory && cat.slug
                        ? navigate(`/category/${cat.slug}`)
                        : applyCategory(cat.name)
                    }
                    className="h-10 rounded-full border border-border bg-card px-3.5 text-ui font-medium text-foreground transition-colors hover:border-primary/50"
                  >
                    {cat.name}
                    {cat.listing_count > 0 && (
                      <span className="tnum ml-1.5 text-meta text-muted-foreground">
                        {cat.count}
                      </span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <>
            <div
              className={
                view === "list"
                  ? "flex flex-col gap-3"
                  : "grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5"
              }
            >
              {listings.map((listing) => (
                <ListingCard
                  key={listing.id}
                  listing={listing}
                  variant={view}
                  isFavorite={isFavorite(listing.id)}
                  onToggleFavorite={toggleFavorite}
                  showCategory={false}
                  showSeller={true}
                  showViews={false}
                />
              ))}
            </div>

            {hasMore && (
              <div className="mt-6 flex justify-center">
                <Button
                  variant="outline"
                  className="h-11 px-6"
                  onClick={() => loadMoreListings()}
                  disabled={loadingMore}
                >
                  {loadingMore ? "Chargement…" : "Voir plus d'annonces"}
                </Button>
              </div>
            )}
          </>
        )}

      </main>

      <Footer />
    </div>
  );
};

export default BrowseListingsShell;
