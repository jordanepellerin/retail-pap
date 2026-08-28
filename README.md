# André Laurent — Boutique de démonstration + widget conseiller de style

Démonstration interne d'un **widget conversationnel de prêt-à-porter masculin** :
il qualifie la demande d'un visiteur, lui compose une tenue cohérente, puis la
lui fait **essayer sur sa propre photo**.

La boutique qui l'accueille (`ANDRÉ LAURENT`) est une **marque fictive**. Sa
mise en page — page catégorie, typographie serif, palette noir/blanc/gris,
angles droits — reproduit celle d'un site de prêt-à-porter haut de gamme type
[johnhenric.com](https://johnhenric.com), pour que le widget soit testé dans un
contexte réaliste.

Le widget embarque un **pipeline hybride code + IA** (Google Gemini) : sans clé
API, il fonctionne en mode démo de bout en bout (intention, questions,
reformulation, classement en pur code ; planche produit au lieu de l'essayage).

## Stack

- React 18 + TypeScript (mode strict, aucun `any`)
- Vite 5 + fonctions serverless Vercel (`api/`)
- Tailwind CSS 3 (+ variables CSS d'identité)
- React Router v6 (boutique + `/admin`)
- État du widget : `useReducer` (machine d'état) + `useState`
- IA : Google Gemini via `@google/genai` — lecture de la demande et
  reformulation, puis essayage (« Nano Banana Pro »). Aucun identifiant de
  modèle n'est figé : voir _Choix du modèle_ ci-dessous.

## Démarrer en local

```bash
npm install
npm run dev        # http://localhost:5173 — sans IA (pas de fonctions api/)
```

Pour tester le pipeline IA complet (front + fonctions serverless) :

```bash
cp .env.example .env.local   # puis renseigner GOOGLE_API_KEY
npx vercel link              # une fois
npx vercel dev               # http://localhost:3000
```

## Scripts

| Script              | Rôle                                              |
| ------------------- | ------------------------------------------------- |
| `npm run dev`       | Serveur de développement Vite                     |
| `npm run build`     | Build de production dans `dist/`                  |
| `npm run preview`   | Prévisualise le build de production               |
| `npm run typecheck` | Vérifie les types (`tsc --noEmit`, `src` + `api`) |
| `npm run photos`    | Génère les **vraies photos** produit (Gemini, clé requise) |
| `npm run looks`     | Génère les photos de **look complet** portées par le mannequin |
| `npm run visuels`   | Régénère les **placeholders SVG** de `public/produits/` |

## Le widget — parcours

Machine d'état `Step`, huit étapes — **une seule saisie avant les résultats** :

```
request → matching → selection → photo → outfit → render → lead → done
             ↑ transitoire     ↑ deux temps internes
   ↖───────────────────────────┘  « Modifier ma demande » relance un cycle
```

1. **`request` — la demande.** Seule étape de saisie, et écran d'ouverture du
   widget. Champ libre (« un costume en lin pour un mariage en juin ») + six
   amorces cliquables. Chaque amorce est rédigée pour être lue par le détecteur
   d'intention, et **remplit le champ au lieu de valider** : le visiteur part
   d'une phrase déjà écrite, la retouche, ou en essaie une autre — un nouveau
   clic remplace intégralement le contenu. Rien n'avance sans un geste explicite.

2. **`matching` — le pipeline.** Intention code → analyse IA *seulement si elle
   apporte quelque chose* (`besoinAnalyseIA`) → classement du catalogue
   (`src/lib/matching.ts`, 0 appel réseau) → reformulation IA.

3. **`selection` — les pièces, en deux temps.** La reformulation ouvre l'écran
   (repli 100 % code `src/lib/brief.ts` si l'IA est indisponible), suivie des
   critères retenus en puces : le visiteur vérifie qu'on l'a compris sans qu'un
   clic de plus le sépare de sa sélection. *Temps A* : uniquement les familles
   demandées, en carrousels, avec des badges « pourquoi » issus du scoring
   (« Lin, comme souhaité », « Pour un mariage (invité) »). *Temps B* :
   « Complétez la tenue » propose les familles complémentaires, réordonnées par
   les accords des pièces déjà retenues. **En bas d'écran, « Modifier ma
   demande »** ramène à `request` avec le texte conservé — changer la demande
   invalide analyse, classement et reformulation, donc relancer produit un cycle
   neuf, jamais un affichage périmé.

4. **`photo` — l'essayage.** Photo de soi (réduite ≤ 1280 px et ré-encodée en
   JPEG côté client), ou silhouette d'exemple, ou aucune photo.

5. **`outfit` — le récapitulatif.** La tenue pièce par pièce, le total, les
   avertissements doux, et ce que le rendu va remplacer sur la photo. Le bouton
   « Voir le résultat » est actif dès **une** pièce retenue, et une
   **confirmation explicite** précède la génération.

6. **`render` — le résultat.** Essayage généré, ou planche « flat lay » de la
   tenue (sans photo, ou en secours). Téléchargement et partage natif mobile.

### Garde-fous de composition — `src/lib/tenue.ts`

Chaque article revendique un ou plusieurs **emplacements** (`Slot`) :

| Famille               | Emplacements occupés               |
| --------------------- | ---------------------------------- |
| `costume`             | `torse-exterieur` **+** `jambes`   |
| `veste`               | `torse-exterieur`                  |
| `pantalon`            | `jambes`                           |
| `chemise`, `maille`   | `torse-interieur`                  |
| `chaussures`          | `pieds`                            |
| accessoires           | `cou`, `taille`, `poche`, `poignet` |

Deux articles qui se disputent un emplacement ne peuvent pas être portés
ensemble — mais **des emplacements différents se cumulent** : cravate, pochette
et ceinture tiennent ensemble, et rien ne limite le nombre d'accessoires
retenus. « Accessoires » reste d'ailleurs proposable dans « Ajouter une
famille » tant qu'un de ses emplacements est libre, là où une famille à
emplacement unique (chemises, chaussures…) se referme dès qu'une pièce est
retenue.

Deux régimes en cas de conflit, que la famille de l'article départage :

- **Remplacement** (le cas courant) — deux pantalons, deux paires de
  chaussures, cravate + nœud papillon : la nouvelle pièce prend la place de
  l'ancienne, avec la notice « … a été remplacé — on ne porte qu'une pièce par
  emplacement. » Le dernier geste du visiteur gagne.
- **Refus** — le costume complet face à une veste ou un pantalon séparés, dans
  les deux sens. L'ajout n'a pas lieu, la tenue ne bouge pas, et une alerte dit
  quoi retirer : « « Costume deux-pièces en laine » est déjà sélectionné : ce
  costume complet comprend sa veste et son pantalon. Retirez-le pour choisir une
  veste séparée. » Un costume n'est pas une pièce de plus dans un emplacement,
  c'est une autre façon de s'habiller : évincer silencieusement la veste et le
  pantalon déjà retenus ferait disparaître deux choix d'un seul clic. Les pièces concernées sont
  atténuées dans le carrousel, jamais désactivées — c'est le clic qui déclenche
  l'explication. Le plafond de `TENUE_MAX` pièces se refuse de la même façon.

Les **dépendances** (pochette sans veste, cravate sans chemise, ceinture sans
pantalon) donnent un avertissement au récapitulatif, jamais un blocage.

### Le rendu — remplacement de vêtements

`POST /api/render` envoie au modèle la photo du visiteur **puis** un visuel par
pièce. Le prompt est formulé comme une **édition** : le squelette verrouillé
dans `api/render.ts` associe chaque pièce à la partie du corps qu'elle remplace,
énumère explicitement ce qui ne doit **pas** être touché (les emplacements sans
pièce fournie), et interdit toute modification du visage, de la carnation, de la
morphologie, de la pose et du décor. Les consignes de réalisme textile (tombé,
matière, plis, lumière, ombres, ordre de superposition) restent éditables depuis
`/admin`.

**L'attente est chiffrée, pas mesurée.** `/api/render` répond une image, jamais
un avancement : `src/components/ProgressionEssayage.tsx` affiche donc une courbe
d'attente — `99 × (1 − e^(−t/9 s))` — sous forme d'anneau et de pourcentage —
montée rapide puis ralentissement, jamais de recul, **plafond à 99 %**. Le
100 % appartient au résultat, qui remplace le bloc quand il arrive : un compteur
qui atteint 100 % et fait patienter ment. Le même composant sert au widget
(`StepRender`) et à la fiche produit (`ModaleEssayage`).

Garde-fous de coût : caches par hash (1 analyse par demande, 1 essayage par
photo × composition), déduplication des requêtes en vol, plafonds de longueur,
throttle par IP, body ≤ 3,5 Mo. Coût typique : 2 appels texte courts + 1 image
par session complète, 0 appel si le visiteur s'arrête avant le rendu.

### Choix du modèle

Un nom de modèle n'est pas une constante fiable : une preview passe GA, un
modèle est renommé, une ouverture dépend du palier de facturation. Figer un
identifiant, c'est accepter que tous les appels échouent le jour où il change.

`api/_lib/gemini.ts` tient donc une **liste de préférence** par usage, du plus
capable au plus sûr, et ne parie sur rien :

1. **Découverte** — un appel `models.list` par instance (démarrage à froid),
   mémorisé y compris en cas d'échec, timeout 5 s : on demande à l'API ce que la
   clé ouvre réellement.
2. **Cascade** — `avecMeilleurModele()` exécute l'appel sur le premier modèle
   retenu et passe au suivant sur 404/403/429/503, quota ou surcharge. Une
   erreur qui ne vient pas du modèle (prompt ou schéma invalide) remonte
   immédiatement : elle se reproduirait à l'identique partout.

Avec une clé gratuite, la cascade descend d'elle-même vers les modèles GA. Les
variables `ANALYZE_MODEL` et `RENDER_MODEL` acceptent une liste séparée par des
virgules, placée en tête des défauts — de quoi épingler un modèle sans toucher
au code. Au premier appel, les logs affichent
`Gemini : N modèles ouverts sur la clé — analyse … ; essayage …`, puis le modèle
réellement utilisé pour chaque génération.

## Visuels produits

Deux niveaux, et une bascule automatique entre les deux.

`visuelArticle()` (`src/data/catalogue.ts`) sert `public/produits/<slug>.jpg` et
retombe sur `<slug>.svg` par `onError` tant que la photo n'existe pas. Le jour
où les photos sont déposées, **la vitrine, le carrousel du widget, l'en-tête de
catégorie et la planche de rendu basculent dessus sans une ligne de code à
changer** — le catalogue ne référence qu'un seul chemin.

```bash
npm run visuels                          # placeholders SVG (aucune dépendance)
GOOGLE_API_KEY=... npm run photos        # vraies photos, ce qui manque
GOOGLE_API_KEY=... npm run photos -- --force   # tout régénérer
GOOGLE_API_KEY=... npm run photos -- c1 v2     # seulement ces articles
```

Le prompt de chaque photo est **dérivé des métadonnées de l'article** — famille,
matière, couleur, coupe, `descriptionRendu`. L'image et sa fiche ne peuvent donc
pas diverger : c'est la fiche qui décrit l'image. Le script applique la même
cascade de modèles que le serveur et reprend les manquantes à chaque relance.

### Le troisième niveau : la photo de look

Sur la photo produit, **chaque pièce est seule** — c'est ce qu'attendent la
vignette du tiroir « Acheter le look », la planche et la référence de fidélité
envoyée au rendu. Mais c'est aussi ce qui faisait mentir la fiche produit : le
mannequin portait le costume et une chemise quelconque, pendant que le tiroir
ouvert à côté détaillait chemise, cravate, ceinture et souliers.

`npm run looks` écrit donc un SECOND fichier par pièce portée,
`<slug>-look.jpg` : le même mannequin, portant cette fois **la tenue complète**,
celle que `composerLook()` compose à partir des `accords` du catalogue. La fiche
produit sert ce visuel en grand (`visuelsLook()`), et retombe toute seule sur la
photo de pièce quand il n'existe pas.

```bash
npm run looks -- --simuler               # les tenues qui seront photographiées
npm run looks -- --simuler c1            # …et le prompt exact envoyé pour c1
GOOGLE_API_KEY=... npm run looks         # ce qui manque
GOOGLE_API_KEY=... npm run looks -- --force    # tout régénérer
```

Les photos de pièce servent de **références** au modèle : chaque article garde
donc la couleur et la matière qu'il a sur sa propre fiche. Il faut les avoir
générées d'abord (`npm run photos`), et relancer `npm run looks -- --force`
après les avoir refaites.

Seules les familles **portées** (costume, veste, pantalon, chemise, maille) ont
une photo de look : chaussures et accessoires sont photographiés à plat, leur
fiche ne montre aucun mannequin et ne contredit donc rien.

> Tant que les photos ne sont pas générées, la fidélité de l'essayage IA reste
> limitée : le modèle image reproduit ce qu'il voit sur la référence produit, et
> un aplat vectoriel ne porte ni matière ni tombé.

## La vitrine

`src/App.tsx` compose la page de démonstration : en-tête éditorial Costumes
(`CategoryHero`), grille filtrable de la catégorie (`ProductGrid`), puis les
familles Vestes & blazers, Pantalons et Chemises (`SectionCategorie`). Le widget
propose des tenues complètes ; la boutique montre les mêmes familles.

Chaque carte porte les métadonnées d'une fiche réelle : couleur et nom, matière
et coupe (« Laine Super 110s Tailored Fit »), prix barré/remisé, badge Réduction
ou Nouveauté, et le nuancier des coloris **réellement au catalogue** sous ce nom
(`declinaisons()` — aucun coloris inventé).

## Administration des prompts — `/admin`

Page interne (mot de passe `ADMIN_PASSWORD`) pour **éditer les prompts IA sans
redéployer** : lecture de la demande, reformulation, et consignes de réalisme de
l'essayage. Stockage : Vercel Edge Config (lecture sub-ms à chaque appel,
écriture via l'API REST Vercel).

Variables associées (serveur uniquement) : `EDGE_CONFIG` (auto-injectée en
connectant le store), `EDGE_CONFIG_ID`, `VERCEL_API_TOKEN`, `VERCEL_TEAM_ID`,
`ADMIN_PASSWORD`. Garde-fous : les schémas JSON de sortie, le filtrage sur le
vocabulaire du catalogue et les règles de préservation de la personne restent
verrouillés dans le code ; store vide ou injoignable → prompts par défaut.

## Déploiement Vercel

1. Importer le dépôt sur Vercel — le preset **Vite** est détecté automatiquement
   (build : `npm run build`, output : `dist`) ; les fonctions `api/*.ts` sont
   déployées d'office.
2. Déclarer `GOOGLE_API_KEY` dans _Settings → Environment Variables_.
3. `vercel.json` : rewrite SPA qui épargne `/api/*`, `maxDuration` 60 s.

## Points techniques notables

- **Dégradation gracieuse** : clé absente, réseau coupé ou erreur modèle → le
  widget garde un parcours complet (intention code, brief code, classement code,
  planche produit).
- **Budget sans impasse** : si le plafond annoncé exclut toute une famille, les
  pièces sont quand même montrées avec le badge « Au-dessus de votre budget »
  plutôt qu'un écran vide.
- **Anti-course** : une réponse de rendu arrivée après un changement de tenue ou
  de photo est ignorée par le réducteur (clé de composition).
- **Accessibilité** : `role="dialog"`, `aria-label`, `aria-pressed` sur les
  puces et les tuiles, focus à l'ouverture, fermeture au clavier (Échap),
  respect de `prefers-reduced-motion`.

## Structure

```
api/
├── analyze.ts             # lecture de la demande → intention (JSON structuré)
├── brief.ts               # reformulation + conseil (JSON structuré)
├── render.ts              # essayage virtuel (Nano Banana Pro, N images)
└── _lib/                  # client Gemini, store de prompts, garde-fous
src/
├── components/
│   ├── Nav, CategoryHero, ProductGrid, Services, Footer, Logo, icons
│   ├── look/              # PanneauLook (« Acheter le look »), ModaleEssayage
│   └── widget/
│       ├── Widget, WidgetLauncher, WidgetPanel, state, ui
│       └── steps/  (StepRequest … StepDone)
├── data/
│   └── catalogue.ts       # 37 articles mockés (matières, occasions, accords)
├── lib/                   # intent, matching, tenue, brief, look, planche, image,
│                          # partage, aiClient
├── pages/                 # FicheProduit (/produit/:id), AdminPrompts (/admin)
├── types/                 # index.ts (domaine), ai.ts (contrats), admin.ts
├── App.tsx, main.tsx, index.css
scripts/
├── generer-visuels.mjs    # placeholders public/produits/*.svg
├── generer-photos.mjs     # photos de pièce  public/produits/*.jpg
├── generer-looks.mjs      # photos de look   public/produits/*-look.jpg
└── lib/commun.mjs         # clé, lecture du catalogue, cascade de modèles
```

> Le catalogue est mocké en local et le formulaire de contact final est simulé
> (aucun envoi réel).
