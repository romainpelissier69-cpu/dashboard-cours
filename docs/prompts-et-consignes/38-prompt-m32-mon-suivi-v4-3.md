Mission M32 V4.3

# 38 — Prompt de la mission P2-M32 (V4.3, mon suivi)

> Prompt **prêt à lancer** une fois M31 dans `main`. Nouvelle session Claude Code, puis : `Mission M32 V4.3 : fais la mission 32 du dépôt`.
> Quatrième des cinq missions de la V4. Elle ajoute les suivis au long cours : santé, entraînement, argent, et range l'ancien « Cycle et suivi ».

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M32 V4.3 » et continue sans attendre.

Vérifie ensuite les préalables :
- M31 est dans `main` : `SCHEMA_VERSION` 17, catégorie `tache`. Sinon, dis-le en une phrase et arrête-toi.
- `AppData` n'a pas de collection `healthLogs`. Sinon la mission est faite : dis-le et arrête-toi.

---

# RÉGLAGE DE LA SESSION
- **Modèle** : Sonnet 5.6. **Effort** : élevé. Le terrain est préparé par M30 (mêmes recettes de données, mêmes feuilles de saisie). Si la fusion ou la migration te résiste, dis-le : Romain relancera cette étape en Opus 5.6.
- **Où** : PC ou cloud.
- **Taille** : grosse mission, au moins 1 h 30.
- **Autonomie** : plan en une ligne puis enchaîne. Une question courte seulement si tu es bloqué.
- **Mise en ligne en deux temps** : aperçu essayé, puis merge **et** connecteur redéployé dans la foulée.
- Romain n'est pas développeur et dicte à la voix : mots simples.

# À LIRE, dans cet ordre
1. `CLAUDE.md`, `docs/conception-resume.md`.
2. **[`34-v4-reference.md`](34-v4-reference.md) en entier**, surtout §7, §9, §13.
3. `docs/conception.md` : §5.1, §5.5, §6.6, §9.3, §9.7.
4. Code : `src/features/habits/*`, `src/features/today/*`, tout `src/features/tracking`, `src/lib/schemas.ts`, `src/store/*`, `src/features/importer/importFormat.ts`, `src/features/account/merge.ts` et `conflictView.ts`, `src/features/connector/connectorData.ts`, `src/ui/AnimatedBars.tsx`, `AnimatedRing.tsx`, `ProgressBar.tsx`, `src/ui/tokens.ts` et son test, `src/app/navigation.ts`.

# OBJECTIF
Trois onglets pour voir comment ça va dans la durée, presque sans rien saisir : **Santé** (poids, taille, pas, sommeil, écran, ressenti, médicaments), **Sport** (le calendrier en couleurs et la charge de chaque semaine) et **Argent** (cinq secondes le week-end, une courbe, une limite par mois).

**Règle de ton** : l'app **montre** ce que Romain a saisi. Elle ne juge pas, ne conseille pas, ne diagnostique pas, ne compare à aucune norme. Pas d'IMC, pas de poids « idéal », pas de fenêtre « attention », pas de conseil d'argent. Des observations factuelles seulement (« 3 séances de plus que la semaine dernière »).

---

# 1. LES DONNÉES (`SCHEMA_VERSION` 18)

Collections vides au départ, toutes **privées** (`TRACKING_KEYS`) :

### 1.1 `healthLogs`
`{ id: 'sante-<date>', date, weightKg?, heightCm?, steps?, stepsSource?: 'main' | 'raccourci' }`, au moins une mesure.
- `weightKg` : 20 à 300, un chiffre après la virgule. `heightCm` : 80 à 250, entier. `steps` : 0 à 100 000, entier.
- `stepsSource` prépare M33 (raccourci iPhone). Fusion : une valeur saisie à la main gagne sur une valeur du raccourci ; deux valeurs du raccourci → **la plus grande** (le compteur ne fait que monter) ; sinon conflit normal. `stepsSource` suit `steps` (`PAIRED_FIELDS`).

### 1.2 `medications` et `medicationLogs`
- `medications` : `{ id, name: 1 à 60, dose?: ≤ 40, moments: ('matin' | 'midi' | 'soir' | 'coucher')[] (1 à 4), weekdays?, from, until? }`. Modifier les moments d'un médicament déjà suivi crée une nouvelle version (`until` et nouveau `from`), comme les objectifs de M30.
- `medicationLogs` : `{ id: 'medicaments-<date>', date, taken: texte[] }`, chaque entrée `"<medicationId>:<moment>"`. `taken` dans `SET_FIELDS`, union par jour. Ids inconnus retirés par `repairReferences` ; supprimer un médicament supprime ses prises.
- La dose est **recopiée telle quelle** : jamais interprétée, jamais calculée.

