import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  AlertCircle,
  Copy,
  Download,
  Eye,
  Heart,
  MessageCircle,
  MoreVertical,
  Package,
  Pause,
  Pencil,
  Play,
  Plus,
  RefreshCw,
  SearchX,
  Shield,
  Trash2,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import OwnerListingCard from "@/components/listings/OwnerListingCard";
// V5 zone 4 : score qualité, affiche QR, statistiques + export CSV
import QualityScore from "@/components/publish/QualityScore";
import QrPosterButton from "@/components/listing-detail/QrPosterButton";
import {
  aggregateSellerStats, downloadListingsCsv, type SellerStatListing,
} from "@/lib/sellerStats";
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
import { saveDuplicateDraft } from "@/components/account/publish-draft";
import { useCreateListing, useListings } from "@/hooks/useListings";
import { useAuthContext } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { expiresAtForCategory, listingFreshness } from "@/lib/listingFreshness";
import { cn } from "@/lib/utils";
import type { Listing } from "@/types/database";

type StatusFilter = "all" | "active" | "suspended" | "sold" | "expired";
type SortKey = "recent" | "views" | "price_asc" | "price_desc";

const STATUS_LABELS: Record<Exclude<StatusFilter, "all">, string> = {
  active: "Actives",
  suspended: "Suspendues",
  sold: "Vendues",
  expired: "Expirées",
};

const statusBadge = (listing: Listing) => {
  const base =
    "inline-flex items-center rounded-md px-2 py-1 text-caption font-semibold leading-4 shadow-sm";
  switch (listing.status) {
    case "active":
      return <span className={cn(base, "bg-primary text-primary-foreground")}>Active</span>;
    case "sold":
      return <span className={cn(base, "bg-pine text-pine-foreground")}>Vendue</span>;
    case "expired":
      return (
        <span className={cn(base, "border border-border bg-card text-muted-foreground")}>
          Expirée
        </span>
      );
    case "suspended":
      if (listing.suspension_type === "admin") {
        return (
          <span className={cn(base, "bg-destructive text-destructive-foreground")}>
            Suspendue par l'administration
          </span>
        );
      }
      if (listing.suspension_type === "system") {
        return (
          <span className={cn(base, "bg-destructive text-destructive-foreground")}>
            Suspendue (système)
          </span>
        );
      }
      return (
        <span className={cn(base, "border border-amber/60 bg-amber-soft text-amber-foreground")}>
          En pause
        </span>
      );
    default:
      return (
        <span className={cn(base, "border border-border bg-card text-foreground")}>
          {listing.status}
        </span>
      );
  }
};

const canReactivate = (listing: Listing): boolean =>
  listing.status === "suspended" &&
  listing.suspension_type !== "admin" &&
  listing.suspension_type !== "system";

const suspensionExplanation = (listing: Listing): string | undefined => {
  if (listing.status !== "suspended") return undefined;
  if (listing.suspension_type === "admin") {
    const until = listing.suspended_until
      ? ` jusqu'au ${new Date(listing.suspended_until).toLocaleDateString("fr-FR")}`
      : "";
    const reason = listing.suspension_reason ? ` Motif : ${listing.suspension_reason}` : "";
    return `Suspendue par l'administration${until}.${reason}`;
  }
  if (listing.suspension_type === "system") {
    return "Suspendue automatiquement par le système. Contactez le support pour la faire vérifier.";
  }
  return "Mise en pause par vous. Elle n'est plus visible par les acheteurs, réactivez-la quand vous voulez.";
};

