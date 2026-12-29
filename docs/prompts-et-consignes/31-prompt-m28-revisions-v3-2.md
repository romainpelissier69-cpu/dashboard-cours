Mission M28 V3.2

# 31 — Prompt de la mission P2-M28 (V3.2, révisions : flashcards, révisions espacées, chronomètre automatique)

> Prompt **prêt à lancer**, une fois P2-M27 mergée. Écrit par Claude dans le chat le 2026-12-21 d'après les réponses de Romain. Dans une nouvelle session Claude Code, Romain écrit : `Mission M28 V3.2 : fais la mission 28 du dépôt`. Tout ce qui suit s'adresse à Claude Code.

Premier geste : applique le titre `Mission M28 V3.2` à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M28 V3.2 » et continue sans attendre.

**Vérifie ensuite le préalable** : P2-M27 est mergée dans `main` (conception §12, version 3.1.x). Sinon, arrête-toi et dis-le à Romain en une phrase.

# RÉGLAGE DE LA SESSION
- Modèle : **Opus 5.5**. Effort : **élevé**. Raison : nouveau schéma, fusion entre appareils et écriture par le connecteur, donc risque pour les données. Rappelle-le en une ligne si la session tourne avec un autre réglage, puis continue.
- Où : cloud ou PC. Au cloud : `npm ci` d'abord ; captures avec Playwright seulement si Chromium est déjà disponible (rien d'ajouté à `package.json`).
- **Autonomie** : le cadrage est fait. Plan en une ligne, puis enchaîne. Une seule question courte, avec ta recommandation, seulement si tu es vraiment bloqué.
- **Mise en ligne en deux temps** : PR, essai de l'aperçu par Romain, merge seulement après son « ok » écrit et sa sauvegarde (voir « LIVRAISON »).
- Romain n'est pas développeur et dicte à la voix : explique simplement, réponds court.

# CONTEXTE
- Constat du 2026-12-21 : 18 chapitres sur 24 n'ont **jamais** été cochés comme révisés, et le chronomètre a servi 9 fois en tout. Raison donnée par Romain : « c'est chiant », et parfois il oublie.
- Un chapitre appris en septembre et marqué « maîtrisé » ne revient jamais, alors que le bac porte sur toute l'année.
- **But de la V3.2** : réviser en 10 minutes par jour sur le téléphone, sans rien cocher, sans rien lancer, sans rien régler. Tout ce qui demande un geste de plus à Romain va contre le but.
- Les cartes sont **écrites par Claude** depuis le chat, à partir des fiches, par le connecteur. **Aucune IA dans l'app** : l'espacement est un calcul simple et prévisible.

