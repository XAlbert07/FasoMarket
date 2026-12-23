import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  BookmarkCheck,
  ChevronRight,
  History,
  ImageIcon,
  MapPin,
  Trash2,
  X,
} from "lucide-react";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import ListingCard from "@/components/listings/ListingCard";
import { SectionHeader } from "@/components/home/SectionHeader";
import { supabase } from "@/lib/supabase";
import { filterPublicListings, sortFreshFirst } from "@/lib/listingFreshness";
import { formatPrice } from "@/lib/utils";
import { getSavedSearches, SavedSearch } from "@/lib/searchStore";
import {
  RETENTION_CHANGED_EVENT,
  clearRecentlyViewed,
  getFollowedSellers,
  getRecentlyViewed,
  getSavedSearchLastChecked,
  markSavedSearchChecked,
  toggleFollowSeller,
  FollowedSeller,
  RecentlyViewedListing,
} from "@/lib/retention";
import { Listing } from "@/types/database";

/**
 * Sections de rétention de l'accueil (V5, zone 1).
 *
 * Données réelles uniquement : recherches sauvegardées et historique
 * locaux (localStorage), comptages et annonces lus en lecture seule
 * dans Supabase (table listings, statut active). Aucune section ne
 * s'affiche quand elle n'a rien de réel à montrer : pas d'alerte sans
 * nouvelle annonce, pas de vendeurs suivis sans suivi, pas
 * d'historique vide.
 *
 * Bornes des requêtes :
 * - Alertes : au plus 10 recherches sauvegardées vérifiées, un comptage
 *   exact par recherche (`head: true`, aucune ligne récupérée), filtres
 *   appliqués côté requête (statut, date, mots-clés, ville, état, prix,
 *   catégorie résolue en id comme dans useListings).
 * - Vendeurs suivis : une seule requête, annonces actives des vendeurs
 *   suivis, triées par date, limitées à 10, profils enrichis en un lot.
 */

interface RetentionSectionsProps {
  isFavorite: (id: string) => boolean;
  onToggleFavorite: (id: string) => void;
}

/** Recharge les données locales à chaque mutation de rétention. */
function useRetentionTick(): number {
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const onChange = () => setTick((value) => value + 1);
    window.addEventListener(RETENTION_CHANGED_EVENT, onChange);
    return () => window.removeEventListener(RETENTION_CHANGED_EVENT, onChange);
  }, []);
  return tick;
}

/* ---------- 1. Alertes recherches sauvegardées ---------- */

interface SavedSearchAlert {
  search: SavedSearch;
  count: number;
}

const MAX_CHECKED_SEARCHES = 10;

/** Évite de casser la syntaxe des filtres PostgREST (virgules, parenthèses…). */
function sanitizeIlikeTerm(term: string): string {
  return term.replace(/[%_,()\\]/g, " ").replace(/\s+/g, " ").trim();
}

const categoryIdCache = new Map<string, string | null>();

async function resolveCategoryId(name: string): Promise<string | null> {
  if (categoryIdCache.has(name)) return categoryIdCache.get(name) ?? null;
  let resolved: string | null = null;
  const exact = await supabase
    .from("categories")
    .select("id")
    .eq("name", name)
    .maybeSingle();
  if (exact.data?.id) {
    resolved = exact.data.id;
  } else {
    const fuzzy = await supabase
      .from("categories")
      .select("id")
      .ilike("name", `%${sanitizeIlikeTerm(name)}%`)
      .limit(1)
      .maybeSingle();
    resolved = fuzzy.data?.id ?? null;
  }
  categoryIdCache.set(name, resolved);
  return resolved;
}

/**
 * Compte les annonces actives créées depuis `since` qui correspondent
 * aux critères de la recherche sauvegardée. Les paramètres sont ceux
 * écrits par la page annonces (q, category, location, condition,
 * priceMin, priceMax) ; le tri éventuel ne change pas le comptage.
 */
