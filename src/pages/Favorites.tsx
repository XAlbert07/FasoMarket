import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  Check,
  Heart,
  Lock,
  Pencil,
  Plus,
  SearchX,
  StickyNote,
  Trash2,
  TrendingDown,
  X,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ListingCard from "@/components/listings/ListingCard";
import {
  AccountPageHeader,
  EmptyState,
  FilterChip,
  ListingGridSkeleton,
  LoginRequired,
  SearchField,
  SortSelect,
  normalizeText,
} from "@/components/account/account-ui";
import { useFavorites } from "@/hooks/useFavorites";
import { useCategories } from "@/hooks/useCategories";
import { useAuthContext } from "@/contexts/AuthContext";
import { formatPrice } from "@/lib/utils";
import {
  RETENTION_CHANGED_EVENT,
  acknowledgePriceDrop,
  createCollection,
  deleteCollection,
  getCollections,
  getFavoriteCollection,
  getFavoriteNote,
  getFavoritePriceSnapshot,
  getFollowedSellers,
  recordFavoritePrice,
  renameCollection,
  setFavoriteCollection,
  setFavoriteNote,
  toggleFollowSeller,
} from "@/lib/retention";

type SortKey = "recent" | "price_asc" | "price_desc";
/** "all" : tous ; "none" : sans collection ; sinon id de collection. */
type CollectionFilter = string;

interface PriceDrop {
  snapshot: number;
  percent: number;
}

/**
 * Baisse de prix d'un favori par rapport à son prix de référence local
 * (prix au moment de la mise en favori). Choix documenté : la baisse
 * est marquée comme vue uniquement par l'action explicite « Marquer
 * comme vu » sur la carte, pas à l'ouverture du détail — l'utilisateur
 * garde le badge sous les yeux tant qu'il n'a pas décidé, et la
 * référence repart alors du prix actuel.
 */
function priceDropFor(listingId: string, currentPrice: number): PriceDrop | null {
  const snapshot = getFavoritePriceSnapshot(listingId);
  if (!snapshot || currentPrice <= 0 || currentPrice >= snapshot) return null;
  const percent = Math.round(((snapshot - currentPrice) / snapshot) * 100);
  return percent >= 1 ? { snapshot, percent } : null;
}

