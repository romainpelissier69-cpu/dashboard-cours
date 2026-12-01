# Résumé de conception — à lire au début de chaque session

> Résumé de [conception.md](conception.md), qui fait foi en cas de doute. Il est mis à jour à la fin de chaque jalon.
> Dernière mise à jour : 2026-12-01 (V2.5 : P2-M20 type « évaluation », P2-M21 aperçu et plein écran, P2-M22 profil de prof résumé et complet, **mergé dans `main`** (`b978ae2`, en production) ; version 2.5.0 ; prompt suivant : `20-prompt-m23-profil-eleve.md` ; P2-M17 à P2-M19 (V2.4) déjà mergés dans `main`).

## État actuel
1. **V1 terminée** : phase 1 (M0 à M8) + P2-M1 à P2-M5 + finitions (V1-F, détail dans [journal-finitions-v1.md](journal-finitions-v1.md)) + P2-M6 (préférences du planificateur). En ligne sur https://dashboard-cours.vercel.app (Vercel déploie `main`) depuis le merge de la PR `v1-finitions` (n° 2). Versions (réorganisées le 2026-11-29, conception §12) : V1 et V2 (refonte graphique) faites ; V2.1 faite ; **V2.2** stockage et comptes ; **V2.3** téléphone (P2-M16 fait côté code, à essayer sur iPhone) ; **V2.4** révisions sans horaires + chronomètre + maîtrise (mergée dans `main`) ; **V2.5** agenda et matières (P2-M20 à P2-M22 **en production**, P2-M23 ensuite) ; **V2.6** Claude connecté ; **V2.7** cycle et suivi ; **V3** refonte graphique avancée ; **V4** Parcoursup.
2. **Stack** : PWA React 18 + TypeScript strict + Vite 7 + Tailwind 3 + Zustand `persist` + zod 4 + date-fns + framer-motion + police Manrope auto-hébergée (V2). Les données vivent dans le navigateur ; depuis la V2.2, elles se **synchronisent toutes seules** avec un **compte en ligne Supabase** (`@supabase/supabase-js`, chargé à la demande ; tests des règles avec `@electric-sql/pglite`).
3. **Écrans** : Aujourd'hui (avec les devoirs), **Agenda** (jour, semaine, mois, liste ; `/semaine` y mène ; plus de séances de révision), **Planning** (les 2 prochains DS et leurs fiches à cocher, V2.4), Échéances, Matières (et fiches ; aperçu des cours et **lecture plein écran** hors de la coque, profil complet du prof, V2.5), Importer, Paramètres (avec le calendrier scolaire), **Synchronisation** (`/synchro`, V2.2, ouvert par le nuage de la coque).
4. **Qualité** : 846 tests Vitest (72 fichiers), lint et build verts. JS initial 810 kB (253 kB gzip) avec la V2.5 (799 kB avec P2-M19, 785 kB avec P2-M18, 758 kB avec P2-M17, 778 kB avec P2-M16, 760 kB avec P2-M15, 736 kB avec P2-M14, 713 kB avant) : **découper par écran** (`React.lazy`, tests de parcours à rendre asynchrones) reste la prochaine tâche technique ; KaTeX, le client Supabase et l'écran Synchronisation sont à part (chargés à la demande).
5. **Données** : `STORAGE_KEY` et `SCHEMA_VERSION` inchangés par P2-M14 et P2-M15 ; compte, lien (interrupteur, conflits en attente) et copie avant synchronisation dans des clés à part (`dashboard-cours:auth`, `:sync`, `:backup-before-sync`) ; base de fusion et 10 dernières copies dans IndexedDB (`dashboard-cours-sync`). `SCHEMA_VERSION` 12 (6 = préférences du planificateur, 7 = parité par numéro de semaine, 8 = collection `chapters` + `Fiche.chapterId?`, `Deadline.chapterIds?`, séance d'un chapitre `chapterId`, 9 = `reviewedOn?` sur fiches et chapitres, P2-M17 ; 10 = collection `studySessions`, P2-M18 ; 11 = `Subject.kind?`, `Chapter.level?`, `StudySession.level?` et `note?`, P2-M19 ; 12 = type d'échéance `evaluation`, rien de transformé, P2-M20 ; la prochaine sera 13) ; chronomètre en cours dans la clé à part `dashboard-cours:timer` (hors store, exports et synchronisation, propre à l'appareil) ; collections `slotExceptions`, `holidays`, `events`, `journal` (conception §5.1). Copie brute avant toute migration et test figé de la V1 (conception §5.4, §5.5).
6. **V2 (refonte graphique)** : **en production** depuis le merge de la PR n° 4 (2026-11-24), validée par Romain sans retouche : thèmes clair et sombre au choix (clé `dashboard-cours:theme`, **sombre par défaut**), identité **bleu → violet → rouge** (demande de Romain ; rouge de la marque distinct du rouge d'urgence), police Manrope, composants d'animation (`Stagger`, `AnimatedNumber`, `AnimatedBars`, `AnimatedRing`, `ProgressBar`, `Pop`), bandeau d'accueil, graphiques sur les données existantes, illustrations SVG, barre du bas sur téléphone. Aucun changement du store. Détail et liste de contrôle : [journal-v2.md](journal-v2.md).
7. **V2.2** (conception §5.6) — **P2-M14 fait, en production** (PR n° 9) : Paramètres → **Compte en ligne** (connexion sans mot de passe, premier échange « Envoyer » ou « Récupérer », envoi bloqué vers un autre compte) ; serveur = un document `AppData` versionné par compte + 5 versions précédentes, sécurité par ligne testée ; inscriptions fermées ; deux projets Supabase (production, dev) ; guide [`08`](prompts-et-consignes/08-stockage-en-ligne.md). **P2-M15 fait côté code** (branche `claude/pensive-volta-vnm9dn`) : **synchronisation automatique** (3 s après un changement, à l'ouverture, au retour sur l'app et du réseau, chaque minute ; pas de temps réel), **fusion à trois voies champ par champ** (`merge.ts`), conflits présentés avec les deux versions sur `/synchro`, nuage d'état dans la coque, interrupteur, « Fusionner les deux », copies avant chaque synchronisation ; guide [`10`](prompts-et-consignes/10-synchronisation.md) (avec Brevo pour le code à 6 chiffres). Reste : essai de Romain sur deux appareils, merge.
7bis. **V2.3 — P2-M16 téléphone** (fait côté code, branche `claude/agenda-mobile-pwa-cd03d9`, PR vers `main` : **merger d'abord la PR n° 11**) : Agenda sous 1024 px = semaine en **liste jour par jour**, mois en **points de couleur** + liste du jour, **appui long** (menu) et **balayage** (période suivante / précédente) sans rien déclencher au défilement ; **export .ics** local (échéances + événements dont devoirs et répétitions, 30 derniers jours au futur, sans séances ni cours fixes, UID stables, Europe/Paris) ; installation sur l'écran d'accueil (balises Apple, barre d'état noire, zones sûres, champs à 16 px) ; carte « Sur ton téléphone » dans Paramètres ; guide [`12`](prompts-et-consignes/12-telephone.md). Reste : essai de Romain sur son iPhone (liste en partie 5 du guide) et Brevo (guide 10, partie 4) pour la connexion par code dans l'app installée. Idée pour plus tard : abonnement « webcal » (serveur public).
7ter. **V2.4 — P2-M17 révisions sans horaires** (fait côté code, branche `claude/mission-m17-revisions-n8mv8z`, basée sur celle de P2-M16 : **merger d'abord les PR n° 11 et n° 12 ; ne pas merger avant P2-M18 sauf décision de Romain**) : plus aucune heure de révision dans l'interface ; **Aujourd'hui** = « Révisions du jour » : fiches (ou chapitres) du programme des 2 prochains DS à cocher, les moins maîtrisées d'abord, dix à faire au plus ; **Planning** = les 2 prochains DS (DS, composition, bac blanc ; glissants) et leurs fiches à cocher, « programme à préciser » si besoin ; cocher marque révisé aujourd'hui, **« révisée N fois » = nombre de jours cochés** (`reviewedOn?`, une coche par jour, décoche exacte, fusion par union) ; plus de passes, ni de séances dans l'Agenda (filtre « Révisions » supprimé) ni de bouton « Générer » ; carte « Demander conseil à Claude » refaite sur les fiches cochées ; **`planner.ts`, `revisionTasks`, `pass`, préférences du planificateur et import des séances restent** (données et anciens exports intacts) ; Paramètres → « Planning de révision » reste, sans effet visible. Reste : essai de Romain sur iPhone avec ses vraies données, puis P2-M18 (comptage des DS déjà confirmé, Q20) (chronomètre, schéma 10). Indice d'urgence par matière : idée non faite.
7quater. **V2.4 — P2-M18 chronomètre** (**mergé dans `main`**, PR n° 14, 2026-12-01, avant l'essai sur iPhone) : carte **« Chronomètre »** dans Aujourd'hui (matière puis type = démarrage, chapitre ou fiche facultatif, anneau d'un tour par 25 min, pause, reprise, arrêt), **barre** sur les autres écrans tant qu'il existe, temps calculé depuis l'horloge (survit au rechargement et à l'app fermée), arrêt = session (date et heure du départ, durée entière ; rien sous 1 min ; confirmation au-delà de 4 h), « Cocher la fiche » proposé jamais automatique ; **saisie à la main** et correction ; **« Cette semaine »** (minutes par jour, par matière, bilan de la semaine, temps révisé aujourd'hui) ; temps sur fiches, chapitres et matières, bouton « Chronométrer » ; ligne « Temps révisé » dans la vue Jour de l'Agenda ; section « temps chronométré » dans la carte conseil ; **aucune heure affichée**. Guide [`15`](prompts-et-consignes/15-chronometre.md). Reste : essai sur iPhone (écran verrouillé, app fermée).
7quinquies. **V2.4 — P2-M19 niveaux de maîtrise** (fait côté code, branche `claude/mission-m19-mastery-levels-h3tb52`, PR n° 15) : échelle commune **0 à 4 par chapitre**, mots selon le **type de matière** (`Subject.kind?`, réglé dans le formulaire de la matière ou sur la page du chapitre, suggestion pré-cochée d'après le nom, **SES et EPS sans suggestion**) ; scientifique : pas encore appris, cours appris, exercices de base, approfondissement, niveau bac ; littéraire : non appris, peu maîtrisé, moyen, bien, excellent ; niveau **saisi** `Chapter.level?` (cinq gros boutons sur la page du chapitre, « Retirer le niveau »), niveau **affiché** = max du saisi et du **niveau 1 dérivé** (matière scientifique dont toutes les fiches, au moins une, sont maîtrisées ; jamais stocké) ; `Chapter.status` conservé et **indépendant** (tri, Planning, préparation) ; badge « Niv. N » sur le Planning et la page matière ; **entraînements** littéraires = sessions du chronomètre avec `level?` et `note?` (fenêtre « Noter cet entraînement » à l'arrêt, saisie à la main, correction, carte « Entraînements » sur le chapitre, jamais d'heure), jamais de niveau de chapitre automatique (« Mettre le chapitre au niveau N ») ; fusion par la règle générale, conflits en toutes lettres ; import, `keepProgress`, consigne du Projet, contexte du chat et carte conseil à jour. Guide [`17`](prompts-et-consignes/17-niveaux-de-maitrise.md). Reste : essai sur iPhone (types de tes vraies matières, réglage d'une main, chronomètre de P2-M18).
7sexies. **V2.5 — P2-M20 à P2-M22** (**mergé dans `main`**, `b978ae2`, 2026-12-01, à la demande de Romain, avant son essai sur iPhone) : **type d'échéance « Évaluation »** (`evaluation`, QCM ou contrôle sur 10 ; importance « Normale » proposée à la création seulement ; **pas un DS** : hors des 2 prochains DS et des Révisions du jour ; libellé partout, export .ics, carte conseil, contexte pour Claude avec le type ; les anciens « Autre » restent tels quels ; schéma 12 sans transformation) ; **aperçu** des chapitres et fiches dans la page Matière (`excerpt`, 180 caractères, 3 blocs, jamais coupé dans une formule, un tableau ou du code) et **lecture plein écran** (`FullScreenReader`, routes `/chapitres/:id/plein-ecran`, `/fiches/:id/plein-ecran`, hors de la coque ; bouton aussi sur les pages Chapitre et Fiche ; « Retour » ou Échap = même position et même bouton, clé `dashboard-cours:reader-return` de `sessionStorage`) ; **carte du prof résumée** (3 attentes, 3 pièges, « + N autres ») et **profil complet** (`/matieres/:subjectId/profil`). Guide [`19`](prompts-et-consignes/19-evaluations-et-plein-ecran.md). Reste : essai sur iPhone (QCM à passer en « Évaluation » à la main, vrai cours avec formules, retour au même endroit).
8. **V2.1** (demandes de Romain, **en production** depuis le merge de la PR n° 5) : V2.1-a formules LaTeX (KaTeX) **fait** ; V2.1-b chapitres (cours complet + fiches) **fait** ; V2.1-c échéances par chapitres **fait** ; V2.1-d « Demander conseil à Claude » (bilan d'activité copié avec une question) **fait**. V2.2 suit (point 7).
9. **Version et mises à jour** : Paramètres → Version affiche la version (`package.json`, ici 2.5.0 : V2.5 avec P2-M20 à P2-M22), le commit et la date de construction (`define` dans `vite.config.ts`) et un bouton « Vérifier les mises à jour ». L'app demande aussi une nouvelle version à l'ouverture, au retour au premier plan et toutes les heures (au plus une fois par 5 min), car l'app installée sur l'iPhone n'est presque jamais rechargée. Monter `version` dans `package.json` à chaque version livrée.

## Une mission = une session Claude Code (règle du 2026-11-29, conception §8.6)
- Chaque mission de la feuille de route (§12) a **sa propre session** et son **prompt détaillé**, écrit par Claude dans le chat et collé tel quel.
- **Titre de session** : `Mission M<n> V<version>` (par exemple `Mission M14 V2.2`), première ligne du prompt ; liste complète en conception §12.1. Applique-le à la session si tu en as le moyen ; sinon écris « Titre à appliquer : /rename <titre> » en une ligne et continue.
- Le prompt contient : titre, réglage (modèle, effort, PC ou cloud), lectures, objectif et hors-périmètre, décisions et questions, règles sur les données, plan en étapes, critères et vérifications, Git, documentation, compte rendu (liste détaillée en §8.6).
- Fin de mission : statut en §12, journal en §16, ce résumé.

## Les 10 règles d'or
1. **Langues** : réponses et interface en français ; code, fichiers et commits en anglais.
2. **Messages dictés à la voix** : interpréter les erreurs de transcription (« MC » = « M6 ») ; une seule question courte en cas de vraie ambiguïté.
3. **Logique pure** : la logique métier vit dans des fonctions pures testées (`src/lib`, `src/features/<domaine>/<domaine>.ts`), jamais dans les composants.
4. **Types et données** : les types viennent des schémas zod (`src/lib/schemas.ts`) ; toute modification passe par une opération pure (`src/store/operations.ts`).
5. **Dates et heures** : `YYYY-MM-DD` et `HH:mm` ; jamais de `Date` sérialisée.
6. **Design** : uniquement via les tokens (`src/ui/tokens.ts`) et les composants de `src/ui` ; contrastes testés (`tokens.test.ts`) ; Markdown sans HTML.
7. **Évolution des données** (règles permanentes, conception §5.5) : ne jamais changer `STORAGE_KEY` ni l'adresse de production ; changer la forme persistée impose `SCHEMA_VERSION` + étape de migration + test, sans jamais supprimer d'ancienne étape ; la V2 ne touche ni au store, ni aux schémas, ni à `persist` ; `frozenBackup.test.ts` reste vert. Changer le format d'import impose de mettre à jour le schéma d'import, `docs/examples` et la consigne du Projet Claude (`docs/prompts-et-consignes/01-consigne-projet-claude.md`).
8. **Dépendances** : aucune nouvelle dépendance sans l'accord de Romain.
9. **Terminé** = lint + test + build verts, vérification dans le navigateur **en local seulement** (jamais de données de test en production), doc mise à jour, un commit par jalon, `git push` seulement sur demande. Mise en production : branche, PR, aperçu Vercel, sauvegarde, merge par Romain (conception §8.4).
10. **Données personnelles** : jamais dans le dépôt. Elles vivent dans un fichier d'import hors dépôt (`Documents\dashboard-cours-donnees`).

**Déroulé d'un jalon** : plan court et attente du « ok », ou, en mode autonomie, plan en une ligne puis on avance (notification seulement si blocage). Plusieurs jalons possibles par session.

## Carte du code
```
src/app/          App (MotionConfig + HashRouter + reflet), AppRoutes, Layout (barre latérale, barre du bas, cascade), navigation.ts, pages/HomePage (bandeau)
src/features/     account (V2.2 : cloudSync, cloudBackend, supabaseBackend à la demande, syncActions, AccountSection ; P2-M15 : merge, syncEngine,
                  syncStore (IndexedDB), autoSync, SyncIndicator, SyncPage à la demande, conflictView, syncStatusText)
                  · reader (V2.5 : ReaderPages = cours, fiche et profil du prof en plein écran)
                  · agenda (agenda.ts, homework.ts = bilan du soir, vues ; P2-M16 : calendarExport, phoneAgenda, WeekList, MonthCompact, DayRows) · chapters (V2.1) · deadlines · fiches
                  · importer (importFormat, chatContext, coach) · study (P2-M18 : timer = chronomètre pur et clé dashboard-cours:timer, study = chiffres du temps,
                  weekReview, useStudyTimer, timerActions, TimerCard, TimerBar, SessionDialog, StudyWeekCard, DayStudyTime) · mastery (P2-M19 : mastery = mots, niveau affiché,
                  suggestion de type, entraînements ; LevelPicker, KindToggle, ChapterMastery, ChapterPractices, PracticeRatingDialog, ratingPrompt, practiceActions) · planner (planner.ts) · schedule (schedule.ts, WeekGrid
                  interactive, gridActions) · settings · subjects   → logique pure <domaine>.ts + écrans
src/lib/          excerpt (aperçu d'un Markdown, V2.5), ics (export .ics RFC 5545), gestures (appui long, balayage), schemas (zod), dates, time, markdown, backup, ids, text, color (+ subjectDisplay), stats (chiffres des graphiques),
                  theme / themeConfig (thème clair-sombre, script anti-flash), download, clipboard
src/store/        data (AppData, PlanMeta), operations (pures), migrations (clé dashboard-cours:v1, v5), useAppStore (+ undo)
src/ui/           tokens (2 palettes, effets, mouvement), styles, Button, Card (tone, flush, interactive), Badge, Field,
                  EmptyState (art), PageHeader, Markdown (+ MarkdownPreview), FullScreenReader + readerReturn (V2.5), FloatingPanel, ContextMenu, ConfirmDialog, ChoiceDialog,
                  DialogFrame, Toaster / toast, useDismiss, useTheme, ThemeToggle, motion, Stagger, AnimatedNumber,
                  AnimatedBars, AnimatedRing, ProgressBar, Pop, spotlight, illustrations
src/test/         setup (correctif localStorage), fixtures, resetStore, pgliteSupabase (Postgres « façon Supabase » pour les tests, révision et versions passées comprises)
docs/             conception.md (maître), conception-resume.md, SPEC.md (historique v1), examples/, prompts-et-consignes/ (guide d'utilisation),
                  supabase/ (script SQL du serveur, à exécuter par Romain)
scripts/          generate-icons.mjs (icônes PWA)
```

## Feuille de route (extrait de conception §12)

| Jalon | Sujet | Statut |
|---|---|---|
| P2-M1 | Grille interactive : édition sur place, menu contextuel (clic droit, « … », clavier, appui long), création au clic, annulation | **fait** |
| P2-M2 | Glisser-déposer, « cette fois seulement / toutes les semaines », séances épinglées, migration v2 | **fait** |
| P2-M3 | Vacances scolaires, semaines paires / impaires | **fait** |
| P2-M4 | Agenda : événements, vues mois et liste | **fait** |
| P2-M5 | Agenda : vues semaine et jour, devoirs, bilan du soir ; `/semaine` mène à l'Agenda | **fait** |
| V1-F | Finitions de la V1 : correctifs, protection des données, téléphone, libellés, guide de premier remplissage | **fait** (PR n° 2, mergée le 2026-11-23) |
| P2-M6 | Préférences du planificateur (week-end, pause, sport, plage préférée) et séances manquées | **fait** (même PR) |
| P2-M7 à P2-M9 | V2 : fondations (thèmes, police), composants et animations, coque, écrans | **fait** (PR n° 4, mergée le 2026-11-24) |
| P2-M14 | V2.2 : stockage en ligne et comptes (Supabase, code e-mail, document par compte, règles testées) | **fait** (PR n° 9, en production) |
| P2-M15 | V2.2 : synchronisation automatique (fusion à trois voies, conflits présentés, hors-ligne, copies) | **fait côté code** (branche `claude/pensive-volta-vnm9dn`) ; essai sur deux appareils par Romain en attente |
| P2-M16 | V2.3 : Agenda téléphone, installation, export .ics | **fait côté code** (branche `claude/agenda-mobile-pwa-cd03d9`) ; essai sur iPhone par Romain en attente |
| P2-M17 | V2.4 : révisions sans horaires (Aujourd'hui et Planning, fiches à cocher, « révisée N fois ») | **mergé dans `main`** (PR n° 13) ; essai sur iPhone par Romain en attente |
| P2-M18 | V2.4 : chronomètre (temps de révision mesuré, `studySessions`, schéma 10) | **mergé dans `main`** (PR n° 14, 2026-12-01, à la demande de Romain, avant son essai sur iPhone) ; essai sur iPhone en attente (guide 15) |
| P2-M19 | V2.4 : niveaux de maîtrise 0 à 4 par chapitre, type de matière, entraînements notés (schéma 11) | **mergé dans `main`** (PR n° 15) ; essai sur iPhone par Romain en attente |
| P2-M20 | V2.5 : type d'échéance « évaluation » (schéma 12, importance « Normale » à la création) | **mergé dans `main`** (`b978ae2`) ; QCM à passer à la main par Romain |
| P2-M21 | V2.5 : aperçu des chapitres et fiches, lecture plein écran, retour au même endroit | **mergé dans `main`** ; essai sur iPhone en attente |
| P2-M22 | V2.5 : carte du profil de prof résumée, profil complet en plein écran | **mergé dans `main`** ; essai sur iPhone en attente |

Ensuite (conception §12, modèle et effort par mission en §12.1) : **V2.4** P2-M17 et P2-M18 (mergés), P2-M19 (fait côté code, PR n° 15) ; **V2.5** P2-M20 à P2-M22 (en production), P2-M23 (profil d'élève et copies, prochaine mission : `Mission M23 V2.5`, Opus 5.5, effort élevé, prompt [`20`](prompts-et-consignes/20-prompt-m23-profil-eleve.md)) ; **V2.6** P2-M24 (Claude connecté), P2-M25 (tâches du soir) ; **V2.7** P2-M10 (cycle et suivi : notes, sommeil, temps d'écran saisi à la main) ; **V3** P2-M26 (refonte graphique avancée, couleur par matière) ; **V4** P2-M13 (Parcoursup, à remonter si besoin pour les vœux de janvier à mars : Q16). P2-M12 (mode séance) est absorbé par P2-M18.

## Décisions récentes (conception §13 et §14)
- 2026-12-01 (V2.5, P2-M20 à P2-M22) : `evaluation` = nouveau type d'échéance, **schéma 12 sans transformation** (un appareil en retard se met en pause au lieu de refuser le document), jamais de conversion des « autre » ; importance « Normale » proposée à la création seulement ; aperçu de 180 caractères et 3 blocs ; plein écran = routes hors de la coque, composant commun `FullScreenReader`, bouton aussi sur Chapitre et Fiche, retour par l'historique et position rétablie ; carte du prof : 3 attentes et 3 pièges, notes de méthode dans le profil complet.
- 2026-12-01 (P2-M19) : type de matière `Subject.kind?` (suggestion pré-cochée, jamais silencieuse ; **SES et EPS sans suggestion**) ; niveau saisi stocké, niveau 1 scientifique **dérivé et jamais stocké** ; `status` et niveau **indépendants** ; entraînements = sessions avec `level?` et `note?`, proposés pour les matières littéraires ; un entraînement ne change jamais le niveau du chapitre (proposition « Mettre le chapitre au niveau N ») ; ancien « Maîtrise du chapitre » renommé « Statut du chapitre » ; schéma 11.
- 2026-11-30 (P2-M18) : chronomètre sobre (anneau, sans jeu ni son) ; carte dans Aujourd'hui + barre ailleurs ; session au jour du départ ; « Cocher la fiche » proposé, jamais automatique ; matière supprimée = sessions supprimées, fiche ou chapitre supprimé = lien retiré ; lignes sans heure (Aujourd'hui, Agenda jour) ; confirmation au-delà de 4 h ; chronomètre propre à chaque appareil ; schéma 10.
- 2026-11-30 (P2-M17) : « Révisions du jour » = fiches du programme des 2 prochains DS, moins maîtrisées d'abord, cochées restent en place ; « révisée N fois » = **jours cochés** (`reviewedOn?`), pas un compteur (décoche exacte, fusion par union) ; DS sans programme = « programme à préciser » (plus « toute la matière ») ; DS comptés : DS, composition, bac blanc ; pas d'indice d'urgence ; schéma 9, P2-M18 prendra 10.
- 2026-11-30 (P2-M16) : liste jour par jour pour la semaine et points de couleur pour le mois sous 1024 px, appui long et balayage, export .ics (sans séances ni cours fixes, un seul fichier, UID stables), barre d'état noire, champs à 16 px ; abonnement webcal = idée pour plus tard.
- 2026-11-29 (P2-M15) : synchronisation automatique par **fusion à trois voies champ par champ** (base dans IndexedDB, repli sur l'historique du serveur, sinon rien supprimé) ; pas de temps réel ; pas de SQL `002` ; matière supprimée mais encore utilisée : gardée automatiquement ; guide Brevo (code à 6 chiffres) écrit, à brancher par Romain.
- 2026-11-29 (P2-M14) : **Supabase** (Q15 tranchée) ; un document `AppData` versionné par compte, écriture refusée si le compte a changé entre-temps, 5 versions gardées sur le serveur ; connexion par code e-mail (et lien) ; inscriptions fermées ; deux projets (production, dev) ; échanges explicites jusqu'à P2-M15.
- 2026-11-29 : **révisions sans horaires** (fiches à cocher, Planning = les 2 prochains DS (glissants) + leurs fiches, planificateur retiré de l'interface sans supprimer de données) ; chronomètre pour mesurer le temps ; stockage et comptes en premier, plusieurs comptes dès le départ ; pas d'agent IA dans l'app (Claude accède aux données de l'extérieur, compte de Romain) ; module « Cycle et suivi » activé par compte ; V3 = refonte graphique avancée.
- 2026-11-25 : parité des semaines « Suivre le numéro de semaine » (facultatif, version de données 7) pour les lycées qui repartent en « paire » au Nouvel An.
- 2026-11-24 : identité V2 bleu → violet → rouge (goût de Romain), rouge de la marque distinct du rouge d'urgence.
- 2026-11-24 : V2 en un bloc (clair + sombre manuel, police dédiée, illustrations, animations) ; le thème vit dans la clé `dashboard-cours:theme`, hors du store ; V3 = serveur et comptes, V3.1 = téléphone, V4 = idées.
- 2026-11-23 : versions V1 / V2 / V3 ; 29 février → 28 ; import jusqu'à 5 Mo ; copie avant migration ; P2-M6 fait avec la V1 (préférences facultatives, inactives par défaut).
- L'**Agenda** (vues jour, semaine, mois, liste) remplace Semaine ; il contient un **bilan du soir** (journal du jour + devoirs analysés localement, ajoutés au calendrier).
- Composants faits maison ; vacances saisies à la main ; parité par une semaine de référence ; un événement avec horaire bloque la révision par défaut.
- Idées retenues après l'Agenda : notes et moyennes avec graphiques, formules (KaTeX), mode séance, Parcoursup.

## Questions encore ouvertes
1. ~~Q3~~ : export .ics tranché le 2026-11-30 (fait en P2-M16).
2. **Q4** : dépendance KaTeX pour les formules (à confirmer au jalon P2-M11).
3. **Q16** : Parcoursup avant la fin des V2.x ? (Q15 tranchée : Supabase.)
4. **Q18** : accès de Claude aux données (voir P2-M24). Tranchées le 2026-11-29 : passes remplacées par « révisée N fois » (Q17), échelle de maîtrise littéraire 0 à 4 (Q19), Planning = 2 prochains DS (Q20). Mises en œuvre en P2-M17 (2026-11-30) ; Q20 **confirmée par Romain le 2026-11-30** : DS, composition et bac blanc comptent comme DS.

## Où lire quoi dans conception.md

| Sujet | Sections |
|---|---|
| Vision, principes, utilisateur | §1, §2 |
| Ce qui existe, écran par écran | §3 |
| Architecture, routes, PWA, tests | §4 |
| Modèle de données, persistance, migrations | §5 |
| Stockage en ligne, comptes, règles du serveur, synchronisation | §5.6, `docs/supabase/`, `prompts-et-consignes/08-stockage-en-ligne.md`, `10-synchronisation.md` |
| Modifier le planificateur | §6.1, §11, §12 |
| Import / export, contrat avec le chat Claude | §6.2, §6.3, `docs/examples/README.md`, `docs/prompts-et-consignes/` |
| Protection des données, mise en production | §5.4, §5.5, §8.4 |
| Markdown des fiches | §6.4, §14 Q4 |
| Règles de code, définition de « terminé », pièges | §7 |
| Façon de travailler ensemble, modèle de prompt | §8 |
| Prompt d'une mission, titre de session, modèle et effort | §8.6, §12.1 |
| Couleurs, composants, accessibilité, refonte | §9, §10.3 |
| Planning interactif | §10.1, §12 (P2-M1, P2-M2) |
| Agenda | §10.2, §14 Q1 à Q3 |
| Vacances, semaines paires, préférences | §10.4, §12 (P2-M3, P2-M6) |
| Idées à valider | §10.5, §14 Q9 |
| Feuille de route, modèle et effort par mission | §12, §12.1 |
| Limites connues, écarts avec la SPEC | §11 |
| Décisions déjà prises | §13 |

## Pièges rapides
- **Sur le PC de Romain** : le dossier `.claude/worktrees/` (ancienne copie d'une session) fait échouer `npm run lint` et `npm run test` ; lancer `npx eslint . --ignore-pattern ".claude/**"` et `npx vitest run --exclude ".claude/**"` (sans effet sur Vercel ni sur les sessions cloud).
- **Node introuvable** (Windows) : `$env:Path = "C:\Program Files\nodejs;" + $env:Path` (PowerShell).
- **Tests** : l'avertissement `ExperimentalWarning: localStorage` est normal (corrigé dans `src/test/setup.ts`).
- **Après un déploiement** : recharger la page (service worker). Vérifier la production en lecture seule.
- **Fin de jalon** : mettre à jour conception §12 (statut), §16 (journal) et ce résumé.
