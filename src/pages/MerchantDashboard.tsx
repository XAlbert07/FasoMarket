import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Download,
  Edit,
  Eye,
  Mail,
  MapPin,
  MessageCircle,
  MoreVertical,
  Package,
  Phone,
  Plus,
  Send,
  Settings,
  Trash2,
  User,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import ListingCard from "@/components/listings/ListingCard";
import OwnerListingCard from "@/components/listings/OwnerListingCard";
import {
  ProfileSkeleton,
  ProfileStars,
  profileMemberSince,
  profileToListing,
} from "@/components/account/ProfileShared";
import { cn } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";
import { useAuthContext } from "@/contexts/AuthContext";
import { useSellerListings } from "@/hooks/useSellerListings";
import { useSellerProfile } from "@/hooks/useSellerProfile";
import { useCreateListing } from "@/hooks/useListings";
import { useConversations } from "@/hooks/useConversations";
// V5 zone 4 : statistiques avancées + export CSV
import {
  aggregateSellerStats, downloadListingsCsv, type SellerStatListing,
} from "@/lib/sellerStats";

const STATUS_LABELS: Record<string, { label: string; className: string }> = {
  active: { label: "Active", className: "border-primary/25 bg-primary/10 text-primary" },
  sold: { label: "Vendue", className: "border-border bg-secondary text-secondary-foreground" },
  expired: { label: "Expirée", className: "border-destructive/25 bg-destructive/10 text-destructive" },
  suspended: { label: "Suspendue", className: "border-destructive/25 bg-destructive/10 text-destructive" },
};

/**
 * Tableau de bord marchand (V4). Réponses d'abord, toutes réelles :
 * compteurs d'annonces via useSellerProfile (requêtes count), vues
 * additionnées depuis views_count, messages non lus depuis les
 * conversations, note depuis la table reviews.
 * Corrections par rapport à l'existant : les annonces sont chargées
 * avec status "all" (avant : actives seulement, donc « total » faux),
 * le libellé « 30 derniers jours » (données totales) a été retiré,
 * et le lien Paramètres pointe vers /my-profile (avant : /profile,
 * route inexistante). Aucun graphique simulé : les barres affichent
 * les vues réelles par annonce et la répartition réelle par statut.
 */
