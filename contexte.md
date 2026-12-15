# Contexte de passation - FasoMarket (Refonte UI/UX)

## 1) Objectif global
Le projet est en **refonte UI/UX majeure** pour sortir d'un rendu jugé trop générique et atteindre un niveau plus premium/professionnel (références mentionnées: Leboncoin, Vercel, Stripe).

Demandes utilisateur explicites:
- Moins de couleurs agressives et moins de gradients.
- Hero sans image de fond générique.
- Typographie plus crédible/premium.
- Structure des annonces plus lisible et cohérente.
- Cohérence visuelle globale sur les pages principales.

## 2) Direction retenue (déjà validée par l'utilisateur)
- Style: sobre, institutionnel, clair, orienté conversion.
- Palette: neutres dominants + accents maîtrisés.
- Gradients: fortement réduits, usage discret.
- Typographie: `Plus Jakarta Sans` (titres) + `IBM Plex Sans` (texte).
- Cartes annonces: structure unifiée (image, titre, prix, lieu/date, vendeur, catégorie, vues, CTA, favori selon contexte).

## 3) État actuel du code (ce qui est déjà fait)

### 3.1 Fondations design system
- Fonts Google remplacées dans `index.html`.
- Familles Tailwind mises à jour.
- Tokens couleurs/ombres/gradients adoucis.
- Variantes boutons `hero/cta` rendues moins “gadget”.

Fichiers:
- `index.html`
- `tailwind.config.ts`
- `src/index.css`
- `src/components/ui/button.tsx`

### 3.2 Home refondue
- `Index` pointe vers une nouvelle home premium.
- Hero textuel sans image de fond, preuve de confiance, recherche centrale, catégories prioritaires, vitrine annonces, CTA vendeur.

Fichiers:
- `src/pages/Index.tsx`
- `src/components/home/PremiumHome.tsx`

### 3.3 Header + Footer refondus
- Header visuellement modernisé, logique auth/recherche/menu conservée.
- Footer simplifié, plus institutionnel et lisible.

Fichiers:
- `src/components/Header.tsx`
- `src/components/Footer.tsx`

### 3.4 Standardisation des cartes annonces (important)
Création d'une carte réutilisable + migration des pages principales:
- Nouveau composant standard: `src/components/listings/ListingCard.tsx`
- Nouveau composant propriétaire (gestion annonces perso): `src/components/listings/OwnerListingCard.tsx`
- Nouveau composant admin (modération annonces): `src/components/listings/AdminListingCard.tsx`