### 1.3 `trainingPlans`
`{ id, kind: 'gym' | 'salle' | 'autre', label?, days: 1 à 7[], required: boolean, from, until? }` : « une séance de ce type, un de ces jours ».
- Exemples **inventés** : gym le jeudi, obligatoire ; salle le mardi, facultative ; salle le week-end (`days: [6, 7]`), obligatoire = **une** séance sur les deux jours.
- Les vrais jours de Romain se règlent dans l'app. **Ne les écris nulle part dans le dépôt**, ni dans les tests, ni dans les captures.

### 1.4 `moneyEntries`
`{ id, kind: 'depart' | 'semaine' | 'mois', date, spentCents, receivedCents, note?: ≤ 120 }`.
- Montants en **centimes, entiers** ≥ 0, 10 000 000 au plus. Jamais de nombre à virgule stocké. `depart` : `receivedCents` est la somme de départ, `spentCents` 0 ; un seul départ.
- Ids : `argent-depart`, `argent-<lundi de la semaine>`, `argent-mois-<YYYY-MM>`. Deux saisies de la même semaine sur deux appareils : conflit normal, avec les montants bien écrits.
- Une semaine et un mois qui se recouvrent : refusé dans la feuille (« Ce mois est déjà saisi en entier »).

### 1.5 Limite du mois
Collection `moneyLimits` : `{ id: 'limite-<YYYY-MM>', month: 'YYYY-MM', limitCents }` = valable **à partir** de ce mois, jusqu'à la suivante. Changer la limite ne change pas les mois passés. `limitCents` 0 = pas de limite.

### 1.6 Tout le reste
Migration 18 sans transformation ; import, export, conflits (montants en « 12,50 € », dates en clair), exemple `docs/examples/14-mon-suivi.json` aux valeurs inventées ; connecteur fermé en lecture et en écriture ; test « rien ne sort » étendu à ces six collections, au contexte copié, aux rapports et à la recherche.

---

