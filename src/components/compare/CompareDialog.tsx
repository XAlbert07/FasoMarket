import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ImageIcon, Trash2, X } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { supabase } from "@/lib/supabase";
import { cn, formatPrice, formatRelativeTime } from "@/lib/utils";
import {
import { isPubliclyVisible } from "@/lib/listingFreshness";
  clearCompare,
  getCompareItems,
  removeFromCompare,
  COMPARE_CHANGED_EVENT,
  type CompareSnapshot,
} from "@/lib/compare";

interface CompareRow {
  id: string;
  title: string;
  price: number;
  currency: string;
  image: string | null;
  location: string | null;
  condition: string | null;
  createdAt: string | null;
  sellerName: string | null;
  views: number | null;
  category: string | null;
  /** true quand la ligne vient du snapshot local (lecture fraîche impossible). */
  fromSnapshot: boolean;
}

const CONDITION_LABELS: Record<string, string> = {
  new: "Neuf",
  used: "Occasion",
  refurbished: "Reconditionné",
};

function rowFromSnapshot(snapshot: CompareSnapshot): CompareRow {
  return {
    id: snapshot.id,
    title: snapshot.title,
    price: snapshot.price,
    currency: "XOF",
    image: snapshot.image,
    location: snapshot.location,
    condition: null,
    createdAt: null,
    sellerName: null,
    views: null,
    category: null,
    fromSnapshot: true,
  };
}

/**
 * Tableau de comparaison : données fraîches Supabase en lecture seule
 * (annonces par ids + noms des vendeurs), repli sur le snapshot local
 * si la lecture échoue. Le prix le plus bas et l'annonce la plus
 * récente sont signalés factuellement, sans classement inventé.
 * Mobile : colonnes défilantes horizontalement, libellés fixes à gauche.
 */
