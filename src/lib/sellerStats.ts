/**
 * Statistiques vendeur et export CSV (V5, zone 4).
 * Agrégations pures à partir des annonces déjà chargées par les pages
 * (Mes annonces, tableau de bord marchand) : aucune requête, aucune
 * écriture, aucun chiffre inventé. Une donnée inconnue (favoris non
 * chargés) reste `null` et s'affiche comme telle — jamais comme 0.
 */

export interface SellerStatListing {
  id: string;
  title: string;
  price: number;
  location: string | null;
  categoryName: string;
  status: string;
  views: number;
  /** Favoris reçus réels, ou null si non chargés / en erreur. */
  favorites: number | null;
  createdAt: string | null;
}

export const LISTING_STATUS_LABELS: Record<string, string> = {
  active: "Active",
  sold: "Vendue",
  suspended: "Suspendue",
  expired: "Expirée",
};

export const listingStatusLabel = (status: string): string =>
  LISTING_STATUS_LABELS[status] ?? status;

export interface SellerStats {
  total: number;
  byStatus: Array<{ status: string; label: string; count: number }>;
  totalViews: number;
  /** Moyenne de vues par annonce, arrondie ; null sans annonce. */
  averageViews: number | null;
  /** Somme des favoris reçus ; null si inconnu pour au moins une annonce. */
  totalFavorites: number | null;
  /** 5 annonces les plus vues (vues > 0), décroissant. */
  topByViews: SellerStatListing[];
  byCategory: Array<{
    categoryName: string;
    count: number;
    views: number;
    favorites: number | null;
  }>;
  /** Publications par mois (12 derniers mois présents), chronologique. */
  byMonth: Array<{ monthKey: string; label: string; count: number; views: number }>;
}

const STATUS_ORDER = ["active", "sold", "suspended", "expired"] as const;

export function aggregateSellerStats(listings: SellerStatListing[]): SellerStats {
  const totalViews = listings.reduce((sum, l) => sum + (l.views || 0), 0);
  const favoritesKnown = listings.every((l) => typeof l.favorites === "number");

  const byCategoryMap = new Map<string, SellerStats["byCategory"][number]>();
  const byMonthMap = new Map<string, SellerStats["byMonth"][number]>();

  for (const listing of listings) {
    const categoryName = listing.categoryName.trim() || "Non catégorisée";
    const category = byCategoryMap.get(categoryName) ?? {
      categoryName,
      count: 0,
      views: 0,
      favorites: 0 as number | null,
    };
    category.count += 1;
    category.views += listing.views || 0;
    category.favorites =
      category.favorites === null || typeof listing.favorites !== "number"
        ? null
        : category.favorites + listing.favorites;
    byCategoryMap.set(categoryName, category);

    if (listing.createdAt) {
      const date = new Date(listing.createdAt);
      if (!Number.isNaN(date.getTime())) {
        const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const month = byMonthMap.get(monthKey) ?? {
          monthKey,
          label: date.toLocaleDateString("fr-FR", { month: "short", year: "numeric" }),
          count: 0,
          views: 0,
        };
        month.count += 1;
        month.views += listing.views || 0;
        byMonthMap.set(monthKey, month);
      }
    }
  }

  return {
    total: listings.length,
    byStatus: STATUS_ORDER.map((status) => ({
      status,
      label: listingStatusLabel(status),
      count: listings.filter((l) => l.status === status).length,
    })),
    totalViews,
    averageViews: listings.length > 0 ? Math.round(totalViews / listings.length) : null,
    totalFavorites: favoritesKnown
      ? listings.reduce((sum, l) => sum + (l.favorites ?? 0), 0)
      : null,
    topByViews: [...listings]
      .filter((l) => (l.views || 0) > 0)
      .sort((a, b) => (b.views || 0) - (a.views || 0))
      .slice(0, 5),
    byCategory: [...byCategoryMap.values()].sort(
      (a, b) => b.count - a.count || b.views - a.views,
    ),
    byMonth: [...byMonthMap.values()]
      .sort((a, b) => a.monthKey.localeCompare(b.monthKey))
      .slice(-12),
  };
}

/* ------------------------------------------------------------------ */
/* Export CSV                                                          */
/*                                                                     */
/* Format : séparateur point-virgule (convention Excel français),      */
/* BOM UTF-8 en tête pour les accents dans Excel, fins de ligne CRLF,  */
/* champs entre guillemets dès qu'ils contiennent ; " ou un saut de    */
/* ligne (guillemets internes doublés). Une ligne par annonce :        */
/* titre, prix (nombre brut en F CFA), ville, catégorie, statut        */
/* (libellé français), vues, favoris reçus (cellule vide si inconnu),  */
/* date de publication au format AAAA-MM-JJ (vide si inconnue).        */
/* ------------------------------------------------------------------ */

export const CSV_SEPARATOR = ";";

const csvField = (value: string): string =>
  /[";\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;

const csvDate = (iso: string | null): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
};

export function buildListingsCsv(listings: SellerStatListing[]): string {
  const header = [
    "Titre",
    "Prix (F CFA)",
    "Ville",
    "Catégorie",
    "Statut",
    "Vues",
    "Favoris reçus",
    "Date de publication",
  ];
  const rows = listings.map((listing) =>
    [
      listing.title,
      String(listing.price ?? ""),
      listing.location ?? "",
      listing.categoryName,
      listingStatusLabel(listing.status),
      String(listing.views || 0),
      typeof listing.favorites === "number" ? String(listing.favorites) : "",
      csvDate(listing.createdAt),
    ]
      .map(csvField)
      .join(CSV_SEPARATOR),
  );
  // BOM UTF-8 : Excel reconnaît les accents sans assistant d'import.
  return `\uFEFF${[header.join(CSV_SEPARATOR), ...rows].join("\r\n")}\r\n`;
}

/** Téléchargement navigateur du CSV (Blob local, aucun envoi serveur). */
export function downloadListingsCsv(
  listings: SellerStatListing[],
  filename = "mes-annonces-fasomarket.csv",
): void {
  const blob = new Blob([buildListingsCsv(listings)], {
    type: "text/csv;charset=utf-8",
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