const Favorites = () => {
  const { user } = useAuthContext();
  const { favorites, loading, toggleFavorite, isFavorite } = useFavorites();
  const { categories } = useCategories();
  const [searchTerm, setSearchTerm] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [collectionFilter, setCollectionFilter] =
    useState<CollectionFilter>("all");
  const [showDropsOnly, setShowDropsOnly] = useState(false);
  const [retentionTick, setRetentionTick] = useState(0);

  const [newCollectionOpen, setNewCollectionOpen] = useState(false);
  const [newCollectionName, setNewCollectionName] = useState("");
  const [renaming, setRenaming] = useState(false);
  const [renameDraft, setRenameDraft] = useState("");
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState("");

  useEffect(() => {
    const onChange = () => setRetentionTick((value) => value + 1);
    window.addEventListener(RETENTION_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(RETENTION_CHANGED_EVENT, onChange);
  }, []);

  const favoriteEntries = useMemo(
    () =>
      favorites.filter(
        (favorite): favorite is typeof favorite & { listing: NonNullable<typeof favorite.listing> } =>
          Boolean(favorite.listing)
      ),
    [favorites]
  );

  /**
   * Favoris créés avant la V5 : initialisation silencieuse du prix de
   * référence au prix actuel, au premier passage. Aucune fausse alerte
   * de baisse pour l'existant.
   */
  useEffect(() => {
    if (loading) return;
    for (const { listing } of favoriteEntries) {
      if (getFavoritePriceSnapshot(listing.id) === null && listing.price > 0) {
        recordFavoritePrice(listing.id, listing.price);
      }
    }
  }, [favoriteEntries, loading]);

  // retentionTick force la relecture du stockage local après mutation.
  const collections = useMemo(
    () => getCollections(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [retentionTick]
  );
  const followedSellers = useMemo(
    () => getFollowedSellers(),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [retentionTick]
  );

  const dropsByListingId = useMemo(() => {
    const map = new Map<string, PriceDrop>();
    for (const { listing } of favoriteEntries) {
      const drop = priceDropFor(listing.id, listing.price);
      if (drop) map.set(listing.id, drop);
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoriteEntries, retentionTick]);

  const collectionCounts = useMemo(() => {
    const counts = new Map<string, number>();
    let unfiled = 0;
    for (const { listing } of favoriteEntries) {
      const collectionId = getFavoriteCollection(listing.id);
      if (collectionId) {
        counts.set(collectionId, (counts.get(collectionId) ?? 0) + 1);
      } else {
        unfiled += 1;
      }
    }
    return { counts, unfiled };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [favoriteEntries, retentionTick]);

  const selectedCollection = collections.find(
    (collection) => collection.id === collectionFilter
  );

  useEffect(() => {
    if (
      collectionFilter !== "all" &&
      collectionFilter !== "none" &&
      !collections.some((collection) => collection.id === collectionFilter)
    ) {
      setCollectionFilter("all");
      setRenaming(false);
      setConfirmingDelete(false);
    }
  }, [collectionFilter, collections]);

  const visibleEntries = useMemo(() => {
    const query = normalizeText(searchTerm);
    const filtered = favoriteEntries.filter(({ listing }) => {
      if (
        query &&
        ![
          listing.title,
          listing.location ?? "",
          listing.category ?? listing.categories?.name ?? "",
          listing.profiles?.full_name ?? "",
        ].some((field) => normalizeText(field).includes(query))
      ) {
        return false;
      }
      if (collectionFilter === "none") {
        if (getFavoriteCollection(listing.id) !== null) return false;
      } else if (collectionFilter !== "all") {
        if (getFavoriteCollection(listing.id) !== collectionFilter) return false;
      }
      if (showDropsOnly && !dropsByListingId.has(listing.id)) return false;
      return true;
    });

    switch (sort) {
      case "price_asc":
        filtered.sort((a, b) => a.listing.price - b.listing.price);
        break;
      case "price_desc":
        filtered.sort((a, b) => b.listing.price - a.listing.price);
        break;
      default:
        filtered.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
    }
    return filtered;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    favoriteEntries,
    searchTerm,
    sort,
    collectionFilter,
    showDropsOnly,
    dropsByListingId,
    retentionTick,
  ]);

  if (!user) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10">
          <LoginRequired
            icon={<Heart className="h-6 w-6" strokeWidth={1.75} />}
            title="Connexion requise"
            description="Connectez-vous pour retrouver les annonces que vous avez mises en favori."
          >
            <Button asChild className="w-full">
              <Link to="/login">Se connecter</Link>
            </Button>
          </LoginRequired>
        </main>
        <Footer />
      </div>
    );
  }

  const total = favoriteEntries.length;
  const soldCount = favoriteEntries.filter(({ listing }) => listing.status === "sold").length;
  const dropCount = dropsByListingId.size;
  const hasActiveFilter =
    Boolean(searchTerm) || collectionFilter !== "all" || showDropsOnly;

  const resetFilters = () => {
    setSearchTerm("");
    setCollectionFilter("all");
    setShowDropsOnly(false);
  };

  const handleCreateCollection = (event: FormEvent) => {
    event.preventDefault();
    const created = createCollection(newCollectionName);
    if (!created) return;
    setNewCollectionName("");
    setNewCollectionOpen(false);
    setCollectionFilter(created.id);
  };

  const handleRenameCollection = (event: FormEvent) => {
    event.preventDefault();
    if (!selectedCollection) return;
    renameCollection(selectedCollection.id, renameDraft);
    setRenaming(false);
  };

  const handleDeleteCollection = () => {
    if (!selectedCollection) return;
    deleteCollection(selectedCollection.id);
    setConfirmingDelete(false);
    setCollectionFilter("all");
  };

  const startEditingNote = (listingId: string) => {
    setEditingNoteId(listingId);
    setNoteDraft(getFavoriteNote(listingId));
  };

  const saveNote = (listingId: string) => {
    setFavoriteNote(listingId, noteDraft);
    setEditingNoteId(null);
    setNoteDraft("");
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-5 md:py-8">
        <AccountPageHeader
          title="Mes favoris"
          subtitle={
            loading
              ? "Chargement de vos favoris…"
              : total === 0
                ? "Aucune annonce en favori pour le moment"
                : `${total} annonce${total > 1 ? "s" : ""} en favori${
                    soldCount > 0 ? ` · ${soldCount} vendue${soldCount > 1 ? "s" : ""}` : ""
                  }${
                    dropCount > 0
                      ? ` · ${dropCount} en baisse de prix`
                      : ""
                  }`
          }
        />

        {total > 0 && (
          <>
            <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <SearchField
                value={searchTerm}
                onChange={setSearchTerm}
                placeholder="Rechercher un titre, une ville, un vendeur…"
                label="Rechercher dans les favoris"
                className="flex-1"
              />
              <SortSelect
                value={sort}
                onChange={(value) => setSort(value as SortKey)}
                label="Trier les favoris"
                options={[
                  { value: "recent", label: "Ajoutés récemment" },
                  { value: "price_asc", label: "Prix croissant" },
                  { value: "price_desc", label: "Prix décroissant" },
                ]}
              />
            </div>

            {dropCount > 0 && (
              <div className="mt-4 flex flex-wrap items-center gap-3 rounded-lg border border-amber/40 bg-amber-soft/60 px-4 py-3">
                <TrendingDown
                  className="h-5 w-5 shrink-0 text-foreground"
                  strokeWidth={1.75}
                />
                <p className="tnum min-w-0 flex-1 text-ui text-foreground">
                  {dropCount} annonce{dropCount > 1 ? "s" : ""} en baisse de
                  prix depuis {dropCount > 1 ? "leur" : "sa"} mise en favori.
                </p>
                <Button
                  variant="outline"
                  className="min-h-11 bg-card"
                  onClick={() => setShowDropsOnly((value) => !value)}
                  aria-pressed={showDropsOnly}
                >
                  {showDropsOnly ? "Tout afficher" : "Voir les baisses"}
                </Button>
              </div>
            )}

            {/* Collections locales + notes privées */}
            <div className="mt-5">
              <div
                className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1"
                role="group"
                aria-label="Filtrer par collection"
              >
                <FilterChip
                  active={collectionFilter === "all"}
                  onClick={() => setCollectionFilter("all")}
                >
                  Toutes ({total})
                </FilterChip>
                {collections.length > 0 && (
                  <FilterChip
                    active={collectionFilter === "none"}
                    onClick={() => setCollectionFilter("none")}
                  >
                    Sans collection ({collectionCounts.unfiled})
                  </FilterChip>
                )}
                {collections.map((collection) => (
                  <FilterChip
                    key={collection.id}
                    active={collectionFilter === collection.id}
                    onClick={() => {
                      setCollectionFilter(collection.id);
                      setRenaming(false);
                      setConfirmingDelete(false);
                    }}
                  >
                    {collection.name} ({collectionCounts.counts.get(collection.id) ?? 0})
                  </FilterChip>
                ))}
                <button
                  type="button"
                  onClick={() => setNewCollectionOpen((value) => !value)}
                  aria-expanded={newCollectionOpen}
                  className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full border border-dashed border-border bg-card px-3.5 text-ui font-medium text-foreground transition-colors hover:border-foreground/40"
                >
                  <Plus className="h-4 w-4" strokeWidth={1.75} />
                  Nouvelle collection
                </button>
              </div>

              <p className="mt-2 flex items-center gap-1.5 text-meta text-muted-foreground">
                <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                Collections et notes sont visibles uniquement sur cet
                appareil, jamais envoyées.
              </p>

              {newCollectionOpen && (
                <form
                  onSubmit={handleCreateCollection}
                  className="mt-3 flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center"
                >
                  <Input
                    value={newCollectionName}
                    onChange={(event) => setNewCollectionName(event.target.value)}
                    placeholder="Nom de la collection, ex. Motos à comparer"
                    aria-label="Nom de la nouvelle collection"
                    maxLength={60}
                    autoFocus
                    className="min-h-11 flex-1"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      className="min-h-11 flex-1 sm:flex-none"
                      disabled={!newCollectionName.trim()}
                    >
                      Créer
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 flex-1 sm:flex-none"
                      onClick={() => {
                        setNewCollectionOpen(false);
                        setNewCollectionName("");
                      }}
                    >
                      Annuler
                    </Button>
                  </div>
                </form>
              )}

              {selectedCollection && !renaming && !confirmingDelete && (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <p className="text-ui text-muted-foreground">
                    Collection « {selectedCollection.name} »
                  </p>
                  <Button
                    variant="outline"
                    className="min-h-11"
                    onClick={() => {
                      setRenameDraft(selectedCollection.name);
                      setRenaming(true);
                    }}
                  >
                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                    Renommer
                  </Button>
                  <Button
                    variant="outline"
                    className="min-h-11"
                    onClick={() => setConfirmingDelete(true)}
                  >
                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                    Supprimer
                  </Button>
                </div>
              )}

              {selectedCollection && renaming && (
                <form
                  onSubmit={handleRenameCollection}
                  className="mt-3 flex flex-col gap-2 rounded-lg border border-border bg-card p-3 sm:flex-row sm:items-center"
                >
                  <Input
                    value={renameDraft}
                    onChange={(event) => setRenameDraft(event.target.value)}
                    aria-label="Nouveau nom de la collection"
                    maxLength={60}
                    autoFocus
                    className="min-h-11 flex-1"
                  />
                  <div className="flex gap-2">
                    <Button
                      type="submit"
                      className="min-h-11 flex-1 sm:flex-none"
                      disabled={!renameDraft.trim()}
                    >
                      Enregistrer
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="min-h-11 flex-1 sm:flex-none"
                      onClick={() => setRenaming(false)}
                    >
                      Annuler
                    </Button>
                  </div>
                </form>
              )}

              {selectedCollection && confirmingDelete && (
                <div className="mt-3 rounded-lg border border-border bg-card p-3">
                  <p className="text-ui text-foreground">
                    Supprimer la collection « {selectedCollection.name} » ?
                    Les annonces resteront dans vos favoris, sans collection.
                  </p>
                  <div className="mt-3 flex gap-2">
                    <Button
                      variant="destructive"
                      className="min-h-11"
                      onClick={handleDeleteCollection}
                    >
                      Supprimer la collection
                    </Button>
                    <Button
                      variant="outline"
                      className="min-h-11"
                      onClick={() => setConfirmingDelete(false)}
                    >
                      Annuler
                    </Button>
                  </div>
                </div>
              )}
            </div>
          </>
        )}

        <div className="mt-5">
          {loading ? (
            <ListingGridSkeleton />
          ) : total === 0 ? (
            <EmptyState
              icon={<Heart className="h-6 w-6" strokeWidth={1.75} />}
              title="Aucun favori pour le moment"
              description="Touchez le cœur sur une annonce pour la garder ici et la retrouver facilement, même après avoir fermé l'application."
            >
              <Button asChild>
                <Link to="/listings">Parcourir les annonces</Link>
              </Button>
              {categories.slice(0, 6).map((category) => (
                <Button key={category.id} asChild variant="outline">
                  <Link to={`/category/${category.slug}`}>{category.name}</Link>
                </Button>
              ))}
            </EmptyState>
          ) : visibleEntries.length === 0 ? (
            <EmptyState
              icon={<SearchX className="h-6 w-6" strokeWidth={1.75} />}
              title="Aucun favori ne correspond"
              description={
                searchTerm
                  ? `Aucune annonce en favori ne correspond à « ${searchTerm} ». Essayez un autre titre ou une autre ville.`
                  : showDropsOnly
                    ? "Aucune annonce en baisse de prix dans cette sélection."
                    : selectedCollection
                      ? `La collection « ${selectedCollection.name} » est vide. Rangez un favori dedans depuis le menu sous sa carte.`
                      : "Aucun favori dans cette sélection."
              }
            >
              <Button variant="outline" onClick={resetFilters}>
                Tout afficher
              </Button>
            </EmptyState>
          ) : (
            <>
              {hasActiveFilter && (
                <p className="tnum mb-3 text-ui text-muted-foreground" role="status">
                  {visibleEntries.length} résultat{visibleEntries.length > 1 ? "s" : ""} sur {total}{" "}
                  favori{total > 1 ? "s" : ""}
                </p>
              )}
              <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                {visibleEntries.map(({ listing }) => {
                  const drop = dropsByListingId.get(listing.id);
                  const note = getFavoriteNote(listing.id);
                  const assignedCollection = getFavoriteCollection(listing.id) ?? "";
                  const editingNote = editingNoteId === listing.id;
                  return (
                    <div key={listing.id} className="flex flex-col">
                      <div className="relative flex-1">
                        <ListingCard
                          listing={listing}
                          isFavorite={isFavorite(listing.id)}
                          onToggleFavorite={toggleFavorite}
                          showCategory
                          showSeller
                          showViews
                          className="card-lift h-full"
                        />
                        {listing.status === "sold" && (
                          <span className="absolute bottom-3 left-3 rounded-md bg-pine px-2 py-1 text-caption font-semibold text-pine-foreground">
                            Vendue
                          </span>
                        )}
                        {listing.status === "suspended" && (
                          <span className="absolute bottom-3 left-3 rounded-md border border-border bg-card px-2 py-1 text-caption font-semibold text-foreground">
                            Indisponible
                          </span>
                        )}
                        {drop && (
                          /* Ambre : signal de valeur, comme À la une. */
                          <span className="tnum absolute left-3 top-12 inline-flex items-center gap-1 rounded-md bg-amber px-2 py-1 text-caption font-bold text-amber-foreground">
                            <TrendingDown className="h-3.5 w-3.5" strokeWidth={2} />
                            −{drop.percent} %
                          </span>
                        )}
                      </div>

                      {/* Rangement local : collection, note privée, baisse */}
                      <div className="mt-2 space-y-2 rounded-lg border border-border bg-card p-2.5">
                        {drop && (
                          <div className="space-y-1.5">
                            <p className="tnum text-meta text-muted-foreground">
                              Baisse de prix : {formatPrice(drop.snapshot)} →{" "}
                              {formatPrice(listing.price)}
                            </p>
                            <Button
                              variant="outline"
                              className="min-h-11 w-full"
                              onClick={() =>
                                acknowledgePriceDrop(listing.id, listing.price)
                              }
                            >
                              <Check className="h-4 w-4" strokeWidth={1.75} />
                              Marquer comme vu
                            </Button>
                          </div>
                        )}

                        {collections.length > 0 && (
                          <label className="block">
                            <span className="sr-only">
                              Collection pour {listing.title}
                            </span>
                            <select
                              value={assignedCollection}
                              onChange={(event) =>
                                setFavoriteCollection(
                                  listing.id,
                                  event.target.value || null
                                )
                              }
                              className="min-h-11 w-full rounded-md border border-border bg-background px-2.5 text-ui text-foreground"
                            >
                              <option value="">Sans collection</option>
                              {collections.map((collection) => (
                                <option key={collection.id} value={collection.id}>
                                  {collection.name}
                                </option>
                              ))}
                            </select>
                          </label>
                        )}

                        {editingNote ? (
                          <div className="space-y-2">
                            <label className="block">
                              <span className="sr-only">
                                Note privée pour {listing.title}
                              </span>
                              <textarea
                                value={noteDraft}
                                onChange={(event) => setNoteDraft(event.target.value)}
                                rows={3}
                                maxLength={500}
                                autoFocus
                                placeholder="Votre note privée sur cette annonce…"
                                className="w-full rounded-md border border-border bg-background px-2.5 py-2 text-ui text-foreground placeholder:text-muted-foreground"
                              />
                            </label>
                            <p className="flex items-center gap-1.5 text-meta text-muted-foreground">
                              <Lock className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                              Visible uniquement sur cet appareil, jamais envoyée.
                            </p>
                            <div className="flex flex-wrap gap-2">
                              <Button
                                className="min-h-11 flex-1"
                                onClick={() => saveNote(listing.id)}
                              >
                                Enregistrer
                              </Button>
                              <Button
                                variant="outline"
                                className="min-h-11 flex-1"
                                onClick={() => setEditingNoteId(null)}
                              >
                                Annuler
                              </Button>
                              {note && (
                                <Button
                                  variant="outline"
                                  className="min-h-11"
                                  aria-label="Supprimer la note"
                                  onClick={() => {
                                    setFavoriteNote(listing.id, "");
                                    setEditingNoteId(null);
                                  }}
                                >
                                  <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                                </Button>
                              )}
                            </div>
                          </div>
                        ) : note ? (
                          <div className="space-y-1.5">
                            <p className="flex items-start gap-1.5 text-ui text-foreground">
                              <StickyNote
                                className="mt-0.5 h-4 w-4 shrink-0 text-primary"
                                strokeWidth={1.75}
                              />
                              <span className="min-w-0 whitespace-pre-wrap break-words">
                                {note}
                              </span>
                            </p>
                            <button
                              type="button"
                              onClick={() => startEditingNote(listing.id)}
                              className="inline-flex min-h-11 items-center gap-1.5 text-ui font-medium text-primary underline-offset-4 hover:underline"
                            >
                              <Pencil className="h-4 w-4" strokeWidth={1.75} />
                              Modifier la note
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => startEditingNote(listing.id)}
                            className="inline-flex min-h-11 items-center gap-1.5 text-ui font-medium text-primary underline-offset-4 hover:underline"
                          >
                            <StickyNote className="h-4 w-4" strokeWidth={1.75} />
                            Ajouter une note privée
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
              <p className="mt-4 text-meta text-muted-foreground">
                Touchez le cœur d'une carte pour retirer l'annonce de vos favoris.
              </p>
            </>
          )}
        </div>

        {/* Vendeurs suivis : gestion aussi depuis les favoris */}
        {!loading && followedSellers.length > 0 && (
          <section className="mt-10" aria-labelledby="followed-sellers-favorites-title">
            <div className="section-rule mb-4">
              <h2
                id="followed-sellers-favorites-title"
                className="text-section font-semibold text-foreground"
              >
                Vendeurs suivis
              </h2>
            </div>
            <p className="mb-3 text-ui text-muted-foreground">
              Leurs nouvelles annonces apparaissent sur votre accueil, dans
              « Nouveautés de vos vendeurs ».
            </p>
            <ul className="divide-y divide-border rounded-lg border border-border bg-card">
              {followedSellers.map((seller) => (
                <li
                  key={seller.id}
                  className="flex items-center gap-3 px-4 py-3"
                >
                  <Link
                    to={`/seller-profile/${seller.id}`}
                    className="flex min-h-11 min-w-0 flex-1 items-center gap-3"
                  >
                    <Avatar className="h-10 w-10 shrink-0 border border-border">
                      <AvatarImage src={seller.avatarUrl || undefined} alt="" />
                      <AvatarFallback className="text-ui font-semibold">
                        {seller.name.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                    <span className="min-w-0 truncate text-ui font-medium text-foreground">
                      {seller.name}
                    </span>
                  </Link>
                  <Button
                    variant="outline"
                    className="min-h-11 shrink-0"
                    onClick={() =>
                      toggleFollowSeller({
                        id: seller.id,
                        name: seller.name,
                        avatarUrl: seller.avatarUrl,
                      })
                    }
                  >
                    <X className="h-4 w-4" strokeWidth={1.75} />
                    Ne plus suivre
                  </Button>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>

      <Footer />
    </div>
  );
};

export default Favorites;
