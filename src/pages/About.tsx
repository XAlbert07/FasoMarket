import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import {
  StaticContactLines,
  StaticList,
  StaticPage,
  StaticSection,
} from "@/components/account/StaticPage";

/**
 * À propos (V4). Contenu repris de l'existant, débarrassé des
 * affirmations non vérifiables (« milliers d'utilisateurs »,
 * « assistance en mooré », « outils avancés ») : seuls les services
 * réellement présents sur la plateforme sont décrits.
 */
const About = () => (
  <StaticPage
    title="À propos de FasoMarket"
    intro="FasoMarket est une plateforme de petites annonces pour acheter et vendre au Burkina Faso : publier une annonce, chercher un article, contacter le vendeur et convenir de la rencontre."
  >
    <StaticSection title="Notre mission">
      <p>
        Connecter les Burkinabè en facilitant l'achat et la vente de biens et
        services dans tout le pays, en renforçant le commerce de proximité :
        on trouve un article près de chez soi, on parle directement au
        vendeur, on se rencontre pour conclure.
      </p>
    </StaticSection>

    <StaticSection title="Notre vision">
      <p>
        Devenir une plateforme de référence pour le commerce local au Burkina
        Faso, avec un service moderne, sûr et accessible depuis un téléphone,
        tout en gardant les valeurs de proximité et de confiance du marché
        traditionnel.
      </p>
    </StaticSection>

    <StaticSection title="Ce que permet la plateforme">
      <div className="grid gap-6 sm:grid-cols-2">
        <div>
          <h3 className="text-ui font-semibold text-foreground">Pour vendre</h3>
          <div className="mt-2">
            <StaticList
              items={[
                "Publication gratuite d'annonces, avec photos",
                "Gestion de ses annonces : modifier, supprimer, suivre les vues",
                "Messages des acheteurs et profil vendeur public",
                "Avis laissés par les acheteurs après une vente",
              ]}
            />
          </div>
        </div>
        <div>
          <h3 className="text-ui font-semibold text-foreground">Pour acheter</h3>
          <div className="mt-2">
            <StaticList
              items={[
                "Recherche par mot-clé, catégorie et ville",
                "Favoris pour retrouver les annonces qui vous intéressent",
                "Contact direct avec le vendeur, par message ou par téléphone",
                "Signalement des annonces suspectes",
              ]}
            />
          </div>
        </div>
      </div>
    </StaticSection>

    <StaticSection title="Nos engagements">
      <StaticList
        items={[
          "Confiance : profils vendeurs identifiés, avis et signalements traités par l'équipe",
          "Simplicité : un service pensé pour le téléphone, utilisable sans formation",
          "Proximité : des annonces locales, ville par ville",
          "Gratuité des services de base : publier et consulter ne coûtent rien",
        ]}
      />
    </StaticSection>

    <StaticSection title="Commencer">
      <p>
        Parcourez les annonces en ligne, ou publiez la vôtre : quelques
        photos, un prix, votre ville, et les acheteurs peuvent vous contacter.
      </p>
      <div className="flex flex-wrap gap-2 pt-1">
        <Button asChild variant="amber" className="min-h-11">
          <Link to="/publish">Publier une annonce</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/listings">Voir les annonces</Link>
        </Button>
        <Button asChild variant="outline" className="min-h-11">
          <Link to="/how-to-publish">Comment bien publier</Link>
        </Button>
      </div>
    </StaticSection>

    <StaticSection title="Nous contacter">
      <StaticContactLines
        lines={[
          {
            label: "Email",
            value: "contact@fasomarket.bf",
            href: "mailto:contact@fasomarket.bf",
          },
          {
            label: "Téléphone",
            value: "+226 60 19 45 55",
            href: "tel:+22660194555",
          },
          { label: "Adresse", value: "Koudougou, Burkina Faso" },
        ]}
      />
    </StaticSection>
  </StaticPage>
);

export default About;