# 2. UN GRAPHIQUE EN COURBE (`src/ui/LineChart.tsx`)
Aucune bibliothèque. Un composant SVG réutilisable :
- Séries `{ date, value | null, estimated? }`, une ou deux courbes. Trait de 2 px, bouts ronds, points de 5 px (cachés au-delà de 40 points), dégradé de fond très léger pour une courbe seule (rien dans les palettes unies).
- **Un trou reste un trou** : pas de trait à travers plus de 3 jours manquants pour une mesure quotidienne ; pour le poids, un trait en pointillés relie deux mesures éloignées.
- Points estimés : creux. Axe vertical : 3 ou 4 repères ronds, texte `text-caption`, **jamais zéro forcé** pour le poids (bornes = min et max avec 10 % de marge et 2 kg au moins d'écart) ; zéro forcé pour les pas et l'argent quand tout est positif.
- Survol, appui ou flèches du clavier : un repère vertical et une bulle « jeudi 14 janvier : 8 240 pas ». Au doigt, glisser lit la courbe sans faire défiler la page de côté ; le défilement vertical reste possible.
- Entrée : la courbe se dessine de gauche à droite en 0,7 s (`clip-path`). Mouvement réduit : affichée.
- Lecteur d'écran : un résumé (« Poids, 12 mesures, de… à… ») et un tableau de valeurs caché.
- Une valeur : un seul point et la valeur écrite. Aucune : état vide de la carte.
- Tests purs : échelle, repères, trous, une valeur, valeurs égales, 400 points.

---

# 3. L'ONGLET SPORT (`/sport`)

## 3.1 Le calendrier d'entraînement
Un mois à la fois, grille de sept colonnes, lundi en tête, flèches et « Ce mois-ci ». Fonction pure `trainingDay(date, data, today)` :

| État | Case | Signe | Quand |
|---|---|---|---|
| `fait` | vert (`success`) | ✓ | au moins un entraînement, et pas l'état suivant |
| `gym` | vert-bleu (nouveau token `training-gym`, + `-soft`) | ✓✓ | la gym prévue ce jour-là est faite (choix V4-9) |
| `rate` | rouge (`danger`) | ✕ | séance **obligatoire** prévue, pas faite, jour passé |
| `prevu` | contour | rond vide | séance prévue aujourd'hui ou plus tard |
| `libre` | blanc / fond de carte | rien | pas un jour d'entraînement, ou séance facultative non faite (choix V4-1) |

- Une séance « un jour parmi plusieurs » (week-end) : faite n'importe lequel de ces jours, l'autre est `libre` ; pas faite, seul le **dernier** des jours devient `rate`.
- Un entraînement un jour non prévu : `fait`, avec un petit point « en plus ».
- **Vacances, jour sans cours, jour « pas aujourd'hui »** : une séance prévue non faite un jour où l'habitude Entraînement est en `skipped` est `libre`. Les vacances ne changent rien d'elles-mêmes (Romain peut s'entraîner).
- Avant la date `from` du plan : tout est `libre` ou `fait`, jamais rouge.
- **Dessin** :
```
┌ Mes entraînements ─────────────  ‹  janvier 2027  ›  Ce mois-ci ┐
│  lun   mar   mer   jeu   ven   sam   dim                        │
│ ┌1──┐ ┌2──┐ ┌3──┐ ┌4──┐ ┌5──┐ ┌6──┐ ┌7──┐                       │
│ │   │ │ ✓ │ │   │ │✓✓ │ │   │ │   │ │ ✕ │                       │
│ └───┘ └───┘ └───┘ └───┘ └───┘ └───┘ └───┘                       │
│ ✓ Entraînement   ✓✓ Gym faite   ✕ Prévu, pas fait   ○ Prévu     │
│ 11 séances · 17 h 30                                            │
└─────────────────────────────────────────────────────────────────┘
```
- Légende sous la grille, avec couleur **et** signe **et** mot ; elle passe sur deux lignes au téléphone, jamais coupée. Cases carrées de 44 px au moins (36 px à 320 px de large), 64 px au plus sur ordinateur, espace de 6 px, rayon 12 px. Numéro du jour en haut à gauche en `text-caption`, signe au centre (18 px, trait de 2,5 px).
- Fond `-soft` et signe en couleur pleine : une grille de carrés vifs fatiguerait. Aujourd'hui : filet `primary` de 2 px à l'intérieur, sans changer la taille. Jours des mois voisins : cases vides, sans numéro.
- Arrivée : cascade par rangée, 0,03 s par case, 0,5 s en tout. Changer de mois : fondu de 0,2 s, la hauteur reste celle de six rangées pour que rien ne saute dessous.
- Deux entraînements le même jour : un seul signe et un petit « 2 » en bas à droite.
- Nom accessible d'une case : « jeudi 14 janvier, gym faite, 2 h, dur ». Flèches du clavier pour passer d'un jour à l'autre.
- Appui sur une case : la feuille Entraînement de M30 pour ce jour, et pour un `rate` : « C'était fait », « Pas ce jour-là » (→ `skipped`).
- Le rouge « raté » n'existe **que** dans ce calendrier : ni sur Aujourd'hui, ni dans les habitudes, ni dans l'agenda (test).
- Résumé du mois : « 11 séances, 17 h 30 ».

