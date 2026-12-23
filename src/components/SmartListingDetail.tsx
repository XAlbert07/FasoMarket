import { useEffect, useRef, useState } from "react";
import { Link, useParams, useNavigate, useSearchParams } from "react-router-dom";
import { SearchX } from "lucide-react";
import { useAuthContext } from "@/contexts/AuthContext";
import { useListing, useListings as useSimilarListings } from "@/hooks/useListings";
import { useListingDetailController } from "@/hooks/useListingDetailController";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { ChatModal } from "@/components/ChatModal";
import OwnerListingDetail from "@/components/OwnerListingDetail";
import { DetailMobileBottomBar } from "@/components/listing-detail/DetailChrome";
import { ListingGuestMessageModal } from "@/components/listing-detail/DetailModals";
import ListingGallery from "@/components/listing-detail/ListingGallery";
import {
  ListingBreadcrumb,
  ListingDecisionBlock,
  ListingDetailsSection,
  type ShareFeedback,
} from "@/components/listing-detail/ListingInfoSection";
import { SafetyTips, SellerCard } from "@/components/listing-detail/SellerCard";
import OfferPanel from "@/components/listing-detail/OfferPanel";
import PriceWarning from "@/components/listing-detail/PriceWarning";
import { recordRecentlyViewed } from "@/lib/retention";
import { isPubliclyVisible, listingFreshness } from "@/lib/listingFreshness";
import SimilarListingsSection from "@/components/listing-detail/SimilarListingsSection";

const DetailSkeleton = () => (
  <main className="mx-auto w-full max-w-7xl px-4 py-4 sm:px-6 md:py-6" aria-busy="true">
    <div className="skeleton-pulse h-4 w-56 rounded bg-muted" />
    <div className="mt-4 flex flex-col gap-5 lg:grid lg:grid-cols-12 lg:gap-8">
      <div className="order-2 lg:order-none lg:col-span-7 xl:col-span-8">
        <div className="skeleton-pulse aspect-[4/3] rounded-[10px] bg-muted sm:aspect-[16/10]" />
        <div className="skeleton-pulse mt-6 h-6 w-48 rounded bg-muted" />
        <div className="skeleton-pulse mt-3 h-4 w-full rounded bg-muted" />
        <div className="skeleton-pulse mt-2 h-4 w-2/3 rounded bg-muted" />
      </div>
      <div className="order-1 space-y-4 lg:order-none lg:col-span-5 xl:col-span-4">
        <div className="rounded-[10px] border border-border bg-card p-5">
          <div className="skeleton-pulse h-7 w-3/4 rounded bg-muted" />
          <div className="skeleton-pulse mt-3 h-9 w-1/2 rounded bg-muted" />
          <div className="skeleton-pulse mt-4 h-4 w-2/3 rounded bg-muted" />
          <div className="skeleton-pulse mt-5 h-11 w-full rounded-md bg-muted" />
        </div>
        <div className="hidden rounded-[10px] border border-border bg-card p-5 lg:block">
          <div className="skeleton-pulse h-14 w-14 rounded-full bg-muted" />
          <div className="skeleton-pulse mt-4 h-12 w-full rounded-md bg-muted" />
        </div>
      </div>
    </div>
    <span className="sr-only">Chargement de l&apos;annonce…</span>
  </main>
);

const DetailMessage = ({
  title,
  text,
}: {
  title: string;
  text: string;
}) => {
  const navigate = useNavigate();
  return (
    <main className="mx-auto w-full max-w-lg px-4 py-12">
      <div className="rounded-[10px] border border-border bg-card px-6 py-10 text-center shadow-sm">
        <SearchX className="mx-auto h-10 w-10 text-muted-foreground" strokeWidth={1.5} />
        <h1 className="mt-4 text-section font-semibold text-foreground">{title}</h1>
        <p className="mt-2 text-ui text-muted-foreground">{text}</p>
        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Button type="button" variant="outline" className="h-11" onClick={() => navigate(-1)}>
            Retour
          </Button>
          <Button type="button" className="h-11" onClick={() => navigate("/listings")}>
            Voir les annonces
          </Button>
        </div>
      </div>
    </main>
  );
};

