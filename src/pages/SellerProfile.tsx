import { useParams, Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Flag,
  MapPin,
  MessageCircle,
  Package,
  Phone,
  Share2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { EnhancedReportDialog } from "@/components/EnhancedReportDialog";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import ListingCard from "@/components/listings/ListingCard";
import {
  ProfileSkeleton,
  ProfileStars,
  profileMemberSince,
  profileToListing,
} from "@/components/account/ProfileShared";
import { formatRelativeTime } from "@/lib/utils";
import { shareListing } from "@/lib/share";
import { useToast } from "@/hooks/use-toast";
import { useAuthContext } from "@/contexts/AuthContext";
import { useSellerProfile } from "@/hooks/useSellerProfile";
import { useSellerListings } from "@/hooks/useSellerListings";
import { useSellerReviews } from "@/hooks/useSellerReviews";
import { useFavorites } from "@/hooks/useFavorites";
import {
  RETENTION_CHANGED_EVENT,
  isFollowingSeller,
  toggleFollowSeller,
} from "@/lib/retention";

const LISTINGS_STEP = 12;
const REVIEWS_STEP = 10;

/**
 * Profil vendeur public (V4). Toutes les réponses affichées viennent des
 * hooks Supabase existants : annonces actives, note et nombre d'avis
 * calculés sur la table reviews, ancienneté depuis created_at.
 * Aucun taux de réponse ni temps de réponse : ces champs ne sont pas
 * mesurés par la plateforme, ils ne sont donc pas affichés.
 */
const SellerProfile = () => {
  const { sellerId } = useParams<{ sellerId: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const { user } = useAuthContext();

  const searchParams = new URLSearchParams(window.location.search);
  const returnTo = searchParams.get("returnTo");
  const returnUrl = searchParams.get("returnUrl");

  const [showFullBio, setShowFullBio] = useState(false);
  const [showContactOptions, setShowContactOptions] = useState(false);
  const [listingsLimit, setListingsLimit] = useState(LISTINGS_STEP);
  const [reviewsLimit, setReviewsLimit] = useState(REVIEWS_STEP);

  const {
    profile,
    loading: profileLoading,
    error: profileError,
  } = useSellerProfile(sellerId || "");

  const {
    listings,
    loading: listingsLoading,
    error: listingsError,
    pagination,
    updateFilters: updateListingsFilters,
  } = useSellerListings(sellerId || "", { status: "active", limit: LISTINGS_STEP });

  const {
    reviews,
    stats: reviewsStats,
    loading: reviewsLoading,
    error: reviewsError,
    updateFilters: updateReviewsFilters,
  } = useSellerReviews(sellerId || "", { limit: REVIEWS_STEP });

  const { favorites, addToFavorites, removeFromFavorites } = useFavorites();

  // Suivi du vendeur (V5) : local à cet appareil, aucun envoi serveur.
  const [following, setFollowing] = useState(false);
  useEffect(() => {
    if (!profile) return;
    const sync = () => setFollowing(isFollowingSeller(profile.id));
    sync();
    window.addEventListener(RETENTION_CHANGED_EVENT, sync);
    return () => window.removeEventListener(RETENTION_CHANGED_EVENT, sync);
  }, [profile]);

  const handleToggleFollow = () => {
    if (!profile) return;
    const nowFollowing = toggleFollowSeller({
      id: profile.id,
      name: profile.full_name,
      avatarUrl: profile.avatar_url,
    });
    setFollowing(nowFollowing);
    toast({
      title: nowFollowing
        ? `Vous suivez ${profile.full_name}`
        : `Vous ne suivez plus ${profile.full_name}`,
      description: nowFollowing
        ? "Ses nouvelles annonces apparaîtront sur votre accueil."
        : undefined,
    });
  };

  const handleSmartBack = () => {
    if (returnTo === "messages" && returnUrl) {
      try {
        navigate(decodeURIComponent(returnUrl));
        return;
      } catch {
        /* retour classique ci-dessous */
      }
    }
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate("/listings");
    }
  };

  const handleDirectMessage = () => {
    if (!profile || !sellerId) return;
    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Connectez-vous pour envoyer un message à ce vendeur.",
        variant: "destructive",
      });
      navigate("/login", { state: { from: `/seller-profile/${sellerId}` } });
      return;
    }
    const messageUrl =
      "/messages?" +
      new URLSearchParams({
        sellerId,
        sellerName: profile.full_name,
        sellerAvatar: profile.avatar_url || "",
        direct: "true",
      }).toString();
    navigate(messageUrl);
  };

  const handleShare = async () => {
    const result = await shareListing(
      `Profil de ${profile?.full_name || "ce vendeur"} sur FasoMarket`
    );
    if (result === "copied") {
      toast({ title: "Lien copié", description: "Le lien du profil a été copié." });
    } else if (result === "failed") {
      toast({
        title: "Partage impossible",
        description: "Copiez l'adresse de la page pour partager ce profil.",
        variant: "destructive",
      });
    }
  };

  const handleFavoriteToggle = async (listingId: string) => {
    if (!user) {
      toast({
        title: "Connexion requise",
        description: "Connectez-vous pour ajouter des annonces à vos favoris.",
        variant: "destructive",
      });
      return;
    }
    const isFavorite = favorites.some((fav) => fav.listing_id === listingId);
    try {
      if (isFavorite) {
        await removeFromFavorites(listingId);
        toast({ title: "Retiré des favoris" });
      } else {
        await addToFavorites(listingId);
        toast({ title: "Ajouté aux favoris" });
      }
    } catch {
      toast({
        title: "Erreur",
        description: "Impossible de modifier les favoris pour le moment.",
        variant: "destructive",
      });
    }
  };

  if (profileLoading) {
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

  if (profileError || !profile) {
    return (
      <div className="flex min-h-screen flex-col bg-background">
        <Header />
        <main className="container mx-auto flex-1 px-4 py-10">
          <div className="mx-auto max-w-md rounded-lg border border-border bg-card p-6 text-center">
            <h1 className="text-page font-bold text-foreground">Profil introuvable</h1>
            <p className="mt-2 text-body text-muted-foreground">
              Ce profil vendeur n'existe pas ou n'est plus disponible.
            </p>
            <div className="mt-5 flex flex-col gap-2">
              <Button asChild className="w-full">
                <Link to="/listings">Voir les annonces</Link>
              </Button>
              <Button variant="outline" className="w-full" onClick={handleSmartBack}>
                {returnTo === "messages" ? "Retour aux messages" : "Retour"}
              </Button>
            </div>
          </div>
        </main>
        <Footer />
      </div>
    );
  }

  const memberSince = profileMemberSince(profile.created_at);
  const hasReviews = profile.total_reviews > 0;
  const isOwnProfile = user?.id === profile.id;
  const bioIsLong = Boolean(profile.bio && profile.bio.length > 220);
  // La répartition n'est complète que si tous les avis sont chargés.
  const distributionComplete =
    reviewsStats !== null && reviews.length >= profile.total_reviews && hasReviews;

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      {/* Panneau d'ancrage vendeur : pine, présence nette, réponses d'abord */}
      <section className="bg-pine text-pine-foreground">
        <div className="container mx-auto px-4 py-5 md:py-7">
          <button
            type="button"
            onClick={handleSmartBack}
            className="mb-4 inline-flex min-h-11 items-center gap-1.5 text-ui font-medium text-pine-foreground/80 transition-colors hover:text-pine-foreground"
          >
            <ArrowLeft className="h-4 w-4" strokeWidth={1.75} />
            {returnTo === "messages" ? "Retour aux messages" : "Retour"}
          </button>

          <div className="flex flex-wrap items-start gap-4 md:gap-5">
            <Avatar className="h-16 w-16 shrink-0 border-2 border-pine-foreground/25 md:h-20 md:w-20">
              <AvatarImage src={profile.avatar_url || undefined} alt="" />
              <AvatarFallback className="bg-primary text-section font-bold text-primary-foreground">
                {profile.full_name.charAt(0).toUpperCase()}
              </AvatarFallback>
            </Avatar>

            <div className="min-w-0 flex-1">
              <h1 className="flex flex-wrap items-center gap-x-2 gap-y-1 text-page font-bold md:text-page-lg">
                <span className="break-words">{profile.full_name}</span>
                {profile.is_verified && (
                  <span className="inline-flex items-center gap-1 rounded-md border border-pine-foreground/30 px-2 py-0.5 text-caption font-semibold">
                    <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2} />
                    Vérifié
                  </span>
                )}
              </h1>

              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-ui text-pine-foreground/85">
                {profile.city && (
                  <span className="inline-flex items-center gap-1">
                    <MapPin className="h-4 w-4" strokeWidth={1.75} />
                    {profile.city}
                  </span>
                )}
                {memberSince && (
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="h-4 w-4" strokeWidth={1.75} />
                    {memberSince}
                  </span>
                )}
              </div>

              {hasReviews ? (
                <p className="mt-2 flex flex-wrap items-center gap-2 text-ui">
                  <ProfileStars rating={profile.average_rating} />
                  <span className="tnum font-semibold">
                    {profile.average_rating.toFixed(1).replace(".", ",")}
                  </span>
                  <span className="text-pine-foreground/85">
                    ({profile.total_reviews} avis)
                  </span>
                </p>
              ) : (
                <p className="mt-2 text-ui text-pine-foreground/85">
                  Aucun avis pour le moment
                </p>
              )}
            </div>

            <div className="flex w-full flex-wrap gap-2 sm:w-auto">
              {!isOwnProfile && (
                <Button
                  onClick={() => setShowContactOptions(true)}
                  className="min-h-11 flex-1 bg-pine-foreground font-semibold text-pine hover:bg-pine-foreground/90 sm:flex-none"
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
                  Contacter
                </Button>
              )}
              {!isOwnProfile && (
                <Button
                  variant="outline"
                  onClick={handleToggleFollow}
                  aria-pressed={following}
                  className="min-h-11 flex-1 border-pine-foreground/40 bg-transparent text-pine-foreground hover:bg-pine-foreground/10 hover:text-pine-foreground sm:flex-none"
                >
                  {following ? (
                    <UserCheck className="h-4 w-4" strokeWidth={1.75} />
                  ) : (
                    <UserPlus className="h-4 w-4" strokeWidth={1.75} />
                  )}
                  {following ? "Ne plus suivre" : "Suivre"}
                </Button>
              )}
              <Button
                variant="outline"
                onClick={handleShare}
                className="min-h-11 border-pine-foreground/40 bg-transparent text-pine-foreground hover:bg-pine-foreground/10 hover:text-pine-foreground"
              >
                <Share2 className="h-4 w-4" strokeWidth={1.75} />
                Partager
              </Button>
              {!isOwnProfile && (
                <EnhancedReportDialog
                  profileId={profile.id}
                  profileName={profile.full_name}
                  trigger={
                    <Button
                      variant="outline"
                      className="min-h-11 border-pine-foreground/40 bg-transparent text-pine-foreground hover:bg-pine-foreground/10 hover:text-pine-foreground"
                    >
                      <Flag className="h-4 w-4" strokeWidth={1.75} />
                      Signaler
                    </Button>
                  }
                />
              )}
            </div>
          </div>

          {profile.bio && (
            <div className="mt-4 max-w-3xl">
              <p className="text-body text-pine-foreground/90">
                {bioIsLong && !showFullBio
                  ? `${profile.bio.slice(0, 220)}…`
                  : profile.bio}
              </p>
              {bioIsLong && (
                <button
                  type="button"
                  onClick={() => setShowFullBio((v) => !v)}
                  className="mt-1 min-h-11 text-ui font-semibold underline underline-offset-4"
                >
                  {showFullBio ? "Voir moins" : "Voir plus"}
                </button>
              )}
            </div>
          )}
        </div>
      </section>

      <main className="container mx-auto flex-1 px-4 py-6 md:py-8">
        {/* Réponses réelles, en une rangée nette */}
        <dl className="grid grid-cols-2 gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-4 md:p-5">
          <div>
            <dt className="text-meta font-medium text-muted-foreground">
              Annonces actives
            </dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {profile.active_listings}
            </dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-muted-foreground">
              Annonces publiées
            </dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {profile.total_listings}
            </dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-muted-foreground">Note moyenne</dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {hasReviews
                ? `${profile.average_rating.toFixed(1).replace(".", ",")} / 5`
                : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-meta font-medium text-muted-foreground">Avis reçus</dt>
            <dd className="tnum mt-0.5 text-section font-bold text-foreground">
              {profile.total_reviews}
            </dd>
          </div>
        </dl>

        {/* Ses annonces */}
        <section className="mt-10" aria-labelledby="seller-listings-title">
          <div className="section-rule flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="seller-listings-title"
              className="text-section font-semibold text-foreground"
            >
              Annonces de {profile.full_name.split(" ")[0]}
            </h2>
            <span className="tnum text-meta text-muted-foreground">
              {profile.active_listings} active{profile.active_listings !== 1 ? "s" : ""}
            </span>
          </div>

          {listingsLoading && listings.length === 0 ? (
            <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
              {Array.from({ length: 4 }, (_, i) => (
                <div key={i} className="skeleton-pulse aspect-[4/5] rounded-lg bg-muted" />
              ))}
            </div>
          ) : listingsError ? (
            <div className="mt-5 rounded-lg border border-border bg-card p-5 text-center">
              <p className="text-body text-muted-foreground">
                Les annonces n'ont pas pu être chargées.
              </p>
              <Button
                variant="outline"
                className="mt-3"
                onClick={() => updateListingsFilters({ limit: listingsLimit })}
              >
                Réessayer
              </Button>
            </div>
          ) : listings.length === 0 ? (
            <div className="mt-5 rounded-lg border border-border bg-card p-6 text-center">
              <Package
                className="mx-auto h-8 w-8 text-muted-foreground"
                strokeWidth={1.5}
              />
              <p className="mt-3 font-semibold text-foreground">
                Aucune annonce active
              </p>
              <p className="mx-auto mt-1 max-w-sm text-body text-muted-foreground">
                Ce vendeur n'a pas d'annonce en ligne pour le moment.
              </p>
              <Button asChild variant="outline" className="mt-4">
                <Link to="/listings">Voir les autres annonces</Link>
              </Button>
            </div>
          ) : (
            <>
              <div className="mt-5 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4 lg:grid-cols-4">
                {listings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={profileToListing(listing, profile)}
                    showCategory
                    showSeller={false}
                    showViews
                    isFavorite={favorites.some((fav) => fav.listing_id === listing.id)}
                    onToggleFavorite={handleFavoriteToggle}
                    className="card-lift"
                  />
                ))}
              </div>
              {listings.length < pagination.total && (
                <div className="mt-6 text-center">
                  <Button
                    variant="outline"
                    disabled={listingsLoading}
                    onClick={() => {
                      const next = listingsLimit + LISTINGS_STEP;
                      setListingsLimit(next);
                      updateListingsFilters({ limit: next });
                    }}
                  >
                    {listingsLoading
                      ? "Chargement…"
                      : `Afficher plus d'annonces (${listings.length} sur ${pagination.total})`}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>

        {/* Avis */}
        <section className="mt-12" aria-labelledby="seller-reviews-title">
          <div className="section-rule flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="seller-reviews-title"
              className="text-section font-semibold text-foreground"
            >
              Avis des acheteurs
            </h2>
            {hasReviews && (
              <span className="tnum text-meta text-muted-foreground">
                {profile.total_reviews} avis · moyenne{" "}
                {profile.average_rating.toFixed(1).replace(".", ",")} / 5
              </span>
            )}
          </div>

          {distributionComplete && reviewsStats && (
            <div className="mt-5 max-w-md space-y-1.5">
              {[5, 4, 3, 2, 1].map((rating) => {
                const count =
                  reviewsStats.ratingDistribution[
                    rating as keyof typeof reviewsStats.ratingDistribution
                  ];
                const percent =
                  profile.total_reviews > 0
                    ? Math.round((count / profile.total_reviews) * 100)
                    : 0;
                return (
                  <div key={rating} className="flex items-center gap-2 text-meta">
                    <span className="tnum w-14 shrink-0 font-medium text-foreground">
                      {rating} étoile{rating>1?"s":""}
                    </span>
                    <div
                      className="h-2 flex-1 overflow-hidden rounded-full bg-muted"
                      role="img"
                      aria-label={`${count} avis à ${rating} étoiles`}
                    >
                      <div
                        className="h-full rounded-full bg-primary"
                        style={{ width: `${percent}%` }}
                      />
                    </div>
                    <span className="tnum w-8 shrink-0 text-right text-muted-foreground">
                      {count}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {reviewsLoading && reviews.length === 0 ? (
            <div className="mt-5 space-y-3">
              {Array.from({ length: 3 }, (_, i) => (
                <div key={i} className="skeleton-pulse h-24 rounded-lg bg-muted" />
              ))}
            </div>
          ) : reviewsError ? (
            <p className="mt-5 text-body text-muted-foreground">
              Les avis n'ont pas pu être chargés.
            </p>
          ) : reviews.length === 0 ? (
            <p className="mt-5 text-body text-muted-foreground">
              Aucun avis pour le moment. Les avis laissés par les acheteurs
              apparaîtront ici.
            </p>
          ) : (
            <>
              <ul className="mt-5 divide-y divide-border rounded-lg border border-border bg-card">
                {reviews.map((review) => (
                  <li key={review.id} className="p-4 md:p-5">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                      <Avatar className="h-9 w-9 border border-border">
                        <AvatarImage src={review.reviewer_avatar || undefined} alt="" />
                        <AvatarFallback className="text-meta font-semibold">
                          {review.reviewer_name.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                      <span className="font-semibold text-foreground">
                        {review.reviewer_name}
                      </span>
                      <ProfileStars rating={review.rating} />
                      <span className="tnum text-meta font-semibold text-foreground">
                        {review.rating} / 5
                      </span>
                      {review.is_verified_purchase && (
                        <span className="inline-flex items-center gap-1 text-meta font-medium text-primary">
                          <BadgeCheck className="h-3.5 w-3.5" strokeWidth={2} />
                          Achat vérifié
                        </span>
                      )}
                      <span className="ml-auto text-meta text-muted-foreground">
                        {formatRelativeTime(review.created_at)}
                      </span>
                    </div>
                    {review.listing_title && (
                      <p className="mt-2 text-meta text-muted-foreground">
                        À propos de : {review.listing_title}
                      </p>
                    )}
                    {review.comment && (
                      <p className="mt-1.5 text-body text-foreground">{review.comment}</p>
                    )}
                    {review.response && (
                      <div className="mt-3 border-l-2 border-primary pl-3">
                        <p className="text-meta font-semibold text-foreground">
                          Réponse de {profile.full_name.split(" ")[0]} ·{" "}
                          <span className="font-normal text-muted-foreground">
                            {formatRelativeTime(review.response.created_at)}
                          </span>
                        </p>
                        <p className="mt-0.5 text-body text-muted-foreground">
                          {review.response.message}
                        </p>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
              {reviews.length < profile.total_reviews && (
                <div className="mt-6 text-center">
                  <Button
                    variant="outline"
                    disabled={reviewsLoading}
                    onClick={() => {
                      const next = reviewsLimit + REVIEWS_STEP;
                      setReviewsLimit(next);
                      updateReviewsFilters({ limit: next });
                    }}
                  >
                    {reviewsLoading
                      ? "Chargement…"
                      : `Afficher plus d'avis (${reviews.length} sur ${profile.total_reviews})`}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      </main>

      {/* Choix du canal de contact : seuls les canaux réels sont proposés */}
      <Dialog open={showContactOptions} onOpenChange={setShowContactOptions}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="text-section">
              Contacter {profile.full_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-2">
            <Button
              className="min-h-11 w-full justify-start"
              onClick={() => {
                setShowContactOptions(false);
                handleDirectMessage();
              }}
            >
              <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
              Envoyer un message sur FasoMarket
            </Button>
            {profile.phone && (
              <>
                <Button
                  variant="outline"
                  className="min-h-11 w-full justify-start"
                  onClick={() => {
                    window.location.href = `tel:${profile.phone}`;
                    setShowContactOptions(false);
                  }}
                >
                  <Phone className="h-4 w-4" strokeWidth={1.75} />
                  Appeler le <span className="tnum">{profile.phone}</span>
                </Button>
                <Button
                  variant="outline"
                  className="min-h-11 w-full justify-start"
                  onClick={() => {
                    const message = encodeURIComponent(
                      `Bonjour ${profile.full_name}, je vous contacte depuis votre profil FasoMarket.`
                    );
                    window.open(
                      `https://wa.me/${profile.phone!.replace(/\D/g, "")}?text=${message}`,
                      "_blank",
                      "noopener"
                    );
                    setShowContactOptions(false);
                  }}
                >
                  <MessageCircle className="h-4 w-4" strokeWidth={1.75} />
                  Écrire sur WhatsApp
                </Button>
              </>
            )}
            {!profile.phone && (
              <p className="text-meta text-muted-foreground">
                Ce vendeur n'a pas publié de numéro de téléphone.
              </p>
            )}
            <p className="pt-1 text-meta text-muted-foreground">
              Rencontrez le vendeur dans un lieu public et vérifiez l'article
              avant de payer.
            </p>
          </div>
        </DialogContent>
      </Dialog>

      <Footer />
    </div>
  );
};

export default SellerProfile;