async function countNewListingsForSearch(
  search: SavedSearch,
  since: number
): Promise<number | null> {
  const params = new URLSearchParams(search.params);
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  let query: any = supabase
    .from("listings")
    .select("id", { count: "exact", head: true })
    .eq("status", "active")
    .gt("created_at", new Date(since).toISOString());

  const categoryName = params.get("category")?.trim();
  if (categoryName) {
    const categoryId = await resolveCategoryId(categoryName);
    // Catégorie inconnue : comme la page annonces, aucun résultat.
    if (!categoryId) return 0;
    query = query.eq("category_id", categoryId);
  }

  const keywords = sanitizeIlikeTerm(params.get("q") ?? "");
  if (keywords) {
    query = query.or(
      `title.ilike.%${keywords}%,description.ilike.%${keywords}%`
    );
  }

  const location = sanitizeIlikeTerm(params.get("location") ?? "");
  if (location) {
    query = query.ilike("location", `%${location}%`);
  }

  const condition = params.get("condition");
  if (
    condition === "new" ||
    condition === "used" ||
    condition === "refurbished"
  ) {
    query = query.eq("condition", condition);
  }

  const priceMin = Number(params.get("priceMin"));
  if (Number.isFinite(priceMin) && priceMin > 0) {
    query = query.gte("price", priceMin);
  }
  const priceMax = Number(params.get("priceMax"));
  if (Number.isFinite(priceMax) && priceMax > 0) {
    query = query.lte("price", priceMax);
  }

  const { count, error } = await query;
  if (error) return null;
  return typeof count === "number" ? count : 0;
}

