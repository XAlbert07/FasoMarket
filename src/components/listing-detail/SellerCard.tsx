import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  Check,
  ChevronRight,
  Copy,
  MessageCircle,
  MessageSquare,
  Phone,
  ShieldCheck,
  Star,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/hooks/use-toast";
import { isFollowingSeller, toggleFollowSeller } from "@/lib/retention";

interface SellerCardProps {
  listing: any;
  user: any;
  sellerProfile: any;
  sellerLoading: boolean;
  activeListingsCount: number | null;
  showPhoneNumber: boolean;
  phoneLoading: boolean;
  onShowPhoneNumber: () => void;
  onSendMessage: () => void;
  onCopyPhone: () => void;
  onCallPhone: () => void;
  onOpenWhatsApp: () => void;
  formatPhoneNumber: (phone: string) => string;
}

function memberSince(createdAt?: string): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  const label = date.toLocaleDateString("fr-FR", { month: "long", year: "numeric" });
  return `Membre depuis ${label}`;
}

function initials(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export const SellerCard = ({
  listing,
  user,
  sellerProfile,
  sellerLoading,
  activeListingsCount,
  showPhoneNumber,
  phoneLoading,
  onShowPhoneNumber,
  onSendMessage,
  onCopyPhone,
  onCallPhone,
  onOpenWhatsApp,
  formatPhoneNumber,
}: SellerCardProps) => {
  const name = sellerProfile?.full_name || listing.profiles?.full_name || "Vendeur";
  const avatarUrl = sellerProfile?.avatar_url || listing.profiles?.avatar_url;
  const city = sellerProfile?.city || listing.profiles?.location || null;
  const since = memberSince(sellerProfile?.created_at);
  const reviewsCount: number = sellerProfile?.total_reviews ?? 0;
  const rating: number = sellerProfile?.average_rating ?? 0;
  const phone = listing.contact_phone || listing.profiles?.phone || null;
  const hasWhatsApp = Boolean(listing.contact_whatsapp || listing.contact_phone);
  const profileHref = `/seller-profile/${listing.user_id}`;
  const isOwnListing = Boolean(user && listing.user_id === user.id);

  /* Suivi du vendeur, local à cet appareil (rétention). */
  const { toast } = useToast();
  const [following, setFollowing] = useState(() =>
    listing.user_id ? isFollowingSeller(listing.user_id) : false,
  );
  useEffect(() => {
    setFollowing(listing.user_id ? isFollowingSeller(listing.user_id) : false);
  }, [listing.user_id]);

  const handleToggleFollow = () => {
    if (!listing.user_id) return;
    const nowFollowing = toggleFollowSeller({
      id: listing.user_id,
      name,
      avatarUrl: avatarUrl ?? null,
    });
    setFollowing(nowFollowing);
    toast({
      title: nowFollowing ? "Vendeur suivi" : "Suivi retiré",
      description: nowFollowing
        ? `Vous suivez ${name} sur cet appareil.`
        : `Vous ne suivez plus ${name}.`,
    });
  };

  return (
    <section
      aria-labelledby="listing-seller-title"
      className="rounded-[10px] border border-border bg-card p-4 shadow-sm sm:p-5"
    >
      <h2 id="listing-seller-title" className="text-ui font-semibold text-foreground">
        Vendeur
      </h2>

      <Link
        to={profileHref}
        className="mt-3 flex items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {avatarUrl ? (
          <img
            src={avatarUrl}
            alt=""
            className="h-14 w-14 shrink-0 rounded-full border border-border object-cover"
          />
        ) : (
          <span
            aria-hidden
            className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-pine text-price font-semibold text-pine-foreground"
          >
            {initials(name) || "V"}
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-body font-semibold text-foreground">{name}</span>
            {sellerProfile?.is_verified && (
              <BadgeCheck className="h-[18px] w-[18px] shrink-0 text-primary" strokeWidth={2} aria-label="Vendeur vérifié" />
            )}
          </span>
          {sellerLoading && !sellerProfile ? (
            <span className="skeleton-pulse mt-1.5 block h-3.5 w-36 rounded bg-muted" aria-hidden />
          ) : (
            <span className="mt-0.5 block text-meta text-muted-foreground">
              {[
                sellerProfile?.is_verified ? "Vendeur vérifié" : null,
                since,
                city,
              ]
                .filter(Boolean)
                .join(" · ") || "Profil du vendeur"}
            </span>
          )}
        </span>
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" strokeWidth={2} aria-hidden />
      </Link>

      {!sellerLoading && (reviewsCount > 0 || activeListingsCount !== null) && (
        <div className="tnum mt-3.5 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border pt-3.5 text-meta text-muted-foreground">
          {reviewsCount > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Star className="h-4 w-4 fill-amber text-amber" strokeWidth={1.75} aria-hidden />
              <span className="font-semibold text-foreground">
                {rating.toLocaleString("fr-FR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
              </span>
              ({reviewsCount} avis)
            </span>
          )}
          {activeListingsCount !== null && (
            <Link to={profileHref} className="inline-flex items-center gap-1.5 py-0.5 transition-colors hover:text-foreground">
              {activeListingsCount} annonce{activeListingsCount > 1 ? "s" : ""} en ligne
            </Link>
          )}
        </div>
      )}

      <div className="mt-4 space-y-2">
        <Button type="button" onClick={onSendMessage} className="h-12 w-full">
          <MessageSquare className="h-[18px] w-[18px]" strokeWidth={2} />
          {user ? "Envoyer un message" : "Contacter le vendeur"}
        </Button>

        {!isOwnListing && listing.user_id && (
          <Button
            type="button"
            variant="outline"
            onClick={handleToggleFollow}
            aria-pressed={following}
            className={`h-11 w-full ${following ? "border-primary/50 bg-primary/10 font-semibold text-primary hover:bg-primary/10 hover:text-primary" : ""}`}
          >
            {following ? (
              <UserCheck className="h-[18px] w-[18px]" strokeWidth={2} />
            ) : (
              <UserPlus className="h-[18px] w-[18px]" strokeWidth={2} />
            )}
            {following ? "Vendeur suivi" : "Suivre le vendeur"}
          </Button>
        )}

        {hasWhatsApp && (
          <Button
            type="button"
            variant="outline"
            onClick={onOpenWhatsApp}
            className="h-12 w-full border-primary/40 text-primary hover:bg-primary/5 hover:text-primary"
          >
            <MessageCircle className="h-[18px] w-[18px]" strokeWidth={2} />
            WhatsApp
          </Button>
        )}

        {phone &&
          (!showPhoneNumber ? (
            <Button
              type="button"
              variant="outline"
              onClick={onShowPhoneNumber}
              disabled={phoneLoading}
              className="h-12 w-full"
            >
              <Phone className="h-[18px] w-[18px]" strokeWidth={2} />
              {phoneLoading ? "Affichage du numéro…" : "Voir le numéro"}
            </Button>
          ) : (
            <div className="rounded-lg border border-border bg-muted/40 p-3">
              <p className="tnum text-center text-price font-bold tracking-wide text-foreground">
                {formatPhoneNumber(phone)}
              </p>
              <div className="mt-2.5 grid grid-cols-2 gap-2">
                <Button type="button" onClick={onCallPhone} className="h-11">
                  <Phone className="h-4 w-4" strokeWidth={2} />
                  Appeler
                </Button>
                <Button type="button" variant="outline" onClick={onCopyPhone} className="h-11">
                  <Copy className="h-4 w-4" strokeWidth={2} />
                  Copier
                </Button>
              </div>
            </div>
          ))}
      </div>
    </section>
  );
};

const safetyTips = [
  "Rencontrez le vendeur dans un lieu public et fréquenté.",
  "Vérifiez l'article sur place avant de payer.",
  "N'envoyez jamais d'argent à l'avance, même pour réserver l'article.",
];

export const SafetyTips = () => (
  <section
    aria-labelledby="listing-safety-title"
    className="rounded-[10px] border border-border bg-card p-4 sm:p-5"
  >
    <h2
      id="listing-safety-title"
      className="flex items-center gap-2 text-ui font-semibold text-foreground"
    >
      <ShieldCheck className="h-5 w-5 text-primary" strokeWidth={1.75} aria-hidden />
      Conseils de sécurité
    </h2>
    <ul className="mt-2.5 space-y-1.5">
      {safetyTips.map((tip) => (
        <li key={tip} className="flex items-start gap-2 text-ui text-muted-foreground">
          <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" strokeWidth={2} aria-hidden />
          {tip}
        </li>
      ))}
    </ul>
  </section>
);
