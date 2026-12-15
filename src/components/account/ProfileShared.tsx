import { Star } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SellerListing } from "@/hooks/useSellerListings";
import type { Listing } from "@/types/database";

/**
 * Zone E (V4) — pièces partagées profil vendeur / mon profil / marchand.
 * Aucune donnée inventée : ces composants ne font qu'afficher ce qu'on
 * leur passe, calculé depuis les hooks Supabase existants.
 */

/**
 * Adapte une annonce vendeur (useSellerListings) au type Listing attendu
 * par ListingCard / OwnerListingCard. Les champs absents de la requête
 * vendeur restent vides (null) plutôt qu'inventés ; la carte ne les
 * affiche pas. Corrige au passage l'erreur de type historique
 * SellerListing -> Listing sans toucher aux hooks des autres zones.
 */
export function profileToListing(
  listing: SellerListing,
  seller?: { id: string; full_name: string; avatar_url?: string } | null
): Listing {
  return {
    id: listing.id,
    title: listing.title,
    description: listing.description,
    price: listing.price,
    currency: listing.currency,
    category_id: listing.category_id,
    user_id: seller?.id ?? "",
    location: listing.location,
    condition: listing.condition,
    status: listing.status,
    images: listing.images,
    contact_phone: null,
    contact_email: null,
    contact_whatsapp: null,
    featured: false,
    views_count: listing.views_count,
    created_at: listing.created_at,
    updated_at: listing.updated_at,
    expires_at: null,
    suspension_type: null,
    suspended_until: null,
    suspension_reason: null,
    suspended_by: null,
    category: listing.category_name,
    categories: listing.category_id
      ? {
          id: listing.category_id,
          name: listing.category_name,
          slug: "",
          icon: null,
          description: null,
        }
      : null,
    profiles: seller
      ? {
          id: seller.id,
          full_name: seller.full_name,
          phone: null,
          email: null,
          avatar_url: seller.avatar_url ?? null,
          bio: null,
          location: null,
        }
      : null,
    favorites_count: listing.favorites_count,
  };
}

/** Étoiles de note : vert de marque, jamais d'arc-en-ciel. */
export const ProfileStars = ({
  rating,
  className,
}: {
  rating: number;
  className?: string;
}) => (
  <span
    className={cn("inline-flex items-center gap-0.5", className)}
    role="img"
    aria-label={`Note ${rating.toFixed(1)} sur 5`}
  >
    {Array.from({ length: 5 }, (_, i) => (
      <Star
        key={i}
        className={cn(
          "h-4 w-4",
          i < Math.round(rating)
            ? "fill-primary text-primary"
            : "text-muted-foreground/50"
        )}
        strokeWidth={1.75}
        aria-hidden="true"
      />
    ))}
  </span>
);

/** Une réponse chiffrée : libellé meta, valeur forte tabulaire, détail plain. */
export const ProfileStat = ({
  label,
  value,
  detail,
}: {
  label: string;
  value: string;
  detail?: string;
}) => (
  <div className="min-w-0">
    <p className="text-meta font-medium text-muted-foreground">{label}</p>
    <p className="tnum mt-0.5 text-section font-bold leading-tight text-foreground">
      {value}
    </p>
    {detail && <p className="mt-0.5 text-meta text-muted-foreground">{detail}</p>}
  </div>
);

/** Squelette de chargement au système V4 (.skeleton-pulse). */
export const ProfileSkeleton = ({ rows = 3 }: { rows?: number }) => (
  <div className="space-y-4" aria-busy="true" aria-label="Chargement">
    <div className="skeleton-pulse h-28 rounded-lg bg-muted" />
    <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
      {Array.from({ length: 4 }, (_, i) => (
        <div key={i} className="skeleton-pulse h-20 rounded-lg bg-muted" />
      ))}
    </div>
    {Array.from({ length: rows }, (_, i) => (
      <div key={i} className="skeleton-pulse h-16 rounded-lg bg-muted" />
    ))}
  </div>
);

/** « Membre depuis mars 2024 » depuis une date réelle, sinon rien. */
export function profileMemberSince(createdAt?: string | null): string | null {
  if (!createdAt) return null;
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) return null;
  return `Membre depuis ${date.toLocaleDateString("fr-FR", {
    month: "long",
    year: "numeric",
  })}`;
}