const MyListings = () => {
  const { user } = useAuthContext();
  const { toast } = useToast();
  const navigate = useNavigate();
  const { listings, loading, error, clearListings, fetchUserListings } = useListings();
  const { deleteListing } = useCreateListing();

  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [operationId, setOperationId] = useState<string | null>(null);
  const [listingToDelete, setListingToDelete] = useState<Listing | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [favoritesByListing, setFavoritesByListing] = useState<Record<string, number> | null>(null);

  useEffect(() => {
    if (user?.id) fetchUserListings(user.id);
    else clearListings();
  }, [user?.id, fetchUserListings, clearListings]);

  /* Favoris reçus : comptage réel dans la table favorites, par annonce. */
  useEffect(() => {
    const ids = listings.map((l) => l.id);
    if (ids.length === 0) {
      setFavoritesByListing({});
      return;
    }
    let cancelled = false;
    supabase
      .from("favorites")
      .select("listing_id")
      .in("listing_id", ids)
      .then(({ data, error: favError }) => {
        if (cancelled) return;
        if (favError || !data) {
          setFavoritesByListing(null);
          return;
        }
        const counts: Record<string, number> = {};
        ids.forEach((id) => {
          counts[id] = 0;
        });
        data.forEach((row: { listing_id: string }) => {
          counts[row.listing_id] = (counts[row.listing_id] ?? 0) + 1;
        });
        setFavoritesByListing(counts);
      });
    return () => {
      cancelled = true;
    };
  }, [listings]);

  const counts = useMemo(() => {
    const byStatus: Record<StatusFilter, number> = {
      all: listings.length,
      active: 0,
      suspended: 0,
      sold: 0,
      expired: 0,
    };
    listings.forEach((listing) => {
      if (listing.status in byStatus) byStatus[listing.status as StatusFilter] += 1;
    });
    return byStatus;
  }, [listings]);

  const totalViews = useMemo(
    () => listings.reduce((sum, listing) => sum + (listing.views_count || 0), 0),
    [listings]
  );
  const totalFavoritesReceived = useMemo(
    () =>
      favoritesByListing
        ? Object.values(favoritesByListing).reduce((sum, n) => sum + n, 0)
        : null,
    [favoritesByListing]
  );

  /* V5 zone 4 : statistiques avancées + CSV, depuis les données déjà chargées. */
  const statListings = useMemo<SellerStatListing[]>(
    () =>
      listings.map((listing) => ({
        id: listing.id,
        title: listing.title,
        price: listing.price,
        location: listing.location,
        categoryName: listing.categories?.name ?? listing.category ?? "Non catégorisée",
        status: listing.status,
        views: listing.views_count || 0,
        favorites: favoritesByListing ? (favoritesByListing[listing.id] ?? 0) : null,
        createdAt: listing.created_at,
      })),
    [listings, favoritesByListing]
  );
  const sellerStats = useMemo(() => aggregateSellerStats(statListings), [statListings]);

  const visibleListings = useMemo(() => {
    const query = normalizeText(searchTerm);
    const filtered = listings.filter((listing) => {
      if (statusFilter !== "all" && listing.status !== statusFilter) return false;
      if (!query) return true;
      return [listing.title, listing.location ?? "", listing.category ?? listing.categories?.name ?? ""]
        .some((field) => normalizeText(field).includes(query));
    });
    const sorted = [...filtered];
    switch (sort) {
      case "views":
        sorted.sort((a, b) => (b.views_count || 0) - (a.views_count || 0));
        break;
      case "price_asc":
        sorted.sort((a, b) => a.price - b.price);
        break;
      case "price_desc":
        sorted.sort((a, b) => b.price - a.price);
        break;
      default:
        sorted.sort(
          (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );
    }
    return sorted;
  }, [listings, statusFilter, searchTerm, sort]);

  const handlePause = async (listing: Listing) => {
    if (!user?.id) return;
    setOperationId(listing.id);
    try {
      const { error: pauseError } = await supabase
        .from("listings")
        .update({
          status: "suspended",
          suspension_type: "user",
          suspended_by: user.id,
          suspension_reason: "Pause volontaire par le propriétaire",
          updated_at: new Date().toISOString(),
        })
        .eq("id", listing.id)
        .eq("user_id", user.id);
      if (pauseError) throw pauseError;
      fetchUserListings(user.id);
      toast({
        title: "Annonce mise en pause",
        description: "Elle n'est plus visible par les acheteurs. Vous pouvez la réactiver à tout moment.",
      });
    } catch {
      toast({ title: "Erreur", description: "Impossible de mettre l'annonce en pause.", variant: "destructive" });
    } finally {
      setOperationId(null);
    }
  };

  const handleResume = async (listing: Listing) => {
    if (!user?.id) return;
    if (!canReactivate(listing)) {
      toast({
        title: "Réactivation impossible",
        description: suspensionExplanation(listing),
        variant: "destructive",
      });
      return;
    }
    setOperationId(listing.id);
    try {
      const { error: resumeError } = await supabase
        .from("listings")
        .update({
          status: "active",
          suspension_type: null,
          suspended_by: null,
          suspension_reason: null,
          suspended_until: null,
          updated_at: new Date().toISOString(),
          expires_at: expiresAtForCategory(listing.categories?.name ?? listing.category),
        })
        .eq("id", listing.id)
        .eq("user_id", user.id);
      if (resumeError) throw resumeError;
      fetchUserListings(user.id);
      toast({ title: "Annonce réactivée", description: "Elle est de nouveau visible par les acheteurs." });
    } catch {
      toast({ title: "Erreur", description: "Impossible de réactiver l'annonce.", variant: "destructive" });
    } finally {
      setOperationId(null);
    }
  };

  const handleRenew = async (listing: Listing) => {
    if (!user?.id) return;
    setOperationId(listing.id);
    try {
      const { error: renewError } = await supabase
        .from("listings")
        .update({
          status: "active",
          expires_at: expiresAtForCategory(listing.categories?.name ?? listing.category),
          updated_at: new Date().toISOString(),
        })
        .eq("id", listing.id)
        .eq("user_id", user.id);
      if (renewError) throw renewError;
      fetchUserListings(user.id);
      toast({ title: "Annonce renouvelée", description: "Disponibilité confirmée, elle repasse en annonce fraîche." });
    } catch {
      toast({ title: "Erreur", description: "Impossible de renouveler l'annonce.", variant: "destructive" });
    } finally {
      setOperationId(null);
    }
  };

  const handleDuplicate = (listing: Listing) => {
    saveDuplicateDraft(listing);
    toast({
      title: "Brouillon préparé",
      description: "Le formulaire de publication est pré-rempli avec cette annonce. Vérifiez puis publiez.",
    });
    navigate("/publish");
  };

  const confirmDelete = async () => {
    if (!listingToDelete || !user?.id) return;
    setDeleting(true);
    const success = await deleteListing(listingToDelete.id);
    setDeleting(false);
    if (success) {
      fetchUserListings(user.id);
      toast({ title: "Annonce supprimée", description: "L'annonce a été supprimée définitivement." });
    } else {
      toast({ title: "Erreur", description: "Impossible de supprimer l'annonce.", variant: "destructive" });
    }
    setListingToDelete(null);
  };

  if (!user && !loading) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container mx-auto px-4 py-10">
          <LoginRequired
            icon={<Package className="h-6 w-6" strokeWidth={1.75} />}
            title="Connexion requise"
            description="Connectez-vous pour gérer vos annonces, suivre leurs vues et les modifier."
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

  const stats: { label: string; value: string }[] = [
    { label: "Annonces actives", value: counts.active.toLocaleString("fr-FR") },
    { label: "Vues totales", value: totalViews.toLocaleString("fr-FR") },
    ...(totalFavoritesReceived !== null
      ? [{ label: "Favoris reçus", value: totalFavoritesReceived.toLocaleString("fr-FR") }]
      : []),
    { label: "Annonces au total", value: counts.all.toLocaleString("fr-FR") },
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container mx-auto px-4 py-5 md:py-8">
        <AccountPageHeader
          title="Mes annonces"
          subtitle={
            loading
              ? "Chargement de vos annonces…"
              : counts.all === 0
                ? "Vous n'avez pas encore publié d'annonce"
                : `${counts.active} active${counts.active > 1 ? "s" : ""} sur ${counts.all} annonce${counts.all > 1 ? "s" : ""}`
          }
          action={
            <Button asChild variant="amber" className="w-full sm:w-auto">
              <Link to="/publish">
                <Plus className="h-4 w-4" strokeWidth={2} />
                Publier une annonce
              </Link>
            </Button>
          }
        />

        {error && !loading ? (
          <div className="mt-6">
            <EmptyState
              icon={<AlertCircle className="h-6 w-6 text-destructive" strokeWidth={1.75} />}
              title="Impossible de charger vos annonces"
              description="La connexion au serveur a échoué. Vérifiez votre connexion puis réessayez."
            >
              <Button onClick={() => user?.id && fetchUserListings(user.id)}>Réessayer</Button>
            </EmptyState>
          </div>
        ) : (
          <>
            {/* Statistiques réelles */}
            <dl
              className={cn(
                "mt-6 grid gap-2.5 sm:gap-3",
                stats.length === 4 ? "grid-cols-2 lg:grid-cols-4" : "grid-cols-3"
              )}
              aria-label="Statistiques de vos annonces"
            >
              {stats.map((stat) => (
                <div key={stat.label} className="rounded-lg border border-border bg-card px-4 py-3.5">
                  <dd className="tnum text-page font-bold leading-none text-foreground">
                    {loading ? "—" : stat.value}
                  </dd>
                  <dt className="mt-1.5 text-meta text-muted-foreground">{stat.label}</dt>
                </div>
              ))}
            </dl>

            {/* V5 zone 4 : statistiques détaillées réelles + export CSV */}
            {counts.all > 0 && !loading && (
              <section aria-labelledby="my-listings-stats-title" className="mt-6 rounded-lg border border-border bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="my-listings-stats-title" className="section-rule text-section font-semibold text-foreground">
                    Statistiques détaillées
                  </h2>
                  <Button
                    type="button"
                    variant="outline"
                    className="h-11 font-semibold"
                    onClick={() => downloadListingsCsv(statListings)}
                  >
                    <Download className="mr-1.5 h-4 w-4" strokeWidth={1.75} />
                    Exporter en CSV
                  </Button>
                </div>
                <p className="tnum mt-2 text-meta text-muted-foreground">
                  {sellerStats.totalViews.toLocaleString("fr-FR")} vues au total
                  {sellerStats.averageViews !== null &&
                    `, soit ${sellerStats.averageViews.toLocaleString("fr-FR")} en moyenne par annonce`}
                  {sellerStats.totalFavorites !== null &&
                    ` · ${sellerStats.totalFavorites.toLocaleString("fr-FR")} favoris reçus`}
                  . Le fichier CSV contient une ligne par annonce (titre, prix, ville,
                  catégorie, statut, vues, favoris, date).
                </p>
                <div className="mt-5 grid gap-6 md:grid-cols-3">
                  <div>
                    <h3 className="text-ui font-semibold text-foreground">Annonces les plus vues</h3>
                    {sellerStats.topByViews.length === 0 ? (
                      <p className="mt-2 text-meta text-muted-foreground">
                        Vos annonces n'ont pas encore reçu de vues.
                      </p>
                    ) : (
                      <ul className="mt-3 space-y-3">
                        {sellerStats.topByViews.map((item) => (
                          <li key={item.id}>
                            <div className="flex items-baseline justify-between gap-3">
                              <Link to={`/listing/${item.id}`} className="min-w-0 truncate text-meta font-medium text-foreground underline-offset-4 hover:underline">
                                {item.title}
                              </Link>
                              <span className="tnum shrink-0 text-meta font-semibold text-foreground">
                                {item.views.toLocaleString("fr-FR")} vues
                              </span>
                            </div>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${item.views} vues pour ${item.title}`}>
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${Math.max(4, (item.views / Math.max(sellerStats.topByViews[0].views, 1)) * 100)}%` }}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                  <div>
                    <h3 className="text-ui font-semibold text-foreground">Répartition par catégorie</h3>
                    <ul className="mt-3 space-y-2">
                      {sellerStats.byCategory.map((row) => (
                        <li key={row.categoryName} className="flex items-center gap-2 text-meta">
                          <span className="w-28 shrink-0 truncate font-medium text-foreground">{row.categoryName}</span>
                          <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${row.count} annonces en ${row.categoryName}`}>
                            <div className="h-full rounded-full bg-primary" style={{ width: `${sellerStats.total > 0 ? (row.count / sellerStats.total) * 100 : 0}%` }} />
                          </div>
                          <span className="tnum w-16 shrink-0 text-right text-muted-foreground">
                            {row.count} · {row.views.toLocaleString("fr-FR")} vues
                          </span>
                        </li>
                      ))}
                    </ul>
                    <h3 className="mt-5 text-ui font-semibold text-foreground">Répartition par statut</h3>
                    <ul className="mt-2 space-y-1 text-meta text-muted-foreground">
                      {sellerStats.byStatus.map((row) => (
                        <li key={row.status} className="tnum flex justify-between gap-3">
                          <span>{row.label}</span>
                          <span className="font-semibold text-foreground">{row.count}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <h3 className="text-ui font-semibold text-foreground">Publications par mois</h3>
                    {sellerStats.byMonth.length === 0 ? (
                      <p className="mt-2 text-meta text-muted-foreground">Dates de publication indisponibles.</p>
                    ) : (
                      <ul className="mt-3 space-y-2">
                        {sellerStats.byMonth.map((row) => (
                          <li key={row.monthKey} className="flex items-center gap-2 text-meta">
                            <span className="w-20 shrink-0 font-medium capitalize text-foreground">{row.label}</span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-muted" role="img" aria-label={`${row.count} annonces publiées en ${row.label}`}>
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${Math.max(4, (row.count / Math.max(...sellerStats.byMonth.map((m) => m.count), 1)) * 100)}%` }}
                              />
                            </div>
                            <span className="tnum w-8 shrink-0 text-right text-muted-foreground">{row.count}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </section>
            )}

            {counts.all > 0 && (
              <>
                <div className="mt-6 flex flex-col gap-2.5 sm:flex-row sm:items-center">
                  <SearchField
                    value={searchTerm}
                    onChange={setSearchTerm}
                    placeholder="Rechercher un titre, une ville…"
                    label="Rechercher dans mes annonces"
                    className="flex-1"
                  />
                  <SortSelect
                    value={sort}
                    onChange={(value) => setSort(value as SortKey)}
                    label="Trier mes annonces"
                    options={[
                      { value: "recent", label: "Plus récentes" },
                      { value: "views", label: "Plus vues" },
                      { value: "price_asc", label: "Prix croissant" },
                      { value: "price_desc", label: "Prix décroissant" },
                    ]}
                  />
                </div>

                <div
                  className="scrollbar-none -mx-4 mt-3 flex gap-2 overflow-x-auto px-4 pb-1"
                  role="group"
                  aria-label="Filtrer par statut"
                >
                  <FilterChip active={statusFilter === "all"} onClick={() => setStatusFilter("all")}>
                    Toutes ({counts.all})
                  </FilterChip>
                  {(Object.keys(STATUS_LABELS) as Exclude<StatusFilter, "all">[]).map((status) => (
                    <FilterChip
                      key={status}
                      active={statusFilter === status}
                      onClick={() => setStatusFilter(status)}
                    >
                      {STATUS_LABELS[status]} ({counts[status]})
                      {status === "suspended" &&
                        listings.some(
                          (l) => l.status === "suspended" && l.suspension_type === "admin"
                        ) && <Shield className="h-3.5 w-3.5 text-destructive" strokeWidth={1.75} />}
                    </FilterChip>
                  ))}
                </div>
              </>
            )}

            <div className="mt-4">
              {loading ? (
                <ListingGridSkeleton />
              ) : counts.all === 0 ? (
                <EmptyState
                  icon={<Package className="h-6 w-6" strokeWidth={1.75} />}
                  title="Aucune annonce pour le moment"
                  description="Publiez votre première annonce : une photo claire, un prix juste et votre ville suffisent pour commencer à recevoir des messages."
                >
                  <Button asChild variant="amber">
                    <Link to="/publish">
                      <Plus className="h-4 w-4" strokeWidth={2} />
                      Publier ma première annonce
                    </Link>
                  </Button>
                </EmptyState>
              ) : visibleListings.length === 0 ? (
                <EmptyState
                  icon={<SearchX className="h-6 w-6" strokeWidth={1.75} />}
                  title="Aucune annonce ne correspond"
                  description={
                    searchTerm
                      ? `Aucune annonce ne correspond à « ${searchTerm} » dans ce filtre.`
                      : `Vous n'avez pas d'annonce ${statusFilter !== "all" ? STATUS_LABELS[statusFilter].toLowerCase() : ""} pour le moment.`
                  }
                >
                  <Button
                    variant="outline"
                    onClick={() => {
                      setSearchTerm("");
                      setStatusFilter("all");
                    }}
                  >
                    Tout afficher
                  </Button>
                </EmptyState>
              ) : (
                <>
                  {(searchTerm || statusFilter !== "all") && (
                    <p className="tnum mb-3 text-ui text-muted-foreground" role="status">
                      {visibleListings.length} annonce{visibleListings.length > 1 ? "s" : ""} sur{" "}
                      {counts.all}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4 xl:grid-cols-5">
                    {visibleListings.map((listing) => {
                      const operating = operationId === listing.id;
                      const editable =
                        listing.status !== "suspended" || canReactivate(listing);
                      return (
                        <OwnerListingCard
                          key={listing.id}
                          listing={listing}
                          statusBadge={statusBadge(listing)}
                          favoritesCount={favoritesByListing?.[listing.id]}
                          suspensionExplanation={suspensionExplanation(listing)}
                          adminHint={
                            listing.status === "suspended" &&
                            listing.suspension_type === "admin"
                          }
                          footerActions={
                            <div className="flex flex-col gap-2">
                            <div className="flex items-center gap-1.5">
                              <Button asChild variant="outline" size="sm" className="h-10 flex-1 px-2">
                                <Link to={`/listing/${listing.id}`} aria-label={`Voir ${listing.title}`}>
                                  <Eye className="h-4 w-4" strokeWidth={1.75} />
                                  <span className="hidden sm:inline">Voir</span>
                                </Link>
                              </Button>
                              {editable && (
                                <Button asChild variant="outline" size="sm" className="h-10 flex-1 px-2">
                                  <Link
                                    to={`/edit-listing/${listing.id}`}
                                    aria-label={`Modifier ${listing.title}`}
                                  >
                                    <Pencil className="h-4 w-4" strokeWidth={1.75} />
                                    <span className="hidden sm:inline">Modifier</span>
                                  </Link>
                                </Button>
                              )}
                              <DropdownMenu>
                                <DropdownMenuTrigger asChild>
                                  <Button
                                    variant="outline"
                                    size="icon"
                                    className="h-10 w-10 shrink-0"
                                    disabled={operating}
                                    aria-label={`Autres actions pour ${listing.title}`}
                                  >
                                    <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
                                  </Button>
                                </DropdownMenuTrigger>
                                <DropdownMenuContent align="end" className="w-56">
                                  <DropdownMenuItem
                                    className="gap-2"
                                    onClick={() => handleDuplicate(listing)}
                                  >
                                    <Copy className="h-4 w-4" strokeWidth={1.75} />
                                    Dupliquer l'annonce
                                  </DropdownMenuItem>
                                  {listing.status === "active" && listingFreshness(listing).state !== "fresh" && (
                                    <DropdownMenuItem
                                      className="gap-2"
                                      disabled={operating}
                                      onClick={() => handleRenew(listing)}
                                    >
                                      <RefreshCw className="h-4 w-4" strokeWidth={1.75} />
                                      Confirmer et renouveler
                                    </DropdownMenuItem>
                                  )}
                                  {listing.status === "active" && (
                                    <DropdownMenuItem
                                      className="gap-2"
                                      disabled={operating}
                                      onClick={() => handlePause(listing)}
                                    >
                                      <Pause className="h-4 w-4" strokeWidth={1.75} />
                                      {operating ? "Pause en cours…" : "Mettre en pause"}
                                    </DropdownMenuItem>
                                  )}
                                  {listing.status === "suspended" && canReactivate(listing) && (
                                    <DropdownMenuItem
                                      className="gap-2 text-primary"
                                      disabled={operating}
                                      onClick={() => handleResume(listing)}
                                    >
                                      <Play className="h-4 w-4" strokeWidth={1.75} />
                                      {operating ? "Réactivation…" : "Réactiver"}
                                    </DropdownMenuItem>
                                  )}
                                  {listing.status === "suspended" && !canReactivate(listing) && (
                                    <>
                                      <DropdownMenuItem disabled className="gap-2">
                                        <Shield className="h-4 w-4" strokeWidth={1.75} />
                                        Suspension administrative
                                      </DropdownMenuItem>
                                      <DropdownMenuItem asChild className="gap-2">
                                        <Link to="/help-support">
                                          <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
                                          Contacter le support
                                        </Link>
                                      </DropdownMenuItem>
                                    </>
                                  )}
                                  <DropdownMenuSeparator />
                                  <DropdownMenuItem
                                    className="gap-2 text-destructive focus:text-destructive"
                                    onClick={() => setListingToDelete(listing)}
                                  >
                                    <Trash2 className="h-4 w-4" strokeWidth={1.75} />
                                    Supprimer
                                  </DropdownMenuItem>
                                </DropdownMenuContent>
                              </DropdownMenu>
                            </div>
                            {/* V5 zone 4 : affiche QR + score qualité par annonce */}
                            <QrPosterButton listing={listing} />
                            <QualityScore
                              variant="compact"
                              input={{
                                photoCount: listing.images?.length ?? 0,
                                title: listing.title,
                                description: listing.description ?? "",
                                price: listing.price,
                                phone: listing.contact_phone ?? listing.contact_whatsapp ?? "",
                                location: listing.location,
                                category: listing.categories?.name ?? listing.category ?? "",
                                condition: listing.condition,
                              }}
                            />
                            </div>
                          }
                        />
                      );
                    })}
                  </div>
                  <p className="tnum mt-4 flex items-center gap-1.5 text-meta text-muted-foreground">
                    <Heart className="h-3.5 w-3.5" strokeWidth={1.75} />
                    Les vues et favoris affichés sont les compteurs réels de chaque annonce.
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </main>

      <Footer />

      <AlertDialog
        open={listingToDelete !== null}
        onOpenChange={(open) => {
          if (!open) setListingToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Supprimer cette annonce ?</AlertDialogTitle>
            <AlertDialogDescription>
              « {listingToDelete?.title} » sera définitivement supprimée, avec ses photos.
              Cette action est irréversible.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={deleting}>Annuler</AlertDialogCancel>
            <AlertDialogAction
              onClick={(e) => {
                e.preventDefault();
                confirmDelete();
              }}
              disabled={deleting}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              {deleting ? "Suppression…" : "Supprimer définitivement"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default MyListings;
