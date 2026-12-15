import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { StaticList, StaticPage } from "@/components/account/StaticPage";

/**
 * Comment publier (V4) : étapes factuelles, alignées sur le formulaire
 * réel (jusqu'à 8 photos JPG/PNG, titre, prix, ville). Les multiplicateurs
 * inventés de l'ancienne page (« x5 », « +70 % », « 90 % de chances »)
 * ont été retirés.
 */
const STEPS: { title: string; intro: string; tips: string[] }[] = [
  {
    title: "Prenez des photos réelles",
    intro:
      "Le formulaire accepte jusqu'à 8 photos (JPG ou PNG). Photographiez l'article que vous vendez, pas une image trouvée sur internet.",
    tips: [
      "Placez-vous près d'une fenêtre pour profiter de la lumière du jour",
      "Montrez l'article sous plusieurs angles, accessoires compris",
      "Évitez le flash, qui crée des reflets et fausse les couleurs",
      "Nettoyez l'article avant la photo et montrez aussi ses défauts",
    ],
  },
  {
    title: "Rédigez un titre clair",
    intro:
      "Le titre est la première chose lue dans la liste des annonces : marque, modèle et état suffisent.",
    tips: [
      "Commencez par la marque et le modèle",
      "Précisez l'état : neuf, très bon état, occasion…",
      "Ajoutez une caractéristique utile (capacité, taille, année)",
      "Évitez les majuscules partout et les points d'exclamation",
    ],
  },
  {
    title: "Décrivez honnêtement",
    intro:
      "Une description complète évite les questions inutiles et les déceptions à la rencontre.",
    tips: [
      "Indiquez l'état réel, les défauts et ce qui est inclus dans la vente",
      "Précisez depuis quand vous possédez l'article et pourquoi vous le vendez",
      "Mentionnez si la livraison est possible, et jusqu'où",
    ],
  },
  {
    title: "Fixez un prix réaliste",
    intro:
      "Comparez avec les annonces semblables déjà en ligne sur FasoMarket avant de fixer votre prix.",
    tips: [
      "Regardez les prix d'articles comparables dans votre ville",
      "Tenez compte de l'usure si l'article est d'occasion",
      "Indiquez dans la description si le prix est ferme ou négociable",
    ],
  },
  {
    title: "Précisez votre ville",
    intro:
      "Les acheteurs cherchent près de chez eux : une ville exacte rend votre annonce plus facile à trouver.",
    tips: [
      "Indiquez votre ville, et le quartier si vous le souhaitez",
      "Proposez un lieu de rencontre public et fréquenté",
      "Ne publiez pas votre adresse exacte dans l'annonce",
    ],
  },
  {
    title: "Répondez aux messages",
    intro:
      "Les acheteurs contactent souvent plusieurs vendeurs : une réponse claire et rapide fait la différence.",
    tips: [
      "Répondez sur FasoMarket, ou par téléphone si vous l'avez publié",
      "Confirmez le lieu et l'heure du rendez-vous avant de vous déplacer",
      "Restez poli, même si vous refusez une offre",
      "Une fois l'article vendu, retirez ou marquez l'annonce comme vendue",
    ],
  },
];

const HowToPublish = () => (
  <StaticPage
    title="Comment publier une annonce"
    intro="Six étapes simples, dans l'ordre du formulaire de publication. Comptez quelques minutes si vos photos sont prêtes."
    width="wide"
  >
    <div className="flex flex-wrap gap-2">
      <Button asChild variant="amber" className="min-h-11">
        <Link to="/publish">Publier une annonce</Link>
      </Button>
      <Button asChild variant="outline" className="min-h-11">
        <Link to="/listings">Voir les annonces en ligne</Link>
      </Button>
    </div>

    <ol className="mt-10 space-y-10">
      {STEPS.map((step, index) => (
        <li key={step.title} className="flex gap-4">
          <span
            className="tnum flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary text-ui font-bold text-primary-foreground"
            aria-hidden="true"
          >
            {index + 1}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="section-rule text-section font-semibold text-foreground">
              {step.title}
            </h2>
            <p className="mt-3 text-body text-muted-foreground">{step.intro}</p>
            <div className="mt-3 text-body text-muted-foreground">
              <StaticList items={step.tips} />
            </div>
          </div>
        </li>
      ))}
    </ol>

    <section className="mt-12 rounded-lg border border-border bg-card p-5">
      <h2 className="text-section font-semibold text-foreground">
        Avant de valider, vérifiez
      </h2>
      <div className="mt-3 text-body text-muted-foreground">
        <StaticList
          items={[
            "Les photos montrent bien l'article vendu, défauts compris",
            "Le prix est en francs CFA et correspond à l'article décrit",
            "La ville est exacte et votre numéro de téléphone est à jour sur votre profil",
            "L'article est légal et vous avez le droit de le vendre",
          ]}
        />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Button asChild variant="amber" className="min-h-11">
          <Link to="/publish">Publier maintenant</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/help-support">Questions fréquentes</Link>
        </Button>
      </div>
    </section>
  </StaticPage>
);

export default HowToPublish;