# DÉCISIONS DE ROMAIN (2026-12-21, à respecter)
1. **Dose** : 10 minutes par jour au plus, soit environ **40 cartes**. L'app garde les plus urgentes et reporte le reste.
2. **Matières** : maths, physique-chimie, histoire-géo, philosophie, anglais, espagnol. **Pas** de cartes demandées en EMC, enseignement scientifique ni maths expertes (rien ne les bloque dans le code : c'est la consigne de Claude qui les laisse de côté).
3. **Avant un DS** : un bouton **« Réviser ce DS »**, lancé par lui. Le rythme normal ne change jamais tout seul à l'approche d'un DS.
4. **Chronomètre automatique** : il compte les **flashcards** et la **lecture des fiches et des cours**. Pour le travail sur papier, un gros bouton **« Je bosse »**.
5. **Statut d'une fiche** : calculé par ses cartes. Il ne règle plus rien à la main sur une fiche qui a des cartes.
6. Trois réponses : **« Su »**, **« Moyen »**, **« Pas su »**.

**Choix de Claude, à signaler à Romain dans le compte rendu** : il a coché « fiches et cours en page normale » sans cocher « plein écran » ; la lecture plein écran est comptée **aussi**, sinon le temps s'arrêterait en agrandissant une fiche. Un seul endroit du code doit permettre de la retirer.

# À LIRE (dans cet ordre)
1. `CLAUDE.md`, puis `docs/conception-resume.md`.
2. `docs/conception.md` : §3.2, §5 (tout, surtout §5.2, §5.4, §5.5, §5.6), §6.2, §6.3, §6.4, §7, §8.4, §9.2, §9.4, §9.5, §9.7, §11 (n° 13), §12 (P2-M27, P2-M28), §13 (P2-M18, P2-M19, P2-M24, lignes du 2026-12-21).
3. Code :
   - données : `src/lib/schemas.ts`, `src/store/data.ts`, `operations.ts`, `migrations.ts`, `useAppStore.ts`, `src/test/fixtures.ts` ;
   - import, fusion, connecteur : `src/features/importer/importFormat.ts`, `src/features/account/merge.ts`, `conflictView.ts`, `cloudSync.ts`, `autoSync.ts`, `syncEngine.ts`, `src/features/connector/*` ;
   - révisions : `src/features/revisions/*`, `src/features/mastery/mastery.ts`, `src/features/fiches/*`, `src/features/chapters/ChapterPage.tsx`, `src/features/reader/ReaderPages.tsx`, `src/features/deadlines/program.ts` (M27) ;
   - temps : `src/features/study/*` ;
   - écrans : `src/app/pages/HomePage.tsx`, `AppRoutes.tsx`, `src/ui/Markdown.tsx`, `MathTex.tsx`, `FullScreenReader.tsx`, `src/features/search/*` (M27).

# 1. DONNÉES (`SCHEMA_VERSION` 15)
**Nouvelle collection `cards`**, vide au départ :

| Champ | Sens |
|---|---|
| `id` | stable, choisi par Claude ou par l'app |
| `subjectId` | matière |
| `ficheId?`, `chapterId?` | origine ; une carte de fiche prend le chapitre de sa fiche, donc `chapterId` ne se donne que sans `ficheId` |
| `front`, `back` | Markdown court avec formules ; non vides ; 600 et 1 500 caractères au plus |
| `suspended?` | mise de côté par Romain, jamais proposée |
| `review?` | l'état d'apprentissage, **un seul objet** : `step` (0 à 6), `dueOn`, `lastOn`, `count`, `lapses` ; absent = carte jamais vue |

**Sessions de travail** : `STUDY_TYPES` gagne `cartes` (libellé « Flashcards »), et `StudySession` un champ facultatif `auto?: boolean` (temps compté tout seul). Les anciennes sessions ne changent pas.

**À faire partout où une collection doit être connue** (§5.5) : `COLLECTION_KEYS`, `createEmptyData`, opérations pures, étape `if (fromVersion < 15)` (rien à transformer), import, export, `COLLECTION_LABELS`, `checkReferences`, `repairReferences`, vue des conflits, collections lisibles du connecteur, exemple dans `docs/examples`. `frozenBackup.test.ts` reste vert sans toucher à la fixture.

**Suppressions** : supprimer une fiche ou une matière supprime ses cartes ; supprimer un chapitre garde les cartes de ses fiches et supprime celles attachées au chapitre seul. « Annuler » rétablit tout en une fois.

**Import et connecteur**
- Réécrire une carte existante change `front` et `back` mais **garde `review` et `suspended`** (comme `keepProgress` pour les fiches). Seule une **restauration de sauvegarde** remet les états du fichier : suis le comportement actuel de l'option « Garder mes statuts de révision ».
- Le connecteur n'accepte **jamais** un `review` venu de Claude (ignoré, avec un avertissement dans la réponse) et ne supprime rien.
- `get_context` ne doit pas grossir : **nombre** de cartes par fiche seulement. Les cartes se lisent avec `list_items` (collection `cards`, filtre par matière). Le bilan d'activité gagne deux lignes : cartes vues et réussite sur 14 jours, fiches les plus ratées.

**Fusion entre deux appareils** : `review` est fusionné **en bloc**, jamais champ par champ. Des deux côtés modifiés : on garde le `lastOn` le plus récent ; à égalité, le `count` le plus grand ; à égalité, le `step` le plus petit. **Jamais un conflit présenté à Romain** pour une carte révisée des deux côtés. Un texte modifié des deux côtés suit la règle générale.

**Poids** : estime avec 1 000 cartes la taille du document et l'effet sur la limite du navigateur (Paramètres → Stockage). Écris le chiffre dans la documentation. Si l'on dépasse 60 % de la limite avec des données réalistes, préviens Romain avant de continuer.

# 2. RÉVISIONS ESPACÉES (logique pure, `src/features/cards/spacing.ts`)
**Une échelle fixe, facile à expliquer** : `step` 0 → demain, 1 → 3 jours, 2 → 7 jours, 3 → 14 jours, 4 → 30 jours, 5 et 6 → 60 jours (6 = « acquise »).

| Réponse | Effet |
|---|---|
| **Su** | étape suivante ; une carte **jamais vue** passe directement à l'étape 1 (3 jours) |
| **Moyen** | même étape, même délai à partir d'aujourd'hui ; jamais vue → étape 0 |
| **Pas su** | retour à l'étape 0, `lapses` + 1, et la carte **revient à la fin de la même session** (deux fois au plus) |

- `dueOn` part du **jour de la réponse**. Une carte en retard et sue avance d'une seule étape. Seule la **première** réponse du jour change l'étape ; les reprises de fin de session ne comptent pas.
- **Session du jour** : cartes dues (`dueOn` ≤ aujourd'hui) puis nouvelles, **40 au plus par jour** au total, dont **15 nouvelles au plus** (sans cette limite, les premiers jours créent une avalanche). Le compte du jour se déduit des `lastOn` d'aujourd'hui, donc il survit à la fermeture et vaut sur les deux appareils.
- **Ordre** : le retard relatif le plus grand d'abord, puis les plus ratées ; nouvelles cartes de la matière du prochain DS d'abord. Mélange les matières, sans deux cartes de la même fiche à la suite quand c'est possible. **Déterministe** : même jour et mêmes données, même ordre.
- **Le reste est reporté sans culpabiliser** : aucun compteur de retard rouge, aucune série de jours. Au plus une ligne grise : « 25 autres attendront demain ».
- Constantes réunies en haut du fichier, avec un commentaire.

**Chapitres et fiches sans cartes** : pour que l'ancien revienne aussi, Aujourd'hui propose **« À rafraîchir »**, 2 éléments au plus. Candidats : fiches « maîtrisée » sans carte et chapitres de niveau 3 ou 4 dont **aucune** fiche n'a de carte, pas revus depuis **30 jours** (dernière révision, sinon date du cours), les plus anciens d'abord. Un appui sur « Revu » suffit, avec la coche existante. Rien de ce qui est déjà dans « Révisions du jour ».

# 3. ÉCRANS
## Aujourd'hui
- En **première carte sous le bandeau** : « Flashcards · 32 cartes, environ 8 min » et un gros bouton **« Commencer »**. En cours de journée : « Continuer (12 restantes) ». Fini : « C'est fait pour aujourd'hui » et la date des prochaines. Aucune carte dans l'app : une phrase qui explique comment en demander à Claude, avec un bouton « Copier la demande ».
- Durée estimée : 15 secondes par carte, puis la moyenne réelle de Romain dès 50 réponses mesurées sur l'appareil.
- « Révisions du jour » (fiches des prochains DS) reste, en dessous.

## Session de cartes (`/cartes`, hors de la coque, plein écran, chargée à la demande)
- **Une carte à la fois**, pensée pour le pouce : recto, appui n'importe où ou bouton « Voir la réponse », puis les trois boutons en bas, larges, toujours au même endroit, avec le prochain délai en petit (« dans 7 jours »). Chaque réponse a un **texte**, jamais une couleur seule.
- Clavier : Espace = voir, 1 = pas su, 2 = moyen, 3 = su, Échap = quitter. Pas de balayage pour répondre (trop d'erreurs).
- Formules KaTeX sans saut de mise en page : précharge KaTeX à l'ouverture. Un verso long défile dans la carte sans pousser les boutons hors de l'écran.
- En haut : avancement (« 12 / 32 ») et la matière. En bas ou dans un menu : « Voir la fiche », « Modifier la carte », « Mettre de côté », et **« Annuler »** la dernière réponse.
- Quitter à tout moment ne perd rien. Fin : cartes vues, sues, à revoir, minutes ; bouton « Encore 10 » (en plus de la dose, si Romain le veut) ou « Terminer ».
- Mouvement réduit : pas de retournement 3D, un simple fondu.

## Réviser ce DS
- Bouton sur chaque DS, composition et bac blanc du Planning et des Échéances, si son programme (`deadlineProgram`, M27 : manuel ou automatique) a des cartes.
- Prend **toutes** les cartes du programme, par lots de 20, les moins sues d'abord, **hors de la dose du jour**.
- **Une carte pas encore due** : « Su » ou « Moyen » ne change ni l'étape ni la date (sinon réviser un DS repousserait les cartes trop loin) ; « Pas su » la ramène à l'étape 0. Une carte due ou nouvelle suit la règle normale.
- Montre l'avancement du DS : « 34 cartes sues sur 60 ».

## Fiche, chapitre, matière
- Page fiche : section « Cartes (12) » repliée, avec la liste, ajouter, modifier, mettre de côté, supprimer (avec « Annuler ») et « Réviser ces cartes » (mêmes règles que « Réviser ce DS »). Chapitre et matière : le nombre et le même bouton.
- Recherche (M27) : groupe « Cartes » en dernier ; un appui ouvre la fiche avec la carte dépliée.

## Statut d'une fiche : calculé
- Fonction pure `ficheStatus(fiche, cards)`, utilisée **partout** à la place de `fiche.status` : badges, graphiques, tri, préparation, niveau 1 automatique d'un chapitre, textes pour Claude.
- **Avec des cartes** (hors mises de côté) : tant que moins de la **moitié** ont été vues, on garde le statut déjà enregistré (sinon une fiche maîtrisée retomberait à « à revoir » le jour où Claude écrit ses cartes). Ensuite : « maîtrisée » si 80 % des cartes sont à l'étape 3 ou plus, « moyen » si 50 % sont à l'étape 2 ou plus, sinon « à revoir ».
- **Sans carte** : le sélecteur actuel reste. Avec des cartes, il disparaît et une ligne explique : « Calculé par tes cartes ».
- `fiche.status` n'est jamais réécrit. Les flashcards ne changent **jamais** le niveau 0 à 4 d'un chapitre, sauf le niveau 1 automatique qui existe déjà.

## Plus rien à cocher
En fin de session (ou en quittant), une fiche est marquée **révisée aujourd'hui** si au moins 3 de ses cartes, ou toutes si elle en a moins de 3, ont eu une réponse. Un seul message : « 4 fiches marquées révisées » avec « Annuler ». C'est un **changement voulu** de la règle de P2-M18 (« jamais automatique »), limité aux cartes : écris-le en §13. Lire une fiche ne la coche pas.

# 4. CHRONOMÈTRE
## Temps compté tout seul
- **Où** : session de cartes ; page fiche, page chapitre et lecture plein écran. **Pas** pendant l'édition, ni dans les listes.
- **Quand** : page visible **et** dernier geste (toucher, défilement, clavier, souris) il y a moins de **3 minutes**. Au-delà, le compte s'arrête à la fin de ces 3 minutes et reprend au geste suivant. Rien n'est compté si l'onglet est caché ou l'écran verrouillé.
- **Seuils** : une lecture de moins de **2 minutes** au total n'est pas enregistrée ; une carte compte 60 secondes au plus.
- **Enregistrement** : une session `auto: true` par jour, matière, type et cible (fiche ou chapitre), **allongée** à chaque passage au lieu d'en créer dix. Type `fiche`, `cours` ou `cartes` ; pour les cartes, une session par matière, sans cible. Garde le reste en secondes pour que les arrondis ne mangent pas le temps.
- **Rien n'est perdu sur iPhone** : le compte en cours vit dans une clé à part (`dashboard-cours:auto-timer`, hors du store, des exports et de la synchronisation), écrite régulièrement et sur `pagehide` / `visibilitychange`. Au lancement suivant, un reste est enregistré avec son vrai jour. Deux onglets ne comptent pas double.
- **Le chronomètre manuel est prioritaire** : s'il tourne ou est en pause, l'automatique ne compte rien.
- **Discret** : aucun message, aucune barre. Le temps apparaît dans « Cette semaine » et sur la fiche. Une session automatique se corrige ou se supprime comme une autre. Paramètres : un interrupteur « Compter le temps tout seul », **activé** par défaut, propre à l'appareil.
- Logique pure et testée avec une horloge fournie en paramètre (`autoTimer.ts`).

## « Je bosse » (travail sur papier)
- Remplace le formulaire de la carte Chronomètre. Au repos : **un seul gros bouton « Je bosse »** et, à côté, la **dernière matière utilisée** en pastille. Un appui démarre. Toucher la pastille change la matière en un geste, avant **ou pendant**.
- Type enregistré : `exercices`. Le choix du type et du chapitre passe sous « Préciser », replié, aussi disponible pendant et après.
- À l'arrêt : le message actuel, sans question de plus. « Saisir à la main » reste, en petit.
- Première utilisation sans matière connue : la matière du cours du jour ou du prochain DS, sinon la première de la liste.
- La notation d'un entraînement littéraire (P2-M19) reste, seulement si Romain a précisé le type « entraînement ».

# 5. SYNCHRONISATION PENDANT UNE SESSION
Chaque réponse modifie les données, et l'app envoie le document entier quelques secondes après chaque changement. Une session de 40 cartes ferait donc des dizaines d'envois et viderait l'historique des 5 versions du serveur.
- Chaque réponse est enregistrée **tout de suite sur l'appareil**.
- L'envoi est **suspendu pendant la session**, puis fait **une fois** à la fin, en quittant ou quand la page est cachée. Au plus un envoi toutes les 2 minutes si la session dure. Même règle pour le temps automatique, qui ne doit pas provoquer un envoi par minute de lecture.
- La suspension se lève **toujours**, même après une erreur ou une fermeture brutale. Teste-le.

# 6. LES CARTES ÉCRITES PAR CLAUDE
**Consigne du Projet** (`01-consigne-projet-claude.md`), nouvelle partie « FLASHCARDS » :
- format `cards`, sans `review` ; ids stables `carte-<ficheId>-<nn>` ; lire les cartes existantes avant d'en ajouter, ne jamais renuméroter, jamais de doublon ;
- **8 à 15 cartes par fiche**, une seule idée par carte, réponse en une ou deux lignes, question précise, réponse vérifiable. Pas de « explique tout le chapitre », pas de liste de plus de 4 éléments (découper) ;
- **maths et physique-chimie** : formule avec ses conditions, définition, « quelle méthode pour… », piège classique, unité ; pas de long calcul ;
- **histoire-géo et philosophie** : date ↔ événement, notion → définition, auteur → thèse, citation → auteur et sens (citation exacte de la fiche seulement) ;
- **langues** : **deux cartes par mot**, une dans chaque sens, avec une courte phrase d'exemple ;
- rien qui ne soit dans la fiche ou le cours ; un doute se signale au lieu de s'écrire ;
- antislashs doublés dans le JSON ; matières concernées : celles de la décision 2 ;
- à chaque **nouvelle fiche** du soir dans ces matières, Claude écrit aussi ses cartes.

**Prompts prêts** dans `02-prompts-du-soir.md` : « Fais les cartes de cette fiche » et **« Fais les cartes des chapitres du prochain DS »**. Pour le premier remplissage : une matière par conversation, en commençant par celle du prochain DS, par écritures de 50 cartes au plus. Précise-le dans le guide.

# HORS PÉRIMÈTRE
IA dans l'app ; notifications ; série de jours, points ou classement ; images et sons sur les cartes ; QCM ; partage de cartes ; import Anki ; algorithme adaptatif (SM-2, FSRS) ; nouvelle dépendance ; dose réglable (une constante suffit) ; palettes et styles ; Parcoursup, argent, sport, projets.

# DÉMARCHE (un commit par étape, logique pure et tests avant l'interface)
1. Schéma 15, opérations, migration, import et export, exemple.
2. Fusion et références, avec deux appareils simulés. Relis cette étape deux fois : c'est la plus risquée.
3. Espacement et composition des sessions (`spacing.ts`), statut calculé (`ficheStatus`).
4. Session de cartes et carte d'accueil. Pousse et ouvre la **PR en brouillon**.
5. Réviser ce DS, sections Cartes, recherche, « À rafraîchir ».
6. Temps automatique et « Je bosse », envois regroupés.
7. Connecteur, consigne, prompts, documentation, version **3.2.0**.

# CRITÈRES D'ACCEPTATION
1. Une carte sue à chaque fois revient après 3, 7, 14, 30 puis 60 jours. Une carte ratée revient en fin de session, puis demain.
2. Avec 300 cartes neuves, le premier jour en propose 15, et aucun jour ne dépasse 40 dans une simulation de 60 jours (test).
3. Réviser un DS deux fois la veille ne repousse aucune carte pas encore due.
4. Une fiche « maîtrisée » le reste quand Claude lui écrit 12 cartes, puis suit ses cartes une fois la moitié vues.
5. Deux appareils révisent la même carte hors ligne : une seule réponse gardée, aucun conflit affiché, aucune carte perdue.
6. Claude réécrit le texte d'une carte : son avancement ne bouge pas.
7. Lire une fiche 6 minutes ajoute 6 minutes sans un geste ; la laisser ouverte une heure en ajoute 3 au plus après le dernier geste ; téléphone verrouillé = 0.
8. « Je bosse » démarre en **un** appui.
9. Une session de 40 cartes provoque un seul envoi en ligne dans le cas normal, et une fermeture brutale ne perd aucune réponse sur l'appareil.
10. Une ancienne sauvegarde (V1 figée et export en schéma 14) s'importe sans erreur.

# CONTRÔLES
- `npm run lint`, `npm run test`, `npm run build` verts ; résultat en une ligne ; JS initial **avant / après** (+5 % au plus : la session de cartes est à la demande).
- Tests : chaque ligne du tableau des réponses ; première réponse du jour ; retard ; dose et nouvelles ; ordre déterministe ; simulation de 60 jours ; réviser un DS ; statut calculé et ses seuils ; migration ; import avec et sans avancement ; fusion (texte d'un côté, révision de l'autre ; révision des deux) ; suppressions en cascade et « Annuler » ; connecteur (`review` refusé, liste, comptes) ; temps automatique avec horloge simulée (inactivité, page cachée, reprise, priorité du manuel, minuit, deux onglets) ; regroupement des envois ; passage à l'heure d'été.
- Captures à 390 × 844 et 1280 × 800 : accueil (à faire, en cours, fini, sans carte), session (recto, verso avec formule longue, fin), Planning, fiche avec cartes, « Je bosse » au repos et en cours. Palettes : Indigo, Papier clair (style Papier), Glace liquide nuit (style Verre). Regarde-les vraiment et corrige. Garde-les hors du dépôt.
- Données de test **fictives et locales seulement**. Si la session montre le connecteur « Dashboard - Cours », ce sont les vraies données de Romain : n'écris jamais avec.

# LIVRAISON (l'ordre compte : schéma 15)
1. Branche de la session, PR vers `main`, liste de ce que Romain doit essayer. **Arrête-toi là** et donne-lui le lien de l'aperçu. Joins un petit fichier de cartes **fictives** à importer dans l'aperçu pour tester tout de suite (dans `docs/examples`). Les aperçus utilisent le projet Supabase de développement : son vrai compte ne risque rien.
2. Ses retouches se font dans la même session et la même PR.
3. **Avant le merge**, vérifie que tu peux redéployer le connecteur (clé d'accès Supabase présente dans l'environnement de la session ; l'ancienne clé doit expirer début janvier 2027). Sans clé, **préviens Romain avant de merger** : après le merge et tant que le connecteur n'est pas redéployé, Claude ne peut plus écrire dans l'app. Explique-lui comment en créer une et où la mettre (réglages de l'environnement). **Jamais** dans le chat ni dans le dépôt.
4. À son « ok » : demande-lui s'il vient d'exporter une sauvegarde depuis la production. Au « oui », merge et vérifie que Vercel a publié (lecture seule).
5. **Tout de suite après**, redéploie le connecteur : dev, vérification, production (`node scripts/deploy-connector.mjs <ref>`, conception §4.6 et §5.6). Contrôle le refus 401 sans jeton.
6. Dis à Romain de recharger l'app sur **tous** ses appareils, puis de recoller la consigne dans son Projet.

# DOCUMENTATION
- `docs/conception.md` : §3.2, §4.2, §5.1, §5.2, §5.4 (schéma 15, nouvelles clés), §5.6 (connecteur, envois regroupés), §6.3, §6.6 (espacement, statut calculé, temps automatique), §11, §12 (statut, PR), §13 (dont la coche automatique et le statut calculé), §15 (carte, étape, dose), §16.
- `docs/conception-resume.md` ; `CLAUDE.md` (schéma, clé `dashboard-cours:auto-timer`, `ficheStatus` au lieu de `fiche.status`).
- `docs/examples` et son README ; `01`, `02`, guides `15` (chronomètre) et `17` (maîtrise).
- **Guide pour Romain** (prochain numéro libre, `…-flashcards.md`, une page) : demander ses premières cartes à Claude, les 10 minutes du jour, réviser un DS, ce que veulent dire les trois réponses, le temps compté tout seul et comment le couper, quoi vérifier sur l'iPhone (écran verrouillé, app fermée). Ajoute-le à l'index `README.md`.
- Dans ce fichier-ci, remplace « Prompt **prêt à lancer** » par « Archive : mission faite le … (PR n° …) » et mets l'index à jour.

# COMPTE RENDU (court, en français simple)
Ce qui est fait ; lint, tests, build ; taille du JS avant et après ; poids de 1 000 cartes ; ce qui n'a pas pu être vérifié (iPhone réel) ; les écarts à ce prompt, dont la lecture plein écran comptée ; cinq choses au plus à regarder en premier ; la prochaine décision.