## 3.2 La charge par semaine
- `sessionLoad = durationMin × intensity`. Une barre par semaine (lundi), 12 semaines, `AnimatedBars` ; la semaine en cours est marquée « en cours ».
- Une séance sans durée ou sans intensité compte dans le nombre de séances mais **pas** dans la charge, et la carte le dit : « 2 séances sans durée ou intensité, non comptées », avec un appui pour les compléter.
- Sous la barre choisie : séances, temps total, intensité moyenne, et une ligne factuelle (« + 20 % par rapport à la moyenne des 4 semaines d'avant »). Moins de 3 semaines : pas de comparaison. Pas de mot « surcharge », pas de conseil de repos.
- Barres : `primary` pour les semaines finies, `primary` à 50 % avec un contour en tirets pour la semaine en cours. Hauteur de la zone 140 px, étiquette sous une barre sur deux au téléphone (« 11 janv. »). Une semaine sans séance garde un trait de 2 px : on voit qu'elle existe.
- Explication derrière un petit « ? » : « Charge = minutes × intensité de 1 à 5. »

## 3.3 Mes séances
Réglage des jours : « Quelles séances sont prévues ? », une ligne par séance (type, jours, obligatoire ou facultative). Au départ, l'app **propose** les créneaux `sport` de l'emploi du temps, à confirmer un par un. Modifier ne change pas le passé (`until` et `from`).
Puis la liste des séances de M30.

# 4. L'ONGLET SANTÉ (`/sante`)
Une page de cartes, 2 colonnes à partir de 1024 px. Ordre : saisie rapide, poids et taille, pas, sommeil, écran, ressenti, médicaments, charge en petit. Au téléphone, une colonne, et une bande de raccourcis collée en haut (« Poids », « Pas », « Sommeil »…) qui fait défiler jusqu'à la carte.

**Règles communes des cartes** : titre et icône à gauche, choix de période à droite (`PeriodToggle` existant, 36 px, 44 px au doigt) ; la grande valeur ; le graphique, 160 px de haut (200 px sur ordinateur) ; une ligne d'explication. La période choisie est gardée par carte pendant la session. Une carte vide garde sa hauteur : une phrase et un bouton, pas de graphique gris. Icônes : Poids `Scale`, Taille `Ruler`, Pas `Footprints`, Sommeil `Moon`, Écran `Smartphone`, Ressenti `Smile`, Médicaments `Pill`, Charge `Activity`.

1. **Saisie rapide** : « Poids » et « Pas » du jour. Poids : la dernière valeur préremplie avec `− 0,1`, `+ 0,1`, `− 1`, `+ 1`. Pas : champ numérique, virgule et espaces acceptés. Rien d'obligatoire, aucune pastille dans la barre du jour (Romain ne les saisit pas chaque jour).
2. **Poids** : courbe sur 3 mois, 1 an ou tout ; dernière valeur et date ; écart avec la première valeur de la période, écrit sans couleur ni flèche de jugement. **Taille** : une ligne, dernière valeur, « Modifier » ; courbe seulement s'il y a au moins trois mesures.
3. **Pas** : **trois vues, Jour, Semaine, Mois**. Jour : 14 derniers jours en barres. Semaine : 12 semaines, moyenne par jour. Mois : 12 mois, moyenne par jour. La moyenne ne divise que par les jours saisis, et l'écrit (« moyenne sur 5 jours »). Pas d'objectif imposé.
4. **Sommeil** et **Écran** : les panneaux de `/suivi`, repris tels quels avec les estimations marquées.
5. **Comment je me sens** : deux courbes, Physique et Mental, sur 30 ou 90 jours, échelle 1 à 5 avec les cinq mots. Trait plein et trait pointillé en plus des couleurs. Un appui sur un point permet de corriger.
6. **Médicaments** : ceux du jour, une pastille par prise (« Matin »), un appui = pris. Semaine en cours en petite grille. Ajouter, modifier, arrêter. S'il y en a, la barre du jour propose « Médicaments du soir » au bon moment (matin 5 h à 11 h, midi 11 h à 15 h, soir 17 h à 22 h, coucher dès 21 h) ; un oubli reste une case vide, sans rouge ni message. Une phrase au premier ajout : « Cette liste t'aide à te souvenir. Pour toute question, demande à ton médecin ou à ton pharmacien. »
7. **Charge** : les 6 dernières semaines en petit, lien vers Sport.

# 5. L'ONGLET ARGENT (`/argent`)

## 5.1 Première fois
« Combien as-tu aujourd'hui ? », un champ, « Commencer ». Modifiable plus tard (« Corriger mon solde » : crée un ajustement dans la semaine en cours, écrit « Correction », au lieu de réécrire le passé).

## 5.2 La saisie du week-end
- Feuille « Ta semaine » : la semaine concernée écrite en clair (« du 11 au 17 janvier »), **Dépensé**, **Reçu**, une note facultative. Clavier décimal (`inputMode="decimal"`), « 12,5 », « 12.50 » et « 12 » compris ; un montant illisible est refusé avec un exemple. Les deux champs vides : bouton « Rien cette semaine » (enregistre 0 et 0).
- Proposée dans la barre du jour du **samedi 10 h au dimanche soir**, puis le lundi si elle manque. Ensuite, elle attend dans l'onglet, sans insister. Plusieurs semaines manquantes : une ligne par semaine, chacune facultative ; **jamais d'estimation**.
- Choix « Je préfère une fois par mois » : la saisie passe au dernier week-end du mois.
- Calcul en direct sous les champs : « Il te restera 84,50 € ».

## 5.3 L'écran
```
┌ Argent ───────────────────────────────────── [œil] [Ma semaine] ┐
│ 184,50 €                       ┌ Ce mois-ci ───────────────────┐ │
│ disponible, au 17 janvier      │ 62 € sur 100 €                │ │
│                                │ ▓▓▓▓▓▓▓▓▓▓▓▓░░░░░░░░  reste 38 €│ │
│                                │ encore 14 jours               │ │
├────────────────────────────────┴───────────────────────────────┤ │
│ Évolution   3 mois · 6 mois · 1 an        (courbe)              │
├──────────────────────────────┬─────────────────────────────────┤
│ Mois par mois                │ Historique                      │
└──────────────────────────────┴─────────────────────────────────┘
```
1. **En haut** : l'argent disponible, en grand (`text-display`), et la date de la dernière saisie. Le nombre monte une fois à l'arrivée (`AnimatedNumber`), sans repasser par zéro après une correction.
2. **Ce mois-ci** : barre dépensé sur limite, « 62 € sur 100 € », « il reste 38 € », jours restants. À partir de 80 %, `warning` et « Bientôt la limite » ; au-delà de 100 %, `danger` et « 12 € au-dessus de ta limite ». Sans limite : « Fixer une limite ». C'est une information, pas un reproche : pas d'animation d'alerte, rien sur Aujourd'hui.
3. **Évolution** : courbe de l'argent disponible, un point par saisie, 3 mois, 6 mois, 1 an.
4. **Mois par mois** : barres dépensé et reçu, six mois.
5. **Historique** : modifier, supprimer (annulable).

## 5.4 Règles de calcul (`money.ts`, pur)
- Disponible = départ + reçus − dépenses, dans l'ordre des dates.
- Une semaine à cheval sur deux mois compte dans le mois **qui contient son jeudi** ; l'app l'écrit sous la barre quand c'est le cas (« la semaine du 28 compte en janvier »).
- Aucun calcul en nombres à virgule. Affichage `Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' })`. Disponible négatif : possible, affiché « −12,00 € » avec un vrai signe moins.

## 5.5 Discrétion
Un œil (`Eye` / `EyeOff`) en haut masque tous les montants (« •••• »), état gardé sur l'appareil (`dashboard-cours:argent-masque`). Le même bouton existe pour le poids dans Santé. Masqué = masqué partout, noms accessibles et courbes compris (axe sans valeurs).

---

# 6. RANGER « CYCLE ET SUIVI » (choix V4-6)
- **Notes** : page `/notes`, dans le groupe **Cours** du menu, visible seulement si « Cycle et suivi » était activé. Le réglage garde sa valeur (`settings.cycleTracking`) et s'appelle désormais « Notes et moyennes ».
- **Sommeil** et **Écran** : dans Santé, visibles pour tous. **Croisements** : en bas de Santé, repliés sous « Observations ».
- `/suivi` et `/suivi?onglet=…` redirigent vers le bon endroit. Mets à jour la recherche, les liens et les textes (`grep` « Cycle et suivi »), la consigne du Projet et les guides 27 et 32.
- Rien ne se perd, rien ne change dans les données : seulement les adresses.

# 7. DÉTAILS QUI COMPTENT
- Sur Aujourd'hui, **la disposition ne bouge pas** ; la pièce « Corps » mène à `/sport`, la carte Sport à la feuille d'entraînement.
- Tokens nouveaux (`training-gym`, `-soft`) : 24 palettes, contraste testé, distinct de `success` par la teinte **et** par le signe. Vérifie en palettes Sauge, Bleu et Graphite.
- Rien de privé dans le titre de l'onglet du navigateur ni dans un message (« Poids enregistré », sans la valeur).
- Virgule française partout, espace des milliers insécable (« 8 240 »).
- Un mois sans donnée affiche la grille, pas une page vide.
- **Feuilles de saisie** : mêmes proportions que celles de M30 (coins, poignée, bouton principal en bas, pleine largeur au téléphone). Le clavier ne recouvre jamais le bouton « Enregistrer » ; `Entrée` passe au champ suivant, puis enregistre.
- **Champs** : unité écrite **dans** le champ à droite (« kg », « cm », « € »), chiffres alignés à droite, texte de 16 px au moins, sélection du contenu au premier appui.
- Valeur étonnante (poids à plus de 5 kg du dernier, plus de 40 000 pas, dépense à plus de cinq fois la moyenne) : une ligne neutre « C'est bien 95 kg ? », jamais un refus.
- Barre de la limite : 10 px de haut, remplissage en 0,6 s avec `transform: scaleX` ; au-delà de 100 %, elle reste pleine et le dépassement s'écrit.
- Les montants d'une liste s'alignent sur la virgule (`tabular-nums`) ; dépensé et reçu se distinguent par « − » et « + », pas seulement par la couleur. Pas de rouge pour une dépense normale.
- Médicaments : pastille de 44 px, coche tracée en 0,2 s, décocher par un second appui. Aucun nom de médicament sur Aujourd'hui : la barre du jour dit seulement « Médicaments du soir ».
- Appareil prêté : après 5 min d'absence, les montants et le poids masqués le restent ; ils ne se démasquent jamais seuls.
- Impression, partage, titre de page : rien de privé n'y passe.

**Cas limites, chacun avec son test** : plan modifié en milieu de semaine ; séance de week-end faite le samedi, puis supprimée ; semaine du changement d'heure ; semaine 53 ; premier mois avec un seul relevé ; deux poids identiques ; départ d'argent saisi après une première semaine ; limite fixée le 20 du mois ; semaine d'argent supprimée puis annulée ; saisie de la semaine depuis deux appareils ; médicament arrêté puis repris ; 29 février.

# HORS PÉRIMÈTRE
Pas et poids automatiques (M33). Notifications de médicaments (M33). Objectifs d'économies, catégories de dépenses, banque. Conseils de santé ou d'argent. Programmes d'entraînement, exercices, records.

# DÉMARCHE (un commit par étape)
1. Schéma 18, migration, opérations, import, export, fusion, conflits, connecteur fermé ; tests.
2. `training.ts`, `health.ts`, `money.ts` ; tests.
3. `LineChart` et ses tests.
4. Sport : calendrier, charge, séances prévues.
5. Santé.
6. Argent.
7. Rangement de « Cycle et suivi ».
8. Relecture, documentation, version 4.3.0.

**Point d'essai** : après l'étape 4, une capture du calendrier d'entraînement (données inventées) à Romain, puis continue.

# CRITÈRES D'ACCEPTATION
1. Chaque état du calendrier a sa couleur, son signe et son mot, et chaque ligne du tableau 3.1 a son test, week-end compris.
2. Une séance facultative non faite est blanche ; aucune case rouge avant le début du plan.
3. La charge ne devine rien : séance incomplète exclue et signalée.
4. Pas en trois vues, moyennes sur les jours saisis seulement.
5. La saisie de la semaine d'argent : deux nombres, un appui. Moins de 10 secondes.
6. Limite par mois ; la changer ne touche pas les mois passés ; semaine à cheval testée.
7. Aucune erreur de centime sur 500 saisies aléatoires (test).
8. Aucune des six nouvelles collections n'apparaît dans une sortie de Claude, le contexte copié, la recherche ou un message.
9. Anciennes adresses `/suivi` : toutes arrivent au bon endroit.
10. Sauvegardes 15, 16 et 17 importées ; sauvegarde figée verte.
11. Aucun conseil, aucune norme, aucun jugement dans les textes (relis-les tous à la fin).
12. Aucune donnée personnelle dans le dépôt : `git grep` des jours, montants et poids utilisés = valeurs inventées.

# CONTRÔLES
- **Tests** : tout ce qui est pur ; fusion (pas à la main contre raccourci, prises de médicaments sur deux appareils, limite) ; import ; connecteur sur PGlite ; composants.
- **Captures** : 390 × 844 et 1280 × 800 ; Sport, Santé, Argent vides, à moitié, pleins ; montants masqués ; au-dessus de la limite ; cinq palettes dont Sauge ; mouvement réduit.
- **À la main** : lire une courbe au doigt en faisant défiler la page ; clavier décimal de l'iPhone ; passage d'année ; hors ligne.

# LIVRAISON
Référence §14 en entier (schéma changé : clé Supabase vérifiée avant, connecteur redéployé juste après). À faire régler par Romain lui-même, dans l'app : ses séances, sa somme de départ, sa limite.

# DOCUMENTATION
Conception §3.2, §4.4, §5.1 à §5.4, §6.6, §9.2 (`LineChart`), §9.3, §12, §13, §16 ; résumé ; `CLAUDE.md` (numéro de schéma, collections fermées à Claude) ; guide `docs/prompts-et-consignes/<numéro suivant>-mon-suivi.md` ; README.

# COMPTE RENDU
Ce que Romain doit régler une fois ; la routine du week-end ; ce qui n'est pas vérifié ; choix par défaut appliqués (V4-1, V4-2, V4-3, V4-6, V4-9, jeudi pour les semaines à cheval) ; lint, tests, build ; demande une sauvegarde ; prochaine étape : `Mission M33 V4.4 : fais la mission 33 du dépôt`.