Pages migrées vers la grammaire unifiée:
- `src/pages/Listings.tsx`
- `src/pages/Favorites.tsx`
- `src/pages/CategoryListings.tsx`
- `src/components/home/PremiumHome.tsx` (section vitrine)
- `src/components/RecentListings.tsx`
- `src/pages/SellerProfile.tsx` (onglet annonces)
- `src/pages/MyListings.tsx` (avec `OwnerListingCard`)
- `src/pages/MerchantDashboard.tsx` (overview + onglet annonces harmonisés)
- `src/pages/admin/components/ListingsTab.tsx` (vue cartes mobile harmonisée via `AdminListingCard`)
- `src/pages/admin/components/StatsCards.tsx` (blocs KPI adoucis et plus sobres)
- `src/pages/admin/components/ OverviewTab.tsx` (état de santé/actions/métriques harmonisés, gradients réduits)
- `src/pages/admin/components/ReportsTab.tsx` (surfaces/badges/actions harmonisés, lisibilité renforcée)
- `src/pages/admin/components/UsersTab.tsx` (KPI, cartes et tableau harmonisés, palette neutralisée, suppression des notions `score confiance`/`risque`)
- `src/pages/admin/components/AnalyticsTab.tsx` (Insights aligné sur données observables, suppression des valeurs aléatoires et libellés de risque simulés)
- `src/pages/admin/components/OverviewTab.tsx` (suppression des affichages “score santé”, remplacement par état opérationnel basé sur backlog/urgences)
- `src/pages/admin/components/HealthIndicators.tsx` (refonte complète sans score composite, uniquement KPI factuels)
- `src/pages/admin/components/StatsCards.tsx` (suppression des priorités visuelles et badges d'état, passage à des indicateurs factuels)
- `src/pages/admin/components/AlertsSection.tsx` (suppression des niveaux critique/alerte visuels, centre d'alertes simplifié et sobre)
- Harmonisation éditoriale des pages `/admin/*` (terminologie unifiée en français: navigation, titres, sous-titres, libellés d'actions)
- Simplification forte de `Gestion des annonces` (suppression des fonctions jugées non essentielles: score/risque/vedette/report-action secondaire)

### 3.5 Nouvelle structure Admin v2 (routing + shell)
Nouvelle architecture admin en place:
- `/admin/moderation`
- `/admin/users`
- `/admin/listings`
- `/admin/compliance`
- `/admin/insights`

Implémentation:
- Nouveau layout: `src/pages/admin/AdminLayoutV2.tsx`
- Nouvelles pages:
  - `src/pages/admin/ModerationPage.tsx`
  - `src/pages/admin/UsersPage.tsx`
  - `src/pages/admin/ListingsPage.tsx`
  - `src/pages/admin/CompliancePage.tsx`
  - `src/pages/admin/InsightsPage.tsx`

Rétrocompatibilité:
- `/admin-dashboard` redirige maintenant vers `/admin/moderation`.

### 3.6 Moderation v2 (premier MVP fonctionnel)
`/admin/moderation` n'est plus un simple wrapper de `ReportsTab`.
La page contient désormais:
- Une queue unifiée (signalements + annonces + utilisateurs) avec priorisation.
- Une queue unifiée (signalements + annonces + utilisateurs).
- Filtres `type/statut` + recherche globale.
- Panneau détail latéral avec actions rapides métier:
  - report: `approve`, `dismiss`
  - listing: `suspend_listing`, `approve`
  - user: `suspend`, `verify`
- Liens directs vers les fiches (`listing` et `seller-profile` selon type).
- Sélection multiple + actions de masse:
  - `Bulk Valider`
  - `Bulk Suspendre`
- Historique des décisions affiché dans le panneau détail + persistance locale (`localStorage`).
- Persistance désormais en mode **DB-first**:
  - tentative de lecture/écriture via table `admin_moderation_events`
  - fallback automatique sur `localStorage` si la table n'existe pas / erreur DB
  - indicateur UI affiché quand fallback local actif
- Nettoyage UX demandé:
  - suppression des éléments simulés `SLA` (badges + KPI)
  - suppression des badges de priorité (`Haute/Moyenne/Faible`)
  - labels de queue en français métier (`Utilisateur/Annonce/Signalement`)
  - raison utilisateur rendue explicite (ex: nombre de signalements, score confiance bas, suspension datée)
- action utilisateur contextualisée:
    - suppression de l'action `Approuver le profil` (hors scope produit actuel)
    - `Réactiver le compte` uniquement pour `suspended`
    - suppression du libellé ambigu `Valider le compte`
  - action annonce contextualisée:
    - `Suspendre` pour annonce active
    - `Réactiver l'annonce` pour annonce suspendue
  - bulk aligné modération d'état:
    - `Bulk Réactiver`
    - `Bulk Suspendre`
- assignation simplifiée:
    - suppression complète de l'assignation dans la queue moderation (pas de valeur produit actuelle)
  - `pending` conservé uniquement comme statut de signalement (workflow reports)
  - suppression des notions `Score confiance` et `Risque` dans la section utilisateurs admin (KPI/cartes/tableau)
  - section Insights: suppression des valeurs générées aléatoirement (`sessions/messages/temps de modération`) et des badges de “risque” non métier
  - section Overview: retrait des blocs “score santé” et simplification sur métriques actionnables (`urgences`, `signalements en attente`, `charge modération`)
  - composant HealthIndicators: suppression des recommandations automatiques et niveaux de santé composés
  - StatsCards/AlertsSection: retrait des codes visuels “critical/warning/urgent” (animations, gradients, badges de sévérité), conservation de compteurs + CTA
  - Harmonisation des textes admin: "Modération", "Conformité", "Analyses", libellés d'actions en masse, titres/sous-titres cohérents
  - Listings admin: retrait des filtres/colonnes `Risque` et `Qualité`, retrait des actions `vedette`, retrait du modal d'action basé signalement, focus sur actions de modération utiles

## 4) Validation technique actuelle
- Les builds ont été lancés plusieurs fois pendant la refonte.
- **Statut: `npm run build` passe** sur l'état courant.

Important:
- Le projet a une dette lint ancienne et large (pas introduite par cette refonte uniquement).
- L'objectif ici a été la refonte UI/UX et la cohérence visuelle, pas l'assainissement complet ESLint.

## 5) Fichiers modifiés (zone de travail principale)
- `index.html`
- `tailwind.config.ts`
- `src/index.css`
- `src/components/ui/button.tsx`
- `src/pages/Index.tsx`
- `src/components/home/PremiumHome.tsx`
- `src/components/Header.tsx`
- `src/components/Footer.tsx`
- `src/components/listings/ListingCard.tsx`
- `src/components/listings/OwnerListingCard.tsx`
- `src/components/listings/AdminListingCard.tsx`
- `src/pages/admin/components/ OverviewTab.tsx`
- `src/pages/admin/components/ReportsTab.tsx`
- `src/pages/admin/components/UsersTab.tsx`
- `src/pages/admin/AdminLayoutV2.tsx`
- `src/pages/admin/ModerationPage.tsx`
- `src/pages/admin/UsersPage.tsx`
- `src/pages/admin/ListingsPage.tsx`
- `src/pages/admin/CompliancePage.tsx`
- `src/pages/admin/InsightsPage.tsx`
- `src/App.tsx` (routing admin v2)
- `src/pages/admin/ModerationPage.tsx` (MVP queue unifiée)
- `src/pages/admin/ModerationPage.tsx` (queue unifiée + bulk + SLA + historique local)
- `src/pages/admin/ModerationPage.tsx` (queue unifiée + bulk + SLA + historique/assignee persistés localement)
- `src/pages/admin/ModerationPage.tsx` (queue unifiée + bulk + SLA + historique/assignee DB-first avec fallback local)
- `src/pages/admin/components/UsersTab.tsx` (suppression trust/risk dans UI)
- `src/pages/admin/components/AnalyticsTab.tsx` (suppression indicateurs simulés dans Insights)
- `src/pages/admin/components/OverviewTab.tsx` (suppression score santé composite dans l'UI)
- `src/pages/admin/components/HealthIndicators.tsx` (version factuelle, sans scoring)
- `src/pages/admin/components/StatsCards.tsx` (version factuelle, sans priorités décoratives)
- `src/pages/admin/components/AlertsSection.tsx` (centre d'alertes simplifié et neutre)
- `src/pages/admin/AdminLayoutV2.tsx` (navigation et en-tête harmonisés)
- `src/pages/admin/UsersPage.tsx` (titre et description harmonisés)
- `src/pages/admin/ListingsPage.tsx` (titre et description harmonisés)
- `src/pages/admin/CompliancePage.tsx` (titre, sous-titres et CTA harmonisés)
- `src/pages/admin/InsightsPage.tsx` (titre et description harmonisés)
- `src/pages/admin/components/AnalyticsTab.tsx` (intitulés de sections harmonisés)
- `src/pages/admin/ModerationPage.tsx` (libellés file/actions de masse harmonisés)
- `src/pages/admin/components/ListingsTab.tsx` (version épurée et orientée modération utile)
- `src/components/listings/AdminListingCard.tsx` (suppression badges/actions qualité-risque-vedette)
- `src/pages/admin/ListingsPage.tsx` (suppression props/listings metrics non essentielles)
- `Action avancée` retirée de la section annonces (carte + tableau) ; actions directes conservées: voir, suspendre, réactiver
- Refonte structurelle de `ListingsTab`:
  - suppression des cartes KPI volumineuses et des blocs redondants
  - passage a une liste compacte (Annonce, Statut, Date, Actions)
  - panneau de details lateral (infos complementaires uniquement)
  - filtres reduits a recherche + statut + periode
  - actions modération centrées: suspendre, reactiver, supprimer
  - ajout de la sélection multiple + actions en masse (suspendre, réactiver, supprimer) branchées sur `handleListingAction`
- `src/pages/Listings.tsx`
- `src/pages/Favorites.tsx`
- `src/pages/CategoryListings.tsx`
- `src/components/RecentListings.tsx`
- `src/pages/SellerProfile.tsx`
- `src/pages/MyListings.tsx`
- `src/pages/MerchantDashboard.tsx`

Dernière validation:
- Build production relancé avec succès (`npm run -s build`).

## 10) Correctif critique appliqué (cohérence suspension)
- Problème observé: une annonce suspendue depuis l’admin pouvait encore rester accessible via URL directe sur la page détail.
- Correctif implémenté:
  - `src/components/SmartListingDetail.tsx`: garde d’accès public.
  - Règle: non-propriétaire => accès autorisé uniquement si `listing.status === 'active'`.
  - Résultat: une annonce suspendue/indisponible affiche désormais un état "Annonce indisponible" au lieu du détail public.
- Robustesse UI admin renforcée:
  - `src/pages/admin/components/ListingsTab.tsx`: le bouton `Confirmer` du modal n’auto-ferme plus en cas d’échec (prévention fermeture native de `AlertDialogAction`).
  - Ajout de toasts explicites quand `0` action DB réussie (single/bulk), pour éviter tout faux positif visuel.
- Robustesse backend action admin renforcée:
  - `src/hooks/useAdminDashboard.ts` (`handleListingAction`): la mise à jour d’annonce vérifie maintenant qu’au moins une ligne est réellement modifiée (`.update(...).select('id')` + contrôle `updatedRows.length`).
  - Si `0` ligne mise à jour (cas fréquent en RLS sans policy update), l’action retourne en erreur au lieu d’être comptée comme succès.
  - Contrôle additionnel: vérification du `status` renvoyé après update (`active`/`suspended` attendu selon l’action), sinon erreur explicite.
- Alignement modération/listings:
  - `src/pages/admin/components/ListingsTab.tsx`: la suspension depuis la section annonces est alignée sur la logique de Modération (pas de durée imposée côté UI), pour supprimer la divergence de comportement observée entre les deux écrans.
  - `src/pages/admin/ModerationPage.tsx`: actions listing harmonisées avec la section annonces (mêmes libellés/icônes et mêmes raisons envoyées pour `suspend_listing` / `unsuspend`).
  - `src/hooks/useAdminDashboard.ts` (`handleListingAction`): correction d'une régression de validation post-update.
  - La validation ne dépend plus de `update(...).select(...)` (peut être incohérent selon policies RLS) et se fait après `refreshListings` sur l'état central rechargé.

## 11) Refonte Conformité (phase structurelle)
- `Conformité` devient la page opérationnelle unique pour les sanctions:
  - suppression du pattern "page relais" avec bouton vers `/sanctions`
  - intégration d'une vue complète directement dans `src/pages/admin/CompliancePage.tsx` (KPI + filtres + table + panneau détail/actions + modal d'action)
- Synchronisation admin unifiée:
  - ajout d'un provider partagé `src/pages/admin/AdminDashboardContext.tsx`
  - `src/pages/admin/AdminLayoutV2.tsx` encapsule désormais toutes les sous-pages avec `AdminDashboardProvider`
  - pages `Moderation`, `Users`, `Listings`, `Compliance`, `Insights` consomment la même instance via `useSharedAdminDashboard`
- Rétrocompatibilité route:
  - `/sanctions` redirige maintenant vers `/admin/compliance` dans `src/App.tsx`
- Nettoyage:
  - suppression du fichier legacy `src/pages/admin/components/SanctionsManagementPage.tsx` (remplacé définitivement par `src/pages/admin/CompliancePage.tsx`)
- Build validé après refonte (`npm run -s build`).

## 12) Refonte Insights (orientation décision)
- `src/pages/admin/components/AnalyticsTab.tsx` refondu:
  - suppression des éléments composites/décoratifs (score santé, funnel estimé, sections peu actionnables)
  - nouveau focus opérationnel: KPI utiles, tendance hebdo réelle, catégories à risque (taux signalements), top vendeurs signalés
  - remplacement de la métrique `Temps moyen de réponse` par `Visiteurs annonces (7j)` calculé sur la table `listing_views` (comptage des `visitor_id` uniques sur 7 jours)
- `src/pages/admin/InsightsPage.tsx` simplifié pour ne passer que les props réellement exploitées (`dashboardStats`, `weeklyData`, `users`, `listings`, `reports`)
- Build validé après refonte (`npm run -s build`).

## 6) Ce qu'il reste à faire (priorité haute)

### 6.1 Continuer la cohérence cartes annonces
Cible restante principale: finaliser l'harmonisation des écrans admin restants (`src/pages/admin/...`), surtout:
- `src/pages/admin/components/HealthIndicators.tsx`
- `src/pages/admin/components/AlertsSection.tsx`
- `src/pages/admin/components/DashboardHeader.tsx`
- Affiner le flux de décision de `ModerationPage` (bulk actions, historique, statuts).
- Remplacer la persistance locale (`localStorage`) par persistance DB (table audit).
- Créer officiellement la table `admin_moderation_events` côté base et les policies RLS adaptées pour supprimer le fallback local.

Approche recommandée:
- Réutiliser `ListingCard` partout où possible.
- Si workflow propriétaire/admin différent: créer variantes dédiées (comme `OwnerListingCard` et `AdminListingCard`) mais garder la même hiérarchie visuelle.

### 6.2 Polish visuel final
- Vérifier densité/espacements/alignements sur mobile et desktop.
- Uniformiser badges, ombres, bordures sur tous les écrans critiques.
- Vérifier que les CTA ne redeviennent pas trop “marketing”.

### 6.3 QA fonctionnelle rapide après migration
- Vérifier favoris (ajout/retrait) sur chaque page migrée.
- Vérifier liens vers détail annonce.
- Vérifier menus actions propriétaire (pause/reprise/edit/delete) dans `MyListings`.
- Vérifier filtres/search dans `Listings` et `CategoryListings`.
- Vérifier actions admin dans `ListingsTab` (suspendre/reactiver/vedette + modales).
- Vérifier flux de modération dans `ReportsTab` (approve/dismiss/sanction + modales).
- Vérifier actions suspension/réactivation et chat admin dans `UsersTab`.
- Vérifier la navigation complète `/admin/*` et ajuster les libellés/accroches pour la version finale.

## 7) Contraintes/intentions à respecter
- Garder le style sobre/premium validé, ne pas revenir à des gradients intenses.
- Garder l'approche “lisibilité d'abord” pour les cartes.
- Ne pas casser les logiques métier auth/favoris/seller/admin.
- Préférer composants réutilisables à la duplication.

## 8) Commandes utiles
```bash
npm run build
npm run dev
npm run lint
```

## 9) Note importante pour la prochaine IA
La conversation a explicitement demandé une refonte premium et cohérente. Le point central n'est pas juste “joli”, mais:
1. crédibilité produit,
2. cohérence inter-pages,
3. lisibilité et conversion.

La base est posée. Le travail restant est surtout:
- généraliser la même qualité aux derniers écrans non harmonisés,
- faire le polish final sans casser les comportements métier.

## 13) Direction visuelle actuelle (V2 sobre — remplace la V1 « marketplace originale »)

La V1 (fond sable, rouge/jaune/vert, auvent rayé, motif bogolan, slogans)
a été rejetée : trop de couleurs, rendu amateur. Ne pas y revenir.

Direction V2, à respecter pour tout nouvel écran :
- Une seule couleur de marque : vert profond `#0B5D3B` (liens, états actifs,
  bouton principal, Publier). Prix en encre, gras. Rouge uniquement pour
  erreurs et favori actif. Aucun jaune, aucun pastel par catégorie.
- Fonds blanc / gris clair, texte encre, bordures 1px, radius 6-10px,
  ombres quasi nulles, boutons non-pilules.
- Une seule police : IBM Plex Sans (texte, titres, prix).
- Logo : carré vert, F blanc, « Faso » en vert + « Market » en encre
  (`src/components/Logo.tsx`). Aucun slogan.
- Structure de vrai produit : recherche et annonces d'abord. Pas de hero
  bannière, pas de bandeau confiance, pas de CTA en étapes, pas de cartes
  décoratives empilées avant le contenu.
- Textes factuels en français plain. Interdits : slogans, « dans votre
  poche », « en quelques minutes », « rayons du marché », questions
  d'accroche, superlatifs marketing. Compteurs uniquement réels.
- Accueil : titre factuel + recherche quoi/ville + liens texte, catégories
  en cellules bordées (icône monochrome, nom, nombre), « À la une » si
  featured, dernières annonces, villes en liens texte, bande publier simple.
- Header blanc, recherche rectangulaire, catégories en texte (desktop),
  barre de navigation basse mobile blanche (actif vert, Publier vert simple),
  masquée sur auth/admin/formulaires/détail annonce/messagerie ; place
  réservée via la classe `has-bottom-nav` sur `<html>`.
- Tokens dans `src/index.css` / `tailwind.config.ts` : les autres pages
  héritent de la sobriété sans réécriture. Logique métier inchangée.

## 14) V3 experte UI/UX (remplace la direction V2 de la section 13)

La V2 sobre était correcte mais moyenne : recherche en double sur
l'accueil, trop de texte avant les annonces sur mobile, catégories en
grosses boîtes (dont des catégories vides), vert partout, cartes à
hiérarchie faible. La V3 garde la sobriété V2 (une couleur de marque
vert profond `#0B5D3B`, aucun arc-en-ciel, aucun slogan, aucun rendu
IA — interdictions de la V1 toujours valables) et ajoute un vrai
système typographique et de structure.

### Système typographique
- Police unique : **Inter** (Google Fonts, 400/500/600/700,
  `display=swap`, fallback system-ui). Remplace IBM Plex Sans.
- Échelle (tokens Tailwind dans `tailwind.config.ts`, ratio ~1,25,
  aucune taille hors échelle dans les composants) :
  `caption` 12/16, `meta` 13/18, `ui` 14/20, `body` 15/22,
  `card` 15/20 (titre de carte, 500), `price` 17/22 (700),
  `button` 15/20 (600), `nav` 14/20 (500),
  `section` 20/26 (600, tracking -0,02em),
  `page` 24/30 mobile et `page-lg` 28/34 desktop (700, -0,025em).
- Hiérarchie par taille d'abord, graisse ensuite, couleur en soutien.
  Le vert est réservé aux actions principales et états actifs ; les
  liens secondaires sont en encre, soulignés au survol.
- Chiffres tabulaires (classe `.tnum`) : prix, compteurs, résultats.
- Contrastes AA vérifiés : texte secondaire 5,9:1 sur blanc,
  vert 8,1:1. Aucun texte sous 12px. Inputs à 16px sur mobile
  (pas de zoom iOS), 15px desktop. Focus clavier visible (anneau vert).

### Structure
- **Une seule recherche par écran** : le header masque sa recherche sur
  `/` (recherche principale quoi + ville de l'accueil), `/listings` et
  `/category/*` (recherche de la page annonces). Elle reste partout
  ailleurs. La rangée catégories desktop du header est supprimée
  (doublon du rail accueil et des chips annonces).
- Accueil : titre factuel + compteur réel (somme des compteurs
  catégories, jamais le nombre d'annonces récupérées qui est plafonné),
  recherche compacte, chips recherches fréquentes neutres, rail de
  catégories compact (défilant mobile, grille 4 colonnes desktop,
  catégories avec annonces seulement, max 8, compteurs tabulaires),
  « À la une » si featured, « Annonces récentes » sans répéter les
  annonces à la une, bande publier simple. Pas de section villes.
- Carte annonce : photo 4:3, prix d'abord (17/700, « F CFA » en 13px
  gris), titre 15/500 sur 2 lignes à hauteur réservée, méta 13px
  ville · date + état/vendeur, un seul badge (À la une > Nouveau),
  favori 40px. Pas de libellé catégorie au-dessus du prix, pas de
  compteur de vues sur la carte.
- `/listings` : titre + compteur, tri visible près du compteur et
  appliqué immédiatement, chips catégories neutres (actif vert,
  catégories avec annonces seulement), filtres actifs toujours lisibles
  en chips retirables une par une (+ compteur sur le bouton Filtres
  mobile), panneau filtres compact (Ville/État/Prix, la catégorie est
  déjà en chips), un seul bouton vert principal par écran.
- Rythme : grille d'espacement 4/8px, gouttières cartes 12px mobile /
  16-20px desktop, conteneur max 1280px, sections séparées par
  l'espace, en-têtes alignés (titre gauche, lien encre droite).
- Barre basse mobile : libellés 12px, icône + texte, actif vert 600,
  cibles pleine hauteur, règles de masquage inchangées.
- Code mort supprimé : anciens composants landing non importés
  (CTASection, HeroSection, CategoriesGrid, RecentListings,
  HeroAdCarousel, CitiesSection).
- Logique métier inchangée (routes, auth, recherche, favoris,
  Supabase, hooks). Icônes PWA toujours à l'ancien visuel.

## 15) V4 produit complète (remplace la direction V3 de la section 14)

La V3 sobre a été rejetée comme fade et limitée à l'accueil/annonces.
La V4 couvre tous les écrans principaux et ajoute des fonctionnalités
réelles. Interdictions V1 toujours valables (arc-en-ciel, slogans, IA).

### Identité
- Papier chaud, encre vert-noir, vert profond `#0B5D3B` (actions,
  états actifs), `pine` vert très profond (bandeau header, footer,
  panneaux vendeur/publier), ambre discipliné réservé à Publier,
  badge À la une et signaux de valeur (non-lus). Rouge : erreurs et
  favori actif seulement.
- Système typographique Inter V3 conservé. `cn()` déclare l'échelle
  à tailwind-merge (sinon text-button écrase la couleur des boutons).
- Icônes PWA corrigées intégrées (192/512/maskable/apple/favicon/store).

### Écrans
Accueil, annonces, détail (galerie plein écran, carte vendeur réelle,
barre d'action mobile), publier/éditer (étapes, aperçu direct,
brouillon local, aide au prix réelle), messages (recherche, non lus,
réponses rapides), favoris (recherche, tri), mes annonces (stats
réelles, duplication), profil vendeur, mon profil (complétude réelle),
marchand (réponses d'abord, graphiques réels), auth (onglets,
afficher/masquer, force du mot de passe), secondaires et 404 utile,
admin coquille aux tokens. Statistiques inventées retirées partout
(vues fictives propriétaire, présence fictive, blog fictif, compteurs
codés en dur).

### Fonctionnalités (niveau réel)
- Supabase : suggestions de recherche (catégories + titres, debounce,
  clavier), badge non-lus (count léger), aide au prix (médiane des
  annonces actives de la catégorie, si N ≥ 3), favoris reçus comptés.
- Local : recherches récentes, recherches sauvegardées, préférence
  grille/liste, brouillon de publication et duplication
  (clé `fasomarket:publish-draft:v1`).
- Partage Web Share + repli copie, galerie plein écran, bandeau
  hors-ligne (événements navigateur).

### Vérification V4
Build OK sans variables d'environnement ; tsc : 6 erreurs de base
restantes (TwoFactorAuthModal, AdminDashboard). Captures et tests
d'interaction headless avec simulation Supabase au niveau réseau
uniquement dans le navigateur de capture (17/17 assertions).
Limites : pas de notifications push, paiement ou géolocalisation
serveur (backend nouveau requis) ; badge non-lus rafraîchi à la
navigation/focus, pas en temps réel ; blog sans système d'articles.

## 16) V5 pack fonctionnalités sans toucher à la base

Albert a choisi « tout le pack V5 » proposé après la V4 : 19 fonctionnalités,
aucune nouvelle table, aucune migration, aucun nouveau champ. Lecture/écriture
uniquement via les tables et hooks existants ; le reste en
localStorage/IndexedDB/APIs navigateur. Identité V4 inchangée.

### A. Rétention (local + lectures Supabase)
- Alertes recherches sauvegardées : comptage exact `head:true` des annonces
  actives créées depuis la dernière vérification (max 10 recherches),
  bloc accueil, marquage vu à l'ouverture, pas d'alerte au premier passage.
- Baisses de prix favoris : snapshot local à la mise en favori,
  initialisation silencieuse des favoris pré-V5, badge « −X % »,
  référence repartie après « Marquer comme vu » explicite.
- Vendeurs suivis : liste locale, bouton profil vendeur + carte vendeur
  détail, section accueil « Nouveautés de vos vendeurs » (limit 10).
- Récemment consultées : historique local max 20, section accueil effaçable.
- Collections de favoris + notes privées locales (dites jamais envoyées).

### B. Décision et négociation
- Comparateur max 4 (sélection locale persistée), barre flottante
  masquée sur Messages/Publier/auth/admin, tableau données fraîches
  lecture seule, « Prix le plus bas » / « La plus récente » factuels.
- Offre de prix : message structuré texte plain via la messagerie
  existante (« Offre de prix : 70 000 F CFA » + annonce + lien),
  réponses Accepter/Refuser/Contre-proposer côté vendeur uniquement
  sur une offre de l'autre partie sans réponse. Aucun envoi automatique.
- Vigilance prix anormal : prix < 40 % de la médiane catégorie
  (N minimum 5, annonce courante exclue), encadré factuel non accusatoire.
- Rendez-vous d'achat : message structuré + fichier .ics téléchargeable,
  suggestions de lieux publics, validation date future.

### C. Terrain Burkina
- Affiche QR PNG 1080×1350 générée en canvas (paquet `qrcode` importé
  dynamiquement au clic, chunk ~24 Ko / 9,5 Ko gzip), photo CORS avec
  repli fond uni, partage fichier Web Share si disponible.
- Mode éco-données auto/on/off (saveData, 2g/slow-2g), URLs Storage
  transformées `/render/image/` qualité 55 avec repli automatique si
  la transformation échoue, lazy renforcé, indicateur discret.
- Compression photos avant upload : max 1600 px, WebP 0,82 (repli JPEG
  puis original), gain mesuré affiché.
- Brouillon IndexedDB (`fasomarket-drafts`, magasin `draft-photos`) :
  photos locales restaurées avec les textes, ordre exact, suppression à
  publication/abandon, quota géré sans bloquer. Corrige la limite V4.
- Recherche vocale fr-FR (bouton absent si API absente) et lecture
  vocale d'annonce speechSynthesis.

### D. Vendeurs
- Score qualité transparent /100 (photos 25, description 20, titre 15,
  prix 10 + cohérence médiane 5 exclue du total sans données, contact 10,
  ville/catégorie/état 5) en publication en direct et dans Mes annonces,
  règles affichées, aucune promesse de performance.
- Statistiques détaillées (top vues, répartitions, mois) + export CSV
  `;` BOM UTF-8. Favoris marchand inconnus affichés comme tels, pas 0.
- Doublon avant publication : même catégorie + similarité titre Dice
  (≥0,90, ou ≥0,80 + prix ±20 %, ou ≥0,65 + description ≥0,70 + prix
  ±10 %), avertissement avec liens, « Publier quand même » toujours
  possible, duplication volontaire V4 signalée comme telle.

### E. Application installée
- Raccourcis manifest Publier/Messages/Favoris, badge icône Badging API
  synchronisé sur le compteur non-lus du Header (zéro requête en plus).
- Invitation à installer : 2e visite + 8 s ou 45 s, refus mémorisé
  14 jours, instructions iOS Safari sobres, masquée sur les écrans
  à barre d'action propre.

### Vérification V5
Build OK sans variables d'environnement ; tsc : 6 erreurs de base
connues (TwoFactorAuthModal, AdminDashboard), aucune nouvelle.
Tests d'interaction headless avec Supabase simulé au niveau réseau
uniquement dans le navigateur de capture (`v5-tests/`, hors zip) :
voir rapport de livraison pour le score exact. Captures
`apercu-v5-*.png` regardées, 0 débordement horizontal mobile,
police min 12 px. Limites : voix/badge/install selon navigateur,
transformation images Storage à confirmer sur le plan Supabase réel,
alertes vérifiées à l'ouverture (pas de push), affiche QR dépendante
du CORS des photos hébergées (repli propre).
