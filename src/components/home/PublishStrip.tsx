import PublishButton from "@/components/PublishButton";

/**
 * Bande publier : panneau pine d'ancrage en bas d'accueil, texte clair,
 * bouton ambre (Publier). Texte factuel uniquement.
 */
export const PublishStrip = () => (
  <section className="container mx-auto px-4 py-10 md:py-12">
    <div className="flex flex-col gap-4 rounded-lg bg-pine px-5 py-6 text-pine-foreground sm:flex-row sm:items-center sm:justify-between md:px-7">
      <div>
        <h2 className="text-section font-semibold">
          Vous avez quelque chose à vendre ?
        </h2>
        <p className="mt-1 text-ui text-pine-foreground/75">
          La publication d'une annonce est gratuite. Les acheteurs vous
          contactent directement.
        </p>
      </div>
      <PublishButton variant="amber" size="lg" className="h-12 shrink-0 px-6">
        Publier une annonce
      </PublishButton>
    </div>
  </section>
);
