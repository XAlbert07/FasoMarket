import { useEffect, useState } from "react";
import { TriangleAlert } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { formatPrice } from "@/lib/utils";
import { categoryIdByName } from "@/components/publish/publishForm";

/**
 * Seuil de vigilance prix — documenté et volontairement prudent :
 * - médiane des prix des annonces actives de la même catégorie
 *   (même approche lecture seule que l'aide au prix de publication,
 *   `src/components/publish/PriceHint.tsx`), annonce courante exclue ;
 * - minimum {@link MIN_SAMPLE} annonces comparables, sinon rien n'est
 *   affiché (données insuffisantes, aucun prix inventé) ;
 * - alerte seulement si le prix est inférieur à {@link LOW_PRICE_RATIO}
 *   (40 %) de cette médiane.
 * Le texte reste factuel et non accusatoire : il invite à vérifier,
 * il ne juge ni l'annonce ni le vendeur.
 */
export const PRICE_WARNING_MIN_SAMPLE = 5;
export const PRICE_WARNING_LOW_RATIO = 0.4;

interface PriceWarningProps {
  listing: any;
}

const PriceWarning = ({ listing }: PriceWarningProps) => {
  const [median, setMedian] = useState<number | null>(null);
  const [sampleCount, setSampleCount] = useState(0);

  const price = Number(listing?.price ?? 0);
  const categoryId: string | null =
    listing?.category_id ||
    listing?.categories?.id ||
    (listing?.categories?.name || listing?.category
      ? categoryIdByName(listing.categories?.name || listing.category)
      : null);

  useEffect(() => {
    setMedian(null);
    setSampleCount(0);
    if (!categoryId || !listing?.id || !(price > 0)) return;

    let cancelled = false;
    (async () => {
      const { data, error } = await supabase
        .from("listings")
        .select("price")
        .eq("category_id", categoryId)
        .eq("status", "active")
        .gt("price", 0)
        .neq("id", listing.id)
        .limit(200);
      if (cancelled || error || !data) return;

      const prices = data
        .map((row: { price: number }) => Number(row.price))
        .filter((p) => Number.isFinite(p) && p > 0)
        .sort((a, b) => a - b);
      if (prices.length < PRICE_WARNING_MIN_SAMPLE) return;

      const middle = Math.floor(prices.length / 2);
      const value =
        prices.length % 2 === 1
          ? prices[middle]
          : Math.round((prices[middle - 1] + prices[middle]) / 2);
      if (!cancelled) {
        setMedian(value);
        setSampleCount(prices.length);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [categoryId, listing?.id, price]);

  if (median === null || !(price > 0) || price >= PRICE_WARNING_LOW_RATIO * median) {
    return null;
  }

  return (
    <section
      aria-label="Vigilance sur le prix"
      className="rounded-[10px] border border-amber/50 bg-amber-soft/60 p-4 sm:p-5"
    >
      <h2 className="flex items-center gap-2 text-ui font-semibold text-foreground">
        <TriangleAlert className="h-5 w-5 shrink-0 text-warning" strokeWidth={1.75} aria-hidden />
        Prix nettement inférieur aux annonces similaires
      </h2>
      <p className="tnum mt-2 text-ui text-foreground">
        Le prix médian des annonces actives de cette catégorie est de{" "}
        <span className="font-semibold">{formatPrice(median, listing.currency || "XOF")}</span>{" "}
        ({sampleCount} annonces). Un prix bas peut avoir une explication simple,
        mais prenez le temps de vérifier.
      </p>
      <ul className="mt-2.5 list-disc space-y-1 pl-5 text-ui text-foreground">
        <li>Vérifiez le produit en personne avant de payer.</li>
        <li>N&apos;envoyez pas d&apos;argent à l&apos;avance, même pour réserver l&apos;article.</li>
        <li>Choisissez un lieu public et fréquenté pour la rencontre.</li>
      </ul>
    </section>
  );
};

export default PriceWarning;