const CompareDialog = ({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const [snapshots, setSnapshots] = useState<CompareSnapshot[]>(() => getCompareItems());
  const [freshRows, setFreshRows] = useState<Record<string, CompareRow>>({});
  const [loading, setLoading] = useState(false);
  const [freshFailed, setFreshFailed] = useState(false);

  useEffect(() => {
    const sync = () => setSnapshots(getCompareItems());
    window.addEventListener(COMPARE_CHANGED_EVENT, sync);
    return () => window.removeEventListener(COMPARE_CHANGED_EVENT, sync);
  }, []);

  const idsKey = snapshots.map((s) => s.id).join(",");

  useEffect(() => {
    if (!open || snapshots.length === 0) return;
    let cancelled = false;
    setLoading(true);
    setFreshFailed(false);

    (async () => {
      try {
        const ids = snapshots.map((s) => s.id);
        const { data, error } = await supabase
          .from("listings")
          .select(
            "id, title, price, currency, location, condition, images, views_count, created_at, user_id, status, expires_at, featured, categories ( name, slug )",
          )
          .in("id", ids);
        if (cancelled) return;
        if (error || !data) {
          setFreshFailed(true);
          return;
        }

        const sellerIds = [...new Set(data.map((row: any) => row.user_id).filter(Boolean))];
        const sellerNames: Record<string, string> = {};
        if (sellerIds.length > 0) {
          const { data: profiles } = await supabase
            .from("profiles")
            .select("id, full_name")
            .in("id", sellerIds);
          (profiles ?? []).forEach((profile: any) => {
            if (profile.full_name) sellerNames[profile.id] = profile.full_name;
          });
        }
        if (cancelled) return;

        const rows: Record<string, CompareRow> = {};
        data.filter((row: any) => isPubliclyVisible({ ...row, categories: row.categories })).forEach((row: any) => {
          const firstImage = Array.isArray(row.images) ? row.images[0] : null;
          rows[row.id] = {
            id: row.id,
            title: row.title || "Annonce",
            price: Number(row.price ?? 0) || 0,
            currency: row.currency || "XOF",
            image:
              typeof firstImage === "string"
                ? firstImage
                : firstImage?.url || null,
            location: row.location || null,
            condition: row.condition || null,
            createdAt: row.created_at || null,
            sellerName: sellerNames[row.user_id] || null,
            views: typeof row.views_count === "number" ? row.views_count : null,
            category: row.categories?.name || null,
            fromSnapshot: false,
          };
        });
        setFreshRows(rows);
      } catch {
        if (!cancelled) setFreshFailed(true);
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
    // idsKey résume la sélection ; snapshots est lu à l'ouverture.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, idsKey]);

  const rows = useMemo(
    () => snapshots
      .filter((snapshot) => freshFailed || Object.keys(freshRows).length === 0 || freshRows[snapshot.id])
      .map((snapshot) => freshRows[snapshot.id] ?? rowFromSnapshot(snapshot)),
    [snapshots, freshRows, freshFailed],
  );

  const lowestPrice = rows.length > 1 ? Math.min(...rows.map((r) => r.price)) : null;
  const newestId = useMemo(() => {
    const dated = rows.filter((r) => r.createdAt);
    if (dated.length < 2) return null;
    return dated.reduce((latest, row) =>
      new Date(row.createdAt as string).getTime() >
      new Date(latest.createdAt as string).getTime()
        ? row
        : latest,
    ).id;
  }, [rows]);

  const cellClass = "min-w-[9.5rem] border-b border-border px-3 py-2.5 align-top sm:min-w-[11rem]";
  const labelClass =
    "sticky left-0 z-10 min-w-[6.5rem] border-b border-r border-border bg-card px-3 py-2.5 text-left align-top text-meta font-medium text-muted-foreground sm:min-w-[8rem]";

  const renderRow = (
    label: string,
    render: (row: CompareRow) => React.ReactNode,
  ) => (
    <tr key={label}>
      <th scope="row" className={labelClass}>
        {label}
      </th>
      {rows.map((row) => (
        <td key={row.id} className={cn(cellClass, "text-ui text-foreground")}>
          {render(row)}
        </td>
      ))}
    </tr>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92dvh] w-[calc(100vw-1.5rem)] max-w-4xl gap-3 overflow-hidden p-4 sm:p-5">
        <DialogHeader className="pr-8 text-left">
          <DialogTitle className="text-section font-semibold">
            Comparer les annonces
          </DialogTitle>
          <DialogDescription className="text-meta text-muted-foreground">
            {rows.length} annonce{rows.length > 1 ? "s" : ""} côte à côte.
            {loading
              ? " Actualisation des informations…"
              : freshFailed
                ? " Informations enregistrées sur cet appareil : la lecture à jour a échoué."
                : ""}
          </DialogDescription>
        </DialogHeader>

        {rows.length < 2 ? (
          <p className="rounded-lg border border-border bg-muted/40 px-4 py-3 text-ui text-foreground">
            Sélectionnez au moins 2 annonces pour les comparer.
          </p>
        ) : (
          <div className="min-h-0 overflow-auto rounded-lg border border-border bg-card">
            <table className="w-full border-collapse">
              <caption className="sr-only">
                Comparaison des annonces sélectionnées
              </caption>
              <thead>
                <tr>
                  <th scope="col" className={cn(labelClass, "border-b")}>
                    <span className="sr-only">Critère</span>
                  </th>
                  {rows.map((row) => (
                    <th
                      key={row.id}
                      scope="col"
                      className={cn(cellClass, "text-left align-top")}
                    >
                      <div className="relative">
                        {row.image ? (
                          <img
                            src={row.image}
                            alt=""
                            className="aspect-[4/3] w-full rounded-md object-cover"
                            loading="lazy"
                          />
                        ) : (
                          <span className="flex aspect-[4/3] w-full items-center justify-center rounded-md bg-muted text-muted-foreground">
                            <ImageIcon className="h-6 w-6" strokeWidth={1.5} aria-hidden />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeFromCompare(row.id)}
                          aria-label={`Retirer « ${row.title} » de la comparaison`}
                          className="absolute right-1.5 top-1.5 flex h-9 w-9 items-center justify-center rounded-full border border-border bg-card/95 text-muted-foreground shadow-sm transition-colors hover:text-destructive"
                        >
                          <X className="h-4 w-4" strokeWidth={2} aria-hidden />
                        </button>
                      </div>
                      <Link
                        to={`/listing/${row.id}`}
                        onClick={() => onOpenChange(false)}
                        className="mt-2 line-clamp-2 block text-card font-medium text-foreground underline-offset-4 hover:text-primary hover:underline"
                      >
                        {row.title}
                      </Link>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {lowestPrice !== null && row.price === lowestPrice && (
                          <span className="inline-flex items-center rounded-md bg-primary px-2 py-0.5 text-caption font-semibold text-primary-foreground">
                            Prix le plus bas
                          </span>
                        )}
                        {newestId === row.id && (
                          <span className="inline-flex items-center rounded-md bg-amber-soft px-2 py-0.5 text-caption font-semibold text-amber-foreground">
                            La plus récente
                          </span>
                        )}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {renderRow("Prix", (row) => (
                  <span
                    className={cn(
                      "tnum text-price font-bold",
                      lowestPrice !== null && row.price === lowestPrice
                        ? "text-primary"
                        : "text-foreground",
                    )}
                  >
                    {formatPrice(row.price, row.currency)}
                  </span>
                ))}
                {renderRow("Ville", (row) => row.location || "Non précisée")}
                {renderRow("État", (row) =>
                  row.condition
                    ? CONDITION_LABELS[row.condition] || row.condition
                    : "Non précisé",
                )}
                {renderRow("Publiée", (row) =>
                  row.createdAt ? (
                    <span className="tnum">{formatRelativeTime(row.createdAt)}</span>
                  ) : (
                    "Non précisée"
                  ),
                )}
                {renderRow("Vendeur", (row) => row.sellerName || "Non précisé")}
                {renderRow("Vues", (row) =>
                  row.views !== null ? (
                    <span className="tnum">{row.views.toLocaleString("fr-FR")}</span>
                  ) : (
                    "Non précisées"
                  ),
                )}
                {renderRow("Catégorie", (row) => row.category || "Non précisée")}
                {renderRow("Annonce", (row) => (
                  <Link
                    to={`/listing/${row.id}`}
                    onClick={() => onOpenChange(false)}
                    className="inline-flex min-h-11 items-center font-semibold text-primary underline-offset-4 hover:underline"
                  >
                    Voir l&apos;annonce
                  </Link>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            className="h-11 text-muted-foreground hover:text-destructive"
            onClick={() => {
              clearCompare();
              onOpenChange(false);
            }}
            disabled={rows.length === 0}
          >
            <Trash2 className="h-4 w-4" strokeWidth={2} aria-hidden />
            Tout effacer
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-11"
            onClick={() => onOpenChange(false)}
          >
            Fermer
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default CompareDialog;
