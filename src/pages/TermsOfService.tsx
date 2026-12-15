import {
  StaticContactLines,
  StaticList,
  StaticPage,
  StaticSection,
} from "@/components/account/StaticPage";

/**
 * Conditions générales d'utilisation (V4) : contenu existant conservé
 * intégralement, mise en page lisible, symboles décoratifs retirés.
 */
const TermsOfService = () => (
  <StaticPage
    title="Conditions générales d'utilisation"
    intro="Les règles d'utilisation de la plateforme FasoMarket."
  >
    <StaticSection title="Objet et acceptation">
      <p>
        Les présentes Conditions Générales d'Utilisation (CGU) régissent
        l'utilisation de la plateforme FasoMarket. En accédant et en utilisant
        notre service, vous acceptez pleinement et sans réserve les présentes
        conditions.
      </p>
    </StaticSection>

    <StaticSection title="Inscription et compte utilisateur">
      <h3 className="text-ui font-semibold text-foreground">
        Conditions d'inscription
      </h3>
      <StaticList
        items={[
          "Être âgé de 18 ans révolus ou avoir l'autorisation parentale",
          "Fournir des informations exactes et à jour",
          "Disposer d'une adresse email valide",
          "Accepter les présentes CGU",
        ]}
      />
      <h3 className="pt-2 text-ui font-semibold text-foreground">
        Vos responsabilités
      </h3>
      <StaticList
        items={[
          "Maintenir la confidentialité de vos identifiants",
          "Informer immédiatement de toute utilisation non autorisée",
          "Mettre à jour vos informations personnelles",
          "Respecter les conditions d'utilisation",
        ]}
      />
    </StaticSection>

    <StaticSection title="Utilisation de la plateforme">
      <h3 className="text-ui font-semibold text-foreground">Usages autorisés</h3>
      <StaticList
        items={[
          "Publication d'annonces légales et conformes",
          "Recherche et consultation d'annonces",
          "Communication avec d'autres utilisateurs",
          "Partage d'avis et d'évaluations constructifs",
        ]}
      />
      <h3 className="pt-2 text-ui font-semibold text-foreground">Usages interdits</h3>
      <StaticList
        items={[
          "Publication de contenus illégaux, offensants ou trompeurs",
          "Utilisation de la plateforme à des fins commerciales non autorisées",
          "Tentative de contournement des mesures de sécurité",
          "Harcèlement ou comportement abusif envers d'autres utilisateurs",
          "Publication de contenu violant les droits de propriété intellectuelle",
        ]}
      />
    </StaticSection>

    <StaticSection title="Publications et annonces">
      <h3 className="text-ui font-semibold text-foreground">
        Règles de publication
      </h3>
      <StaticList
        items={[
          "Les annonces doivent être véridiques et précises",
          "Les images doivent correspondre aux produits proposés",
          "Les prix doivent être clairement indiqués",
          "Respect des catégories et sous-catégories",
        ]}
      />
      <h3 className="pt-2 text-ui font-semibold text-foreground">
        Contenus prohibés
      </h3>
      <StaticList
        items={[
          "Produits illégaux ou contrefaits",
          "Armes, drogues, médicaments",
          "Contenus à caractère pornographique",
          "Services financiers non autorisés",
          "Animaux protégés ou en voie de disparition",
        ]}
      />
    </StaticSection>

    <StaticSection title="Sécurité et fraude">
      <h3 className="text-ui font-semibold text-foreground">
        Conseils de sécurité
      </h3>
      <StaticList
        items={[
          "Rencontrez les vendeurs dans des lieux publics",
          "Vérifiez les produits avant l'achat",
          "Méfiez-vous des offres trop alléchantes",
          "Ne communiquez jamais vos données bancaires",
        ]}
      />
      <h3 className="pt-2 text-ui font-semibold text-foreground">Signalement</h3>
      <p>
        Tout comportement suspect ou frauduleux doit être immédiatement signalé
        à notre équipe via le système de signalement intégré, ou par email à{" "}
        <a
          href="mailto:security@fasomarket.bf"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          security@fasomarket.bf
        </a>
        .
      </p>
    </StaticSection>

    <StaticSection title="Responsabilité et garanties">
      <p>
        FasoMarket agit en tant qu'intermédiaire technique. Nous ne sommes pas
        responsables :
      </p>
      <StaticList
        items={[
          "De la qualité, légalité ou conformité des biens et services proposés",
          "De l'exécution des transactions entre utilisateurs",
          "Des dommages résultant de l'utilisation de la plateforme",
          "Des pertes de données ou interruptions de service",
        ]}
      />
      <p>
        <strong>Important :</strong> chaque utilisateur est responsable de ses
        actions et de la véracité des informations qu'il communique.
      </p>
    </StaticSection>

    <StaticSection title="Modification et résiliation">
      <p>
        FasoMarket se réserve le droit de modifier les présentes CGU à tout
        moment. Les utilisateurs seront informés des modifications par email ou
        notification sur la plateforme.
      </p>
      <p>
        <strong>Attention :</strong> en cas de non-respect des CGU, FasoMarket
        peut suspendre ou supprimer votre compte sans préavis.
      </p>
    </StaticSection>

    <StaticSection title="Contact et réclamations">
      <p>Pour toute question ou réclamation concernant nos services :</p>
      <StaticContactLines
        lines={[
          {
            label: "Email",
            value: "support@fasomarket.bf",
            href: "mailto:support@fasomarket.bf",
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

export default TermsOfService;