const SmartListingDetail = () => {
  const { id } = useParams<{ id: string }>();
  const { user } = useAuthContext();
  const [searchParams] = useSearchParams();
  const { listing, loading, error } = useListing(id ?? "");

  if (!id) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <DetailMessage
          title="Annonce introuvable"
          text="Le lien ne contient pas d'identifiant d'annonce."
        />
        <Footer />
      </div>
    );
  }

  if (loading || (!listing && !error)) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <DetailSkeleton />
        <Footer />
      </div>
    );
  }

  if (error || !listing) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <DetailMessage
          title="Annonce introuvable"
          text="Cette annonce n'existe pas, a été supprimée ou n'est plus disponible."
        />
        <Footer />
      </div>
    );
  }

  const isOwner = Boolean(user && listing.user_id === user.id);
  const previewAsBuyer = isOwner && searchParams.get("preview") === "buyer";

  if (isOwner && !previewAsBuyer) {
    return <OwnerListingDetail />;
  }

  // Une annonce suspendue, expirée ou vendue ne reste pas visible publiquement.
  if (listing.status !== "active" || !isPubliclyVisible(listing)) {
    const text =
      listing.status === "sold"
        ? "Cette annonce a été vendue et n'est plus disponible."
        : "Cette annonce n'est plus visible sur la plateforme.";
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <DetailMessage title="Annonce indisponible" text={text} />
        <Footer />
      </div>
    );
  }

  return <BuyerListingDetail listing={listing} previewAsBuyer={previewAsBuyer} />;
};