const MerchantDashboard = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user, loading: authLoading } = useAuthContext();

  const [selectedTab, setSelectedTab] = useState("overview");
  const [selectedConversation, setSelectedConversation] = useState<string | null>(null);
  const [newMessage, setNewMessage] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const {
    listings,
    loading: listingsLoading,
    error: listingsError,
    refreshListings,
  } = useSellerListings(user?.id || "", {
    status: "all",
    limit: 100,
    sortBy: "created_at",
    sortOrder: "desc",
  });

  const {
    profile,
    stats: profileStats,
    loading: profileLoading,
    error: profileError,
  } = useSellerProfile(user?.id || "");

  const { deleteListing } = useCreateListing();

  const {
    conversations,
    messages,
    loading: messagesLoading,
    fetchMessages,
    sendMessage,
    markConversationAsRead,
  } = useConversations();

  useEffect(() => {
    if (!authLoading && !user) {
      toast({
        title: "Connexion requise",
        description: "Vous devez être connecté pour accéder au tableau de bord.",
        variant: "destructive",
      });
      navigate("/login", { state: { from: "/merchant-dashboard" } });
    }
  }, [user, authLoading, navigate, toast]);

  const metrics = useMemo(() => {
    const totalViews = listings.reduce((sum, l) => sum + (l.views_count || 0), 0);
    const unreadMessages = conversations.reduce(
      (sum, conv) => sum + (conv.unread_count || 0),
      0
    );
    return {
      totalListings: profileStats?.totalListings ?? listings.length,
      activeListings:
        profileStats?.activeListings ??
        listings.filter((l) => l.status === "active").length,
      soldListings:
        profileStats?.soldListings ??
        listings.filter((l) => l.status === "sold").length,
      totalViews,
      unreadMessages,
      totalConversations: conversations.length,
      averageRating: profile?.average_rating ?? 0,
      totalReviews: profile?.total_reviews ?? 0,
    };
  }, [listings, conversations, profileStats, profile]);

  const statusBreakdown = useMemo(
    () =>
      (["active", "sold", "expired", "suspended"] as const).map((status) => ({
        status,
        label: STATUS_LABELS[status].label,
        count: listings.filter((l) => l.status === status).length,
      })),
    [listings]
  );

  const topByViews = useMemo(
    () =>
      [...listings]
        .filter((l) => (l.views_count || 0) > 0)
        .sort((a, b) => (b.views_count || 0) - (a.views_count || 0))
        .slice(0, 5),
    [listings]
  );
  const maxViews = topByViews[0]?.views_count || 0;

  /* V5 zone 4 : agrégations depuis les annonces déjà chargées (100 max).
     Favoris : useSellerListings renvoie favorites_count codé à 0, ce n'est
     pas un compteur réel — on passe null (inconnu), jamais ce 0. */
  const statListings = useMemo<SellerStatListing[]>(
    () =>
      listings.map((listing) => ({
        id: listing.id,
        title: listing.title,
        price: listing.price,
        location: listing.location,
        categoryName: listing.category_name,
        status: listing.status,
        views: listing.views_count || 0,
        favorites: null,
        createdAt: listing.created_at,
      })),
    [listings]
  );
  const sellerStats = useMemo(() => aggregateSellerStats(statListings), [statListings]);

  const filteredListings =
    statusFilter === "all"
      ? listings
      : listings.filter((l) => l.status === statusFilter);

  const handleDeleteListing = async (listingId: string, title: string) => {
    const confirmed = window.confirm(
      `Supprimer l'annonce « ${title} » ?\n\nCette action est irréversible.`
    );
    if (!confirmed) return;
    const success = await deleteListing(listingId);
    if (success) {
      toast({ title: "Annonce supprimée" });
      refreshListings();
    } else {
      toast({
        title: "Erreur",
        description: "Impossible de supprimer l'annonce. Réessayez.",
        variant: "destructive",
      });
    }
  };

  const handleSelectConversation = async (conversationId: string) => {
    setSelectedConversation(conversationId);
    const conversation = conversations.find((c) => c.id === conversationId);
    if (conversation) {
      await fetchMessages(conversation.listing_id, conversation.participant_id);
      await markConversationAsRead(conversation.listing_id, conversation.participant_id);
    }
  };

  const handleSendMessage = async () => {
    if (!newMessage.trim() || !selectedConversation) return;
    const conversation = conversations.find((c) => c.id === selectedConversation);
    if (!conversation?.participant_id) {
      toast({
        title: "Envoi impossible",
        description: "Impossible d'envoyer un message à un invité depuis cette interface.",
        variant: "destructive",
      });
      return;
    }
    const success = await sendMessage(
      conversation.listing_id,
      conversation.participant_id,
      newMessage.trim()
    );
    if (success) setNewMessage("");
  };

  const formatMessageDate = (dateString: string) => {
    const date = new Date(dateString);
    const diffInDays = Math.floor(
      (Date.now() - date.getTime()) / (1000 * 60 * 60 * 24)
    );
    if (diffInDays === 0) {
      return date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
    }
    if (diffInDays === 1) {
      return `Hier ${date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
    }
    return date.toLocaleDateString("fr-FR", { day: "numeric", month: "short" });
  };

  if (authLoading || profileLoading) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="container mx-auto flex-1 px-4 py-6">
          <ProfileSkeleton />
        </main>
        <Footer />
      </div>
    );
  }

  if (!user) return null;

  const memberSince = profileMemberSince(profile?.created_at);
  const activeConversation = conversations.find((c) => c.id === selectedConversation);

  const shortcuts = [
    {
      label: "Publier une annonce",
      detail: "Photos, prix, ville",
      onClick: () => navigate("/publish"),
      amber: true,
    },
    {
      label: "Mes annonces",
      detail: `${metrics.activeListings} active${metrics.activeListings !== 1 ? "s" : ""} sur ${metrics.totalListings}`,
      onClick: () => setSelectedTab("listings"),
      amber: false,
    },
    {
      label: "Messages",
      detail:
        metrics.unreadMessages > 0
          ? `${metrics.unreadMessages} non lu${metrics.unreadMessages !== 1 ? "s" : ""}`
          : "Aucun message non lu",
      onClick: () => setSelectedTab("messages"),
      amber: false,
    },
    {
      label: "Mon profil",
      detail: "Informations et sécurité",
      onClick: () => navigate("/my-profile"),
      amber: false,
    },
  ];

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />
      <main className="container mx-auto flex-1 px-4 py-6 md:py-8">
        {/* En-tête marchand */}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar className="h-12 w-12 shrink-0 border border-border md:h-14 md:w-14">
              <AvatarImage src={profile?.avatar_url || undefined} alt="" />
              <AvatarFallback className="bg-primary font-bold text-primary-foreground">
                {(profile?.full_name || user.email || "?").charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>
            <div className="min-w-0">
              <h1 className="break-words text-page font-bold text-foreground md:text-page-lg">
                {profile?.full_name || "Tableau de bord marchand"}
              </h1>
              <div className="mt-1 flex flex-wrap gap-x-4 gap-y-0.5 text-meta text-muted-foreground">
                {profile?.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {profile.city}
                  </span>
                )}
                {profile?.phone && (
                  <span className="inline-flex items-center gap-1">
                    <Phone className="h-3.5 w-3.5" strokeWidth={1.75} />
                    <span className="tnum">{profile.phone}</span>
                  </span>
                )}
                <span className="inline-flex min-w-0 items-center gap-1">
                  <Mail className="h-3.5 w-3.5 shrink-0" strokeWidth={1.75} />
                  <span className="break-all">{user.email}</span>
                </span>
                {memberSince && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5" strokeWidth={1.75} />
                    {memberSince}
                  </span>
                )}
              </div>
            </div>
          </div>
          <Button
            variant="amber"
            className="min-h-11 w-full sm:w-auto"
            onClick={() => navigate("/publish")}
          >
            <Plus className="h-4 w-4" strokeWidth={2} />
            Publier une annonce
          </Button>
        </div>

        {(listingsError || profileError) && (
          <Alert variant="destructive" className="mt-5">
            <AlertDescription className="text-body">
              Certaines données n'ont pas pu être chargées. Rechargez la page ;
              si le problème persiste, contactez le support.
            </AlertDescription>
          </Alert>
        )}

        {/* Réponses d'abord */}
        <dl className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-4 md:p-5">
          <div>
            <dt className="text-meta font-medium text-muted-foreground">
              Annonces actives
            </dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {metrics.activeListings}
            </dd>
            <dd className="text-meta text-muted-foreground">
              sur {metrics.totalListings} publiée{metrics.totalListings !== 1 ? "s" : ""}
            </dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-muted-foreground">
              Vues de mes annonces
            </dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {metrics.totalViews.toLocaleString("fr-FR")}
            </dd>
            <dd className="text-meta text-muted-foreground">
              {metrics.totalListings > 0
                ? `en moyenne ${Math.round(metrics.totalViews / Math.max(listings.length, 1)).toLocaleString("fr-FR")} par annonce`
                : "aucune annonce"}
            </dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-muted-foreground">
              Messages non lus
            </dt>
            <dd className="mt-0.5 flex items-center gap-2">
              <span className="tnum text-section font-bold text-foreground">
                {metrics.unreadMessages}
              </span>
              {metrics.unreadMessages > 0 && (
                <span className="tnum rounded-full bg-amber px-2 py-0.5 text-caption font-bold text-amber-foreground">
                  À lire
                </span>
              )}
            </dd>
            <dd className="text-meta text-muted-foreground">
              {metrics.totalConversations} conversation
              {metrics.totalConversations !== 1 ? "s" : ""} au total
            </dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-muted-foreground">Note moyenne</dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {metrics.totalReviews > 0
                ? `${metrics.averageRating.toFixed(1).replace(".", ",")} / 5`
                : "—"}
            </dd>
            <dd className="text-meta text-muted-foreground">
              {metrics.totalReviews > 0
                ? `${metrics.totalReviews} avis reçu${metrics.totalReviews !== 1 ? "s" : ""}`
                : "aucun avis reçu"}
            </dd>
          </div>
        </dl>

        {/* Raccourcis tâches */}
        <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {shortcuts.map((shortcut) => (
            <button
              key={shortcut.label}
              type="button"
              onClick={shortcut.onClick}
              className={cn(
                "min-h-11 rounded-lg border p-3.5 text-left transition-colors",
                shortcut.amber
                  ? "border-amber bg-amber text-amber-foreground hover:bg-amber-hover"
                  : "border-border bg-card hover:border-foreground/30"
              )}
            >
              <span className="flex items-center justify-between gap-2">
                <span className="text-ui font-semibold">{shortcut.label}</span>
                <ChevronRight className="h-4 w-4 shrink-0" strokeWidth={1.75} />
              </span>
              <span
                className={cn(
                  "tnum mt-0.5 block text-meta",
                  shortcut.amber ? "text-amber-foreground/85" : "text-muted-foreground"
                )}
              >
                {shortcut.detail}
              </span>
            </button>
          ))}
        </div>

        <Tabs value={selectedTab} onValueChange={setSelectedTab} className="mt-8">
          <TabsList className="grid h-auto w-full grid-cols-4 bg-muted p-1">
            <TabsTrigger value="overview" className="min-h-11 px-1 text-ui">
              Aperçu
            </TabsTrigger>
            <TabsTrigger value="listings" className="tnum min-h-11 px-1 text-ui">
              Annonces ({metrics.totalListings})
            </TabsTrigger>
            <TabsTrigger value="messages" className="min-h-11 px-1 text-ui">
              Messages
              {metrics.unreadMessages > 0 && (
                <span className="tnum ml-1.5 rounded-full bg-amber px-1.5 py-0.5 text-caption font-bold text-amber-foreground">
                  {metrics.unreadMessages}
                </span>
              )}
            </TabsTrigger>
            <TabsTrigger value="settings" className="min-h-11 px-1 text-ui">
              Réglages
            </TabsTrigger>
          </TabsList>

          {/* Aperçu : graphiques réels + dernières annonces */}
          <TabsContent value="overview" className="mt-6">
            <div className="grid gap-8 lg:grid-cols-2">
              <section aria-labelledby="merchant-views-title">
                <h2
                  id="merchant-views-title"
                  className="section-rule text-section font-semibold text-foreground"
                >
                  Annonces les plus vues
                </h2>
                {listingsLoading && listings.length === 0 ? (
                  <div className="mt-4 space-y-2">
                    {Array.from({ length: 4 }, (_, i) => (
                      <div key={i} className="skeleton-pulse h-10 rounded-md bg-muted" />
                    ))}
                  </div>
                ) : topByViews.length === 0 ? (
                  <p className="mt-4 text-body text-muted-foreground">
                    {listings.length === 0
                      ? "Aucune annonce pour le moment. Publiez votre première annonce pour commencer à recevoir des vues."
                      : "Vos annonces n'ont pas encore reçu de vues."}
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {topByViews.map((listing) => (
                      <li key={listing.id}>
                        <div className="flex items-baseline justify-between gap-3">
                          <Link
                            to={`/listing/${listing.id}`}
                            className="min-w-0 truncate text-ui font-medium text-foreground underline-offset-4 hover:underline"
                          >
                            {listing.title}
                          </Link>
                          <span className="tnum shrink-0 text-meta font-semibold text-foreground">
                            {(listing.views_count || 0).toLocaleString("fr-FR")} vues
                          </span>
                        </div>
                        <div
                          className="mt-1 h-2 overflow-hidden rounded-full bg-muted"
                          role="img"
                          aria-label={`${listing.views_count} vues pour ${listing.title}`}
                        >
                          <div
                            className="h-full rounded-full bg-primary"
                            style={{
                              width: `${maxViews > 0 ? Math.max(4, ((listing.views_count || 0) / maxViews) * 100) : 0}%`,
                            }}
                          />
                        </div>
                      </li>
                    ))}
                  </ul>
                )}

                <h3 className="mt-8 text-ui font-semibold text-foreground">
                  Répartition par statut
                </h3>
                <ul className="mt-3 space-y-2">
                  {statusBreakdown.map((row) => (
                    <li key={row.status} className="flex items-center gap-2 text-meta">
                      <span className="w-20 shrink-0 font-medium text-foreground">
                        {row.label}
                      </span>
                      <div
                        className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                        role="img"
                        aria-label={`${row.count} annonces ${row.label.toLowerCase()}`}
                      >
                        <div
                          className="h-full rounded-full bg-primary"
                          style={{
                            width: `${listings.length > 0 ? (row.count / listings.length) * 100 : 0}%`,
                          }}
                        />
                      </div>
                      <span className="tnum w-8 shrink-0 text-right text-muted-foreground">
                        {row.count}
                      </span>
                    </li>
                  ))}
                </ul>
                {metrics.totalReviews > 0 && (
                  <p className="mt-6 flex flex-wrap items-center gap-2 text-ui text-muted-foreground">
                    <ProfileStars rating={metrics.averageRating} />
                    <span>
                      Note moyenne{" "}
                      <strong className="tnum font-semibold text-foreground">
                        {metrics.averageRating.toFixed(1).replace(".", ",")} / 5
                      </strong>{" "}
                      sur {metrics.totalReviews} avis
                    </span>
                  </p>
                )}
              </section>

              <section aria-labelledby="merchant-recent-title">
                <div className="section-rule flex flex-wrap items-baseline justify-between gap-2">
                  <h2
                    id="merchant-recent-title"
                    className="text-section font-semibold text-foreground"
                  >
                    Dernières annonces
                  </h2>
                  <button
                    type="button"
                    onClick={() => setSelectedTab("listings")}
                    className="min-h-11 text-ui font-medium text-foreground underline-offset-4 hover:underline"
                  >
                    Tout voir
                  </button>
                </div>
                {listingsLoading && listings.length === 0 ? (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {Array.from({ length: 4 }, (_, i) => (
                      <div key={i} className="skeleton-pulse aspect-[4/5] rounded-lg bg-muted" />
                    ))}
                  </div>
                ) : listings.length === 0 ? (
                  <div className="mt-4 rounded-lg border border-border bg-card p-6 text-center">
                    <Package
                      className="mx-auto h-8 w-8 text-muted-foreground"
                      strokeWidth={1.5}
                    />
                    <p className="mt-3 font-semibold text-foreground">
                      Aucune annonce pour le moment
                    </p>
                    <p className="mx-auto mt-1 max-w-sm text-body text-muted-foreground">
                      Publiez un article avec des photos, un prix et votre ville.
                    </p>
                    <Button
                      variant="amber"
                      className="mt-4 min-h-11"
                      onClick={() => navigate("/publish")}
                    >
                      <Plus className="h-4 w-4" strokeWidth={2} />
                      Publier ma première annonce
                    </Button>
                  </div>
                ) : (
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    {listings.slice(0, 4).map((listing) => (
                      <ListingCard
                        key={listing.id}
                        listing={profileToListing(listing, profile)}
                        showCategory
                        showSeller={false}
                        showViews
                        showFavorite={false}
                        className="card-lift"
                      />
                    ))}
                  </div>
                )}
              </section>
            </div>
            {/* V5 zone 4 : catégories, publications par mois, export CSV */}
            {listings.length > 0 && (
              <section aria-labelledby="merchant-stats-title" className="mt-10 rounded-lg border border-border bg-card p-4 sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h2 id="merchant-stats-title" className="section-rule text-section font-semibold text-foreground">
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
                  {sellerStats.total} annonce{sellerStats.total > 1 ? "s" : ""} ·{" "}
                  {sellerStats.totalViews.toLocaleString("fr-FR")} vues
                  {sellerStats.averageViews !== null &&
                    ` (${sellerStats.averageViews.toLocaleString("fr-FR")} en moyenne par annonce)`}{" "}
                  · {metrics.totalConversations} conversation{metrics.totalConversations !== 1 ? "s" : ""}
                  {metrics.unreadMessages > 0 &&
                    `, dont ${metrics.unreadMessages} message${metrics.unreadMessages !== 1 ? "s" : ""} non lu${metrics.unreadMessages !== 1 ? "s" : ""}`}
                  . Le CSV contient une ligne par annonce ; la colonne favoris y est
                  vide depuis cet écran (compteur non chargé ici, voir « Mes annonces »).
                  {listings.length >= 100 &&
                    " Seules les 100 annonces les plus récentes sont incluses."}
                </p>
                <div className="mt-5 grid gap-6 md:grid-cols-2">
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
          </TabsContent>

          {/* Mes annonces */}
          <TabsContent value="listings" className="mt-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="section-rule flex-1 text-section font-semibold text-foreground">
                Mes annonces
              </h2>
              <Button
                variant="amber"
                className="min-h-11"
                onClick={() => navigate("/publish")}
              >
                <Plus className="h-4 w-4" strokeWidth={2} />
                Publier
              </Button>
            </div>

            <div
              className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1"
              role="group"
              aria-label="Filtrer par statut"
            >
              {[
                { value: "all", label: `Toutes (${listings.length})` },
                ...statusBreakdown.map((row) => ({
                  value: row.status,
                  label: `${row.label} (${row.count})`,
                })),
              ].map((filter) => (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() => setStatusFilter(filter.value)}
                  aria-pressed={statusFilter === filter.value}
                  className={cn(
                    "tnum min-h-11 shrink-0 rounded-lg border px-3.5 text-ui font-medium transition-colors",
                    statusFilter === filter.value
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border bg-card text-foreground hover:border-foreground/30"
                  )}
                >
                  {filter.label}
                </button>
              ))}
            </div>

            {listingsLoading && listings.length === 0 ? (
              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                {Array.from({ length: 6 }, (_, i) => (
                  <div key={i} className="skeleton-pulse aspect-[4/5] rounded-lg bg-muted" />
                ))}
              </div>
            ) : filteredListings.length === 0 ? (
              <div className="mt-5 rounded-lg border border-border bg-card p-6 text-center">
                <Package className="mx-auto h-8 w-8 text-muted-foreground" strokeWidth={1.5} />
                <p className="mt-3 font-semibold text-foreground">
                  {listings.length === 0
                    ? "Aucune annonce"
                    : "Aucune annonce dans ce statut"}
                </p>
                <p className="mx-auto mt-1 max-w-sm text-body text-muted-foreground">
                  {listings.length === 0
                    ? "Commencez par publier votre première annonce."
                    : "Changez de filtre pour voir vos autres annonces."}
                </p>
                {listings.length === 0 && (
                  <Button
                    variant="amber"
                    className="mt-4 min-h-11"
                    onClick={() => navigate("/publish")}
                  >
                    Publier ma première annonce
                  </Button>
                )}
              </div>
            ) : (
              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
                {filteredListings.map((listing) => {
                  const status = STATUS_LABELS[listing.status] || {
                    label: listing.status,
                    className: "border-border bg-secondary text-secondary-foreground",
                  };
                  return (
                    <OwnerListingCard
                      key={listing.id}
                      listing={profileToListing(listing, profile)}
                      statusBadge={
                        <Badge variant="outline" className={`text-caption font-semibold ${status.className}`}>
                          {status.label}
                        </Badge>
                      }
                      actionMenu={
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="secondary"
                              size="icon"
                              aria-label={`Actions pour ${listing.title}`}
                              className="h-10 w-10 border border-border bg-card shadow-sm"
                            >
                              <MoreVertical className="h-4 w-4" strokeWidth={1.75} />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem
                              onClick={() => navigate(`/listing/${listing.id}`)}
                            >
                              <Eye className="mr-2 h-4 w-4" strokeWidth={1.75} />
                              Voir
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              onClick={() => navigate(`/edit-listing/${listing.id}`)}
                            >
                              <Edit className="mr-2 h-4 w-4" strokeWidth={1.75} />
                              Modifier
                            </DropdownMenuItem>
                            <DropdownMenuSeparator />
                            <DropdownMenuItem
                              onClick={() => handleDeleteListing(listing.id, listing.title)}
                              className="text-destructive focus:text-destructive"
                            >
                              <Trash2 className="mr-2 h-4 w-4" strokeWidth={1.75} />
                              Supprimer
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      }
                    />
                  );
                })}
              </div>
            )}
            {listings.length >= 100 && (
              <p className="mt-4 text-meta text-muted-foreground">
                Les 100 annonces les plus récentes sont affichées ici. La page
                « Mes annonces » donne accès à l'ensemble.
              </p>
            )}
          </TabsContent>

          {/* Messages : une seule mise en page responsive */}
          <TabsContent value="messages" className="mt-6">
            <div className="section-rule flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="text-section font-semibold text-foreground">Messages</h2>
              <span className="tnum text-meta text-muted-foreground">
                {metrics.totalConversations} conversation
                {metrics.totalConversations !== 1 ? "s" : ""}
                {metrics.unreadMessages > 0 &&
                  ` · ${metrics.unreadMessages} non lu${metrics.unreadMessages !== 1 ? "s" : ""}`}
              </span>
            </div>

            {conversations.length === 0 ? (
              <div className="mt-5 rounded-lg border border-border bg-card p-6 text-center">
                <MessageCircle
                  className="mx-auto h-8 w-8 text-muted-foreground"
                  strokeWidth={1.5}
                />
                <p className="mt-3 font-semibold text-foreground">
                  Aucune conversation
                </p>
                <p className="mx-auto mt-1 max-w-sm text-body text-muted-foreground">
                  Les messages des acheteurs intéressés par vos annonces
                  apparaîtront ici.
                </p>
                <Button asChild variant="outline" className="mt-4 min-h-11">
                  <Link to="/messages">Ouvrir la messagerie</Link>
                </Button>
              </div>
            ) : (
              <div className="mt-5 grid gap-4 lg:grid-cols-[340px_minmax(0,1fr)]">
                <ul
                  className={cn(
                    "divide-y divide-border self-start rounded-lg border border-border bg-card",
                    selectedConversation && "hidden lg:block"
                  )}
                >
                  {conversations.map((conversation) => (
                    <li key={conversation.id}>
                      <button
                        type="button"
                        onClick={() => handleSelectConversation(conversation.id)}
                        aria-current={selectedConversation === conversation.id}
                        className={cn(
                          "flex min-h-11 w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-muted/60",
                          selectedConversation === conversation.id && "bg-primary/5"
                        )}
                      >
                        <Avatar className="h-10 w-10 shrink-0 border border-border">
                          <AvatarImage
                            src={conversation.participant_avatar || undefined}
                            alt=""
                          />
                          <AvatarFallback className="text-meta font-semibold">
                            {conversation.participant_name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-baseline justify-between gap-2">
                            <span className="truncate text-ui font-semibold text-foreground">
                              {conversation.participant_name}
                            </span>
                            <span className="tnum shrink-0 text-caption text-muted-foreground">
                              {formatMessageDate(conversation.last_message_at)}
                            </span>
                          </span>
                          {conversation.listing_title && (
                            <span className="block truncate text-meta text-muted-foreground">
                              {conversation.listing_title}
                            </span>
                          )}
                          <span className="mt-0.5 flex items-center gap-2">
                            <span
                              className={cn(
                                "min-w-0 flex-1 truncate text-meta",
                                conversation.unread_count > 0
                                  ? "font-semibold text-foreground"
                                  : "text-muted-foreground"
                              )}
                            >
                              {conversation.last_message}
                            </span>
                            {conversation.unread_count > 0 && (
                              <span className="tnum shrink-0 rounded-full bg-amber px-1.5 py-0.5 text-caption font-bold text-amber-foreground">
                                {conversation.unread_count}
                              </span>
                            )}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>

                <div
                  className={cn(
                    "rounded-lg border border-border bg-card",
                    !selectedConversation && "hidden lg:block"
                  )}
                >
                  {!activeConversation ? (
                    <div className="flex h-full min-h-64 flex-col items-center justify-center p-6 text-center">
                      <MessageCircle
                        className="h-8 w-8 text-muted-foreground"
                        strokeWidth={1.5}
                      />
                      <p className="mt-3 font-semibold text-foreground">
                        Sélectionnez une conversation
                      </p>
                      <p className="mt-1 text-body text-muted-foreground">
                        Choisissez un échange dans la liste pour lire et répondre.
                      </p>
                    </div>
                  ) : (
                    <div className="flex min-h-96 flex-col">
                      <div className="flex items-center gap-3 border-b border-border px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setSelectedConversation(null)}
                          aria-label="Retour à la liste des conversations"
                          className="flex h-10 w-10 items-center justify-center rounded-md text-muted-foreground hover:text-foreground lg:hidden"
                        >
                          <ArrowLeft className="h-5 w-5" strokeWidth={1.75} />
                        </button>
                        <Avatar className="h-10 w-10 border border-border">
                          <AvatarImage
                            src={activeConversation.participant_avatar || undefined}
                            alt=""
                          />
                          <AvatarFallback className="text-meta font-semibold">
                            {activeConversation.participant_name.charAt(0).toUpperCase()}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <p className="truncate text-ui font-semibold text-foreground">
                            {activeConversation.participant_name}
                          </p>
                          {activeConversation.listing_title && (
                            <p className="truncate text-meta text-muted-foreground">
                              {activeConversation.listing_title}
                            </p>
                          )}
                        </div>
                      </div>

                      <div className="max-h-[480px] flex-1 space-y-3 overflow-y-auto px-4 py-4">
                        {messagesLoading && messages.length === 0 ? (
                          <div className="space-y-2">
                            {Array.from({ length: 3 }, (_, i) => (
                              <div
                                key={i}
                                className="skeleton-pulse h-12 w-2/3 rounded-lg bg-muted"
                              />
                            ))}
                          </div>
                        ) : messages.length === 0 ? (
                          <p className="text-center text-body text-muted-foreground">
                            Aucun message dans cette conversation.
                          </p>
                        ) : (
                          messages.map((message) => {
                            const isFromMe = message.sender_id === user.id;
                            return (
                              <div
                                key={message.id}
                                className={cn(
                                  "flex",
                                  isFromMe ? "justify-end" : "justify-start"
                                )}
                              >
                                <div
                                  className={cn(
                                    "max-w-[82%] rounded-lg px-3.5 py-2.5",
                                    isFromMe
                                      ? "bg-primary text-primary-foreground"
                                      : "bg-muted text-foreground"
                                  )}
                                >
                                  <p className="whitespace-pre-wrap break-words text-body">
                                    {message.content}
                                  </p>
                                  <p
                                    className={cn(
                                      "tnum mt-1 text-caption",
                                      isFromMe
                                        ? "text-primary-foreground/80"
                                        : "text-muted-foreground"
                                    )}
                                  >
                                    {formatMessageDate(message.created_at)}
                                  </p>
                                </div>
                              </div>
                            );
                          })
                        )}
                      </div>

                      <form
                        className="flex items-center gap-2 border-t border-border p-3"
                        onSubmit={(e) => {
                          e.preventDefault();
                          handleSendMessage();
                        }}
                      >
                        <label htmlFor="merchant-message" className="sr-only">
                          Votre message
                        </label>
                        <input
                          id="merchant-message"
                          type="text"
                          value={newMessage}
                          onChange={(e) => setNewMessage(e.target.value)}
                          placeholder="Écrire un message…"
                          disabled={messagesLoading}
                          className="h-11 min-w-0 flex-1 rounded-lg border border-input bg-card px-3 text-base text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring md:text-body"
                        />
                        <Button
                          type="submit"
                          disabled={!newMessage.trim() || messagesLoading}
                          className="min-h-11 shrink-0"
                        >
                          <Send className="h-4 w-4" strokeWidth={1.75} />
                          Envoyer
                        </Button>
                      </form>
                    </div>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Réglages */}
          <TabsContent value="settings" className="mt-6">
            <h2 className="section-rule text-section font-semibold text-foreground">
              Réglages du compte
            </h2>
            <ul className="mt-4 divide-y divide-border rounded-lg border border-border bg-card">
              {[
                {
                  icon: User,
                  label: "Modifier mon profil",
                  detail: "Nom, téléphone, ville, description, sécurité",
                  to: "/my-profile",
                },
                {
                  icon: Package,
                  label: "Toutes mes annonces",
                  detail: "Gestion complète, statuts et renouvellements",
                  to: "/my-listings",
                },
                {
                  icon: Eye,
                  label: "Voir mon profil public",
                  detail: "La page que voient les acheteurs",
                  to: `/seller-profile/${user.id}`,
                },
                {
                  icon: Settings,
                  label: "Aide et support",
                  detail: "Questions fréquentes et contact",
                  to: "/help-support",
                },
              ].map((row) => (
                <li key={row.label}>
                  <Link
                    to={row.to}
                    className="flex min-h-11 items-center gap-3 px-4 py-3 transition-colors hover:bg-muted/60"
                  >
                    <row.icon className="h-5 w-5 shrink-0 text-primary" strokeWidth={1.75} />
                    <span className="min-w-0 flex-1">
                      <span className="block text-ui font-semibold text-foreground">
                        {row.label}
                      </span>
                      <span className="block text-meta text-muted-foreground">
                        {row.detail}
                      </span>
                    </span>
                    <ChevronRight
                      className="h-4 w-4 shrink-0 text-muted-foreground"
                      strokeWidth={1.75}
                    />
                  </Link>
                </li>
              ))}
            </ul>

            <dl className="mt-6 grid grid-cols-2 gap-4 rounded-lg border border-border bg-card p-4 md:grid-cols-4 md:p-5">
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Annonces publiées</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {metrics.totalListings}
                </dd>
              </div>
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Annonces actives</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {metrics.activeListings}
                </dd>
              </div>
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Annonces vendues</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {metrics.soldListings}
                </dd>
              </div>
              <div>
                <dt className="text-meta font-medium text-muted-foreground">Vues totales</dt>
                <dd className="tnum mt-0.5 text-section font-bold text-foreground">
                  {metrics.totalViews.toLocaleString("fr-FR")}
                </dd>
              </div>
            </dl>
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
};

export default MerchantDashboard;
