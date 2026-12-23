import {
  StaticContactLines,
  StaticList,
  StaticPage,
  StaticSection,
} from "@/components/account/StaticPage";

/**
 * Mentions légales : email harmonisé avec le reste du site
 * (contact@fasomarket.bf) et hébergement réel du site (Vercel,
 * base de données Supabase).
 */
const LegalNotice = () => (
  <StaticPage
    title="Mentions légales"
    intro="Informations légales concernant FasoMarket."
    meta="Dernière mise à jour : décembre 2026. Ces mentions évoluent avec le développement du projet."
  >
    <StaticSection title="Éditeur du site">
      <StaticContactLines
        lines={[
          { label: "Nom du projet", value: "FasoMarket" },
          { label: "Statut", value: "Projet en développement" },
          {
            label: "Email",
            value: "contact@fasomarket.bf",
            href: "mailto:contact@fasomarket.bf",
          },
          { label: "Localisation", value: "Koudougou, Burkina Faso" },
        ]}
      />
    </StaticSection>

    <StaticSection title="Hébergement">
      <p>
        Le site est hébergé par <strong>Vercel Inc.</strong> (
        <a
          href="https://vercel.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          vercel.com
        </a>
        ).
      </p>
      <p>
        La base de données et le stockage des annonces sont fournis par{" "}
        <strong>Supabase Inc.</strong>, 970 Toa Payoh North #07-04, Singapore
        318992 (
        <a
          href="https://supabase.com"
          target="_blank"
          rel="noopener noreferrer"
          className="font-medium text-primary underline-offset-4 hover:underline"
        >
          supabase.com
        </a>
        ).
      </p>
    </StaticSection>

    <StaticSection title="Propriété intellectuelle">
      <p>
        Le contenu de ce site (design, textes, logos, fonctionnalités) est
        protégé par le droit de la propriété intellectuelle.
      </p>
      <p>
        Toute reproduction ou utilisation non autorisée est interdite sans
        accord préalable.
      </p>
    </StaticSection>

    <StaticSection title="Limitation de responsabilité">
      <p>
        FasoMarket fonctionne comme une plateforme permettant aux utilisateurs
        de publier des annonces. Nous ne sommes pas responsables de :
      </p>
      <StaticList
        items={[
          "La véracité des annonces publiées",
          "Les transactions entre utilisateurs",
          "La qualité des biens et services proposés",
          "Les litiges entre acheteurs et vendeurs",
        ]}
      />
      <p>
        FasoMarket est une nouvelle plateforme qui développe continuellement
        ses services pour mieux servir la communauté burkinabè.
      </p>
    </StaticSection>

    <StaticSection title="Droit applicable">
      <p>
        Ces mentions légales sont régies par le droit burkinabè. En cas de
        litige, les tribunaux de Ouagadougou seront compétents après tentative
        de règlement amiable.
      </p>
    </StaticSection>
  </StaticPage>
);

export default LegalNotice;