const BuyerListingDetail = ({ listing, previewAsBuyer = false }: { listing: any; previewAsBuyer?: boolean }) => {
  const {
    listings: similarSource,
    loading: similarLoading,
    fetchListings: fetchSimilarListings,
  } = useSimilarListings();
  const {
    user,
    sellerProfile,
    sellerLoading,
    activeListingsCount,
    isFavorite,
    favLoading,
    guestMessageLoading,
    currentImageIndex,
    isChatModalOpen,
    isGuestMessageModalOpen,
    showPhoneNumber,
    phoneLoading,
    guestMessageData,
    setCurrentImageIndex,
    setIsChatModalOpen,
    setIsGuestMessageModalOpen,
    setShowPhoneNumber,
    setGuestMessageData,
    handleFavoriteToggle,
    handleShare,
    handleShowPhoneNumber,
    handleSendMessageClick,
    handleSendGuestMessage,
    formatPhoneNumber,
    handleCopyPhone,
    handleCallPhone,
    handleOpenWhatsApp,
  } = useListingDetailController(listing);

  const [shareFeedback, setShareFeedback] = useState<ShareFeedback>("idle");

  /* Historique local « récemment consultées » : une fois par annonce. */
  const recordedViewId = useRef<string | null>(null);
  useEffect(() => {
    if (recordedViewId.current === listing.id) return;
    recordedViewId.current = listing.id;
    const firstImage = (listing.images ?? [])[0];
    recordRecentlyViewed({
      id: listing.id,
      title: listing.title,
      price: Number(listing.price ?? 0) || 0,
      image:
        typeof firstImage === "string" ? firstImage : firstImage?.url ?? null,
      location: listing.location ?? null,
    });
  }, [listing.id, listing.title, listing.price, listing.images, listing.location]);
  const shareTimeout = useRef<number | null>(null);

  useEffect(
    () => () => {
      if (shareTimeout.current) window.clearTimeout(shareTimeout.current);
    },
    [],
  );

  const onShare = async () => {
    const result = await handleShare();
    if (result === "cancelled") return;
    setShareFeedback(result);
    if (shareTimeout.current) window.clearTimeout(shareTimeout.current);
    shareTimeout.current = window.setTimeout(() => setShareFeedback("idle"), 3000);
  };

  useEffect(() => {
    const categoryName = listing.categories?.name || listing.category;
    if (categoryName) {
      fetchSimilarListings({ category: categoryName, sortBy: "date" });
    } else if (listing.location) {
      fetchSimilarListings({ location: listing.location, sortBy: "date" });
    }
  }, [listing.id, listing.categories?.name, listing.category, listing.location, fetchSimilarListings]);

  const similarListings = similarSource.filter((item) => item.id !== listing.id).slice(0, 8);
  const images: string[] = (listing.images ?? [])
    .map((image: any) => (typeof image === "string" ? image : image?.url))
    .filter(Boolean);
  const categoryName = listing.categories?.name || listing.category || null;
  const categoryHref = listing.categories?.slug
    ? `/category/${listing.categories.slug}`
    : categoryName
      ? `/listings?category=${encodeURIComponent(categoryName)}`
      : undefined;

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="mx-auto w-full max-w-7xl px-4 pb-36 pt-4 sm:px-6 md:py-6 lg:pb-12">
        {previewAsBuyer && (
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-[10px] border border-amber/40 bg-amber-soft/60 px-4 py-2.5 text-ui text-foreground">
            <span>Aperçu acheteur : voici votre annonce telle que les visiteurs la voient.</span>
            <Link
              to={`/listing/${listing.id}`}
              className="font-semibold text-primary underline-offset-4 hover:underline"
            >
              Retour à la gestion
            </Link>
          </div>
        )}
        <ListingBreadcrumb listing={listing} />
        {listingFreshness(listing).state === "stale" && (
          <p className="mt-3 rounded-[10px] border border-border bg-muted px-4 py-2.5 text-ui text-muted-foreground">
            Disponibilité à confirmer : cette annonce n'a pas été renouvelée récemment.
            Confirmez le prix et la disponibilité avec le vendeur avant de vous déplacer.
          </p>
        )}

        {/*
          Mobile : décision, galerie, vendeur, détails, sécurité.
          Desktop : galerie + détails à gauche, rail décision/vendeur collant à droite.
          Le rail est en `contents` sur mobile pour réordonner ses blocs.
        */}
        <div className="mt-3 flex flex-col gap-5 lg:mt-4 lg:grid lg:grid-cols-12 lg:items-start lg:gap-8">
          <div className="contents lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:block xl:col-span-4 xl:col-start-9">
            <div className="contents lg:sticky lg:top-24 lg:block lg:space-y-4">
              <div className="order-1 lg:order-none">
                <ListingDecisionBlock
                  listing={listing}
                  isFavorite={isFavorite}
                  favLoading={favLoading}
                  shareFeedback={shareFeedback}
                  onToggleFavorite={handleFavoriteToggle}
                  onShare={onShare}
                />
              </div>
              <div className="order-2 empty:hidden lg:order-none">
                <PriceWarning listing={listing} />
              </div>
              <div className="order-3 lg:order-none">
                <SellerCard
                  listing={listing}
                  user={user}
                  sellerProfile={sellerProfile}
                  sellerLoading={sellerLoading}
                  activeListingsCount={activeListingsCount}
                  showPhoneNumber={showPhoneNumber}
                  phoneLoading={phoneLoading}
                  onShowPhoneNumber={handleShowPhoneNumber}
                  onSendMessage={handleSendMessageClick}
                  onCopyPhone={handleCopyPhone}
                  onCallPhone={handleCallPhone}
                  onOpenWhatsApp={handleOpenWhatsApp}
                  formatPhoneNumber={formatPhoneNumber}
                />
              </div>
              <div className="order-5 lg:order-none">
                <SafetyTips />
              </div>
            </div>
          </div>

          <div className="order-2 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-1 xl:col-span-8">
            <ListingGallery
              title={listing.title}
              images={images}
              index={currentImageIndex}
              onIndexChange={setCurrentImageIndex}
            />
          </div>

          <div className="order-4 space-y-8 lg:order-none lg:col-span-7 lg:col-start-1 lg:row-start-2 xl:col-span-8">
            {!previewAsBuyer && (
              <div className="max-w-xl">
                <OfferPanel
                  listing={listing}
                  user={user}
                  sellerName={sellerProfile?.full_name || listing.profiles?.full_name}
                />
              </div>
            )}
            <ListingDetailsSection listing={listing} />
          </div>
        </div>

        <SimilarListingsSection
          listings={similarListings}
          loading={similarLoading}
          categoryName={categoryName}
          categoryHref={categoryHref}
        />
      </main>

      <DetailMobileBottomBar
        listing={listing}
        showPhoneNumber={showPhoneNumber}
        phoneLoading={phoneLoading}
        onShowPhoneNumber={handleShowPhoneNumber}
        onSendMessage={handleSendMessageClick}
        onHidePhoneNumber={() => setShowPhoneNumber(false)}
        onCallPhone={handleCallPhone}
        onOpenWhatsApp={handleOpenWhatsApp}
        formatPhoneNumber={formatPhoneNumber}
      />

      {user && (
        <ChatModal
          isOpen={isChatModalOpen}
          onClose={() => setIsChatModalOpen(false)}
          listingId={listing.id}
          receiverId={listing.user_id}
          receiverName={sellerProfile?.full_name || listing.profiles?.full_name || "Vendeur"}
          receiverAvatar={sellerProfile?.avatar_url || listing.profiles?.avatar_url}
          isVerified={sellerProfile?.is_verified || false}
        />
      )}

      <ListingGuestMessageModal
        open={isGuestMessageModalOpen}
        onOpenChange={setIsGuestMessageModalOpen}
        data={guestMessageData}
        loading={guestMessageLoading}
        onChange={(field, value) => setGuestMessageData((prev) => ({ ...prev, [field]: value }))}
        onSubmit={handleSendGuestMessage}
      />

      <Footer />
      {/* Dégagement pour la barre d'action mobile fixe */}
      <div className="h-24 bg-pine lg:hidden" aria-hidden />
    </div>
  );
};

export default SmartListingDetail;