export const SavedSearchAlerts = () => {
  const navigate = useNavigate();
  const tick = useRetentionTick();
  const [alerts, setAlerts] = useState<SavedSearchAlert[]>([]);

  useEffect(() => {
    let cancelled = false;
    const searches = getSavedSearches().slice(0, MAX_CHECKED_SEARCHES);
    if (searches.length === 0) {
      setAlerts([]);
      return;
    }

    const checkable: { search: SavedSearch; since: number }[] = [];
    for (const search of searches) {
      const lastChecked = getSavedSearchLastChecked(search.id);
      if (lastChecked === null) {
        // Premier passage : on initialise sans alerte, pour ne pas
        // signaler toutes les annonces déjà existantes.
        markSavedSearchChecked(search.id);
      } else {
        checkable.push({ search, since: lastChecked });
      }
    }
    if (checkable.length === 0) {
      setAlerts([]);
      return;
    }

    void (async () => {
      const results = await Promise.all(
        checkable.map(async ({ search, since }) => ({
          search,
          count: await countNewListingsForSearch(search, since),
        }))
      );
      if (cancelled) return;
      setAlerts(
        results.filter(
          (result): result is SavedSearchAlert =>
            result.count !== null && result.count > 0
        )
      );
    })();

    return () => {
      cancelled = true;
    };
  }, [tick]);

  if (alerts.length === 0) return null;

  const openAlert = (alert: SavedSearchAlert) => {
    // Marquer vu à l'ouverture : le compteur repart de maintenant.
    markSavedSearchChecked(alert.search.id);
    navigate(`/listings?${alert.search.params}`);
  };

  return (
    <section
      className="container mx-auto px-4 pt-6 md:pt-8"
      aria-labelledby="saved-search-alerts-title"
    >
      <div className="section-rule mb-4 flex items-baseline justify-between gap-4">
        <h2
          id="saved-search-alerts-title"
          className="flex items-center gap-2 text-section font-semibold text-foreground"
        >
          <BookmarkCheck className="h-5 w-5 text-primary" strokeWidth={1.75} />
          Nouvelles annonces pour vos recherches
        </h2>
      </div>
      <ul className="divide-y divide-border rounded-lg border border-border bg-card">
        {alerts.map((alert) => (
          <li key={alert.search.id}>
            <button
              type="button"
              onClick={() => openAlert(alert)}
              className="flex min-h-11 w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-ui font-medium text-foreground">
                  {alert.search.label}
                </span>
                <span className="tnum block text-meta text-muted-foreground">
                  {alert.count} nouvelle{alert.count > 1 ? "s" : ""} annonce
                  {alert.count > 1 ? "s" : ""} depuis votre dernière visite
                </span>
              </span>
              {/* Ambre : signal non-lu, comme le badge messages. */}
              <span className="tnum flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full bg-amber px-1.5 text-caption font-bold leading-none text-amber-foreground">
                {alert.count}
              </span>
              <ChevronRight
                className="h-4 w-4 shrink-0 text-muted-foreground"
                strokeWidth={1.75}
              />
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
};

/* ---------- 4. Récemment consultées ---------- */

export const RecentlyViewedSection = () => {
  const tick = useRetentionTick();
  const [items, setItems] = useState<RecentlyViewedListing[]>(() =>
    getRecentlyViewed()
  );

  useEffect(() => {
    setItems(getRecentlyViewed());
  }, [tick]);

  if (items.length === 0) return null;

  return (
    <section
      className="container mx-auto px-4 pt-8 md:pt-10"
      aria-labelledby="recently-viewed-title"
    >
      <div className="section-rule mb-4 flex items-baseline justify-between gap-4">
        <h2
          id="recently-viewed-title"
          className="flex items-center gap-2 text-section font-semibold text-foreground"
        >
          <History className="h-5 w-5 text-primary" strokeWidth={1.75} />
          Récemment consultées
        </h2>
        <button
          type="button"
          onClick={() => clearRecentlyViewed()}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 text-ui font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <Trash2 className="h-4 w-4" strokeWidth={1.75} />
          Effacer l'historique
        </button>
      </div>
      <div className="-mx-4 flex snap-x gap-3 overflow-x-auto px-4 pb-1">
        {items.map((item) => (
          <Link
            key={item.id}
            to={`/listing/${item.id}`}
            className="card-lift flex w-40 shrink-0 snap-start flex-col overflow-hidden rounded-lg border border-border bg-card sm:w-44"
          >
            {item.image ? (
              <img
                src={item.image}
                alt=""
                loading="lazy"
                className="aspect-[4/3] w-full object-cover"
              />
            ) : (
              <span className="flex aspect-[4/3] w-full items-center justify-center bg-muted text-muted-foreground">
                <ImageIcon className="h-7 w-7" strokeWidth={1.5} />
              </span>
            )}
            <span className="flex min-w-0 flex-1 flex-col p-3">
              <span className="tnum text-price font-bold tracking-[-0.01em] text-foreground">
                {formatPrice(item.price)}
              </span>
              <span className="mt-1 line-clamp-2 min-h-10 text-card font-medium text-foreground">
                {item.title}
              </span>
              {item.location && (
                <span className="mt-auto inline-flex items-center gap-1 pt-2 text-meta text-muted-foreground">
                  <MapPin className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="truncate">{item.location}</span>
                </span>
              )}
            </span>
          </Link>
        ))}
      </div>
    </section>
  );
};

/* ---------- 3. Nouveautés des vendeurs suivis ---------- */

const FOLLOWED_LISTINGS_LIMIT = 10;

const LISTING_COLUMNS = `
  id, title, description, price, currency, category_id, user_id,
  location, condition, status, images, contact_phone, contact_email,
  contact_whatsapp, featured, views_count, created_at, updated_at,
  expires_at,
  categories (id, name, slug, icon, description)
`;

async function fetchFollowedSellersListings(
  sellers: FollowedSeller[]
): Promise<Listing[]> {
  const { data, error } = await supabase
    .from("listings")
    .select(LISTING_COLUMNS)
    .eq("status", "active")
    .in(
      "user_id",
      sellers.map((seller) => seller.id)
    )
    .order("created_at", { ascending: false })
    .limit(FOLLOWED_LISTINGS_LIMIT);
  if (error) throw error;
  const listings = (data ?? []) as unknown as Listing[];
  if (listings.length === 0) return listings;

  const userIds = [...new Set(listings.map((listing) => listing.user_id))];
  const { data: profiles } = await supabase
    .from("profiles")
    .select("id, full_name, phone, email, avatar_url, bio, location")
    .in("id", userIds);
  const profilesById = new Map(
    (profiles ?? []).map((profile) => [profile.id, profile])
  );

  return sortFreshFirst(filterPublicListings(listings)).map((listing) => ({
    ...listing,
    profiles: profilesById.get(listing.user_id) ?? undefined,
    category: listing.categories?.name ?? listing.category,
  }));
}

export const FollowedSellersSection = ({
  isFavorite,
  onToggleFavorite,
}: RetentionSectionsProps) => {
  const tick = useRetentionTick();
  const [sellers, setSellers] = useState<FollowedSeller[]>(() =>
    getFollowedSellers()
  );
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const followed = getFollowedSellers();
    setSellers(followed);
    if (followed.length === 0) {
      setListings([]);
      setLoading(false);
      setFailed(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setFailed(false);
    fetchFollowedSellersListings(followed)
      .then((result) => {
        if (!cancelled) setListings(result);
      })
      .catch(() => {
        if (!cancelled) {
          setListings([]);
          setFailed(true);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tick]);

  if (sellers.length === 0) return null;

  return (
    <section
      className="container mx-auto px-4 pt-8 md:pt-10"
      aria-labelledby="followed-sellers-title"
    >
      <SectionHeader title="Nouveautés de vos vendeurs" />

      {/* Gestion des suivis : voir le profil ou retirer le suivi. */}
      <ul className="mb-4 flex flex-wrap gap-2" aria-label="Vendeurs suivis">
        {sellers.map((seller) => (
          <li
            key={seller.id}
            className="inline-flex items-center gap-1 rounded-full border border-border bg-card py-1 pl-1 pr-1.5"
          >
            <Link
              to={`/seller-profile/${seller.id}`}
              className="inline-flex min-h-9 items-center gap-2 rounded-full pr-1 text-ui font-medium text-foreground"
            >
              <Avatar className="h-7 w-7 border border-border">
                <AvatarImage src={seller.avatarUrl || undefined} alt="" />
                <AvatarFallback className="text-caption font-semibold">
                  {seller.name.charAt(0).toUpperCase()}
                </AvatarFallback>
              </Avatar>
              <span className="max-w-36 truncate">{seller.name}</span>
            </Link>
            <button
              type="button"
              aria-label={`Ne plus suivre ${seller.name}`}
              title={`Ne plus suivre ${seller.name}`}
              onClick={() =>
                toggleFollowSeller({
                  id: seller.id,
                  name: seller.name,
                  avatarUrl: seller.avatarUrl,
                })
              }
              className="flex h-8 w-8 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="h-4 w-4" strokeWidth={1.75} />
            </button>
          </li>
        ))}
      </ul>

      {loading && listings.length === 0 ? (
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4 lg:grid-cols-5">
          {Array.from({ length: 4 }, (_, index) => (
            <div
              key={index}
              className="skeleton-pulse aspect-[4/5] rounded-lg bg-muted"
            />
          ))}
        </div>
      ) : failed ? (
        <p className="rounded-lg border border-border bg-card px-4 py-5 text-body text-muted-foreground">
          Les nouveautés de vos vendeurs n'ont pas pu être chargées.
        </p>
      ) : listings.length === 0 ? (
        <p className="rounded-lg border border-border bg-card px-4 py-5 text-body text-muted-foreground">
          Aucune annonce active de vos vendeurs suivis pour le moment. Leurs
          prochaines annonces apparaîtront ici.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 md:gap-4 lg:grid-cols-4 lg:gap-5 xl:grid-cols-5">
          {listings.map((listing) => (
            <ListingCard
              key={listing.id}
              listing={listing}
              isFavorite={isFavorite(listing.id)}
              onToggleFavorite={onToggleFavorite}
              showSeller
              showFeatured
              className="card-lift h-full"
            />
          ))}
        </div>
      )}
    </section>
  );
};

/** Les trois sections à la suite, si l'accueil ne les entrelace pas. */
export const RetentionSections = (props: RetentionSectionsProps) => (
  <>
    <SavedSearchAlerts />
    <RecentlyViewedSection />
    <FollowedSellersSection {...props} />
  </>
);
