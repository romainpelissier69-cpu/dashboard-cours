# Dossier de conception — Dashboard Cours

> Document maître du projet : ce qui existe, comment c'est construit, nos règles et tout ce qui est prévu.
> Il se lit **par sections** (voir §0). Au début de chaque session, lire d'abord le résumé : [conception-resume.md](conception-resume.md).
> Dernière mise à jour : 2026-12-28 (**P2-M27 nettoyage, V3.1** : programme des DS automatique, une seule échelle 0 à 4 pour les chapitres, recherche générale, Importer rangé dans Paramètres ; version 3.1.0, PR n° 27, **mergée dans `main` et en production le 2026-12-29**, connecteur redéployé (version 5) ; §3.2, §3.3, §4.2, §5.1, §6.3, §6.6, §9.6, §11, §12, §13, §16). Avant : 2026-12-21 (cadrage de la suite de la V3 : **P2-M27** nettoyage, V3.1, et **P2-M28** révisions, V3.2 ; prompts [`30`](prompts-et-consignes/30-prompt-m27-nettoyage-v3-1.md) et [`31`](prompts-et-consignes/31-prompt-m28-revisions-v3-2.md) prêts à lancer ; §8.6, §12, §12.1, §13, §14, §16). Avant : 2026-12-02 (V2.6, version 2.6.1 : **P2-M25 bilan du soir** : outil `get_evening_review`, option `progress` de `write_items`, tâche planifiée de Claude à 19 h, consigne et guide `25` ; §5.6, §6.3, §11, §12, §13, §16). Avant : 2026-12-02 (V2.6 : **P2-M24 Claude connecté** : connecteur MCP dans une Edge Function Supabase, OAuth de Supabase Auth, page de consentement, carte « Claude connecté », script `003` ; §3.2, §4, §5.5, §5.6, §6.3, §11, §12, §13, §14, §16). Avant : 2026-12-01 (V2.5 : P2-M20 type « évaluation », P2-M21 aperçu et plein écran, P2-M22 profil de prof résumé et complet ; §3.2, §5, §6.2, §9.2, §12, §13). Avant : 2026-11-29 (P2-M15 : synchronisation automatique, V2.2 livrée côté code ; §5.6). Avant : P2-M14 stockage en ligne et comptes, en production. Avant : feuille de route réorganisée (V2.2 à V3, §12.1). Phase 1 terminée le 2026-11-18 (jalons M0 à M8, commit `eda99c8`).

**Sommaire** : §0 Mode d'emploi · §1 Vision et principes · §2 L'utilisateur · §3 État actuel (phase 1) · §4 Architecture · §5 Modèle de données · §6 Algorithmes et contrats · §7 Règles de code et qualité · §8 Collaboration Romain ↔ Claude · §9 Design system · §10 Phase 2 · §11 Limites connues · §12 Feuille de route · §13 Décisions · §14 Questions ouvertes · §15 Glossaire · §16 Journal

---

## §0 Mode d'emploi

### §0.1 Rôle de ce document
`conception.md` est la référence unique du projet. Il décrit le code **tel qu'il est**, pas tel qu'il était prévu : quand la spécification initiale et le code divergent, l'écart est noté en §11.

### §0.2 Les autres documents

| Document | Rôle | Quand le lire |
|---|---|---|
| [`../CLAUDE.md`](../CLAUDE.md) | Consignes courtes, chargées automatiquement par Claude Code | Toujours (automatique) |
| [`conception-resume.md`](conception-resume.md) | Résumé de ce document (150 lignes maximum) | Au début de chaque session |
| `conception.md` (ce document) | Référence complète | Seulement les sections utiles à la tâche (table en fin de résumé) |
| [`SPEC.md`](SPEC.md) | Spécification historique de la v1 (contrat des jalons M0 à M8), conservée telle quelle | Pour l'intention initiale de la v1 |
| [`examples/README.md`](examples/README.md) | Contrat d'import et fichiers d'exemple | Dès qu'on touche à l'import |
| [`prompts-et-consignes/`](prompts-et-consignes/README.md) | Guide d'utilisation : consigne du Projet Claude, prompts du soir, transfert PC ↔ téléphone | Dès qu'on touche à l'import ou à l'export |
| [`../README.md`](../README.md) | Mode d'emploi utilisateur et commandes | — |

### §0.3 Citer et mettre à jour
- On cite ce document par section : « conception §6.1 ». On cite la spécification initiale par « SPEC §6 ».
- **À la fin de chaque jalon**, Claude met à jour :
  - §12 (statut et commit du jalon) ;
  - §16 (journal) ;
  - [`conception-resume.md`](conception-resume.md) (état actuel, jalon en cours) ;
  - §3 si une fonctionnalité est livrée, §11 si une limite est levée ou découverte ;
  - §13 pour toute décision prise, §14 pour toute question qui reste à trancher.
- Romain valide en relisant le résumé de fin de jalon.
- En cas de désaccord : `conception.md` fait foi sur `conception-resume.md`. Pour la v1, `SPEC.md` décrit l'intention initiale et `conception.md` ce qui a réellement été construit.

---

## §1 Vision et principes

### §1.1 Objectif
- **Aujourd'hui** : rendre l'organisation des cours de Terminale simple et automatique : matières, fiches de révision, échéances (DS, compositions, oraux), emploi du temps et planning de révision calculé tout seul.
- **À long terme** : un « tableau de bord de ma vie », avec d'autres modules (sport, projets, argent, temps d'écran, graphiques). L'architecture le prévoit : un dossier `src/features/<module>` par module et une navigation pilotée par des données ([`../src/app/navigation.ts`](../src/app/navigation.ts)).

### §1.2 Principes
1. **Local d'abord** : les données restent dans le navigateur (localStorage via Zustand `persist`). Ni compte, ni serveur, ni appel réseau **jusqu'à la V3** (stockage en ligne et comptes, §12) ; même alors, l'application restera utilisable hors-ligne à partir de la copie locale.
2. **Calculs déterministes** : aucune IA dans l'application. Claude intervient à côté, dans un chat, et ses productions arrivent par l'import JSON (§6.3).
3. **Interface en français** ; code, noms de fichiers et commits en anglais.
4. **Installable et hors-ligne** (PWA).
5. **Simple, rapide, lisible** ; l'esthétique premium arrive en phase 2 (§10.3), en passant par les tokens de design.
6. **Les données sont précieuses** : export JSON, rappel de sauvegarde, import qui ne supprime jamais rien, migrations du stockage.
7. **Accessible** : clavier, contrastes vérifiés, libellés, animations réduites sur demande du système.

### §1.3 Toujours hors périmètre (jusqu'à décision contraire)
IA dans l'application, comptes et authentification, serveur, synchronisation multi-appareils (§14 Q6), notifications push (§14 Q12).

---

## §2 L'utilisateur et sa façon de travailler
Profil général, sans donnée personnelle (règle §8.3).

- **Qui** : un élève de Terminale (spécialités scientifiques), qui prépare ses DS, ses compositions et le bac.
- **Appareils** : un PC Windows (Chrome ou Edge, application installée) comme poste principal, et un téléphone pour suivre les sessions à distance et consulter.
- **Routine visée** :
  1. le soir, il rédige ou améliore ses fiches avec un **Projet Claude** (chat) ;
  2. il copie le bloc JSON produit dans l'écran Importer ;
  3. il régénère le planning ;
  4. le lendemain, il coche ses séances dans « Aujourd'hui ».
- **Communication** : messages souvent **dictés à la voix**, donc avec des erreurs de transcription (§8.1). Il préfère que Claude avance en autonomie et le prévienne seulement s'il est bloqué. Il veut des réponses courtes.
- **Besoins clés** : savoir quoi réviser aujourd'hui, ne rater aucune échéance, équilibrer révisions et sport, et, plus tard, une interface vraiment belle.

---

## §3 État actuel : la phase 1 livrée

### §3.1 Jalons

| Jalon | Contenu | Commit |
|---|---|---|
| — | Spécification et consignes initiales | `50f07cc` |
| M0 | Squelette Vite + React + TS + Tailwind, PWA (manifest, icônes, hors-ligne), `HashRouter`, mise en ligne Vercel | `57e8e0b` |
| — | Autorisation d'enchaîner plusieurs jalons par session (CLAUDE.md, SPEC) | `80ae947` |
| M1 | Schémas zod, store persistant et migrations, export/import de sauvegarde, écran Paramètres, rappel de sauvegarde, barre latérale | `12616c8` |
| M2 | Matières, fiches (Markdown, éditeur avec aperçu, statuts), profils de profs | `2f42927` |
| M3 | Échéances : CRUD, périmètre de fiches, compte à rebours, tri | `d2559f1` |
| M4 | Écran Semaine : grille, créneaux fixes multi-jours, indisponibilités ponctuelles | `48adcfe` |
| M5 | Planificateur pur (SPEC §6) et écran Planning | `4538238` |
| M6 | Écran Aujourd'hui : séances du jour, prochaines échéances, alertes | `087a5f7` |
| M7 | Écran Importer complet : aperçu, erreurs claires, contexte pour Claude, exemples | `0d95dae` |
| M8 | Finitions : palette de la SPEC §8, états vides, accessibilité, README | `eda99c8` |

### §3.2 Fonctionnalités écran par écran
> Mis à jour après les finitions de la V1 (2026-11-23). Ordre du menu : Aujourd'hui, Agenda, Planning, Échéances, Matières, Paramètres (« Cycle et suivi » juste avant quand il est activé ; « Importer » est dans Paramètres depuis P2-M27).

| Route | Écran | Ce qu'il fait |
|---|---|---|
| `/` | Aujourd'hui ([`HomePage.tsx`](../src/app/pages/HomePage.tsx)) | Carte « Devoirs » (en retard, à rendre aujourd'hui, pour demain, à cocher ; lien vers le bilan du soir) ; encart « Premiers pas » tant qu'il n'y a aucune matière ; **« Révisions du jour » (P2-M17, V2.4)** : les fiches (ou chapitres) du programme des 2 prochains DS à **cocher**, **sans heure**, les moins maîtrisées d'abord puis le DS le plus proche, dix à faire au plus, celles déjà cochées restent en place, « Voir tout » vers le Planning ; « DS à venir » ou « Programme à préciser » avec un lien quand il n'y a rien à cocher ; bandeau : tuile « Révisées » (cochées aujourd'hui), jours avant la prochaine échéance, fiches « à revoir » ; 5 prochaines échéances avec compte à rebours (une **évaluation** y apparaît comme une échéance, badge « Évaluation », P2-M20) ; **carte « Chronomètre » (P2-M18)** : matière puis type = démarrage (chapitre ou fiche facultatif), anneau d'un tour par 25 min, Pause, Reprendre, Arrêter, « Saisir à la main » ; **« Cette semaine »** : minutes par jour (`AnimatedBars`, semaines précédentes), temps par matière, bilan de la semaine, « Temps révisé aujourd'hui » avec les sessions du jour à corriger (durées seulement, jamais d'heure). Plus de séances, de minutes prévues, d'alerte « Surcharge » ni de bandeau « Régénérer »; **V3.1 (P2-M27)** : le programme d'un DS est rempli tout seul (§6.6), les chapitres se trient par niveau (non évalué d'abord), la carte « Demander conseil à Claude » est repliée en une ligne |
| `/agenda` | Agenda ([`AgendaPage.tsx`](../src/features/agenda/AgendaPage.tsx)) | Vues **jour** (par défaut sur téléphone), **semaine** (par défaut ailleurs), **mois, liste** (`?vue=…&date=…`) ; une évaluation (P2-M20) s'affiche comme les autres échéances, libellé « Évaluation » dans le panneau et l'export .ics ; filtres par catégorie (échéances, devoirs, perso, rendez-vous, sorties, anniversaires, autre ; le filtre « Révisions » a disparu avec les séances, P2-M17). Semaine et jour : grille interactive ([`WeekGrid.tsx`](../src/features/schedule/WeekGrid.tsx)) avec cours, indisponibilités, échéances et événements (plus de séances de révision, qui restent dans les données) ; clic = édition sur place, clic droit / « … » / touche Menu / appui long = menu, clic sur une case vide = création (événement, indisponibilité ou créneau fixe), glisser-déposer et redimensionnement (pas de 15 min, 5 min avec Alt), mode « Déplacer » au clavier et au toucher, « cette fois seulement / toutes les semaines », Ctrl+Z et « Annuler ». Semaine : listes des créneaux et indisponibilités repliées sous la grille. Jour : ligne **« Temps révisé : 1 h 20 »** et sessions du jour, sans heure ni bloc dans la grille (P2-M18), puis **bilan du soir** (journal du jour + devoirs analysés, aperçu modifiable, « Ajouter au calendrier »). Mois : grille avec 3 éléments par jour et panneau du jour. Liste : 60 jours à venir. **Sous 1024 px (téléphone, tablette, P2-M16)** : en-tête compact (précédent, aujourd'hui, suivant, « + », « ⋯ » avec Bilan du soir et Exporter .ics), filtres repliés, semaine = **liste jour par jour** ([`WeekList.tsx`](../src/features/agenda/WeekList.tsx)), mois = **points de couleur** et liste du jour touché dessous ([`MonthCompact.tsx`](../src/features/agenda/MonthCompact.tsx)), appui long = menu, balayage = période suivante ou précédente (semaine, mois, liste) ; la vue Jour garde la grille |
| `/semaine` | — | Redirection vers `/agenda?vue=semaine` |
| `/planning` | Planning ([`PlanningPage.tsx`](../src/features/planner/PlanningPage.tsx)) | **P2-M17 (V2.4)** : les **2 prochains DS** (DS, composition, bac blanc ; une **évaluation** n'en fait pas partie, P2-M20 ; glissants : dès qu'un DS est passé, le suivant entre) et, sous chacun, ses chapitres au programme (sinon ses fiches), à **cocher**, avec statut et « révisée N fois », **sans heure ni séance** ; un DS sans programme affiche « Programme à préciser » avec un lien vers Échéances ; état vide « Pas de DS à venir » avec un lien pour ajouter une échéance. Plus de bouton « Générer », d'alertes de temps, de séances ni de graphique de séances ; le **niveau** (« Niv. N ») s'affiche à côté du statut des chapitres (P2-M19), le tri reste celui du statut ; **depuis le 2026-12-01** : en plus des 2 prochains DS, **la semaine de composition** (toutes les compositions de la semaine, une par matière) apparaît dès **5 semaines** avant son lundi (`COMPOSITION_LEAD_DAYS` = 35), donc celles du trimestre 2 et celles du trimestre 3 en avril-mai ; leurs cartes ont un fond framboise (ton `accent`); **V3.1 (P2-M27)** : programme automatique avec sa règle (« chapitres depuis le DS du 28 novembre ») et « Corriger » ; un chapitre affiche son niveau ou « Non évalué », plus de statut ; tri par niveau |
| `/echeances` | Échéances ([`DeadlinesPage.tsx`](../src/features/deadlines/DeadlinesPage.tsx)) | Liste à venir (la plus proche d'abord) et passées repliées ; compte à rebours coloré ; création et édition en place (type, importance, date, heure, durée, périmètre de fiches) ; type **« Évaluation »** (P2-M20 : QCM, contrôle sur 10) : à la **création**, le choisir met l'importance à « Normale » tant qu'elle n'a pas été changée à la main ; modifier une échéance existante ne change jamais son importance ; une ancienne échéance « Autre » se passe en « Évaluation » à la main; **V3.1 (P2-M27)** : dans le formulaire, « Programme à réviser » = **Automatique** (liste montrée, mise à jour toute seule) ou **Je choisis** (chapitres cochés, pré-remplis avec la liste automatique) ; préparation en chapitres au niveau 3 ou plus ; `?programme=<id>` ouvre le formulaire, `?voir=<id>` défile jusqu'à une échéance |
| `/matieres` | Matières ([`SubjectsPage.tsx`](../src/features/subjects/SubjectsPage.tsx)) | Liste des matières (couleur, coefficient, nombre de fiches et de fiches « à revoir ») ; création; **V3.1 (P2-M27)** : champ « Chercher dans mes cours » (ouvre la recherche filtrée sur « Cours ») et carte repliable « N chapitres à évaluer » (0 à 4 en un appui, 5 lignes puis « Voir les N autres », ancien statut rappelé, « Annuler ») |
| `/matieres/:subjectId` | Page matière ([`SubjectPage.tsx`](../src/features/subjects/SubjectPage.tsx)) | Modifier ou supprimer la matière (en cascade) ; temps chronométré total dans l'en-tête (P2-M18) ; fiches triées par date de cours ; nouvelle fiche ; profil du prof (attentes, pièges, notes de méthode) ; **type de matière** (scientifique ou littéraire, P2-M19) dans le formulaire (suggestion pré-cochée d'après le nom, jamais appliquée sans validation) ; chaque chapitre affiche son **niveau** (« Niv. N ») à côté de son statut ; **aperçu** (P2-M21) : sous chaque chapitre et chaque fiche, les premières lignes en gris (180 caractères au plus, 3 blocs, jamais coupées dans une formule, un tableau ou un bloc de code ; titres, tableaux et code sautés ; liens en texte), et un bouton **« Plein écran »** (icône sur téléphone) quand il y a un cours ; au retour du plein écran, la page revient à la **même position** et le focus sur le même bouton ; **carte du profil de prof** (P2-M22) : 3 attentes et 3 pièges au plus (« + N autres »), « Notes de méthode : à lire dans le profil complet » ou « Pas encore de notes de méthode », bouton icône en haut à gauche et « Voir le profil complet » ; **P2-M23** : la carte du prof devient une carte à **deux onglets** « Prof » \| « Mon profil » (onglet retenu pour l'onglet du navigateur) ; « Prof » garde le profil résumé et liste les **copies de référence** (« Ajouter ») ; « Mon profil » = points forts, points faibles, notes en Markdown ; carte **« Copies et sujets »** : filtres Tout, Copies, Sujets, miniature, titre, type, date, nombre de fichiers, note (« 14,5/20 »), « Ajouter » |
| `/chapitres/:chapterId` | Chapitre ([`ChapterPage.tsx`](../src/features/chapters/ChapterPage.tsx)) | Cours en Markdown ; « Révisé aujourd'hui » (le statut à revoir / moyen / maîtrisée a disparu de l'écran en V3.1, P2-M27) ; **niveau de maîtrise 0 à 4** (P2-M19, [`ChapterMastery.tsx`](../src/features/mastery/ChapterMastery.tsx)) : cinq gros boutons réglés d'un pouce, libellé complet du niveau choisi (mots scientifiques ou littéraires selon la matière), « Retirer le niveau » ; tant que la matière n'a pas de type, deux boutons (suggestion pré-cochée) à valider d'abord ; **niveau 1 automatique** d'un chapitre scientifique dont toutes les fiches (au moins une) sont maîtrisées (jamais stocké, les boutons sous 1 sont alors grisés) ; carte **« Entraînements »** (matières littéraires, ou dès qu'il y en a) : date, durée, niveau, note, jamais d'heure, « Ajouter » et correction ; fiches du chapitre |
| `/fiches/:ficheId` | Fiche ([`FichePage.tsx`](../src/features/fiches/FichePage.tsx)) | Lecture Markdown ; statut (à revoir, moyen, maîtrisée) ; « Dernière révision · révisée N fois » et un bouton « Révisée aujourd'hui » qui coche ou décoche le jour (P2-M17, même chose sur la page d'un chapitre) ; « X min chronométrées » et bouton « Chronométrer » (P2-M18 ; pour un chapitre, ses fiches comptent) ; éditeur avec aperçu en direct ; mots-clés ; bouton « Plein écran » (P2-M21) |
| `/chapitres/:chapterId/plein-ecran`, `/fiches/:ficheId/plein-ecran` | Lecture plein écran ([`ReaderPages.tsx`](../src/features/reader/ReaderPages.tsx), P2-M21) | Hors de la coque (ni barre latérale ni barre du bas) : barre « Retour », titre, thème ; colonne de lecture large (bord à bord sur téléphone), Markdown un peu plus grand ; « Retour » ou Échap revient à la page d'origine (un pas en arrière dans l'historique, sinon la page Matière) ; cours vide ou élément introuvable : message et lien |
| `/matieres/:subjectId/profil` | Profil complet du prof ([`ReaderPages.tsx`](../src/features/reader/ReaderPages.tsx), P2-M22) | Même lecture plein écran : nom, date de mise à jour, toutes les attentes et tous les pièges (deux colonnes sur ordinateur), notes de méthode en Markdown dans un cadre, puis les **copies de référence** avec leur analyse (P2-M23) ; sans profil : message et lien vers la page Matière |
| `/matieres/:subjectId/copies/nouvelle?type=…` | Nouvelle copie ([`CopyPages.tsx`](../src/features/copies/CopyPages.tsx), chargé à la demande, P2-M23) | Type (copie, sujet d'entraînement, copie de référence), échéance (remplit titre et date), titre, date, note sur un barème (« 14,5 » sur « 20 »), coefficient (copie seulement), chapitres, analyse en Markdown (modèle « Ce qu'elle réussit / Ce dont m'inspirer » pour une référence) ; **« Photos ou PDF »** : limites affichées **avant** tout choix, « Prendre une photo » (appareil photo) et « Choisir des fichiers » (photothèque, Fichiers), chaque fichier vérifié au choix (type, taille, 20 au plus) ; référence : rappel « cache son nom » et case **« J'ai masqué le nom de l'élève sur chaque fichier »** obligatoire avant l'envoi ; sans compte, hors ligne ou sans service : le texte reste utilisable, l'envoi est remplacé par une explication |
| `/copies/:copyId` | Copie ([`CopyPages.tsx`](../src/features/copies/CopyPages.tsx), P2-M23) | Détails (note, coefficient, échéance, chapitres ; en premier sur téléphone), fichiers en miniatures (adresses signées de 10 min), « Retirer » un fichier (confirmation, « Annuler »), « Ajouter des fichiers », « Plein écran », analyse ; « Modifier », « Supprimer » (confirmation qui annonce l'effacement des fichiers, toast « Annuler ») |
| `/copies/:copyId/plein-ecran?f=N` | Copie en plein écran ([`CopyPages.tsx`](../src/features/copies/CopyPages.tsx), hors de la coque, P2-M23) | Toutes les pages en grand l'une sous l'autre (pincer pour zoomer), « Page N sur M », un PDF s'ouvre dans la visionneuse du téléphone (« Ouvrir le PDF »), puis l'analyse ; ouvert sur la page N ; « Retour » et Échap comme les autres lectures plein écran |
| `/connexion-claude?authorization_id=…` | Consentement de Claude ([`ClaudeConsentPage.tsx`](../src/features/connector/ClaudeConsentPage.tsx), hors de la coque, chargé à la demande, P2-M24) | Ouverte par Supabase Auth quand Claude demande l'accès (`/?authorization_id=…`, redirigé par [`main.tsx`](../src/main.tsx)) : connexion par code e-mail si besoin, nom du client, accès demandé en clair (« lire et modifier tes cours », « voir les photos et PDF de tes copies, quand tu le lui demandes »), limites (rien supprimer, ni changer les paramètres), adresse de retour, **avertissement si elle n'est pas claude.ai ou claude.com** ; « Autoriser » ou « Refuser » renvoient à Claude ; déjà autorisé : retour direct ; demande expirée expliquée |
| `/import` | Importer ([`ImportPage.tsx`](../src/features/importer/ImportPage.tsx)) | Coller un bloc ou charger un fichier (5 Mo au plus : sauvegarde complète, ou copie de sécurité d'avant migration) ; aperçu élément par élément ; bloc coupé reconnu ; erreurs en français ; « Copier les erreurs pour Claude » ; « Garder mes statuts de révision » (statut, dernière révision et jours de révision) ; « Contexte pour Claude » ; plus de « Régénérer le planning » après l'import (P2-M17); **V3.1 (P2-M27)** : ouvert depuis Paramètres → Sauvegarde et import (plus d'entrée dans le menu), lien de retour vers Paramètres |
| `/parametres` | Paramètres ([`SettingsPage.tsx`](../src/features/settings/SettingsPage.tsx)) | **Compte en ligne** (V2.2, §5.6 : connexion par code e-mail ; premier échange « Envoyer mes données » ou « Récupérer depuis mon compte », ou « Fusionner les deux » ; puis interrupteur « Synchronisation automatique » et état ; déconnexion) ; **Sauvegarde et import** : export JSON, restauration d'une sauvegarde, import d'un bloc de Claude ; **Stockage** (espace utilisé, alerte à 70 %, place prise par les photos et PDF des copies dans le compte (P2-M23), protection contre l'effacement, copies de sécurité d'avant migration et d'avant synchronisation, et les 10 dernières copies de synchronisation, à télécharger) ; calendrier scolaire (périodes de vacances, parité des semaines) ; **heures affichées dans l'agenda** (`dayStart`, `dayEnd` ; les autres réglages du planificateur ne s'affichent plus depuis P2-M27 mais restent dans les données) ; **Claude connecté** (P2-M24, [`ClaudeConnectionSection.tsx`](../src/features/connector/ClaudeConnectionSection.tsx), chargé à la demande, sous « Compte en ligne ») : connecté ou non (nom du client, date de l'autorisation), **10 dernières modifications de Claude** (date, résumé, raison), **« Déconnecter Claude »** (confirmation, accès révoqué dans Supabase Auth) |
| `/suivi?onglet=…` | Cycle et suivi ([`TrackingPage.tsx`](../src/features/tracking/TrackingPage.tsx), chargé à la demande, P2-M10, V2.7) | **Route seulement si le compte a activé le module** (`Settings.cycleTracking`, Paramètres → Cycle et suivi, en bas) ; sinon l'adresse ramène à l'accueil et rien n'apparaît dans le menu ni sous « Plus ». Onglets **Notes** (moyenne générale « estimation », barres par matière sur 20 avec « — », évolution des 12 dernières notes, liste ; saisie sur N avec coef., virgule acceptée, échéance passée facultative ; les copies notées comptent sans ressaisie), **Sommeil** (saisir ou corriger la nuit dernière, 7 ou 30 jours : durée moyenne, régularité « ± min », qualité, barres, heures de coucher et de lever), **Écran** (saisir ou corriger hier, aide « où lire le chiffre sur l'iPhone », moyenne, appli la plus utilisée, barres), **Croisements** (5 comparaisons, « pas assez de données » sous 7 paires) |
| `/synchro` | Synchronisation ([`SyncPage.tsx`](../src/features/account/SyncPage.tsx), chargé à la demande) | V2.2 (P2-M15, §5.6) : état de la synchronisation, « Synchroniser maintenant », éléments à régler (les deux versions, « Garder cette version », « Garder les deux » pour une fiche ou un chapitre), suppressions nombreuses à confirmer, éléments gardés automatiquement. Ouvert par le nuage de la coque |
| `*` | — | Redirection vers `/` |

### §3.3 Comportements transversaux
- **Recherche générale** (V3.1, P2-M27, [`SearchHost.tsx`](../src/features/search/SearchHost.tsx)) : loupe dans l'en-tête du téléphone, petite loupe en bas de la barre latérale, au-dessus de la ligne d'« Apparence », qui se déroule en champ au survol (retouche du 2026-12-29), **Ctrl+K** ou ⌘K, champ de Matières (même recherche, filtre « Cours »). Fiches, chapitres, matières, échéances, devoirs et événements, copies ; filtres Tout / Cours / Dates ; 5 résultats par groupe puis « Voir les N autres » ; flèches et Entrée ; champ vide = 5 derniers cours ouverts **sur cet appareil** (`dashboard-cours:recent`). **Jamais** cherchés : « Cycle et suivi », le journal du soir, les points faibles de « Mon profil » ; la note d'une copie n'est pas montrée. « Retour », Échap et « Fermer » la ferment ; « Retour » après un résultat revient à l'écran de départ.
- **Rappel de sauvegarde** : affiché quand il y a des données et aucun export depuis plus de 7 jours, sauf sur Paramètres ([`BackupReminder.tsx`](../src/features/settings/BackupReminder.tsx)).
- **Stockage persistant** : l'application demande `navigator.storage.persist()` au démarrage ([`main.tsx`](../src/main.tsx)) ; Paramètres → Stockage affiche s'il est accordé.
- **Annonce de mise à jour** : quand un nouveau service worker prend la main, un bandeau « Nouvelle version disponible » propose de recharger ; jamais de rechargement automatique ([`UpdateNotice.tsx`](../src/app/UpdateNotice.tsx)).
- **Copie avant migration** : voir §5.4.
- **Synchronisation automatique** (V2.2, P2-M15) : un nuage dans la coque (en haut sur téléphone, en bas de la barre latérale sur ordinateur) indique « À jour », « Synchro… », « Hors-ligne », « N à régler »… et mène à `/synchro` ; caché tant que le navigateur n'est pas relié à un compte (§5.6).
- **Accessibilité** :
  - bouton « Aller au contenu » au premier Tab ;
  - titre d'onglet propre à chaque écran (« Planning · Dashboard Cours ») ;
  - focus visible partout ;
  - animations coupées si le système demande moins de mouvement.
- **Animations** : apparition des cartes, compte à rebours, listes (framer-motion).

### §3.4 Production et chiffres clés
- **URL** : https://dashboard-cours.vercel.app. Vercel déploie automatiquement la branche `main`. Pas de barre Vercel en production (vérifié).
- **Tests** : 34 fichiers, 301 tests Vitest, tous verts à la fin des finitions de la V1 et de P2-M6 (2026-11-23), dont le test figé [`frozenBackup.test.ts`](../src/store/frozenBackup.test.ts).
- **Build** : JS 638 kB (200 kB compressé), CSS 23 kB ; précache PWA de 16 fichiers (≈ 660 Kio). Vite signale un fichier de plus de 500 kB (§11, n° 13).

### §3.5 Limites
Voir §11.

---

## §4 Architecture

### §4.1 Stack (versions de `package.json`)

| Rôle | Outil |
|---|---|
| UI | React ^18.3.1, react-dom ^18.3.1 |
| Langage | TypeScript ^5.9.3 (mode `strict`, `noUnusedLocals`, `noUnusedParameters`) |
| Build | Vite ^7.3.8, @vitejs/plugin-react ^5.2.0 |
| Styles | Tailwind CSS ^3.4.19 (+ PostCSS, Autoprefixer) |
| Routage | react-router ^7.18.5 en `HashRouter` |
| État | Zustand ^5.1.0 + middleware `persist` |
| Validation | zod ^4.6.7 (locale française) |
| Dates | date-fns ^4.4.0 (locale `fr`) |
| Animations | framer-motion ^14.14.0 |
| Formules | katex ^0.19.1 (+ son extension `mhchem` pour la chimie), chargé à la demande, hors du JS initial (V2.1) |
| Police | @fontsource-variable/manrope ^5.3.0 (fichier latin seul, auto-hébergé, V2) |
| Icônes | lucide-react ^1.75.0 |
| PWA | vite-plugin-pwa ^1.3.0 (Workbox) |
| Stockage en ligne | @supabase/supabase-js ^2.119.2 (V2.2), **chargé à la demande** (fichier à part de 229 kB, 60 kB compressé), jamais dans le JS initial |
| Tests | Vitest ^3.2.7, jsdom ^26.1.0, Testing Library (react ^16, dom ^10, jest-dom ^6) ; @electric-sql/pglite ^0.6.1 (Postgres en mémoire : teste les règles du serveur, §5.6) |
| Lint | ESLint ^9.39.5 (configuration plate), typescript-eslint ^8, react-hooks ^5, react-refresh ^0.4 |
| Node | `engines` ≥ 20 (le PC de développement a Node 26) |

### §4.2 Arborescence commentée
```
src/
  main.tsx              point d'entrée ; demande le stockage persistant
  index.css             police Manrope (latin), Tailwind, styles de base (fond à halos, focus, sélection) et effets (.surface-card, .fx-*)
  app/                  coquille de l'application
    App.tsx             MotionConfig (mouvement réduit) + HashRouter + reflet qui suit le pointeur (ui/spotlight.ts)
    AppRoutes.tsx       table des routes
    Layout.tsx          barre latérale, « Aller au contenu », rappel de sauvegarde
    navigation.ts       entrées du menu (données)
    pages/HomePage.tsx  écran Aujourd'hui
  features/             un dossier par domaine : logique pure (<nom>.ts) + écrans
    account/            compte en ligne (V2.2, §5.6) : cloudSync.ts (document, comparaison, copies), cloudBackend.ts
                        (interface du service, erreurs), supabaseBackend.ts (chargé à la demande), syncActions.ts, AccountSection
    connector/          Claude connecté (P2-M24, §5.6) : connectorData.ts (lecture et écriture pures sur AppData), connectorTools.ts
                        (outils MCP), mcp.ts (JSON-RPC), connectorHttp.ts (HTTP, OAuth, appels Supabase avec le jeton de l'utilisateur),
                        claudeConnection.ts, ClaudeConsentPage et ClaudeConnectionSection (chargés à la demande)
    deadlines/          échéances (deadlines.ts : compte à rebours, tri, périmètre ; program.ts : programme automatique, P2-M27)
    fiches/             fiches (fiches.ts : statuts, tri, création)
    importer/           format d'import/export (importFormat.ts), contexte pour Claude (chatContext.ts)
    planner/            planificateur pur (planner.ts, conservé mais plus utilisé par l'interface depuis P2-M17), écran Planning (2 prochains DS)
    revisions/          P2-M17 : revisions.ts (jours de révision, 2 prochains DS, « Révisions du jour »), RevisionRow, ReviewToggle
    schedule/           semaine (schedule.ts : éléments du jour, colonnes parallèles), grille, formulaires
    search/             recherche générale (P2-M27) : search.ts (index, tri, extraits, pur), recent.ts (derniers ouverts), openSearch.ts,
                        SearchHost (fenêtre et champ), SearchResults (chargé à la demande), SearchTriggers (loupe et champs)
    settings/           Paramètres, sauvegarde et import, rappel, heures de l'agenda
    subjects/           matières (subjects.ts : couleurs, tri), page matière, profil du prof
  lib/                  fonctions pures partagées
    schemas.ts          schémas zod = source des types ; locale et messages d'erreur
    dates.ts, time.ts   dates locales, heures en minutes, intervalles
    markdown.ts         parseur Markdown maison (sans HTML)
    backup.ts, ids.ts, text.ts, color.ts, download.ts, clipboard.ts
  store/
    data.ts             AppData, PlanMeta, collections
    operations.ts       transitions pures AppData → AppData
    migrations.ts       clé de stockage, version, migrate()
    useAppStore.ts      store Zustand persistant (actions = opérations)
  test/                 setup Vitest, fixtures, resetStore
  ui/                   composants génériques + tokens de design
scripts/generate-icons.mjs   génère les icônes PWA (PNG) sans dépendance
scripts/deploy-connector.mjs regroupe (esbuild, déjà utilisé par Vite) et déploie la fonction claude-connector (P2-M24)
supabase/functions/claude-connector/index.ts   Edge Function (Deno) : 10 lignes qui branchent src/features/connector/connectorHttp.ts
public/                 favicon.svg et icônes
docs/                   SPEC.md, conception.md, conception-resume.md, examples/, prompts-et-consignes/, supabase/ (script SQL du serveur)
```

### §4.3 Flux des données
1. **Schémas** ([`schemas.ts`](../src/lib/schemas.ts)) : chaque entité est un schéma zod strict ; les types TypeScript en sont déduits (`z.infer`).
2. **Opérations pures** ([`operations.ts`](../src/store/operations.ts)) : chaque modification est une fonction `AppData → AppData`, testée sans React. Elles gèrent les suppressions en cascade (§5.2).
3. **Store** ([`useAppStore.ts`](../src/store/useAppStore.ts)) : chaque action applique une opération (`apply(op)`). `persist` enregistre les données et `planMeta`.
4. **Features** : la logique métier pure (`deadlines.ts`, `planner.ts`, `schedule.ts`…) calcule ce qu'il faut afficher ; les composants lisent le store par sélecteurs (`useAppStore(s => …)`, `useShallow(pickData)`) et appellent ces fonctions.
5. **UI** : composants de [`src/ui`](../src/ui) stylés uniquement par les tokens.

Depuis P2-M17, l'interface ne génère plus de planning : « Aujourd'hui » et « Planning » se calculent à chaque affichage à partir des échéances, des fiches et des chapitres ([`revisions.ts`](../src/features/revisions/revisions.ts)). Le planificateur (`planner.ts`, `generatePlan`, `planFingerprint`) et `planMeta` restent dans le code et les données, sans écran.

### §4.4 Routes et navigation
- Routes dans [`AppRoutes.tsx`](../src/app/AppRoutes.tsx) (tableau en §3.2), toutes sous `Layout`, sauf la lecture plein écran (`…/plein-ecran`, `/matieres/:subjectId/profil`, P2-M21 et P2-M22), rendue sans la coque.
- `HashRouter` : les adresses ressemblent à `/#/planning`. Recharger une sous-page ne donne jamais de 404, et aucune réécriture n'est nécessaire côté serveur.
- Le menu vient de [`navigation.ts`](../src/app/navigation.ts). `alsoActiveOn` met en surbrillance « Matières » quand on est sur une fiche.

### §4.5 PWA et mises à jour
- vite-plugin-pwa en mode `generateSW`, `registerType: 'autoUpdate'`, enregistrement injecté (`registerSW.js`). Tous les fichiers (js, css, html, images, manifest) sont précachés : l'application s'ouvre hors-ligne après une première visite.
- Le manifest est en français et prend ses couleurs dans les tokens (`theme_color` = `brand`).
- Les icônes sont générées par `npm run icons` : 192, 512, maskable 512 et apple-touch.
- Le client du stockage en ligne (`supabaseBackend-*.js`) est précaché comme le reste : la carte « Compte en ligne » se charge hors-ligne ; les appels au serveur ne passent jamais par le cache.
- **Mise à jour** : après un déploiement, le nouveau service worker s'active, mais la page ouverte garde l'ancienne version **jusqu'au prochain rechargement** (§11, n° 10).

### §4.6 Hébergement
Vercel, branché sur le dépôt GitHub privé :
- preset Vite, commande `npm run build` (`tsc -b && vite build`), dossier `dist` ;
- branche de production `main`.

**Edge Function `claude-connector`** (V2.6, P2-M24, §5.6) : hébergée par Supabase dans chaque projet (pas par Vercel), déployée par `node scripts/deploy-connector.mjs <ref>` (API de gestion, clé d'accès personnelle hors du dépôt ; en session cloud : `NODE_USE_ENV_PROXY=1`), `verify_jwt` désactivé (la fonction vérifie elle-même le jeton, pour répondre 401 avec l'adresse de connexion). Secret de la fonction : `CONNECTOR_ALLOWED_USER_IDS` (identifiants des comptes autorisés, jamais dans le dépôt). Adresse de production (à coller dans Claude) : `https://nbtmbkgocxxufkzuuyjo.supabase.co/functions/v1/claude-connector`.

Variables d'environnement (V2.2) : `VITE_SUPABASE_URL` et `VITE_SUPABASE_ANON_KEY`, **publiques** (intégrées au site ; la sécurité vient des règles du serveur, §5.6). Production = projet Supabase `dashboard-cours` ; Preview et Development = projet `dashboard-cours-dev`. Sans elles, l'app reste 100 % locale. Modèle vide : [`.env.example`](../.env.example) ; `.env` et `.env.*` sont ignorés par git. Aucune donnée personnelle n'est publiée dans le site.

### §4.7 Tests et outillage
- **Vitest + jsdom + Testing Library**. Configuration dans [`vite.config.ts`](../vite.config.ts) (`environment: 'jsdom'`, `setupFiles`).
- [`src/test/setup.ts`](../src/test/setup.ts) : jest-dom, nettoyage après chaque test, et **correctif localStorage** pour Node ≥ 25 (§7.10).
- [`src/test/fixtures.ts`](../src/test/fixtures.ts) (`makeSubject`, `makeFiche`, `makeDeadline`, `makeTeacher`, `makeData`) et [`src/test/store.ts`](../src/test/store.ts) (`resetStore`).
- Deux familles de tests :
  - tests unitaires des fonctions pures (`*.test.ts`) ;
  - tests de parcours d'écran (`*Flow.test.tsx`, `HomePage.test.tsx`, `AppRoutes.test.tsx`), rendus via `MemoryRouter` + `AppRoutes`.
- Lint : [`eslint.config.js`](../eslint.config.js). TypeScript : `tsconfig.app.json` (code) et `tsconfig.node.json` (configurations).

---

## §5 Modèle de données
Source : [`src/lib/schemas.ts`](../src/lib/schemas.ts). Tous les objets sont **stricts** : un champ inconnu est refusé.

### §5.1 Entités

| Entité | Champs | Règles |
|---|---|---|
| `Subject` (matière) | `id`, `name`, `color`, `coef`, `teacherId?`, `kind?` | couleur `#RRGGBB` ; coef > 0 et ≤ 100 ; `kind` : `scientifique` ou `litteraire` (P2-M19), absent = pas encore choisi |
| `TeacherProfile` (profil de prof) | `id`, `name`, `subjectId`, `expectations[]`, `pitfalls[]`, `methodNotes` (Markdown), `updatedAt` | un profil par matière, relié par `Subject.teacherId` |
| `Chapter` (chapitre, V2.1) | `id`, `subjectId`, `number?`, `title`, `startDate?`, `contentMd` (cours complet), `status`, `lastReviewedAt?`, `reviewedOn?`, `level?` | `number` entier de 0 à 99 (ordre de l'année) ; `status` : **champ technique** depuis P2-M27 (toujours enregistré, exporté et synchronisé, jamais affiché ni utilisé ; `a_revoir` pour un nouveau chapitre), c'est `level` qui compte ; `level` entier de 0 à 4 saisi à la main (P2-M19) |
| `Fiche` | `id`, `subjectId`, `title`, `courseDate`, `contentMd`, `tags[]`, `status`, `lastReviewedAt?`, `reviewedOn?`, `chapterId?` | `status` : `a_revoir`, `moyen` ou `maitrise` ; `chapterId` = chapitre où elle est rangée (V2.1) |
| `Deadline` (échéance) | `id`, `subjectId`, `title`, `type`, `date`, `startTime?`, `durationMin?`, `weight`, `ficheIds[]`, `chapterIds?` | `type` : `DS`, `composition`, `bac_blanc`, `evaluation` (P2-M20), `oral`, `autre` ; `weight` : 1, 2 ou 3 ; `ficheIds` vide et pas de `chapterIds` = **programme automatique** (P2-M27, §6.6 ; toutes les fiches si la matière n'a aucun chapitre) |
| `BusySlot` (créneau fixe) | `id`, `weekday`, `start`, `end`, `kind`, `label`, `subjectId?` | `weekday` 1 (lundi) à 7 ; `kind` : `cours`, `sport`, `autre` ; `start` < `end` |
| `ManualBlock` (indisponibilité ponctuelle) | `id`, `date`, `start`, `end`, `label` | `start` < `end` |
| `Settings` (réglages) | `dayStart`, `dayEnd`, `maxMinutesPerDayWeek`, `maxMinutesPerDayWeekend`, `sessionMinMin`, `sessionMaxMin`, `baseMinutesPerFiche`, `lastExportAt?` | valeurs par défaut : 07:30, 21:30, 120, 240, 20, 45, 30 ; `dayStart` < `dayEnd` ; session min ≤ max |
| `RevisionTask` (séance) | `id`, `deadlineId`, `ficheId?` ou `chapterId?` (exactement un des deux, V2.1), `date`, `start`, `end`, `pass`, `done`, `pinned?` | `pass` : 1, 2 ou 3 ; `pinned` = placée à la main, gardée par le planificateur |
| `SlotException` (exception de créneau) | `id`, `slotId`, `date`, `action`, `start?`, `end?`, `label?` | `action` : `skip` (pas ce jour-là) ou `override` (autres horaires ce jour-là, `start` < `end`) ; une par créneau et par date |
| `Holiday` (vacances) | `id`, `label`, `start`, `end` | bornes incluses ; les créneaux `cours` et `schoolDaysOnly` n'ont pas lieu pendant la période |
| `CalendarEvent` (événement d'agenda) | `id`, `title`, `date`, `start?`, `end?`, `category`, `recurrence?`, `blocksRevision`, `subjectId?`, `done?`, `notes?` | `category` : `perso`, `rdv`, `sortie`, `anniversaire`, `devoir`, `autre` ; `recurrence` : `{ freq: weekly \| monthly \| yearly, until? }` ; `end` exige `start` ; un devoir = catégorie `devoir` |
| `JournalEntry` (bilan du soir) | `id`, `date`, `text` | une entrée par date (`journal-AAAA-MM-JJ`) ; un texte vide la supprime |
| `StudentProfile` (« Mon profil », P2-M23) | `id`, `subjectId`, `strengths[]`, `weaknesses[]`, `notesMd`, `updatedAt` | **un par matière**, id `profil-<subjectId>` (`studentProfileId`) : deux appareils qui le créent ont le même id ; 50 points de 500 caractères au plus par liste, notes de 20 000 caractères |
| `Copy` (copie numérisée, P2-M23) | `id`, `subjectId`, `kind`, `title`, `date`, `grade?` (`{ value, outOf }`), `coef?`, `deadlineId?`, `chapterIds?`, `analysisMd`, `files?`, `anonymized?` | `kind` : `copie`, `entrainement` (sujet fait et corrigé), `reference` (copie d'un très bon élève) ; `value` ≤ `outOf` ; `coef` > 0 et ≤ 100 (absent = 1) ; `files` : 20 au plus, chacun `{ path, name, type, size, thumb? }` = **référence** du fichier en ligne (jamais son contenu) : `path` = `<dossier>/<fichier>` (lettres, chiffres, `._-`, sans l'id du compte), `type` JPEG, PNG ou PDF, `size` ≤ 10 Mo, `thumb` = miniature à côté (`….thumb.jpg`) ; une référence avec fichiers exige `anonymized: true` |
| `StudySession` (temps de révision, P2-M18) | `id`, `date`, `start`, `durationMin`, `subjectId`, `ficheId?` ou `chapterId?`, `type`, `level?`, `note?` | `type` : `cours`, `exercices`, `fiche`, `entrainement` ; `durationMin` entier de 1 à 1 440 ; jamais fiche et chapitre à la fois ; `start` stocké mais **jamais affiché** ; `level` (0 à 4) et `note` (2 000 caractères au plus) seulement pour le type `entrainement` (P2-M19) |
| `GradeEntry` (note, P2-M10) | `id`, `subjectId`, `date`, `title?`, `grade` (`{ value, outOf }`), `coef?`, `deadlineId?` | collection `grades` ; même note que les copies (`value` ≤ `outOf`, barème > 0) ; `coef` > 0 et ≤ 100 (absent = 1) ; `deadlineId` = échéance passée d'où vient la note |
| `SleepLog` (nuit, P2-M10) | `id`, `date`, `bedtime`, `wakeTime`, `quality?` | collection `sleepLogs` ; `date` = **jour du réveil**, id fixe `sommeil-<date>` (une nuit par jour) ; durée = lever − coucher modulo 24 h (nuit qui passe minuit), ni nulle ni au-delà de 16 h ; `quality` 1 à 5 |
| `ScreenTimeLog` (temps d'écran, P2-M10) | `id`, `date`, `minutes`, `topApp?` | collection `screenTimeLogs` ; id fixe `ecran-<date>` (un relevé par jour) ; `minutes` entier de 0 à 1 440 ; `topApp` 60 caractères au plus |

Ajouts de la phase 2 sur les entités existantes : `BusySlot.schoolDaysOnly?` (pas pendant les vacances, ex. trajet) et `BusySlot.weeks?` (`paire` / `impaire`) ; `Settings.referenceEvenWeek?` (un jour d'une semaine paire ; sans lui, une semaine paire fixe (lundi 2026-01-05) sert de référence : même parité que le numéro ISO jusqu'à fin 2026, alternance sans rupture ensuite).

Chapitres (V2.1, `SCHEMA_VERSION` 8, 2026-11-25) : nouvelle collection `chapters` (vide au départ) ; `Fiche.chapterId?` range une fiche dans un chapitre ; `Deadline.chapterIds?` = chapitres au programme : non vide, l'échéance se révise **chapitre par chapitre** (§6.1), sinon par fiches comme avant ; une séance révise une fiche (`ficheId`) ou un chapitre entier (`chapterId`). Logique pure : [`chapters.ts`](../src/features/chapters/chapters.ts) (tri, libellé « Ch4 – … », programme suggéré depuis le dernier DS, cible d'une séance).

Jours de révision (P2-M17, `SCHEMA_VERSION` 9, 2026-11-30) : `reviewedOn?` (liste de dates `YYYY-MM-DD`) sur les fiches et les chapitres = les jours où l'élément a été **coché** comme révisé ; « révisée N fois » est leur nombre, **au plus une fois par jour** ; `lastReviewedAt` reste la dernière de ces dates. Une liste de jours plutôt qu'un compteur : décocher le même jour rend exactement la date précédente, et deux appareils qui cochent la même fiche se fusionnent par union (§5.6). Une date `lastReviewedAt` sans liste (données d'avant) compte pour **une** révision à la lecture (`reviewDays`), sans migration des données : la liste se crée à la première coche. Logique : [`revisions.ts`](../src/features/revisions/revisions.ts) (`withReview`, `reviewCount`), opération `setReviewed` ([`operations.ts`](../src/store/operations.ts)). `RevisionTask` et `pass` restent dans les données et l'import, sans écran.

Temps de révision (P2-M18, `SCHEMA_VERSION` 10, 2026-11-30) : nouvelle collection `studySessions` (vide au départ), remplie par le chronomètre ou la saisie manuelle. Une session qui franchit minuit garde la date et l'heure de son départ. Logique : [`study.ts`](../src/features/study/study.ts) (minutes par jour, par matière, par type, par fiche ou chapitre, bilan de la semaine, ligne sans heure) et [`timer.ts`](../src/features/study/timer.ts) (chronomètre, §7.3). `weekLoad` (minutes planifiées) est remplacé par `weekMinutes`.

Niveaux de maîtrise (P2-M19, `SCHEMA_VERSION` 11, 2026-12-01) : trois champs optionnels, aucune collection. `Subject.kind?` (scientifique ou littéraire) choisit les **mots** de l'échelle commune de 0 à 4 ; `Chapter.level?` est le niveau **saisi** ; `StudySession.level?` et `note?` notent un sujet d'entraînement (matières littéraires). Le niveau **affiché** d'un chapitre est `max(level ?? 0, 1 si matière scientifique dont toutes les fiches du chapitre, au moins une, sont maîtrisées)` ([`effectiveLevel`](../src/features/mastery/mastery.ts), pure) : le niveau 1 dérivé n'est **jamais stocké**, donc rien à fusionner ni à réparer, et il se met à jour tout seul (fiche déplacée, statut changé, chapitre sans fiche = rien de dérivé). Sans niveau saisi ni dérivé : « pas encore évalué » ; **rien n'est inventé pour les anciennes données** (ni niveau ni type de matière, la migration ne transforme rien). `Chapter.status` est conservé et reste **indépendant** du niveau (aucune synchronisation) : il sert toujours au tri des Révisions du jour, au Planning, à `deadlineReadiness` ; le niveau s'y ajoute en badge. Changer le type d'une matière garde les niveaux saisis, seuls les mots changent. Un niveau d'entraînement ne fixe **jamais** celui du chapitre : après un entraînement noté, une proposition « Mettre le chapitre au niveau N » apparaît (toast).

Type « évaluation » (P2-M20, `SCHEMA_VERSION` 12, 2026-12-01) : nouvelle valeur `evaluation` de `Deadline.type` (petite évaluation en cours : QCM, contrôle sur 10), libellé « Évaluation ». Ce n'est **pas** un DS : `EXAM_TYPES` (DS, composition, bac blanc) ne change pas, une évaluation n'entre ni dans les 2 prochains DS ni dans les Révisions du jour. Importance suggérée « Normale » (1) à la création seulement (`defaultWeight`, [`deadlines.ts`](../src/features/deadlines/deadlines.ts)). **Aucune donnée transformée** : une échéance « autre » (QCM saisi avant) le reste, modifiable à la main. La version monte quand même : un appareil resté sur un code plus ancien met alors la synchronisation en pause (« version plus récente », « Recharger la page ») au lieu de refuser en bloc un document qui contient une évaluation.

Profil d'élève et copies (P2-M23, `SCHEMA_VERSION` 13, 2026-12-01) : deux collections nouvelles, **vides au départ**, rien d'autre de transformé. La note d'une copie est seulement **enregistrée** (`grade` sur un barème et `coef`), dans la forme que P2-M10 reprendra pour les moyennes (note ramenée sur 20 × coefficient), sans moyenne calculée ici. Les **fichiers** (photos, PDF) ne sont jamais dans `AppData`, le navigateur ni les sauvegardes : ils sont dans le stockage de fichiers du compte (§5.6) et la copie n'en garde que la référence. Logique : [`copies.ts`](../src/features/copies/copies.ts) (libellés, note « 14,5/20 », tri, miniature), [`fileUpload.ts`](../src/features/copies/fileUpload.ts), [`fileCleanup.ts`](../src/features/copies/fileCleanup.ts).

Cycle et suivi (P2-M10, `SCHEMA_VERSION` 14, 2026-12-02) : trois collections nouvelles, **vides au départ** (`grades`, `sleepLogs`, `screenTimeLogs`), et `Settings.cycleTracking?` (absent = module caché), rien d'autre de transformé. **Une seule source pour chaque note** : les notes saisies dans le module et celles des copies de type « copie » (P2-M23) sont lues ensemble (`gradeItems`), sans copie de l'une dans l'autre ; une note saisie pour une échéance qui a déjà sa copie notée est marquée « en double » et ne compte pas. Nuits et temps d'écran : **un par jour**, id fixe par date, corrigés sur place (`setSleepLog`, `setScreenTime`), y compris quand deux appareils ou un import arrivent avec un autre id (la fusion et l'import gardent un seul relevé par jour). Supprimer une matière supprime ses notes ; supprimer une échéance garde la note sans le lien. Ces données suivent le document du compte (mêmes règles d'accès, §5.6) ; **le connecteur Claude ne les lit pas et refuse de les écrire** ; ni le contexte du chat ni les bilans pour Claude ne les contiennent. Logique pure : [`tracking.ts`](../src/features/tracking/tracking.ts) (moyennes, durées, régularité, croisements).

Parité par numéro de semaine (`SCHEMA_VERSION` 7, 2026-11-25) : `Settings.parityByWeekNumber?` (booléen). Quand il vaut `true`, la parité suit le numéro de semaine ISO, alignée sur `referenceEvenWeek` (les semaines dont le numéro a la même parité que la référence sont paires) : après une année de 53 semaines, deux semaines de suite ont la même parité au Nouvel An, comme au lycée de Romain (« paire » le 14/12/2026 et le 04/01/2027). Absent = alternance chaque semaine, comme avant. Réglage : Paramètres → Calendrier scolaire → « Suivre le numéro de semaine » ; logique : `weekParity` et `referenceForParity` ([`dates.ts`](../src/lib/dates.ts)).

Préférences du planificateur (P2-M6, `SCHEMA_VERSION` 6), toutes facultatives dans `Settings` : `dayStartWeekend?` (début de journée le samedi et le dimanche), `breakMin?` (pause entre deux séances), `afterSportMin?` (temps libre après chaque créneau de sport), `preferredWindow?` (`{ start, end }`, plage où les séances vont d'abord), `replanMissed?` (reproposer les séances manquées). Absentes = comportement d'avant.

Format des valeurs : dates `YYYY-MM-DD` (vérifiées comme vraies dates), heures `HH:mm` sur 24 h, identifiants non vides (160 caractères maximum).

Données dérivées, dans [`data.ts`](../src/store/data.ts) :
- `AppData` regroupe les 18 collections (`subjects`, `teachers`, `chapters`, `fiches`, `deadlines`, `busySlots`, `manualBlocks`, `revisionTasks`, `slotExceptions`, `holidays`, `events`, `journal`, `studySessions`, `studentProfiles`, `copies`, `grades`, `sleepLogs`, `screenTimeLogs`) et `settings` : c'est ce qui est exporté.
- `PlanMeta` = `{ generatedAt, alerts: { deadlineId, missingMin }[], fingerprint }` décrit la dernière génération du planning. Il est persisté mais **pas exporté**.

### §5.2 Relations et suppressions en cascade ([`operations.ts`](../src/store/operations.ts))
- **Supprimer une matière** supprime ses fiches, son profil de prof, ses échéances et les séances qui en dépendent ; les créneaux fixes et les événements qui la citaient perdent leur `subjectId`.
- **Supprimer une matière** supprime aussi ses sessions de révision (P2-M18) ; **supprimer une fiche ou un chapitre** garde ses sessions (le temps a été passé) et leur retire seulement le lien (`withoutTarget`).
- **Supprimer une matière** supprime aussi son profil d'élève et ses copies (P2-M23) ; **supprimer une échéance ou un chapitre** garde les copies et leur retire seulement le lien. Les fichiers qu'aucune copie n'utilise plus sont effacés du compte par le nettoyage des fichiers (§5.6).
- **Supprimer un créneau fixe** supprime ses exceptions.
- **Supprimer une fiche** la retire du périmètre des échéances et supprime ses séances.
- **Supprimer un chapitre** (V2.1) garde ses fiches (elles ne sont plus rangées), le retire du programme des échéances et supprime ses séances. Supprimer une matière supprime aussi ses chapitres.
- **Supprimer une échéance** supprime ses séances.
- **Enregistrer un profil de prof** remplit `Subject.teacherId` ; supprimer le profil le vide.
- **Cocher une séance** (plus accessible depuis l'interface depuis P2-M17, l'opération `setTaskDone` reste) marque aussi sa fiche ou son chapitre comme révisé aujourd'hui ; la décocher n'y touche pas.
- **Cocher ou décocher une fiche ou un chapitre** (`setReviewed`, P2-M17) ajoute ou retire le jour dans `reviewedOn` et met `lastReviewedAt` à la dernière date restante (le champ disparaît quand il n'en reste aucune).

### §5.3 Identifiants
- **Créés dans l'interface** : `newId(libellé)` donne un slug suivi de 8 caractères aléatoires (`histoire-geo-1a2b3c4d`), via [`ids.ts`](../src/lib/ids.ts).
- **Importés** : on garde l'id fourni, ce qui rend l'import idempotent.
- **Séances** : id déterministe `${deadlineId}__${ficheId}__p${pass}`, stable d'une régénération à l'autre.

### §5.4 Persistance ([`migrations.ts`](../src/store/migrations.ts), [`useAppStore.ts`](../src/store/useAppStore.ts))
- Zustand `persist` dans localStorage, sous la clé `dashboard-cours:v1`, avec `version: SCHEMA_VERSION` (actuellement **14** : 2 = exceptions et séances épinglées, 3 = vacances et parité, 4 = événements, 5 = journal, 6 = préférences du planificateur, 7 = parité par numéro de semaine, 8 = chapitres, 9 = jours de révision `reviewedOn?` : champ facultatif, l'étape de migration ne transforme rien, §5.1 ; 10 = collection `studySessions`, vide au départ, rien d'autre n'est transformé, P2-M18 ; 11 = `Subject.kind?`, `Chapter.level?`, `StudySession.level?` et `note?`, rien n'est transformé ni inventé, P2-M19 ; 12 = type d'échéance `evaluation`, rien n'est transformé, P2-M20 ; 13 = collections `studentProfiles` et `copies`, vides au départ, P2-M23 ; 14 = collections `grades`, `sleepLogs`, `screenTimeLogs`, vides au départ, et `Settings.cycleTracking?`, P2-M10).
- Sont enregistrées les données (`AppData`) et `planMeta` (`partialize`), jamais les actions.
- `migrate(persisted, fromVersion)` repart des valeurs par défaut, reprend chaque collection présente, complète `settings`, valide `planMeta` et ignore les clés inconnues.
- Une sauvegarde est un export JSON au format d'import (§6.2), nommé `dashboard-AAAA-MM-JJ.json`.
- **Copie avant migration** : dès que la version enregistrée diffère de `SCHEMA_VERSION` (mise à jour, ou retour à une version plus ancienne du code), le contenu brut de la clé est d'abord copié dans `dashboard-cours:backup-before-migration` (`backupBeforeMigration`), avec sa date et ses versions. Une seule copie, remplacée par la suivante. Paramètres → Stockage l'indique et permet de la télécharger ; l'écran Importer sait la relire (forme `{ state, version }` convertie par `migrate`).
- **Clés à part** (hors du store, hors des exports, comme `dashboard-cours:theme`) : `dashboard-cours:auth` (session du compte), `dashboard-cours:sync` (lien avec le compte, interrupteur de la synchronisation automatique, conflits en attente), `dashboard-cours:backup-before-sync` (copie avant toute synchronisation qui modifie ce navigateur), `dashboard-cours:timer` (chronomètre en cours, propre à l'appareil, §7.3), `dashboard-cours:files-to-delete` et `dashboard-cours:files-sweep` (fichiers en ligne à effacer, date du dernier nettoyage, P2-M23) ; et, dans `sessionStorage` (cet onglet seulement), `dashboard-cours:reader-return` : la position de la page à retrouver en revenant du plein écran (P2-M21, [`readerReturn.ts`](../src/ui/readerReturn.ts)) et `dashboard-cours:profile-tab` (onglet « Prof » ou « Mon profil », P2-M23) ; et la base IndexedDB `dashboard-cours-sync` (base de fusion, 10 dernières copies) ; voir §5.6.
- `navigator.storage.persist()` est demandé au lancement ([`main.tsx`](../src/main.tsx)) ; Paramètres → Stockage affiche s'il est accordé, et l'espace utilisé (alerte à 70 % d'environ 5 Mo).

### §5.5 Faire évoluer le modèle sans perdre de données
**Règles permanentes** (V1 → V2 → V3) : les données de Romain vivent dans son navigateur, à l'adresse de production. Tant que l'adresse, la clé et les migrations sont respectées, un déploiement n'y touche pas.
- Ne **jamais** changer `STORAGE_KEY` (`dashboard-cours:v1`) ni l'adresse de production.
- Tout changement de forme des données = nouvelle `SCHEMA_VERSION` + étape dans `migrate` + test. Ne **jamais** supprimer une ancienne étape de migration.
- Un champ ajouté est optionnel ou reçoit une valeur par défaut ; une nouvelle collection démarre vide et se remplit par migration.
- La refonte graphique (V2) ne touche **ni au store, ni aux schémas, ni à `persist`**.
- **Connecteur Claude (P2-M24)** : toute nouvelle `SCHEMA_VERSION` impose de **redéployer le connecteur** dans les deux projets (`node scripts/deploy-connector.mjs <ref>`, dev puis production), sinon il refuse d'écrire sur un document plus récent (« redéployer le connecteur ») ; un changement du format d'import aussi (même code).
- Test figé : [`v1-backup.json`](../src/test/fixtures/v1-backup.json) (« V1, ne pas modifier », toutes les collections et tous les champs facultatifs) passe par `migrate`, par le store (forme `{ state, version }` écrite par Zustand) et par l'import ([`frozenBackup.test.ts`](../src/store/frozenBackup.test.ts)). Il doit rester vert à chaque jalon : s'il casse, on corrige le code, jamais la sauvegarde.

Étapes :
1. Ajouter le champ au schéma zod. De préférence **optionnel** ; s'il est obligatoire, la migration lui donne une valeur par défaut.
2. Si la forme persistée change : incrémenter `SCHEMA_VERSION`, ajouter une étape `if (fromVersion < N)` dans `migrate`, et la tester (`store.test.ts`).
3. Nouvelle collection :
   - l'ajouter à `AppData`, `COLLECTION_KEYS` et `createEmptyData` ;
   - créer ses opérations ;
   - l'ajouter au schéma d'import (`importPayloadSchema`), à `buildExport`, à `applyImport` et à `checkReferences` ;
   - mettre à jour les exemples de `docs/examples` et, si utile, `buildChatContext`.
4. Le format d'import étant strict, toute évolution doit se refléter dans le schéma d'import, les exemples et la consigne du Projet Claude. Ajouter des champs optionnels reste compatible avec la v1 ; tout changement incompatible impose `version: 2` et une conversion (§14 Q11).

### §5.6 Stockage en ligne et comptes (V2.2, P2-M14)
**Principe** : le navigateur reste la source d'usage (hors-ligne compris) ; le compte garde **un document `AppData` versionné par utilisateur**. Le **premier** échange d'un navigateur est explicite (boutons, P2-M14) ; ensuite la **synchronisation automatique** (P2-M15, voir « Synchronisation automatique » plus bas) prend le relais. Le store, `STORAGE_KEY` et `SCHEMA_VERSION` (8) **ne changent pas** ; le script SQL non plus (pas de `002`).

**Serveur** (Supabase, script [`docs/supabase/001-app-documents.sql`](supabase/001-app-documents.sql), à exécuter par Romain dans chaque projet) :
- `app_documents` : `user_id` (clé, supprimé avec le compte), `schema_version`, `revision` (+1 à chaque envoi), `data` (jsonb = `AppData` sans `planMeta`), `updated_at` ;
- `app_document_history` : les **5 versions précédentes** par compte, copiées par un déclencheur avant chaque remplacement ;
- **sécurité par ligne** : un compte ne lit, ne crée et ne modifie que sa ligne (`user_id = auth.uid()`) ; aucun droit sans connexion ; aucune suppression directe ; l'historique n'est écrit que par le déclencheur ;
- **écriture par `save_document(expected_revision, new_schema_version, new_data)`** : remplace le document seulement si le compte a encore la révision vue par le navigateur, sinon `revision_conflict` (jamais d'écrasement d'une version non vue) ; taille limitée à 10 Mo ;
- **inscriptions fermées** : Romain ajoute chaque compte (lui, puis ses amis) ; deux projets, `dashboard-cours` (production) et `dashboard-cours-dev` (aperçus Vercel et localhost), pour qu'un essai n'écrive jamais dans le vrai compte.
- Ces règles sont testées sur un vrai Postgres en mémoire ([`rls.test.ts`](../src/features/account/rls.test.ts), PGlite, deux comptes) ; P2-M23 (fichiers) reprend le même modèle, P2-M10 le reprendra.

**Fichiers des copies (P2-M23)** — script [`docs/supabase/002-copies-storage.sql`](supabase/002-copies-storage.sql), à exécuter après `001` dans le projet dev puis en production ; guide [`21-profil-eleve-et-copies.md`](prompts-et-consignes/21-profil-eleve-et-copies.md) :
- un espace de fichiers (« bucket ») **privé** `copies` : jamais d'adresse publique ; **10 Mo** au plus par fichier ; JPEG, PNG et PDF seulement (mêmes valeurs que `MAX_FILE_BYTES` et `FILE_TYPES`, vérifiées par le test) ;
- chemins `<id du compte>/<dossier de la copie>/<fichier>` ; règles sur `storage.objects` : un compte **lit, ajoute et supprime** seulement dans son dossier, ajout seulement à la profondeur exacte, **aucune modification sur place** (renommer, déplacer, écraser), rien sans connexion. Testées avec deux comptes sur PGlite ([`storageRules.test.ts`](../src/features/account/storageRules.test.ts)) : le schéma `storage` de Supabase (tables, `storage.foldername`, sécurité par ligne) est reproduit dans [`pgliteSupabase.ts`](../src/test/pgliteSupabase.ts) et l'API de stockage simulée (elle vérifie taille et type comme le vrai service, puis écrit avec les droits de l'utilisateur). La taille et le type sont appliqués par l'API de Supabase, pas par Postgres : seul leur réglage est testé ici ;
- client ([`FileStore`](../src/features/account/cloudBackend.ts), dans [`supabaseBackend.ts`](../src/features/account/supabaseBackend.ts), chargé à la demande) : envoi sans écrasement (`upsert: false`, nom nouveau à chaque fichier), **adresses signées de 10 min** (gardées 9 min en mémoire), suppression, liste ; le type du `Blob` est toujours fixé (le client l'envoie en multipart, un PDF sans type serait refusé) ;
- **avant l'envoi** ([`fileUpload.ts`](../src/features/copies/fileUpload.ts)) : limites affichées dans le formulaire ; chaque fichier vérifié au choix (PDF 10 Mo, photo 40 Mo avant réduction, 20 par copie) ; photo (HEIC de l'iPhone compris si le navigateur sait la lire) **réduite** dans le navigateur avec `canvas` (2 048 px de côté, JPEG 0,82 : environ 0,1 à 0,5 Mo ; les données cachées, dont la position GPS, disparaissent) et **miniature** 400 px ; aucune dépendance nouvelle ;
- **suppression** ([`fileCleanup.ts`](../src/features/copies/fileCleanup.ts), branché par [`fileCleanupRuntime.ts`](../src/features/copies/fileCleanupRuntime.ts) dans `main.tsx`) : tout changement des données qui laisse un fichier sans copie (copie ou matière supprimée, fichier retiré, suppression reçue d'un autre appareil) le met dans la file `dashboard-cours:files-to-delete` ; il est effacé **60 s** plus tard (temps de « Annuler » ; un fichier de nouveau utilisé quitte la file), seulement si ce navigateur est **à jour avec son compte** (synchronisation `idle`, aucun conflit en attente ; un navigateur non relié n'efface que ce qu'il a mis lui-même dans la file) ; une fois par jour, un **balayage** (navigateur relié et à jour seulement) efface les fichiers du compte qu'aucune copie n'utilise et qui ont **plus de 24 h** (un envoi en cours sur un autre appareil n'est jamais touché) ;
- **quota** : formule gratuite de Supabase = **1 Go** de fichiers par projet (tous les comptes), 50 Mo par fichier au plus, 5 Go de téléchargements par mois ; Paramètres → Stockage montre la place prise par ses fichiers ; pas de quota par compte côté serveur (comptes invités) ;
- **script `002` installé le 2026-12-02** dans les deux projets par Claude (API de gestion de Supabase : `POST /v1/projects/<ref>/database/query`), règles vérifiées sur les vrais Postgres par un bloc qui prend le rôle de deux comptes puis annule tout (A voit son fichier, ne peut ni écrire à la racine ni déplacer ; B ne voit rien, ne peut ni écrire chez A ni effacer ; sans connexion : rien) ;
- **sans le script** (nouveau projet) : l'espace `copies` n'existe pas ; l'envoi échoue avec « Photos et PDF pas encore activés sur le serveur (script 002 du guide 21) », la copie (texte, note) est enregistrée quand même (vérifié dans Chromium) ;
- **limites** : Supabase interdit d'effacer les fichiers par SQL (depuis mars 2026) : supprimer un compte demande de vider son dossier dans Storage d'abord ; restaurer une vieille sauvegarde ne ramène pas les fichiers effacés depuis ; un lien facultatif d'une copie vers une échéance en conflit (supprimée ici, modifiée ailleurs) peut se perdre, comme le chapitre d'une fiche (testé, la copie reste).

**Claude connecté (V2.6, P2-M24)** — guide [`23-claude-connecte.md`](prompts-et-consignes/23-claude-connecte.md) ; code [`src/features/connector`](../src/features/connector) :
- **Architecture** : un **serveur MCP distant** (Model Context Protocol, « Streamable HTTP » répondu en JSON, sans session ni flux, outils seulement) dans l'**Edge Function** Supabase `claude-connector` de chaque projet ; Romain l'ajoute dans Claude comme **connecteur personnalisé** (adresse de production en §4.6). Serveur MCP écrit à la main ([`mcp.ts`](../src/features/connector/mcp.ts)) : aucune dépendance nouvelle. Le code est celui de l'app (contexte, bilan, import, vérifications), regroupé en un fichier par esbuild au déploiement ([`deploy-connector.mjs`](../scripts/deploy-connector.mjs)) : rien n'est recopié à la main.
- **Connexion (OAuth 2.1 de Supabase Auth, bêta)** : réglages faits par Claude avec l'API de gestion le 2026-12-02 (dev puis production) : `oauth_server_enabled`, `oauth_server_allow_dynamic_registration` (Claude s'inscrit seul, aucune clé à saisir), `oauth_server_authorization_path` = `/` (la page de consentement est `site_url` + `/?authorization_id=…`, redirigée vers `#/connexion-claude` par `main.tsx` ; production : `https://dashboard-cours.vercel.app`, dev : `http://localhost:5173`). Découverte : la fonction publie `…/claude-connector/.well-known/oauth-protected-resource` (RFC 9728 : ressource = adresse de la fonction, serveur d'autorisation = `<projet>/auth/v1`, portée `email`) et répond **401** avec `WWW-Authenticate: Bearer resource_metadata="…"` sans jeton valide ; Supabase publie `/.well-known/oauth-authorization-server/auth/v1` (inscription `…/oauth/clients/register`, PKCE S256, `offline_access`). Vérifié sur les deux projets : découverte, 401, inscription d'un client puis `authorize` → page de consentement (paramètre `resource` accepté), client d'essai supprimé ensuite.
- **Qui** : chaque appel est vérifié par Supabase Auth (`/auth/v1/user` : signature, expiration, session encore active) ; le jeton doit venir d'un **client OAuth** (claim `client_id` : une session de l'app est refusée) et d'un compte de la **liste autorisée** (`CONNECTOR_ALLOWED_USER_IDS`, secret de la fonction, rempli avec l'id du compte de Romain lu dans `auth.users` de chaque projet ; refus 403 en clair sinon). Ensuite tout se fait **avec le jeton de l'utilisateur** (clé publique + jeton : règles de 001, 002 et 003), **jamais** avec la clé `service_role`.
- **Outils** ([`connectorTools.ts`](../src/features/connector/connectorTools.ts), noms en anglais, descriptions en français, `readOnlyHint` / `destructiveHint`) : `get_context` (`buildChatContext`), `get_activity_report` (`buildActivityReport`), `list_items` (11 collections, par matière), `get_item` (élément complet en JSON au format d'import ; une copie sans ses fichiers, listés à part par numéro, jamais leur chemin), `get_deadlines` (préparation, `describePreparation`), `get_study_time` (`timedReport`), **`get_evening_review`** (P2-M25, [`eveningReview`](../src/features/connector/connectorData.ts) : cours du jour par `slotOccurrences` avec parité et vacances, devoirs du prochain jour de cours et en retard par `homeworkDue`, DS et évaluations des 7 prochains jours avec leur programme (`examProgram`), fiches et chapitres cochés aujourd'hui et « Révisions du jour » encore à cocher (`todayRevisions`), temps chronométré du jour, journal du jour écrit ou non (id `journal-<date>`), puis les questions à poser ; pendant les vacances : « rien à faire ce soir »), `get_copy_files`, `write_items`. Date du jour : Europe/Paris.
- **Écriture directe** (`write_items`, [`planWrite`](../src/features/connector/connectorData.ts)) : bloc `dashboard-import` v1 (`format` et `version` facultatifs), **même schéma strict** et messages (`formatImportIssues`), **`applyImport` avec `keepProgress`** (coches, statut et niveau gardés), fichiers d'une copie gardés, `checkReferences` (seuls les liens cassés apportés par le bloc bloquent) ; refusés : `settings` et, dans une copie, `files` et `anonymized` ; **aucune suppression** (garde-fou : tout id présent avant l'est après) ; `dry_run` montre le résumé sans enregistrer ; **`progress`** (P2-M25, bilan du soir) : pour une fiche ou un chapitre existant, le statut envoyé remplace celui de Romain et les jours cochés envoyés **s'ajoutent** à ceux d'avant (jamais retirés : décocher se fait dans l'app), le niveau saisi reste gardé. Lecture du document par `readCloudData` (migration + schéma strict) ; document écrit par une version plus récente (`schema_version` > celle de la fonction) : refus « redéployer le connecteur ». Enregistrement par `save_document` avec la révision lue ; `revision_conflict` (l'app a enregistré entre-temps) : relecture et nouvel essai, 3 fois. Résultat pour Claude : « Enregistré : 1 fiche mise à jour, 1 échéance ajoutée » et la liste des éléments. L'app reçoit le changement par la **synchronisation automatique** (révision changée → fusion à trois voies) ; les 5 versions précédentes restent sur le serveur.
- **Journal** `claude_changes` (script [`003-claude-changes.sql`](supabase/003-claude-changes.sql), installé et vérifié le 2026-12-02 dans les deux projets) : date, client (pris dans le jeton), résumé, raison donnée par Claude (`note`), révisions avant et après ; un compte lit ses lignes, **seul un jeton de client OAuth** ajoute une ligne pour son propre compte et son propre client, personne ne modifie ni ne supprime ; 200 dernières lignes gardées. Testé sur PGlite ([`claudeChanges.test.ts`](../src/features/connector/claudeChanges.test.ts)) et sur les vrais Postgres (bloc annulé). Un journal qui échoue n'annule pas l'écriture (Claude le dit).
- **Photos des copies** (`get_copy_files`, sur demande et pour une copie précise) : lecture avec le jeton de l'utilisateur dans le bucket privé `copies` (`/storage/v1/object/authenticated/…`, règles de 002), renvoyées en images MCP (base64) : « apercu » = miniatures 400 px (6 par appel), « complet » = un fichier par appel ; un PDF « complet » est joint comme ressource intégrée (`application/pdf`), avec une phrase de repli si Claude ne sait pas le lire ; jamais d'adresse, publique ou signée.
- **Révocation** : « Déconnecter Claude » (Paramètres) appelle `revokeGrant` de Supabase Auth pour chaque client autorisé : ses sessions et jetons de renouvellement sont supprimés, et la fonction refuse alors le jeton (`/auth/v1/user` ne trouve plus la session).
- **Tests** : outils sur PGlite avec deux comptes ([`connectorTools.test.ts`](../src/features/connector/connectorTools.test.ts) : lecture et écriture du seul compte connecté, B n'écrit que chez B, refus d'une écriture invalide avec les messages de l'import, aucune suppression, conflit de révision, version plus récente, fichiers d'un autre compte illisibles) ; HTTP et MCP avec un faux Supabase ([`connectorHttp.test.ts`](../src/features/connector/connectorHttp.test.ts) : découverte, 401, refus d'une session de l'app et d'un compte hors liste) ; écrans ([`ClaudeFlow.test.tsx`](../src/features/connector/ClaudeFlow.test.tsx)). Sur la fonction déployée : découverte et 401 vérifiés dans les deux projets. **Non vérifié d'ici** : un appel avec un vrai jeton (il faudrait un compte de test : création refusée par le garde-fou de la session, et la clé `service_role` n'a pas été demandée) ; c'est le premier essai du guide 23.
- **Limites** : l'OAuth de Supabase est en bêta ; les jetons Supabase ont l'audience `authenticated` (pas l'adresse de la fonction) : la fonction ne peut pas vérifier l'audience comme le recommande MCP, la liste autorisée et le claim `client_id` en tiennent lieu ; l'inscription automatique est ouverte à tout client, mais l'accès demande la connexion d'un compte invité, son consentement, et la liste autorisée ; un jeton d'accès déjà émis reste valable pour les appels directs à la base jusqu'à son expiration (1 h) même après révocation (le connecteur, lui, le refuse aussitôt) ; résultats d'outil limités par Claude (environ 150 000 caractères) : d'où une image en taille réelle par appel.

**Connexion** : sans mot de passe. L'e-mail contient un **code** (à saisir dans l'app, indispensable pour l'app installée sur iPhone, qui n'a pas le stockage de Safari) et un **lien** (flux PKCE : ne marche que dans le navigateur qui l'a demandé ; retour par `?code=…`, que [`main.tsx`](../src/main.tsx) envoie vers Paramètres). Session dans `dashboard-cours:auth`. Client chargé à la demande ([`cloudBackend.ts`](../src/features/account/cloudBackend.ts) → [`supabaseBackend.ts`](../src/features/account/supabaseBackend.ts)), derrière une interface `CloudBackend` simulable.

**Situations** (`decideSync`, [`cloudSync.ts`](../src/features/account/cloudSync.ts), pur et testé) à partir des données locales, du document du compte et du **lien** `dashboard-cours:sync` (compte, révision et empreinte des données au dernier échange) :

| Situation | Proposé |
|---|---|
| `first-upload` (compte vide) | « Envoyer mes données vers mon compte », avec sauvegarde proposée avant (sauf export du jour) |
| `first-download` (navigateur vide) | « Récupérer depuis mon compte » ; un navigateur vide n'envoie **jamais** sur un compte qui a des données |
| `local-ahead` / `remote-ahead` (un seul côté a changé depuis le dernier échange) | « Envoyer mes changements » / « Récupérer » |
| `diverged` (les deux ont changé, ou jamais reliés) | différences par collection, puis « Garder les données de ce navigateur » (confirmation ; l'ancienne version reste dans l'historique du serveur) ou « Prendre les données du compte » (sauvegarde proposée) |
| `other-account` (données reliées à un autre compte) | envoi **bloqué** ; seule la récupération est possible |
| `app-outdated` (document écrit par une version plus récente) | aucun échange ; « Recharger la page » |
| `in-sync`, `empty` | rien à faire |

**Protections** : lecture du compte toujours passée par `migrate` puis par le schéma d'import strict ([`readCloudData`](../src/features/account/cloudSync.ts)) ; envoi relu et comparé (empreinte) avant de dire « vérifié » ; **copie brute** du stockage dans `dashboard-cours:backup-before-sync` avant toute récupération, sinon rien n'est remplacé (téléchargeable dans Paramètres → Stockage) ; la date du dernier export (`lastExportAt`) ne compte pas comme une différence. Guide de mise en place : [`prompts-et-consignes/08-stockage-en-ligne.md`](prompts-et-consignes/08-stockage-en-ligne.md).

**Synchronisation automatique (P2-M15)** — guide pour Romain : [`prompts-et-consignes/10-synchronisation.md`](prompts-et-consignes/10-synchronisation.md).
- **Quand** ([`syncEngine.ts`](../src/features/account/syncEngine.ts), branché par [`autoSync.ts`](../src/features/account/autoSync.ts) dans [`main.tsx`](../src/main.tsx)) : 3 s après la dernière modification (un seul envoi pour plusieurs changements rapprochés), à l'ouverture, au retour sur l'app (`visibilitychange`), au retour du réseau (`online`) et toutes les minutes tant que l'app est visible. Pas de temps réel (Supabase Realtime) : il demanderait un réglage de Romain et une connexion permanente. Le contrôle courant lit **seulement la révision** (quelques octets) ; le document n'est téléchargé que s'il a changé, si ce navigateur a des changements, ou s'il n'a pas encore de base. Échec : nouvel essai après 5 s, 15 s, 1 min puis 5 min. Seulement pour un navigateur **relié** au compte connecté (lien `dashboard-cours:sync`) et si l'interrupteur n'est pas coupé (`auto: false`).
- **Fusion à trois voies** ([`merge.ts`](../src/features/account/merge.ts), pure, tests dont 300 tirages aléatoires et la sauvegarde figée) : par élément (id), collection par collection, et **champ par champ** dans un élément changé des deux côtés ; les réglages forment un élément. Changé d'un seul côté : pris sans question. Même champ changé différemment, ou supprimé d'un côté et modifié de l'autre : **conflit**. Supprimé d'un côté et intact de l'autre : supprimé (jamais « ressuscité »). Règles propres : `tags`, `ficheIds`, `chapterIds` et **`reviewedOn`** (P2-M17) fusionnés comme des ensembles (deux appareils qui cochent la même fiche le même jour ou des jours différents : aucun conflit, les jours s'additionnent ; une décoche faite d'un seul côté est reprise par l'autre, ce qu'un simple maximum d'un compteur aurait annulé) ; `lastReviewedAt` et `updatedAt` : la date la plus récente ; séances du planificateur jamais en conflit (« faite » l'emporte, une séance modifiée est gardée) ; **sessions de révision** (P2-M18) : règle générale par élément, donc deux appareils qui ajoutent chacun une session n'ont jamais de conflit, et le conflit d'une session ne montre jamais son heure de début ; **niveaux de maîtrise** (P2-M19) : `Subject.kind`, `Chapter.level`, `StudySession.level` et `note` suivent la **règle générale** par champ (aucune règle propre : un niveau saisi d'un seul côté est pris, deux niveaux différents sont un conflit présenté en toutes lettres, « Niveau 3 – Approfondissement », avec les mots du type de la matière de ce navigateur ; la note d'un entraînement s'affiche comme texte) ; **copies** (P2-M23) : `files` et `chapterIds` fusionnés comme des ensembles (deux appareils qui ajoutent chacun une photo à la même copie : aucun conflit ; un fichier retiré d'un côté part), note ou analyse changées des deux côtés = conflit en toutes lettres (« 14,5/20 », noms des fichiers, jamais leur chemin) ; **profil d'élève** : règle générale, `updatedAt` la plus récente, un seul profil gardé par matière ; `lastExportAt` reste propre à chaque navigateur. Même ordre des éléments des deux côtés (celui de ce navigateur), pour des empreintes stables.
- **Conflits en attente** : ce navigateur garde sa version, le compte garde la sienne, le reste continue de se synchroniser ; la base garde, pour ces éléments, sa valeur d'avant (`held`), si bien que le conflit est recalculé à chaque synchronisation sans être stocké. Choix (`resolveConflict`) : « Garder cette version » (ce navigateur : rien ne change ici, la base prend la version du compte, donc l'envoi suit) ou celle de l'autre appareil ; « Garder les deux » pour une fiche ou un chapitre (copie « (autre appareil) »).
- **Liens après fusion** (`repairReferences`) : une matière supprimée d'un côté mais utilisée par un élément ajouté ou modifié de l'autre est **gardée** (message « gardé automatiquement ») ; les liens facultatifs morts sont retirés (chapitre d'une fiche, profil d'une matière, fiches ou chapitres d'une échéance, matière d'un créneau ou d'un événement, fiche ou chapitre d'une session de révision, échéance ou chapitres d'une copie), comme le ferait la suppression ; une matière supprimée d'un côté mais qui a reçu une copie ou un profil de l'autre est gardée ; une matière supprimée d'un côté mais chronométrée de l'autre est gardée ; séances et exceptions orphelines supprimées. Résultat toujours conforme au schéma strict et à `checkReferences` (testé).
- **Base de fusion** = dernière version commune, gardée dans **IndexedDB** (`dashboard-cours-sync`, [`syncStore.ts`](../src/features/account/syncStore.ts)), pas dans localStorage (quota d'environ 5 Mo). Avancée après chaque réception, puis après chaque envoi (dans cet ordre : données locales d'abord, base ensuite, pour qu'une interruption ne fasse jamais croire à une suppression). Sans base (navigateur relié en P2-M14, IndexedDB vidé) : la version du dernier échange relue sur le serveur (document courant ou `app_document_history`, lecture déjà permise par les règles de 001 et testée pour deux comptes), acceptée seulement si son empreinte est celle du lien ; un navigateur relié en P2-M14 prend sa base dès l'ouverture. Sans base du tout : fusion « sans base » : rien n'est supprimé, chaque différence est un conflit (une suppression peut alors revenir).
- **Protections** : copie brute dans `dashboard-cours:backup-before-sync` avant toute synchronisation qui modifie ce navigateur (sinon rien n'est remplacé), et les **10 dernières copies** datées dans IndexedDB (Paramètres → Stockage) ; un navigateur vide n'envoie jamais ; plus de 10 éléments du compte supprimés d'un coup : confirmation (`/synchro`) avant tout envoi ; écriture refusée si le compte a changé (`revision_conflict`) : nouvelle fusion, jusqu'à 3 essais ; document écrit par une version plus récente (un appareil resté en version 8 face à un compte en version 9, par exemple) : pause et « Recharger », rien n'est écrasé ; plusieurs onglets : un seul synchronise à la fois (Web Locks) et les autres relisent les données (`storage`) ; une synchronisation qui apporte des changements vide l'historique d'annulation (`applySynced`, sans toucher à `planMeta`) ; un envoi en attente est marqué dans le lien (`fingerprint: unsent`).
- **Jamais relié, données des deux côtés** : « Fusionner les deux (recommandé) » relie le navigateur sans base (rien n'est supprimé, chaque différence est présentée), à côté des choix de P2-M14.

---

## §6 Algorithmes et contrats

### §6.1 Le planificateur ([`planner.ts`](../src/features/planner/planner.ts))

> ⚠ **Retiré de l'interface le 2026-11-30 (P2-M17, V2.4)** : Romain ne veut plus de séances planifiées ni d'horaires de révision (§13). Aucun écran ne génère, n'affiche ni ne déplace de séance ; Aujourd'hui et Planning s'appuient sur [`revisions.ts`](../src/features/revisions/revisions.ts) (§3.2). Cette section décrit le planificateur **tel qu'il est resté dans le code** : `generatePlan`, `planFingerprint`, `revisionTasks`, `planMeta`, les préférences du planificateur et leurs tests sont conservés, ainsi que l'import des séances : aucune donnée n'est supprimée (§5.5). Paramètres → « Planning de révision » (horaires, durées de séance) n'a donc plus d'effet visible : à retirer ou à repenser plus tard.
Fonction pure et déterministe, sans React, sans horloge ni hasard : `generatePlan(input) → { tasks, alerts }`.
- **Entrée** : `PlanInput` = `today`, `now?` (heure actuelle `HH:mm`), `deadlines`, `fiches`, `subjects`, `busySlots`, `manualBlocks`, `settings`, `existingTasks`.

**Unités de révision (V2.1)** : une échéance dont `chapterIds` n'est pas vide se révise **chapitre par chapitre** (un chapitre compte pour `CHAPTER_FACTOR` = 2 fiches dans le calcul des durées, toujours bornées par les séances min. et max.) ; sinon, par fiches comme avant. Ids stables : `<échéance>__<fiche>__p<passe>` et `<échéance>__chapitre-<chapitre>__p<passe>`. Les empreintes du planning ne changent pas tant qu'aucun chapitre n'existe.

**Règles (SPEC §6, et ce que le code fait en plus)**
1. **Temps libre d'un jour** : fenêtre `[dayStart, dayEnd]`, moins :
   - les créneaux fixes de ce jour de la semaine ;
   - les indisponibilités de la date ;
   - la plage des échéances qui ont une heure (60 min par défaut si la durée manque).

   Aujourd'hui, la fenêtre commence à `now` arrondi aux 5 minutes suivantes. On garde les trous d'au moins `sessionMinMin`.
   Préférences (P2-M6) : le samedi et le dimanche, la fenêtre commence à `dayStartWeekend` s'il est réglé ; un créneau de sport occupe `afterSportMin` minutes de plus.
2. **Passes** (`planPasses`) :
   - cibles J-7, J-3 et J-1, gardées si elles ne sont pas passées ; au minimum une passe, aujourd'hui, si l'échéance est aujourd'hui ;
   - les passes déjà traitées (séances conservées, règle 7) sont sautées ;
   - les passes restantes sont **renumérotées** et placées sur les dernières cibles possibles. Par exemple, à 5 jours d'une échéance : passe 1 à J-3 et passe 2 à J-1. Ainsi la première révision d'une fiche dure toujours une passe complète.
3. **Durée** (`passDuration`) : `baseMinutesPerFiche` × facteur du statut (à revoir 1,5 ; moyen 1 ; maîtrisée 0,5) × part de la passe (100 %, 60 %, 40 %), arrondie à 5 minutes et bornée entre `sessionMinMin` et `sessionMaxMin`.
4. **Priorité** : score = `weight × coef / max(1, jours restants)`. Tri par date cible croissante, puis score décroissant, puis id.
5. **Placement glouton** : jour cible d'abord, puis les jours précédents jusqu'à aujourd'hui.
   - Jamais après l'échéance ; le jour même, seulement avant son heure de début.
   - Plafond quotidien (semaine ou week-end), aucun chevauchement.
   - **Premier créneau libre de la journée** (placement au plus tôt), d'abord dans `preferredWindow` si elle est réglée, puis dans le reste de la journée.
   - `breakMin` minutes restent libres avant et après chaque séance déjà placée.
   - Deux tours : d'abord en étalant les passes d'une même fiche sur des jours différents, puis en acceptant le même jour.
   - Une passe n'est jamais placée avant la passe précédente de la même fiche pour la même échéance (ni avant sa fin si c'est le même jour).
6. **Alertes** : les minutes qui n'ont pas pu être placées, totalisées par échéance (`{ deadlineId, missingMin }`).
7. **Régénération** :
   - les séances faites, passées, ou commencées avant `now` sont **verrouillées** (`isLockedTask`) : conservées telles quelles, elles occupent leur créneau, comptent dans le plafond, et leur passe n'est pas recréée ;
   - toutes les autres sont recalculées ;
   - avec `replanMissed`, une séance **manquée** (jour passé, ou finie avant `now`, non faite, non épinglée) d'une échéance encore à venir n'est plus verrouillée : sa passe est replanifiée (même id, nouveau créneau). Les séances manquées d'une échéance passée restent dans l'historique ;
   - les séances futures d'une échéance supprimée disparaissent.

**Fonctions utilitaires exportées** : `taskId`, `buildPlanInput`, `groupByDate`, `daySummary`, `nextSession`, `activeAlerts` (alertes des échéances encore à venir), `deadlinesWithoutFiches`, `planFingerprint`.
- `planFingerprint` est une empreinte FNV-1a des seules données utiles au planning : échéances ; id, matière et statut des fiches ; coefficients ; horaires des créneaux et des indisponibilités ; réglages sauf `lastExportAt`. Si elle a changé depuis la dernière génération, l'interface propose de régénérer.

**Tests** : [`planner.test.ts`](../src/features/planner/planner.test.ts) couvre les 8 cas exigés par la SPEC §6 (pas de chevauchement, plafonds, rien après l'échéance, alertes, déterminisme, séances faites conservées, échéance le lendemain, aucune fiche), ainsi que l'heure actuelle, l'ordre des passes, l'étalement, le périmètre et la priorité.

### §6.2 Le format d'import / export `dashboard-import` v1 ([`importFormat.ts`](../src/features/importer/importFormat.ts))
**Schéma** (`importPayloadSchema`, strict) : `format: "dashboard-import"`, `version: 1`, `createdAt?`, puis, toutes optionnelles, les listes `subjects`, `teachers`, `fiches`, `deadlines`, `busySlots`, `manualBlocks`, `revisionTasks`, `slotExceptions`, `holidays`, `events`, `journal`, `studySessions` (P2-M18 ; un ancien export sans cette liste reste accepté), ainsi que `settings?` (champs additifs de la phase 2, toujours en `version: 1`, §14 Q11). Les id doivent être uniques dans chaque liste. **P2-M19** : `Subject.kind?`, `Chapter.level?` (0 à 4, sinon « Le niveau va de 0 à 4 »), `StudySession.level?` et `note?` (seulement pour un entraînement) ; un ancien export sans ces champs reste accepté. **P2-M20** : `Deadline.type` accepte `evaluation` (exemple [`09-evaluation.json`](examples/09-evaluation.json)) ; un ancien export reste accepté tel quel. **P2-M23** : listes `studentProfiles` et `copies` (exemple [`10-profil-et-copies.json`](examples/10-profil-et-copies.json)), **un seul profil par matière** dans un bloc ; un ancien export sans ces listes reste accepté.

**Lecture (`parseImport`)**
1. Taille maximale de 5 Mo (la taille du stockage du navigateur : une sauvegarde complète doit toujours passer).
2. **Extraction du bloc** (`extractJson`) : si un bloc de code (``` ```json ```) est présent, on prend son contenu. La balise de fermeture doit être en début de ligne, ce qui ignore les ``` contenus dans une fiche. Sinon, on prend du premier `{` au dernier `}`. Le BOM éventuel est ignoré.
3. **Erreurs JSON** expliquées en français, avec ligne et colonne ; un bloc coupé donne « JSON incomplet ».
4. **Erreurs de schéma** lisibles (`describeIssuePath`, `formatImportIssues`), par exemple « Fiche n°2 « Japon » › date du cours : Date inexistante (fiches[1].courseDate) ». Un champ absent donne « Champ obligatoire manquant » (réglage `customError` de zod dans `schemas.ts`).

**Application (`applyImport`)**
- Création ou mise à jour par id ; **aucune suppression**.
- Le lien matière → prof est conservé si la matière importée n'a pas de `teacherId`.
- Option `keepProgress` : garde le statut et `lastReviewedAt` des fiches existantes. Elle est cochée par défaut dans l'écran. Elle garde aussi le **niveau** (`level`) d'un chapitre existant (un niveau reçu ne comble qu'un chapitre encore sans niveau) ; une matière réimportée **sans** `kind` garde celui qui existe (comme `teacherId`). **P2-M23** : un profil d'élève importé remplace celui de sa matière, quel que soit son id (l'id existant est gardé) ; une copie importée **sans** `files` (analyse écrite par Claude) garde ses fichiers et son `anonymized` ; `checkReferences` vérifie la matière, l'échéance et les chapitres d'une copie, un profil par matière, et qu'une référence avec fichiers est anonymisée.

**Aperçu (`previewImport`)**
- Chaque élément est marqué nouveau, mis à jour ou inchangé (comparaison indépendante de l'ordre des clés).
- Résumé « Fiches : 3 ajouts, 1 mise à jour, 2 sans changement ».
- Les paramètres ne sont dits « remplacés » que s'ils changent vraiment.
- Avertissements (échéance déjà passée, fiche vide) et nombre de fiches dont le statut diffère.
- **Liens cassés** (`checkReferences`, par exemple une fiche qui vise une matière inconnue) : ils **bloquent** l'import.
- `nothingToDo` : réimporter le même bloc ne change rien.

**Export (`buildExport`)** : sauvegarde complète au même format, y compris `revisionTasks` et `settings` mais sans `planMeta`.

### §6.3 Le contrat avec le chat Claude
- La **consigne** à coller dans les instructions du Projet Claude est dans [`prompts-et-consignes/01-consigne-projet-claude.md`](prompts-et-consignes/01-consigne-projet-claude.md) : un seul bloc ```json, champs autorisés, règles sur les id, les dates et le Markdown.
- Le **contexte** (`buildChatContext`, [`chatContext.ts`](../src/features/importer/chatContext.ts)) est un texte à copier depuis l'écran Importer. Il liste les matières (id, coefficient, prof), les profils, les 60 fiches les plus récentes (id, titre, matière, statut) et les échéances à venir (id, périmètre). Il est à coller avant chaque demande au chat. **P2-M19** : le type de chaque matière (« scientifique » ou « littéraire ») et, pour chaque chapitre, son niveau à côté du statut (« niveau 3 – Approfondissement », « niveau 1 – Cours appris (automatique) » ou « niveau non évalué »). La consigne du Projet interdit à Claude de produire un `level` ou une `note` sans demande explicite, et d'écrire le niveau 1 dérivé ; `kind` ne se propose que pour une nouvelle matière. **P2-M20** : chaque échéance à venir du contexte porte son type (« DS », « Évaluation »…) ; la consigne demande `"type": "evaluation"` et `"weight": 1` pour une petite évaluation en cours, et de ne jamais changer le type d'une échéance existante sans demande.
- **P2-M23** : le contexte liste « Mon profil » de chaque matière (points forts et faibles) et les 30 copies les plus récentes (id, titre, type, matière, date, note et coefficient ou « pas de note », échéance, chapitres, **nombre** de fichiers, 300 premiers caractères de l'analyse) ; **jamais** un nom de fichier, un chemin ni une adresse. La consigne permet à Claude d'écrire une analyse (une référence en deux parties « Ce qu'elle réussit » et « Ce dont m'inspirer », sans nom d'élève), des points forts et faibles, et lui **interdit** d'inventer une note ou un coefficient et d'écrire `files` ou `anonymized`. Aucun fichier n'est envoyé à Claude ; pas de lecture automatique des copies.
- **Connecteur (P2-M24, V2.6)** : avec le connecteur « Dashboard Cours » (§5.6), Claude lit le contexte et le bilan lui-même (`get_context`, `get_activity_report`…) et écrit par `write_items` (même format, mêmes règles, aucune suppression) : plus de copier-coller. La consigne du Projet (mise à jour le 2026-12-02) lui demande de lire `get_context` d'abord, d'**annoncer ce qu'il va écrire avant d'écrire**, de renvoyer un élément complet, de ne jamais supprimer ni inventer note, coefficient ou niveau, et de ne demander les photos d'une copie que sur demande. Le contexte, la carte « Demander conseil à Claude » et le bloc JSON **restent en secours**, inchangés dans l'app.
- **Bilan du soir (P2-M25, V2.6)** : une **tâche planifiée de Claude** (cloud, du lundi au vendredi à 19 h, `CRON_TZ=Europe/Paris 0 19 * * 1-5`, §13) relit la partie « BILAN DU SOIR » de la consigne dans le dépôt, appelle `get_evening_review`, envoie un court résumé et les questions, puis **attend les réponses** de Romain dans la même conversation ; ensuite elle annonce et écrit par `write_items` (journal, devoirs `events` nouveaux ou `done`, fiches cochées avec `progress`, temps seulement sur demande). Rien n'est supprimé : un élément en trop est seulement signalé. Texte de la tâche : [`02-prompts-du-soir.md`](prompts-et-consignes/02-prompts-du-soir.md) partie 9 ; secours : rappel « Raccourcis » de l'iPhone ; guide [`25`](prompts-et-consignes/25-bilan-du-soir.md). Le bilan du soir de l'Agenda (§10.2) reste dans l'app, inchangé.
- **V3.1 (P2-M27)** : contexte, bilan et connecteur donnent le **niveau** d'un chapitre, plus son statut, et le programme automatique d'un DS ; avec `progress`, `write_items` ne change plus le statut d'un chapitre. La consigne demande à Claude de laisser le programme vide s'il ne le connaît pas, de donner la `startDate` d'un nouveau chapitre et de ne jamais inventer un niveau.
- **Boucle de correction** : quand un bloc est refusé, le bouton « Copier les erreurs pour Claude » prépare un message à recoller dans le chat.

- **Demander conseil (V2.1-d, refait en P2-M17)** : la carte « Demander conseil à Claude » copie le contexte, puis un **bilan d'activité** (`buildActivityReport`, pur et testé ligne à ligne) : fiches et chapitres **cochés** sur les 14 derniers jours (coches, éléments, par matière, cochés aujourd'hui), **programme des 2 prochains DS** (avec statut, « révisée N fois » et dernière révision, ou « programme à préciser »), chapitres jamais révisés ou pas depuis 14 jours, préparation des 6 prochaines échéances (programme, maîtrise, éléments révisés au moins une fois) et 3 derniers bilans du soir (500 caractères chacun), suivis d'une question prête (« Que réviser ce soir ? », « Bilan de la semaine », « Préparer la prochaine échéance »). **Niveaux (P2-M19)** : le niveau de chaque chapitre du programme et des chapitres jamais révisés, et la section « Mes derniers entraînements (sujets faits) » (cinq derniers entraînements : date, matière, chapitre, durée, niveau et note de 300 caractères au plus, jamais d'heure). Plus de séances faites ou manquées ni de planning des 7 jours, plus aucune heure. **Temps chronométré** (P2-M18, `timedReport`) : total des 14 derniers jours, jours et sessions, par matière, par type, cette semaine et la précédente, aujourd'hui, 5 fiches ou chapitres les plus travaillés, en durées seulement. La consigne du Projet dit à Claude de ne produire des `studySessions` que sur demande. Rien n'est envoyé : l'utilisateur colle le texte dans son Projet. L'accès direct de Claude aux données existe depuis P2-M24 (connecteur, ci-dessus).

### §6.4 Le Markdown ([`markdown.ts`](../src/lib/markdown.ts) et [`Markdown.tsx`](../src/ui/Markdown.tsx))
- Parseur maison : il produit un arbre, ensuite rendu en éléments React. **Aucun HTML brut** n'est interprété : `<script>` reste du texte.
- **Pris en charge** :
  - titres, paragraphes, gras, italique (sans confondre `2 * 3` ou `snake_case`), code ;
  - liens, seulement en `http(s)` et `mailto` ;
  - listes à puces et numérotées (avec profondeur d'indentation), citations, blocs de code, séparateurs, tableaux ;
  - caractères échappés ;
  - **formules LaTeX** (V2.1) : `$…$` ou `\(…\)` dans le texte, `$$…$$` ou `\[…\]` pour une formule centrée (sur une ou plusieurs lignes), chimie avec `\ce{…}`. « 5 $ » et `\$` restent du texte ; rien n'est lu comme formule dans le code.
- **Rendu des formules** ([`MathTex.tsx`](../src/ui/MathTex.tsx)) : KaTeX (+ `mhchem`) et sa feuille de style sont chargés au premier affichage d'une formule (morceau séparé, en précache pour le hors-ligne). Seule exception à « aucun HTML » : le balisage produit par KaTeX lui-même, avec `trust: false` (pas de `\href`, `\url` ni commande HTML) ; jamais le HTML d'une fiche. Sortie HTML + MathML (lecteurs d'écran). Avant le chargement, la source TeX reste lisible.
- **Import** : en JSON, un antislash simple abîme une formule sans erreur (`\frac` devient un saut de page + « rac »). L'aperçu d'import le signale (`hasBrokenFormula`) et une erreur JSON d'échappement l'explique ; la consigne du chat demande des antislashs doublés.
- **Non pris en charge** : images, listes complexes à plusieurs paragraphes (§11, n° 7).

### §6.5 Exemples et leur test
[`docs/examples`](examples) contient :
- cinq blocs valides à importer dans l'ordre (`01` matières et prof, `02` fiches du soir et DS, `03` mise à jour, `04` emploi du temps et réglages, `05` agenda et vacances) ;
- un bloc volontairement faux (`erreurs-exemple.json`).

Les id commencent par `exemple-` pour ne jamais écraser de vraies données. [`examples.test.ts`](../src/features/importer/examples.test.ts) les charge (`import.meta.glob`) et vérifie qu'ils restent valides et cohérents.

### §6.6 Autres logiques pures

| Module | Fonctions |
|---|---|
| [`deadlines.ts`](../src/features/deadlines/deadlines.ts) | `countdown` (« J-5 », « Demain », « Aujourd'hui », « Passée » ; rouge à 3 jours ou moins, orange à 7 ou moins), `splitDeadlines`, `scopeFiches`, `describeScope`, `formatTimeAndDuration` |
| [`program.ts`](../src/features/deadlines/program.ts) (P2-M27) | `deadlineProgram` : **programme automatique**, calculé à l'affichage et jamais enregistré, le même partout. DS ou évaluation = chapitres de la matière commencés depuis le DS précédent (ou plus) et avant la date ; composition et bac blanc = depuis la composition précédente (les DS entre deux compris). Un chapitre commencé le jour d'un DS va au suivant ; sans date, il va au prochain DS à venir ; après un DS dont le programme a été choisi à la main, on repart de ses chapitres. Un programme choisi (`chapterIds` ou `ficheIds`) ne bouge jamais seul. `autoProgramRule` : la règle en une phrase |
| [`search.ts`](../src/features/search/search.ts) (P2-M27) | `buildIndex` (mémorisé), `search`, `highlight`, `contentExcerpt` : sans accents ni majuscules, tous les mots demandés (début de mot), « ch6 », titre avant contenu, extrait autour du mot trouvé ; les commandes LaTeX ne se cherchent pas. Mesure : 300 fiches de 5 000 caractères = index 0,2 s, une frappe 4 ms |
| [`revisions.ts`](../src/features/revisions/revisions.ts), [`mastery.ts`](../src/features/mastery/mastery.ts) | tri par maîtrise (P2-M27) : chapitre = son niveau (non évalué = 0), fiche = 1, 2 ou 4 selon son statut ; prêt = niveau 3 ou plus (`READY_LEVEL`) |
| [`schedule.ts`](../src/features/schedule/schedule.ts) | `dayItems` (éléments d'un jour pour la grille), `gridRange` (heures affichées), `layoutLanes` (éléments qui se chevauchent placés côte à côte), `sortBusySlots`, `sortManualBlocks`, libellés (jours, types, passes) |
| [`fiches.ts`](../src/features/fiches/fiches.ts) | `STATUS_LABELS`, `STATUS_TONES`, `sortFiches`, `createFiche`, `countByStatus` |
| [`subjects.ts`](../src/features/subjects/subjects.ts) | `SUBJECT_COLORS` (8 pastels), `pickSubjectColor`, `sortSubjects` |
| [`backup.ts`](../src/lib/backup.ts) | `needsBackupReminder` (7 jours), `requestPersistentStorage` |
| [`dates.ts`](../src/lib/dates.ts) | dates locales, `addDays`, `weekdayOf`, `startOfWeek`, formats français (« mardi 1er décembre 2026 ») |
| [`time.ts`](../src/lib/time.ts) | `toMinutes`, `fromMinutes`, `formatMinutes` (« 1 h 30 »), `overlaps`, `subtractIntervals` |
| [`text.ts`](../src/lib/text.ts), [`ids.ts`](../src/lib/ids.ts), [`color.ts`](../src/lib/color.ts) | `capitalizeFirst`, `parseLines`, `parseTags` ; `slugify`, `newId` ; `contrastRatio` (WCAG) |

---

## §7 Règles de code et qualité

### §7.1 Langue et nommage
- Interface en **français** ; code, noms de fichiers, variables et messages de commit en **anglais**.
- Composants en `PascalCase.tsx` ; logique pure en `camelCase.ts` ; tests à côté du fichier testé (`x.test.ts`, `XFlow.test.tsx`).

### §7.2 Structure et responsabilités
- `src/app` : routes, layout, pages globales.
- `src/features/<domaine>` : la logique pure du domaine (`<domaine>.ts`) et ses écrans.
- `src/lib` : fonctions pures partagées ; `src/store` : données et opérations ; `src/ui` : composants génériques et tokens.
- **Aucune logique métier dans les composants** : calculs, tris, règles et formats vivent dans des fonctions pures testées ; les composants assemblent et affichent.
- Les **schémas zod sont la source des types** ; on ne redéclare pas un type à la main.
- **Toute modification de données passe par une opération pure** de [`operations.ts`](../src/store/operations.ts), exposée comme action du store.

### §7.3 Données, dates et heures
- Dates en chaîne locale `YYYY-MM-DD`, heures en `HH:mm` ; **jamais** de `Date` sérialisée en UTC. Fuseau Europe/Paris, semaine du lundi au dimanche, format 24 h.
- Les heures se calculent en minutes ([`time.ts`](../src/lib/time.ts)) et les jours avec les fonctions de [`dates.ts`](../src/lib/dates.ts) (passages à l'heure d'été et d'hiver compris).
- **Chronomètre** (P2-M18, [`timer.ts`](../src/features/study/timer.ts)) : l'état en cours (départ en millisecondes, début de la course en cours ou `null` en pause, temps écoulé avant la pause, matière, cible, type) vit dans `dashboard-cours:timer`, hors du store, des exports et de la synchronisation ; propre à chaque appareil. Le temps se calcule **toujours depuis l'horloge** (jamais par un compteur d'intervalle, figé par iOS en arrière-plan) ; une horloge qui recule ne retire jamais de temps. À l'arrêt : date et heure **locales du premier départ**, durée arrondie à la minute, plafond 24 h, rien sous une minute, confirmation au-delà de 4 h. Les autres onglets suivent par l'événement `storage`.
- Toute évolution du modèle suit §5.5 : schéma, migration, import, exemples, tests. Ses **règles permanentes** (clé de stockage, migrations jamais supprimées, champs optionnels, V2 sans toucher au store, test figé) ne se négocient pas.

### §7.4 UI, design et accessibilité
- Couleurs, rayons, ombres et police **uniquement via les tokens** ([`tokens.ts`](../src/ui/tokens.ts), exposés par [`tailwind.config.ts`](../tailwind.config.ts)) : aucune couleur en dur dans les écrans, à part celles des matières choisies par l'utilisateur.
- Réutiliser les composants de `src/ui` (§9.2) et les classes partagées ([`styles.ts`](../src/ui/styles.ts)).
- Ne pas empiler deux classes Tailwind qui règlent la même propriété : c'est l'ordre du CSS qui gagnerait. Passer par une variante du composant (par exemple `tone` de `Card`).
- Markdown : rendu par `Markdown` uniquement, **jamais de HTML brut**.
- **Accessibilité** :
  - chaque champ a un libellé (`Field`), chaque bouton icône un `aria-label` ;
  - focus visible ;
  - contrastes d'au moins 4,5:1 (3:1 pour les éléments d'interface), vérifiés **dans les deux thèmes** par [`tokens.test.ts`](../src/ui/tokens.test.ts) : ajouter la paire de couleurs au test quand on en crée une ;
  - tout nouvel écran se relit en clair et en sombre ; une couleur de matière s'affiche toujours via `subjectDisplay` ;
  - régions nommées (`aria-labelledby`) ;
  - pas d'action disponible seulement à la souris ;
  - respect de « mouvement réduit ».
- **États vides** : toujours un message et une action.

### §7.5 Dépendances
**Aucune nouvelle dépendance sans l'accord de Romain.** La demande précise : quoi, pourquoi, poids, et l'alternative maison. La stack de §4.1 est décidée.

### §7.6 Tests
- Toute logique pure est testée (Vitest), avec les fixtures de [`fixtures.ts`](../src/test/fixtures.ts).
- Chaque écran a au moins un test de parcours : `resetStore(...)`, rendu `MemoryRouter` + `AppRoutes`, interactions avec `fireEvent`, vérifications dans le store et à l'écran.
- Préférer `getByRole` et `getByLabelText` (ils servent aussi de test d'accessibilité).
- Le presse-papiers se simule avec `navigator.clipboard` (voir [`ImportFlow.test.tsx`](../src/features/importer/ImportFlow.test.tsx)) ; les changements du store faits hors événement se placent dans `act()`.
- Les tests qui dépendent de la date utilisent des dates relatives (`addDays(todayLocal(), n)`) ou une date fixe passée en paramètre aux fonctions pures.

### §7.7 Définition de « terminé »
1. `npm run lint`, `npm run test` et `npm run build` passent. Le résultat tient en une ligne dans le compte rendu.
2. Toute interface est vérifiée dans le navigateur : `npm run build`, puis la préversion locale (`npm run preview`, port 4173). Les données de test ne vont **qu'en local** et sont effacées ensuite.
3. La documentation est à jour (§0.3).
4. Un commit (§7.8). Compte rendu de 3 lignes maximum : ce qui est fait, ce qui reste.

### §7.8 Git
- **Un commit par jalon**, message court, en anglais, à l'impératif (« Add M5 revision planner and planning screen »), terminé par la ligne d'attribution demandée par l'outil.
- `git push` **seulement quand Romain le demande** : pousser sur `main` met le site en ligne.
- Aucun secret ni aucune donnée personnelle dans le dépôt (§8.3).

### §7.9 Recette : ajouter un module ou une entité
1. Schéma zod et type dans [`schemas.ts`](../src/lib/schemas.ts).
2. Collection dans [`data.ts`](../src/store/data.ts), opérations pures et tests, action du store.
3. Migration si la forme persistée change (§5.5).
4. Import et export : `importPayloadSchema`, `applyImport`, `checkReferences`, `buildExport` ; un exemple dans `docs/examples` ; la consigne du Projet Claude si le chat doit produire ces données.
5. Logique pure du domaine dans `src/features/<module>/<module>.ts`, avec ses tests.
6. Écran(s), route dans [`AppRoutes.tsx`](../src/app/AppRoutes.tsx), entrée dans [`navigation.ts`](../src/app/navigation.ts), test de parcours.
7. Mise à jour de ce document (§3, §5, §12, §16).

### §7.10 Pièges connus
- **Node absent du PATH** sous Windows : Node est installé dans `C:\Program Files\nodejs`, mais une session ne le voit pas toujours. En PowerShell : `$env:Path = "C:\Program Files\nodejs;" + $env:Path`.
- **localStorage en test** : Node ≥ 25 fournit son propre `localStorage` (inutilisable sans fichier), qui masque celui de jsdom. C'est corrigé dans [`setup.ts`](../src/test/setup.ts). Le message `ExperimentalWarning: localStorage is not available` dans la sortie des tests est sans conséquence.
- **Service worker** : après un déploiement, ou en préversion locale, l'ancienne version reste servie jusqu'au rechargement. Pour vérifier en local : désinscrire le service worker et vider les caches, ou recharger deux fois.
- **Production** : ne **jamais** écrire de données de test sur https://dashboard-cours.vercel.app, car ce sont les vraies données de Romain dans son navigateur. Pour vérifier un déploiement en lecture seule : `fetch('/index.html?v=' + Date.now())` contourne le cache du service worker.
- **Animations** : les cartes apparaissent en fondu ; une capture d'écran prise trop tôt montre une page presque vide (attendre environ 0,5 s).
- **Git** : le premier `git push` ouvre une connexion GitHub dans le navigateur (Git Credential Manager) et doit être lancé dans le terminal de l'utilisateur. Ensuite, il fonctionne aussi en mode non interactif. Les avertissements « LF will be replaced by CRLF » sont normaux sous Windows.
- **npm 11** peut afficher un avertissement `install-scripts` pour `esbuild` : sans conséquence pour le build.
- **Caractères invisibles** : un BOM littéral collé dans une expression régulière est refusé par ESLint (`no-irregular-whitespace`). Utiliser `charCodeAt(0) === 0xfeff`.

---

## §8 Règles de collaboration Romain ↔ Claude

### §8.1 Communication
- Réponses en **français**, **concises**, sans récapitulatif inutile.
- **Messages dictés à la voix** : interpréter les erreurs de transcription (« MC » pour « M6 », « Mass P1 » pour « Spé 1 », « SP1 » pour « Spé 1 »…). Reformuler seulement si le doute est réel.
- En cas d'ambiguïté sur le produit : **une seule question courte** plutôt que deviner. Pour une simple donnée, choisir une valeur raisonnable, l'annoncer clairement et la rendre facile à corriger.
- Romain suit souvent à distance (téléphone) : les questions doivent se lire seules, avec leurs choix.

### §8.2 Déroulé d'un jalon
1. Lire [`conception-resume.md`](conception-resume.md), puis les sections utiles d'ici.
2. **Plan court** et attente du « ok » pour un jalon non trivial. **En mode autonomie** (« enchaîne », « fais-le ») : plan en une ligne, puis on avance. Notification seulement en cas de blocage ou de décision produit.
3. Écrire d'abord la logique pure et ses tests, puis l'interface.
4. Vérifier selon la définition de « terminé » (§7.7).
5. Mettre à jour la documentation (§0.3), faire le commit, et pousser seulement sur demande.
6. Compte rendu final : ce qui est fait, ce qui n'est pas vérifié, et la prochaine décision à prendre.

Plusieurs jalons peuvent s'enchaîner dans une même session (un commit chacun).

### §8.3 Données personnelles
- Les données réelles (emploi du temps, horaires, échéances, sport) **ne vont jamais dans le dépôt**. Elles vivent dans un **fichier d'import hors dépôt** (dossier `Documents\dashboard-cours-donnees` du PC), validé avec l'importeur de l'application (`parseImport` + `previewImport`) avant d'être transmis.
- Les exemples du dépôt utilisent des données fictives (`exemple-…`).
- Pas de nom d'établissement, d'adresse, d'e-mail ni de numéro dans la documentation.

### §8.4 Mise en production
1. Travail sur une **branche** (jamais directement sur `main`), poussée sur GitHub, avec une pull request vers `main`.
2. Vercel publie un **aperçu** de la branche (lien « Preview » dans la PR). **Chaque aperçu Vercel et chaque `localhost` a son propre stockage, vide** : pour essayer une nouvelle version avec ses données, Romain importe sa dernière sauvegarde dans l'aperçu (et n'y saisit rien d'important).
3. **Avant chaque merge** : Romain exporte une sauvegarde depuis le site de production (rappelé dans chaque PR).
4. Romain merge la PR ; Vercel met `main` en ligne en environ une minute. En production, **rien à refaire** : c'est la même adresse, donc le même stockage ; une migration éventuelle se fait toute seule au lancement, après une copie de sécurité (§5.4).
5. Sur le téléphone, l'application annonce « Nouvelle version disponible » : recharger quand la saisie est finie.

### §8.5 Modèle de prompt pour lancer un jalon
```
Lis docs/conception-resume.md, puis conception §<sections utiles>.
Fais le jalon P2-M<n> (conception §12).
Mode : autonomie (plan en une ligne) | plan d'abord, attends mon ok.
Termine par lint, test, build, la mise à jour de la doc et un commit[, puis pousse sur main].
```
Pour les missions de la feuille de route (§12), c'est le prompt détaillé de §8.6 qui s'applique, pas ce modèle court.

### §8.6 Une mission = une session Claude Code (règle du 2026-11-29)
**Règle.** Chaque mission du tableau §12 se fait dans **sa propre session Claude Code**, lancée avec un prompt dédié. Quand Romain demande le prompt d'une mission dans un chat normal, Claude écrit un **prompt très détaillé**, pensé pour que Claude Code conçoive et réalise la mission le plus efficacement possible, que Romain n'a qu'à **coller tel quel** dans une nouvelle session. Le prompt est donné en un seul bloc (en fichier joint s'il est long), précédé de la commande de titre (voir ci-dessous). Claude le range aussi dans `docs/prompts-et-consignes/` (numéro suivant) et l'ajoute à l'index du `README.md` de ce dossier, comme pour `06-prompt-v2-refonte.md`.

**Lancer une mission par son numéro** (demande de Romain, 2026-12-21). Les prompts des missions à venir sont **rangés dans le dépôt avant d'être lancés**, pas donnés dans le chat. Romain ouvre une nouvelle session et écrit seulement `Mission M27 V3.1 : fais la mission 27 du dépôt`. Claude Code :
1. trouve le fichier `docs/prompts-et-consignes/*prompt-m27*.md` (le numéro après « m » est celui de la mission, pas celui du fichier) ;
2. le lit **en entier** et l'exécute comme si Romain l'avait collé ; ses consignes précisent celles de `CLAUDE.md` pour cette mission ;
3. si Romain dit « la prochaine mission » : la première « à faire » de la feuille de route qui a un prompt « prêt à lancer » ;
4. si le prompt n'existe pas, si la mission est déjà faite ou si un préalable manque : il le dit en une phrase et s'arrête.

Mettre le titre au **début du premier message** aide à nommer la conversation dans la liste, même quand la session ne peut pas se renommer.

**Titre de session** : `Mission M<n> V<version>`, avec `<n>` le numéro du jalon (P2-M14 donne `M14`) et `<version>` la version de §12 (`V2.2`). Exemples : `Mission M14 V2.2`, `Mission M17 V2.4`, `Mission M10 V2.7`. Les missions qui sortent ensemble (P2-M17 et P2-M18 ; P2-M20 à P2-M22) peuvent partager une session : `Mission M17-M18 V2.4`. Les titres de toutes les missions sont en §12.1.
- **La première ligne du prompt est ce titre**, et sa première instruction demande à Claude Code d'appliquer ce titre à la session s'il en a le moyen.
- **Limite connue** : au 2026-11-29, `/rename` est une commande que l'utilisateur tape lui-même ; Claude Code ne peut pas la lancer à sa place (à revérifier, la fonction évolue). Un prompt collé ne garantit donc pas le titre. Pour qu'il soit exact : taper `/rename Mission M14 V2.2` dans la session **avant** de coller le prompt, ou lancer `claude -n "Mission M14 V2.2"` sur le PC. Le chat Claude écrit cette commande, prête à copier, juste au-dessus du prompt.

**Contenu minimal du prompt** (dans cet ordre) :
1. **Titre** de session (première ligne).
2. **Réglage de la session** à choisir avant de coller : modèle et effort de §12.1, et où la lancer (PC pour vérifier l'interface, cloud sinon).
3. **À lire** : `CLAUDE.md`, `docs/conception-resume.md`, puis la liste exacte des sections de `conception.md` utiles à la mission.
4. **Objectif, périmètre et hors-périmètre** : la ligne de la mission en §12, avec les mots de Romain.
5. **Décisions déjà prises et questions ouvertes** qui concernent la mission (§13, §14) ; au besoin, UNE question courte.
6. **Règles sur les données** : `SCHEMA_VERSION`, migration, test figé `frozenBackup.test.ts`, format d'import et consigne du Projet « Cours - App » (§5.5, §12).
7. **Plan par étapes**, avec la logique pure et ses tests avant l'interface, un commit par étape.
8. **Critères d'acceptation et vérifications** : `npm run lint`, `npm run test`, `npm run build`, captures d'écran à 390 px et 1280 px dans les deux thèmes, et ce qui ne peut pas être vérifié sans Romain.
9. **Environnement et Git** : branche, pull request vers `main`, aperçu Vercel, pas de merge sauf demande de Romain (§8.4).
10. **Documentation** : statut en §12, journal en §16, résumé, et §3, §11, §13, §14 si besoin (§0.3).
11. **Compte rendu final** : ce qui est fait, ce qui n'est pas vérifié, ce que Romain doit regarder (téléphone compris), la prochaine décision à prendre.

---

## §9 Design system

### §9.1 Direction artistique et tokens ([`tokens.ts`](../src/ui/tokens.ts)) — V2
**Identité** (décision de Romain du 2026-11-24, pendant la mission : « j'aime les tons bleu et rouge, ne pas les dissocier, un peu de violet pour ne pas faire trop brut ») : un dégradé **bleu → violet → rouge** (`brandStops`) pour la marque (logo, boutons principaux, barres et anneaux, bandeau d'accueil). En sombre, un noir profond à peine teinté d'indigo ; en clair, un blanc froid légèrement lavande, des surfaces en verre léger (reflet vertical, sans flou) et un indigo très foncé pour les titres et le bandeau. Le **rouge de la marque** (framboise, `accent-strong`) reste distinct du **rouge d'urgence** (vermillon, `danger`) : le premier vit dans les dégradés et les reflets, le second signale seul J-3, « À revoir » et les erreurs. Pas de bordure colorée collée au bord d'une carte, pas d'emoji.

**Thèmes** : clair et sombre, choisis à la main (bouton dans la navigation et dans Paramètres). **Défaut à la première visite : sombre** (`DEFAULT_THEME` dans [`theme.ts`](../src/lib/theme.ts), une ligne). Mémorisé dans `dashboard-cours:theme`, hors du store et des exports. Un script en ligne (généré depuis `theme.ts` par `vite.config.ts`) pose `data-theme`, `color-scheme` et `theme-color` avant le premier affichage.

**Mécanique** : chaque couleur est une variable CSS `--c-<nom>` en canaux RGB (`15 31 26`), définie sur `:root` (clair) et `[data-theme="dark"]` par `tailwind.config.ts` à partir de `lightColors` et `darkColors`. Les classes Tailwind gardent leurs opacités (`bg-danger-soft/40`). Dégradés et ombres sont aussi des variables (`--gradient-brand`, `--gradient-hero`, `--gradient-page`, `--shadow-card`, `--shadow-pop`, `--shadow-glow`).

| Token | Clair | Sombre | Usage |
|---|---|---|---|
| `background` | `#f4f5fa` | `#07080e` | fond de page (+ deux halos statiques bleu et rouge, `--gradient-page`) |
| `surface-sunken` | `#eceef6` | `#0a0b13` | champs, en-têtes de tableau, survol de ligne |
| `surface` | `#fdfdff` | `#0e1019` | cartes |
| `surface-raised` | `#ffffff` | `#151826` | menus, fenêtres, popovers |
| `border` / `border-strong` | `#dfe2ee` / `#80869e` | `#1c2031` / `#646b88` | filets décoratifs / contour des champs (3:1) |
| `text` / `muted` | `#11131f` / `#555b73` | `#e9ebf5` / `#9298b0` | texte principal / secondaire |
| `brand` | `#141a3d` | `#f2f3fc` | titres, logo |
| `primary` / `primary-strong` | `#3048c9` (bleu) / `#6a3fd1` (violet) | `#8ea6ff` / `#b896ff` | liens, actifs, dégradé |
| `primary-soft` / `primary-foreground` | `#e3e8ff` / `#ffffff` | `#151d3d` / `#080a18` | fonds actifs / texte sur le dégradé |
| `accent` / `accent-strong` | `#ffe0e6` / `#c42350` | `#351421` / `#ff7d9b` | rouge de la marque : fond doux (jour courant, sport) / texte et reflets |
| `danger`, `warning`, `success` (+ `-soft`) | `#b42318`, `#8a4b0f`, `#17663f` | `#ff8b7b`, `#f2bf66`, `#62dc98` | urgence (vermillon), avertissement, réussite |
| `event-*` (+ `-soft`) | inchangés (« autre » en gris froid) | pastels clairs sur fonds sombres | catégories de l'Agenda |
| `scrim`, `subject-fallback` | `#141a3d`, `#b9bdd0` | `#000000`, `#646a84` | voile des fenêtres, matière inconnue |
| `brandStops` | `#2f4fd8` → `#6a3fd6` → `#c8234e` | `#7d97ff` → `#a98bff` → `#ff7b98` | dégradé de marque (texte des boutons testé sur chaque étape) |
| `hero` | — | `muted` `#b8bdd3` | bandeau toujours sombre : texte secondaire lisible sur le halo rouge |

- **Couleurs des matières** : ce sont des données (hex libres), jamais modifiées. `subjectDisplay(hex, thème)` ([`color.ts`](../src/lib/color.ts)) calcule la couleur affichée (éclaircie en sombre si elle est trop foncée, assombrie en clair si elle est presque blanche), son texte lisible et une teinte douce.
- **Police** : **Manrope** variable (200 à 800), auto-hébergée (`@fontsource-variable/manrope`, fichier latin seul, 25 ko, en précache). Grotesque géométrique aux ouvertures larges, très lisible en petit, chiffres tabulaires (`tnum`) pour tous les nombres. `œ` et `’` inclus.
- **Échelle typographique** : `text-display` 36 px (bandeau), `text-title` 28 px (titres de page), `text-heading` 17 px (titres de carte), `text-sm` 14 px (texte), `text-caption` 12 px, `text-overline` 11 px en capitales espacées.
- **Formes** : rayons `card` 1,25 rem, `control` 0,75 rem, `pill` ; filets d'un pixel peu contrastés ; ombres douces en clair, profondes et noires en sombre, avec un reflet d'un pixel en haut des surfaces.
- **Contrastes** : [`tokens.test.ts`](../src/ui/tokens.test.ts) teste chaque paire texte / fond dans les deux palettes (4,5:1) et les éléments d'interface (3:1).

### §9.2 Composants de [`src/ui`](../src/ui)
Les interfaces de la V1 sont conservées (les écrans ont suivi sans changement d'API) ; quelques propriétés facultatives ont été ajoutées.

| Composant | Rôle et règles d'usage |
|---|---|
| `Button` | variantes `primary` (dégradé de marque, halo au survol), `secondary`, `danger`, `ghost` ; se presse (0,98) ; `type="button"` par défaut ; icône + texte, ou `aria-label` si l'icône est seule |
| `Card` | carte « verre » (`.surface-card`) qui rejoint la cascade de sa page, avec un reflet qui suit le pointeur ; `tone`, `flush`, `interactive` (se soulève de 2 px) ; nommer la région avec `aria-labelledby` |
| `Badge` | étiquette en pilule ; tons `neutral`, `primary`, `success`, `warning`, `danger` |
| `Field` | libellé + champ + aide ou erreur (`role="alert"`) ; tous les champs passent par lui ; `inputClass` pour le champ |
| `EmptyState` | icône **ou illustration** (`art`), titre, texte, action : obligatoire pour toute liste vide |
| `PageHeader` | titre `h1` (`text-title`), sous-titre, actions, lien retour ; règle `document.title` |
| `Markdown` | seul rendu autorisé pour les fiches et les notes (titres en couleur de marque, citations, tableaux et code sur `surface-sunken`) ; `size="large"` pour la lecture plein écran ; `MarkdownPreview` affiche un aperçu déjà coupé par `excerpt` ([`excerpt.ts`](../src/lib/excerpt.ts), P2-M21), en petit et en gris |
| `FullScreenReader` | lecture plein écran (P2-M21, réutilisée par le profil du prof en P2-M22) : hors de la coque, barre collante « Retour » + titre + thème, colonne large, `document.title` ; « Retour » et Échap reviennent à la page d'origine ; avec [`readerReturn.ts`](../src/ui/readerReturn.ts) (`useOpenReader` mémorise la position et le bouton, `useRestoreReturn` les rétablit) |
| `ConfirmDialog`, `ChoiceDialog` (+ `DialogFrame`, qui sert aussi à la recherche : plein écran sur téléphone, centrée en haut sur ordinateur) | fenêtres sur voile `scrim`, qui « poppent » ; en bas de l'écran sur téléphone |
| `ContextMenu`, `FloatingPanel`, `Toaster` | couches flottantes sur `surface-raised` avec `shadow-pop` ; le toast passe au-dessus de la barre du bas |
| `Appearance` (`AppearanceButton`, `AppearancePanelHost`, `AppearanceSettings`, `PalettePreview`) | V3 : bouton « Apparence » (navigation, « Plus », lecture plein écran) qui ouvre un panneau rapide (palettes groupées Sombres / Claires, trois styles) ; grille avec aperçus dans Paramètres (§9.7). Remplace `ThemeToggle` et `ThemeSwitch` |
| `SubjectChip` (+ `subjectStyle`) | V3 : nom de matière dans une pastille teintée de sa couleur ; `useSubjectDisplay`, `subjectWash` (lavis de coin de carte) |
| `Stagger`, `StaggerItem` | cascade d'apparition (§9.4) ; `Layout` enveloppe chaque écran dans un `Stagger` remonté à chaque changement de page |
| `AnimatedNumber` | compte depuis 0 (0,8 s) ; lecteurs d'écran : valeur finale seulement |
| `AnimatedBars` | barres verticales ou horizontales qui montent en cascade ; infobulle au survol et au focus clavier ; `max` (ex. note sur 20), `color` par barre, `replayKey` pour rejouer : c'est la base du graphique de notes (P2-M10) |
| `AnimatedRing` | anneau de progression, simple (dégradé) ou en segments (fiches par statut) |
| `ProgressBar` | barre qui se remplit (clip-path), `role="progressbar"` |
| `Pop` | texte qui « poppe » (comptes à rebours) |
| `illustrations.tsx` | `FichesArt`, `DeadlinesArt`, `FreeDayArt`, `NoResultsArt`, `ImportArt`, `NotFoundArt`, `HeroArt` : SVG dessinés à la main, peints avec les tokens, `aria-hidden` |
| `motion.ts` | `staggerDelay`, `countAt`, `barRatios`, `shares` (purs, testés) et variantes framer-motion |
| `styles.ts` | `inputClass`, `cardClass`, `cardToneClasses`, `cardBaseClass`, `popClass` |

### §9.3 Couleurs fonctionnelles
- **Statuts des fiches** : à revoir en `danger`, moyen en `warning`, maîtrisée en `success`.
- **Compte à rebours** : `danger` à 3 jours ou moins, `warning` à 7 jours ou moins, `primary` au-delà, `muted` si l'échéance est passée.
- **Graphiques** : mêmes couleurs que les badges (statuts des fiches : `danger`, `warning`, `success`) ; barres de révision, anneaux et barres de progression en dégradé de marque (bleu à la base, violet, pointe rouge).
- **Grille Semaine** :
  - cours en menthe (ou teinte de la couleur de la matière, via `subjectDisplay`) ;
  - sport en pêche ;
  - autres créneaux en neutre ;
  - indisponibilités en `warning` ;
  - échéances en `danger` ;
  - séances en contour `primary` (ou couleur de la matière), barrées une fois faites ;
  - dans les listes, une pastille de couleur marque la matière (plus de barre colorée sur le bord).
  - jour courant en pêche clair.

### §9.4 Mouvement
Durées et courbes dans `motionTokens` ([`tokens.ts`](../src/ui/tokens.ts)) : rapide 0,15 s (pression), base 0,25 s (survol, transition de page < 0,25 s), entrée 0,35 s, compteurs 0,8 s, barres 0,7 s ; courbe de sortie `cubic-bezier(0.22, 1, 0.36, 1)`.
- **Cascade** : à l'arrivée sur une page, les blocs apparaissent l'un après l'autre (fondu + montée de 8 px), pas de 0,08 s à partir de 0,05 s, plafonné à 0,7 s : au-delà, les éléments suivants arrivent ensemble. Jouée à l'arrivée sur la page, jamais à chaque changement de données.
- **Compteurs et barres** : les nombres comptent depuis 0, les barres montent depuis leur ligne de base, les anneaux se remplissent ; rejouables au clic (clé de relecture).
- **Survol** (pointeur précis seulement, `@media (hover: hover)` et `future.hoverOnlyWhenSupported` de Tailwind) : carte qui se soulève de 2 px avec un reflet qui suit le curseur, bouton qui se presse (0,98), pastille de navigation qui glisse, icônes qui bougent légèrement.
- **Règles** : seulement `transform` et `opacity` (et `stroke-dashoffset`, `clip-path`) ; `backdrop-filter` uniquement sur de petites surfaces fixes (barres de navigation, fenêtres) ; mouvement réduit = aucun déplacement ni compteur, états finaux directs (`MotionConfig reducedMotion="user"` dans [`App.tsx`](../src/app/App.tsx) et règles CSS).

### §9.5 Accessibilité
Voir §7.4. Repères concrets : le style `:focus-visible` global est dans [`index.css`](../src/index.css), le bouton d'évitement dans [`Layout.tsx`](../src/app/Layout.tsx) et le test des contrastes dans [`tokens.test.ts`](../src/ui/tokens.test.ts).

### §9.6 Coque et responsive (V2)
- **Ordinateur** (`md` et plus) : barre latérale (logo en dégradé, pastille active qui glisse d'un item à l'autre ; en bas, **loupe** de la recherche qui se déroule au survol (P2-M27), puis la ligne et le bouton de thème).
- **Téléphone** (moins de `md`) : petit en-tête (logo, nuage, **loupe** depuis P2-M27, thème) et **barre de navigation en bas** : Aujourd'hui, Agenda, Planning, Échéances, Matières et « Plus » (Paramètres, « Cycle et suivi » s'il est activé, thème), cibles de 56 px, marges iOS (`env(safe-area-inset-*)`), flou d'arrière-plan sur cette seule petite surface. Aucun défilement horizontal de page à 390 px ; depuis P2-M16, les vues Semaine et Mois de l'Agenda sont conçues pour le téléphone (sous 1024 px : liste par jour, points de couleur), sans défilement latéral. **Installation** (P2-M16) : balises `apple-mobile-web-app-*` (plein écran, titre « Cours », barre d'état noire), marges de zone sûre (`.px-safe`, haut du contenu), champs de saisie à 16 px sous 768 px pour éviter le zoom d'iOS ; guide [`12-telephone.md`](prompts-et-consignes/12-telephone.md).
- **Bandeau d'accueil** : îlot toujours sombre (`.theme-dark-island`, variables de la palette sombre) sur `--gradient-hero` (indigo, halo bleu en haut à droite, rouge en bas à droite, violet en bas à gauche : le texte reste sur la partie sombre), dans les deux thèmes.
- **Icônes** : `favicon.svg` et les PNG de la PWA (`npm run icons`) reprennent l'indigo et trois barres bleu, violet, rouge.

### §9.7 Palettes et styles (V3, P2-M26)
Romain choisit à la main **une palette** (les couleurs) et **un style** (le traitement des surfaces), dans Paramètres → Apparence ou par le bouton « Apparence » (icône palette) de la navigation, de la barre du bas (« Plus ») et de la lecture plein écran. Choix **par appareil**, hors du store, des exports et de la synchronisation : clé `dashboard-cours:theme` (identifiant de palette ; les valeurs V2 `light` et `dark` restent valables et donnent le même rendu) et clé `dashboard-cours:style`. Le script anti-flash (ES5, généré depuis [`themeConfig.ts`](../src/lib/themeConfig.ts)) pose `data-theme`, `data-style`, `color-scheme` et `theme-color` avant le premier affichage. Une valeur inconnue, un stockage indisponible ou une combinaison impossible retombent sur la palette par défaut (Indigo) ou le style Standard (`resolveLook`, testée).

| id | Nom | Schéma | Direction |
|---|---|---|---|
| `dark` | Indigo (défaut) | sombre | V2, valeurs inchangées |
| `light` | Indigo clair | clair | V2, valeurs inchangées |
| `bleu-nuit` | Bleu nuit | sombre | bleu marine (pas noir), cyan pour les actions, violet froid en second accent |
| `creme-sauge` | Crème & sauge | clair | crème chaud, sauge, titres vert foncé, baie en second accent ; succès vert très foncé (distinct de la sauge) |
| `aurore` | Aurore | sombre | violet saturé, halos rose et violet, rose → orange pour les actions |
| `bleu-glacier` | Bleu glacier | clair | bleu ciel → blanc, titres bleu profond, sarcelle en second accent |
| `neon` | Néon | sombre | noir profond, violet-magenta (actions, anneau, barres), cyan en second accent |
| `neon-violet` | Néon violet (bonus) | sombre | le néon purement violet de la maquette 1 |
| `emeraude` | Émeraude | sombre | vert sapin, halos vert et bleu, vert vif → turquoise ; succès vert citron (distinct) |
| `papier-clair` | Papier clair | clair | papier crème, bleu encre pour les actions, rouge de correction pour l'urgence |
| `papier-sauge` | Papier & sauge (bonus) | clair | papier crème, bleu encre, sauge en second accent |
| `glace` | Glace liquide | clair | maquette 3 claire : ciel bleu, brumes blanches, bleu vif ; bandeau d'accueil clair (seule exception au bandeau toujours sombre) |
| `glace-nuit` | Glace liquide nuit | sombre | maquette 3 sombre : nuit indigo, lumières bleue, violette et rose |

- **Modèle** ([`tokens.ts`](../src/ui/tokens.ts), source unique) : une palette = toutes les clés de `ColorName` + `brandStops` + `effects` (dégradés, ombres, reflet) + `chromeColors` + schéma (`paletteMeta`) + bandeau toujours sombre (`islands` : la palette elle-même si elle est sombre, une « sœur sombre » sinon) + fond du verre (`glassBackdrop`). `tailwind.config.ts` génère `:root` (Indigo clair) puis un bloc `[data-theme="<id>"]` par palette et un bloc pour son bandeau. Aucune palette n'est écrite dans un composant (l'aperçu des cartes de palette lit `tokens.ts`).
- **Couleurs fonctionnelles** : même sens partout (danger rougeâtre, avertissement ambre, succès vert, testés par teinte) ; le succès reste distinct de la couleur d'action par la teinte ou la luminosité, et les badges portent toujours leur mot.
- **Matières** : `subjectDisplay(hex, palette)` utilise la surface et le schéma de la palette ; contraste minimal 3 en sombre, 1,35 en Indigo clair (valeur V2), 1,5 dans les autres palettes claires. `SubjectChip` (pastille teintée + point) et `subjectWash` (lavis de la couleur dans le coin de la carte, sans bordure colorée) marquent la matière sur Échéances, Planning, Révisions du jour ; barres de préparation et de temps par matière à sa couleur ; chronomètre (matière choisie teintée) ; icône de matière par mots-clés (`subjectIcon`, page Matières).
- **Style Standard** : le rendu V2 (cartes opaques, reflet léger), pour toutes les palettes.
- **Style Verre** (référence : maquette 3) : une couche fixe et statique de taches de couleur floues derrière le contenu (`body::before`, dégradés radiaux, propre à chaque palette), surfaces `surface` de la palette à l'opacité `--glass-alpha`, bord clair d'un pixel et reflet, grands rayons (`--radius-card` 1,5 rem) ; navigation latérale = un panneau de verre, onglet actif = pilule pleine au dégradé de marque. Flou (`backdrop-filter: blur(22px) saturate(160%)`) seulement sur les cartes `Card`, la navigation latérale et la barre du bas, jamais sur les lignes répétées (cartes d'échéance, tuiles de matière).
- **Lisibilité du verre** (`tokens.test.ts`) : le fond est échantillonné sur une grille 41 × 41 comme le navigateur le peint (`compositeOver`, [`color.ts`](../src/lib/color.ts)) ; sur chaque point, texte, secondaire, titres, liens, danger, avertissement, succès ≥ 4,5:1 sur la carte de verre ; contour des champs ≥ 3:1 ; cartes teintées (`--glass-tone-alpha`) ≥ 4,5:1 ; titres et sous-titres posés directement sur le fond ≥ 4,5:1.
- **Replis du verre** : sans `backdrop-filter` (`@supports not`) ou avec « réduire la transparence » (`prefers-reduced-transparency`), les opacités passent à 1 (surfaces opaques de la palette) ; contraste élevé du système (`forced-colors`) : couleurs système, pas de fond de taches.
- **Style Papier** (référence : colonne « Papier clair » de la maquette 4 ; **palettes claires seulement**, grisé avec l'explication sinon) : grain de papier en SVG en ligne (`feTurbulence`, moins de 700 octets), cartes en feuilles (ombre de papier, rayon 0,6 rem, filets bleu encre), dégradé de marque remplacé par l'encre unie, titres de page et onglet actif **au surligneur jaune** (texte testé dessus), cases cochées **tracées au stylo** de l'encre de la palette. Une seule police (Manrope).
- **Glace liquide** (V3.0.1, images réelles du 2026-12-02) : les deux palettes `glace` et `glace-nuit` sont dessinées pour le style Verre ; les choisir dans la grille depuis le style Standard active Verre (on peut revenir à Standard). Les autres palettes ont été recalées sur les planches 1 et 2 (Bleu nuit marine, Aurore violette, Émeraude vert sapin, Néon magenta et violet, bleus plus francs).
- **Images de Glace liquide** (V3.0.2, décision de Romain du 2026-12-02 : images générées par ChatGPT autorisées) : deux fonds photo (`src/assets/glass/*.webp`, environ 14 ko chacun, reflets adoucis et voile clair ou sombre intégrés pour la lisibilité) sous le style Verre de `glace` et `glace-nuit`, avec les taches CSS en repli pendant le chargement ; 12 illustrations 3D détourées (`src/assets/icons`, environ 150 ko en tout) : icône de matière par mots-clés (`subjectArtKey`, page Matières), chronomètre et calendrier à côté des titres de cartes (`ArtIcon`). Fichiers livrés avec l'app et mis en cache par le service worker (`webp` ajouté aux motifs de précache) : tout marche hors ligne, aucune ressource distante. Lisibilité testée sur les vrais pixels (`glassPhotoSamples.ts`, grille 48 × 27 : toutes les cases sous les cartes, le tiers haut sous les titres). Les écrans et planches de ChatGPT ne sont que des modèles, recopiés en code.
- **Verre « liquide »** (planches de composants) : boutons en pilule, reflet haut et lueur sur le bouton principal, l'onglet actif et le niveau choisi, lueur de l'anneau du chronomètre et des barres, bandeau d'accueil en verre pour Glace liquide. Aujourd'hui sur grand écran : statistiques à droite du titre, Chronomètre et Devoirs côte à côte.
- **Verre liquide façon iOS 26** (V3.0.3, Glace liquide seulement) : fond photo **fixe** (V3.0.4, demande de Romain : seul le verre bouge par-dessus au défilement), flou réduit (9 px, 4 px avec la réfraction) pour voir le fond à travers, bord lumineux côté lumière et bord plus doux à l'opposé, lueur interne, flou plus clair et plus saturé, reflet blanc qui suit la souris, onde d'eau à chaque appui (`ui/liquidGlass.ts`), barre d'onglets du téléphone en capsule flottante ; sur Chrome et Edge seulement, réfraction du fond par un filtre SVG (`feDisplacementMap` attaché à chaque cadre, classe `lg-refract`) : les vagues se déplacent quand le cadre défile, comme à travers de l'eau ; ignorée par Safari. Tout s'arrête si le système demande moins d'animations ou moins de transparence.
- **Changement d'apparence** : fondu des couleurs de 0,22 s (couleurs seulement), supprimé si mouvement réduit. Le choix « Papier » est gardé en mémoire sur une palette sombre et revient sur une palette claire.
- **Bouton « Retour »** : lien retour de `PageHeader` (`back-slot`, libellé de la destination conservé) et bouton de `FullScreenReader` (`back-button`) : pilule flèche + libellé, survol (pointeur précis) soulevé et coloré, appui plus foncé à 0,98, 44 px sur téléphone.

---

## §10 Phase 2 — fonctionnalités prévues
Les propositions de modèle de données ci-dessous sont **à confirmer au début de chaque jalon**.

### §10.1 Planning interactif (priorité 1)
**But** : gérer tout ce qui est affiché dans la grille Semaine (et plus tard dans l'Agenda) directement dans la grille, sans les formulaires du bas.

**Interactions**

| Geste | Résultat |
|---|---|
| Clic sur un élément | Fenêtre d'édition sur place (popover) : créneau fixe, indisponibilité, échéance (édition rapide ou lien), séance (faite, ouvrir la fiche, déplacer) |
| Clic droit, ou bouton « … » de l'élément, ou touche Menu / Maj+F10 | Menu contextuel : Modifier, Supprimer, Dupliquer, Déplacer ; pour une séance : Marquer faite, Ouvrir la fiche |
| Clic (ou glisser vertical) sur une zone vide | Création d'un créneau fixe ou d'une indisponibilité, pré-remplis avec le jour et l'heure (arrondie au quart d'heure, durée 1 h par défaut ou celle du glisser) |
| Glisser-déposer un élément ; tirer son bord bas | Déplacer ; changer la durée (pas de 15 min, 5 min avec une touche de modification) |
| Appui long (tactile) | Menu contextuel |
| Ctrl+Z, ou « Annuler » dans le message de confirmation | Annule la dernière action |

**Règles**
- **Créneaux récurrents** : modifier ou supprimer une occurrence fait demander « cette fois seulement » ou « toutes les semaines ». « Cette fois seulement » crée une **exception datée**.
- **Séances épinglées** : une séance déplacée ou modifiée à la main devient `pinned`. Le planificateur la traite comme verrouillée : elle est conservée, occupe son créneau, compte dans le plafond, et sa passe n'est pas recréée. Si un nouvel élément la chevauche, une alerte de conflit s'affiche.
- **Confirmation** avant toute suppression. **Annulation** grâce à un historique en mémoire des dernières versions des données (non persisté, environ 20 étapes).
- **Accessibilité** : chaque élément est focalisable. Entrée édite, la touche Menu ouvre le menu, Échap ferme, et les flèches déplacent l'élément quand le mode « déplacer » est actif. Le focus revient sur l'élément d'origine à la fermeture.

**Proposition de modèle**
- `RevisionTask.pinned?: boolean`.
- Nouvelle collection `slotExceptions: { id, slotId, date, action: 'skip' | 'override', start?, end?, label? }[]`. Les `BusySlot` restent ainsi simples ; la collection s'ajoute au format d'import.
- Migration vers `SCHEMA_VERSION` 2.

**Logique pure à écrire et tester** (dans `schedule.ts`) :
- conversion position ↔ heure et arrondi ;
- calcul des occurrences d'une semaine (créneau fixe + exceptions) ;
- collisions ;
- application d'une modification (« cette fois » / « toujours »).

**Composants à créer dans `src/ui`** (maison ou bibliothèque : §14 Q5) : `Popover`, `ContextMenu`, `ConfirmDialog`, `Toast`. Ils doivent être accessibles (rôles ARIA, piège de focus, Échap).

### §10.2 Agenda (priorité 2)
**But** : voir et gérer tout ce qui est daté, au même endroit.
- **Vues** : mois, semaine, jour, liste. La vue semaine réutilise la grille interactive de §10.1.
- **Contenu** :
  - événements personnels ponctuels ou récurrents (rendez-vous, sortie, anniversaire…) ;
  - devoirs à rendre ;
  - échéances, séances de révision, cours et sport ;
  - une couleur par catégorie, et des filtres pour afficher ou masquer chaque catégorie.
- **Création et modification** dans l'agenda, avec les gestes de §10.1.

**Proposition de modèle**
- `CalendarEvent { id, title, date, start?, end?, category: 'perso' | 'rdv' | 'sortie' | 'anniversaire' | 'devoir' | 'autre', recurrence?: { freq: 'weekly' | 'monthly' | 'yearly', until? }, blocksRevision: boolean, subjectId?, done?, notes? }`. Un devoir est un événement de catégorie `devoir`, avec `subjectId` et `done`.
- Les `ManualBlock` pourraient devenir des événements qui bloquent la révision : à décider (migration).
- **Planificateur** : un événement avec horaire et `blocksRevision` retire son créneau du temps libre, comme une indisponibilité.
- **Import** : ajout d'une liste `events` (champ additif, §14 Q11).
- **Export .ics** (fait en P2-M16, §14 Q3) : génération locale d'un fichier calendrier avec les échéances et les événements (devoirs, répétitions) des 30 derniers jours au futur ; **sans** les séances ni les cours fixes. Bouton « Exporter .ics » (menu ⋯ sur téléphone), partage iOS ou téléchargement. Logique pure : `src/lib/ics.ts`, `src/features/agenda/calendarExport.ts`. Un abonnement « webcal » qui se met à jour tout seul demanderait un serveur public : idée pour plus tard.

**Bilan du soir** (demandé le 2026-11-19) : dans l'Agenda, chaque soir, Romain écrit (ou dicte) ce qui s'est passé dans la journée et ses devoirs, une ligne par devoir.
- Le texte de la journée est enregistré comme une note de journal datée.
- Les lignes de devoirs sont analysées **localement, sans IA**, par une fonction pure : matière reconnue par son nom, échéance reconnue (« pour demain », « pour jeudi », « pour le 12/12 », « dans 3 jours »). Sans date, l'échéance est le prochain cours de la matière, sinon le lendemain.
- Un aperçu modifiable s'affiche ; « Ajouter au calendrier » crée les devoirs.

**Tranché** : Q1 et Q2 (§14). **Reste à décider** : Q3 (.ics).

### §10.3 Refonte graphique premium (V2)
**But** : une interface premium, qui ne ressemble pas au style par défaut de Claude Code, avec un thème sombre et un thème clair, des animations soignées et quelques illustrations.

**État (2026-11-24)** : livrée dans la PR n° 4 (branche `claude/fervent-noether-nw45ep`), validée par Romain sur l'aperçu (« on garde tout », aucune retouche) : thème sombre par défaut, bandeau toujours sombre, barre du bas à cinq entrées. Choix et liste de contrôle : [`journal-v2.md`](journal-v2.md).

**Décisions de Romain (2026-11-24)**
- **Deux thèmes**, clair et sombre (noir), choisis **à la main** (bouton). Défaut à la première visite : sombre.
- **Une police dédiée** auto-hébergée (`@fontsource-variable/…`, dépendance validée, une seule famille).
- **Quelques illustrations simples** : SVG en ligne, sans image ni ressource distante.
- **Animations** : survol (pointeur précis uniquement), apparition **en cascade** des blocs et graphiques à l'ouverture d'une page (le premier à 0,1 s, le suivant à 0,2 s…), compteurs et barres qui montent, rejouables au clic.
- **Une refonte en un bloc** (une ou deux grosses passes en autonomie) : pas de moodboard à faire valider d'abord. Romain juge l'aperçu Vercel, puis demande des retouches dans une seconde passe, sur la même branche et la même PR (il n'y a pas de « V2.1 »). Le prompt de la mission : [`prompts-et-consignes/06-prompt-v2-refonte.md`](prompts-et-consignes/06-prompt-v2-refonte.md).

**Référence de départ** (SPEC §8) : fond pastel menthe / ivoire, vert très foncé, touches de pêche. Elle sert au thème clair ; le thème sombre est un noir profond teinté de vert avec un accent menthe → émeraude → turquoise et une touche pêche. Les valeurs finales sont consignées en §9 par la mission.

**Contraintes**
- Tout passe par les tokens et `src/ui` (§9.6). Les tokens deviennent des variables CSS (une palette claire, une palette sombre) ; `tokens.ts` reste la source unique.
- **Le thème est mémorisé hors du store** : clé `dashboard-cours:theme` (`'light'` ou `'dark'`), jamais exportée ni importée. La V2 ne touche ni au store, ni aux schémas, ni à `persist` (§5.5).
- Les couleurs de matières sont des données : jamais modifiées ; une fonction pure calcule la couleur d'affichage selon le thème.
- Contrastes testés dans **les deux palettes** ; hors-ligne (police auto-hébergée, aucune ressource distante).
- Performance : animations limitées à `transform` et `opacity` ; flou (`backdrop-filter`) seulement sur de petites surfaces ; JS initial en hausse de 10 % au plus ; mouvement réduit respecté ; survol réservé aux appareils à pointeur précis.
- **Responsive dès la V2** : barre de navigation en bas sous la largeur `md`, aucun défilement horizontal de la page à 390 px. Les vues Semaine et Mois de l'Agenda sur téléphone sont repensées en V2.3 (P2-M16).

**Composants d'animation réutilisables** (`src/ui`) : cascade (`Stagger`), nombre animé, barres qui montent (rejouables au clic), anneau et barre de progression, effets de survol, transition entre pages. Ils servent ensuite au graphique de notes (P2-M10, V2.7) et au chronomètre (P2-M18).

**Démarche** : fondations (tokens, thèmes, police) → composants `src/ui` v2 → coque et navigation → écrans un à un → finition et documentation. Un commit par étape.

**V3 (2026-12-02)** : la refonte avancée (palettes et styles) est décrite en §9.7 ; mission P2-M26, PR n° 24.

### §10.4 Évolutions techniques déjà repérées

| Évolution | Proposition |
|---|---|
| **Vacances scolaires** | Liste de périodes `{ id, label, start, end }` saisies à la main (ou importées). Pendant une période, les créneaux de type `cours` ne s'appliquent plus, ni ceux marqués « jour de cours », comme les trajets (champ `BusySlot.schoolDaysOnly?`). Le planificateur utilise donc ce temps libre. Un bandeau « Vacances » s'affiche dans la grille |
| **Semaines paires / impaires** | `BusySlot.weeks?: 'paire' \| 'impaire'`, plus un réglage « une semaine paire de référence » (date d'un lundi). La parité d'une semaine se calcule à partir de cette référence, car les établissements ne suivent pas tous la numérotation ISO ; depuis la version 7, la case « Suivre le numéro de semaine » la fait suivre le numéro ISO (parité répétée au Nouvel An après une année de 53 semaines) |
| **Préférences horaires du planificateur** | Début de journée le week-end, pause entre deux séances, délai après le sport, plages préférées. Placement « dans la plage préférée d'abord » au lieu de « au plus tôt » |
| **Séances manquées** | Option « replanifier les séances non faites des N derniers jours » : ces séances ne sont plus considérées comme traitées |
| **Décision Markdown** | Garder le moteur maison, ou passer à react-markdown (+ formules : remark-math et KaTeX) (§14 Q4) |
| **Synchronisation PC ↔ téléphone** | Décision d'architecture : sans serveur (fichier partagé, transfert par QR code) ou avec serveur (compte, coût, vie privée) (§14 Q6) |
| **Sauvegarde automatique** | Chrome et Edge sur PC : écrire une sauvegarde datée dans un dossier choisi (File System Access API), sinon garder le rappel actuel |
| **Annonce de mise à jour** | Message « Nouvelle version disponible » avec un bouton Recharger (jamais de rechargement automatique, pour ne pas perdre une saisie) |
| **Découpage du bundle** | Chargement différé par écran (`React.lazy`) pour repasser sous 500 kB par fichier |

### §10.5 Idées proposées par Claude (à valider, rien n'est implémenté)
Effort : **S** (≤ ½ jalon), **M** (1 jalon), **L** (2 jalons ou plus).

| # | Idée | Ce que ça t'apporte | Effort |
|---|---|---|---|
| 1 | **Parcoursup** : vœux, statuts, dates clés, documents (projet de formation motivé), rappels | Ne rater aucune étape d'un calendrier serré (vœux de janvier à mars) | M |
| 2 | **Notes et moyennes** : saisir la note d'un DS depuis l'échéance passée, moyennes pondérées par matière et générale, évolution | Savoir où tu en es et où concentrer l'effort ; réutilise matières et coefficients | M |
| 3 | **Mode séance** : minuteur de type Pomodoro depuis Aujourd'hui ; la séance se coche toute seule et le temps réel est enregistré | Démarrer une révision en un clic ; mesure du temps réellement passé | S |
| 4 | **Auto-évaluation** après chaque séance (facile / moyen / difficile) qui met à jour le statut de la fiche, donc le planning | Une répétition espacée légère, sans effort de saisie | S |
| 5 | **Quiz et flashcards** générés par Claude dans le bloc d'import (nouvelle version du format) + mode révision active | Réviser activement plutôt que relire | L |
| 6 | **Grand oral** : les deux questions, chronomètre (5 min d'exposé puis l'échange), liste de contrôle, historique des oraux blancs | Préparer une épreuve à fort coefficient | M |
| 7 | **Équilibre sport / révisions** : charge de la semaine (cours, sport, révisions), alerte de semaine trop chargée avant un DS, journal d'entraînement simple | Moins de surcharge ; premier pas vers le module sport de la vision | M |
| 8 | **Statistiques et motivation** : minutes par matière et par semaine, taux de séances faites, série de jours, objectif de la semaine | Voir ses progrès, garder le rythme | M |
| 9 | **Rappels locaux** : notification avant une séance, rappel du soir « import du jour ? » (sans serveur, app installée) | Ne pas oublier la routine | S |
| 10 | **Ajout rapide et dictée** : champ « Ajout rapide » (« DS de maths mardi 14h ») avec la dictée vocale du navigateur | Correspond à ta façon de travailler (à la voix) | M |
| 11 | **Aujourd'hui pensé pour le téléphone** | Cocher ses séances depuis le téléphone ; dépend de §14 Q6 | M |
| 12 | **Export .ics** des échéances et des séances | Tout retrouver dans le calendrier du téléphone | S |
| 13 | *(ajout de Claude)* **Formules mathématiques dans les fiches** (KaTeX) | Indispensable pour des fiches de maths et de physique-chimie ; dépendance à valider (§14 Q4) | S |
| 14 | *(ajout de Claude)* **Recherche rapide** (Ctrl+K) dans les fiches, échéances et matières | Retrouver une fiche en deux secondes quand il y en aura des dizaines | S |
| 15 | *(ajout de Claude)* **Tableau de bord du bac** : épreuves de juin, coefficients, comptes à rebours, poids du contrôle continu | Garder la vue d'ensemble de l'année | M |

---

## §11 Limites connues et dette technique

| # | Limite | Impact | Piste |
|---|---|---|---|
| 1 | Vacances scolaires non gérées | Pendant les vacances, le planificateur croit qu'il y a cours : il ne propose des révisions que le soir et peut signaler du temps manquant à tort | §10.4, jalon P2-M3 |
| 2 | Semaines paires / impaires non gérées | Les créneaux alternés ne peuvent être saisis qu'en approximation | §10.4, P2-M3 |
| 3 | ~~Placement au plus tôt, sans pause~~ | — | Réglé par P2-M6 : début le week-end, pause, délai après le sport, plage préférée |
| 4 | ~~Séances manquées non replanifiées~~ | — | Réglé par P2-M6 : option « Reproposer les séances manquées » |
| 5 | ~~Planning régénéré seulement à la demande~~ | — | Sans objet depuis P2-M17 (2026-11-30) : plus de planning généré dans l'interface ; Aujourd'hui et Planning se calculent à chaque affichage |
| 6 | Données liées à un navigateur et à un appareil | Perte si le cache est vidé ou si l'on change d'appareil | Export + rappel + `storage.persist()` ; **depuis la V2.2** : compte en ligne avec synchronisation automatique entre appareils, conflits présentés, copies avant chaque synchronisation (§5.6) |
| 7 | Markdown maison limité | Ni images, ni listes complexes (les formules sont gérées depuis la V2.1) | §14 Q4 ; idée n° 13 |
| 8 | Créneaux gérés seulement par des formulaires sous la grille | Peu pratique | §10.1 |
| 9 | Échéance sans heure | Elle apparaît seulement dans l'en-tête du jour de l'Agenda | Sans effet sur les révisions depuis P2-M17 (plus de séances à placer) ; le formulaire dit seulement « s'affiche dans l'Agenda » |
| 10 | ~~Mise à jour PWA silencieuse~~ | — | Réglé le 2026-11-23 : bandeau « Nouvelle version disponible » + Recharger ([`UpdateNotice.tsx`](../src/app/UpdateNotice.tsx)) |
| 11 | ~~Agenda semaine et mois sur téléphone~~ | — | Réglé par P2-M16 (2026-11-30, à confirmer sur iPhone) : sous 1024 px, la semaine devient une liste jour par jour et le mois des points de couleur avec la liste du jour dessous ; aucun défilement latéral ; appui long, balayage, export .ics (§10.2) |
| 12 | Pas de tests de bout en bout ni de tests visuels automatiques | Les régressions visuelles sont vues par des captures Playwright lancées à la main (V2 : navigateur préinstallé de la session cloud, aucun ajout à `package.json`) | Ajouter un script de captures au dépôt si le besoin revient |
| 13 | Bundle JS unique de 799 kB (249 kB gzip) après P2-M19 (785 kB après P2-M18, 758 kB après P2-M17, 778 kB après P2-M16, 760 kB avec P2-M15, 736 kB avec P2-M14, 713 kB avant : fusion et moteur de synchronisation, environ 15 kB, sont chargés dès l'ouverture ; l'écran « Synchronisation », le client Supabase et KaTeX sont à part, chargés à la demande) | Premier chargement plus lourd (Vite affiche un avertissement) | Découpage par écran (`React.lazy`) écarté en V2 : il obligeait à réécrire une soixantaine de tests de parcours synchrones ; à faire avec la V3 |
| 14 | ~~`formatIssues` inutilisé~~ | — | Réglé le 2026-11-23 : supprimé |
| 15 | ~~`PROMPT_DEMARRAGE.md` périmé~~ | — | Réglé le 2026-11-19 : fichier supprimé |
| 16 | Écarts avec la SPEC | — | Voir la liste ci-dessous |
| 17 | Stockage en ligne : formule gratuite de Supabase | Projet mis en pause après environ une semaine sans activité ; envoi d'e-mails limité (quelques-uns par heure, éventuellement réservé aux membres de l'organisation) | Relancer le projet depuis Supabase (la synchronisation automatique le garde actif tant qu'un appareil est utilisé) ; brancher Brevo (gratuit) pour le code à 6 chiffres et avant d'inviter des amis (guide 10, partie 4) |

**Claude connecté (P2-M24)** : un appel avec un vrai jeton OAuth n'a pas pu être fait depuis la session (pas de compte de test) : premier essai par Romain (guide 23) ; lecture des PDF joints par Claude non vérifiée ; détails et autres limites en §5.6.

**Bilan du soir (P2-M25)** : `get_evening_review` n'a pas été appelé avec les vraies données (jamais de test sur le compte de Romain) ; le réglage des notifications d'une tâche planifiée et la réponse depuis l'iPhone ne sont pas décrits par la documentation officielle (§13) : à confirmer au premier soir ; une tâche planifiée part même pendant les vacances (elle répond « rien à faire ») et compte dans les limites de l'abonnement ; décocher une fiche reste dans l'app (`progress` ajoute des jours, n'en retire jamais).

**Nettoyage (P2-M27)** : l'ouverture du clavier de l'iPhone dès l'appui sur la loupe n'a pas pu être essayée (pas d'iPhone dans la session) : le champ reçoit le focus dans le geste, à confirmer par Romain. JS initial : 868 kB avant, 885 kB après (277 kB gzip, +2 %) ; les résultats de recherche sont à part (11 kB à la demande). `planner.ts`, ses tests et ses préférences restent, sans écran.

**Écarts entre la SPEC et le code (n° 16)** :
- **SPEC §5 (écran 7)** : « Import / Export / Paramètres » est devenu deux écrans, Importer et Paramètres.
- **SPEC §6.2** : quand moins de trois passes sont possibles, elles sont renumérotées (la première garde 100 % de la durée), point que la SPEC ne précisait pas.
- **SPEC §6 (placement)** : le code ajoute l'ordre des passes et le traitement de l'heure actuelle (`now`).
- **SPEC §7** : le format accepte aussi `revisionTasks`, pour des sauvegardes complètes.
- **SPEC §8** : la palette sert au thème clair ; le bandeau d'accueil vert foncé existe depuis la V2, avec un thème sombre en plus.
- **CLAUDE.md** évoque `rehype-raw`, donc react-markdown, mais le rendu est fait par un moteur maison (§13).

---

## §12 Feuille de route (phase 2)
Un jalon = un commit. **Statuts** : à faire / en cours / fait (+ commit).

**Versions** (réorganisées le 2026-11-29 à la demande de Romain). Les identifiants de jalons existants ne changent pas ; les nouveaux continuent la série (P2-M17 à P2-M26). ⚠ **« V3 » ne désigne plus le stockage en ligne** : le stockage passe en V2.2, et la V3 commence par la refonte graphique avancée. Les anciennes mentions de « V3 » et « V3.1 » dans §13, §14 et §16 sont de l'histoire.
- **V1** = phase 1 (M0 à M8) + P2-M1 à P2-M5 + correctifs + finitions (V1-F) + P2-M6. **Fait.**
- **V2** = refonte graphique premium en un bloc (P2-M7 à P2-M9), sans rien à ressaisir. **Fait** (PR n° 4).
- **V2.1** = demandes de Romain après usage : formules KaTeX, chapitres, échéances par chapitres, « Demander conseil à Claude » (V2.1-a à V2.1-d). **Fait** (PR n° 5).
- **V2.2 — Données partout** : stockage en ligne, comptes (**plusieurs comptes dès le départ**) et synchronisation (P2-M14, P2-M15). Prioritaire : tout le reste en profite.
- **V2.3 — Téléphone** : P2-M16. Placé juste après le stockage : tout ce qui suit se construit pour le téléphone dès le départ (écran mobile d'abord).
- **V2.4 — Révisions sans horaires** : P2-M17 (Aujourd'hui et Planning sans heures), P2-M18 (chronomètre), P2-M19 (niveaux de maîtrise). P2-M17 et P2-M18 sortent **ensemble** : sans le chronomètre, les graphiques de temps restent vides. **P2-M17 et P2-M18 sont mergés ; P2-M19 est fait côté code (PR n° 15, 2026-12-01) : la V2.4 (version 2.4.0) est prête à livrer** dès que Romain a essayé P2-M18 et P2-M19 sur son iPhone.
- **V2.5 — Agenda et matières** : P2-M20 (type « évaluation »), P2-M21 (aperçu et plein écran), P2-M22 (profil de prof résumé / complet), P2-M23 (profil d'élève et copies numérisées).
- **V2.6 — Claude connecté** : P2-M24 (accès de Claude aux données), P2-M25 (tâches planifiées du soir).
- **V2.7 — Cycle et suivi** : P2-M10 redéfini (notes, moyennes, sommeil, temps d'écran), module discret activé par compte.
- **V3 — Refonte graphique avancée** : P2-M26 (thèmes et couleurs supplémentaires, couleur de matière partout). Placée en dernier pour ne pas redessiner deux fois.
- **V3.1 — Nettoyage** : P2-M27 (programme des DS automatique, recherche générale, une seule échelle de maîtrise, menu et réglages allégés). Sans changement de données.
- **V3.2 — Révisions** : P2-M28 (flashcards, révisions espacées, chronomètre automatique). **D'autres missions V3.x viendront avant la V4** (Romain, 2026-12-21).
- **V4** = du dashboard cours au **dashboard vie** : Parcoursup (P2-M13), puis argent (ce que Romain a, dépense et rentre), et d'autres modules à choisir (§14 Q16, Q22). Le mode séance (P2-M12) est absorbé par le chronomètre (P2-M18).

**Ordre choisi et pourquoi** (proposé par Claude, accepté dans ses grandes lignes par Romain le 2026-11-29 : téléphone au début, refonte avancée = début de la V3)
1. **Stockage et comptes** (V2.2) : c'est la priorité de Romain, et rien d'autre ne peut être partagé entre PC, téléphone et comptes sans lui. Avant de commencer : export de sauvegarde des données actuelles.
2. **Téléphone** (V2.3) : tout ce qui est ajouté ensuite s'affiche aussi sur le téléphone.
3. **Révisions sans horaires, chronomètre, maîtrise** (V2.4) : Romain ne peut pas tenir des horaires fixes (§13, 2026-11-29).
4. **Agenda et matières** (V2.5) : changements d'écrans indépendants ; P2-M23 dépend du stockage (fichiers).
5. **Claude connecté** (V2.6) : après le stockage, puisque Claude lit et écrit les données sur le serveur.
6. **Cycle et suivi** (V2.7) : activé par compte, donc après les comptes.
7. **Refonte graphique avancée** (V3), puis **nettoyage** (V3.1), **révisions** (V3.2) et d'autres V3.x, puis la **V4** (Parcoursup, vie).

⚠ **Parcoursup** (P2-M13) arrive après toutes les versions V2.x, donc **après les vœux de janvier à mars 2027**. S'il doit servir pour cette période, il faut le remonter (§14 Q16). Calendrier 2027 publié : vœux du **18 janvier au 11 mars 2027**, confirmation jusqu'au **1er avril** (vérifié en ligne le 2026-12-21, à recontrôler sur parcoursup.gouv.fr).

**Règles pour toutes les missions** : (1) tout nouvel écran se dessine **mobile d'abord** ; (2) **aucune donnée supprimée** : changer la forme des données = `SCHEMA_VERSION` + migration + test (§5.5) ; (3) un changement du format d'import impose de mettre à jour la consigne du Projet « Cours - App » (`docs/prompts-et-consignes/01-consigne-projet-claude.md`) ; (4) le modèle et l'effort de chaque mission sont en §12.1 ; (5) **une mission = une session Claude Code**, avec un prompt détaillé et le titre `Mission M<n> V<version>` (§8.6).

| Jalon | Version | Objectif et périmètre | Critères d'acceptation | Dépend de | Statut |
|---|---|---|---|---|---|
| **P2-M1** — Grille interactive : édition sur place | V1 | Composants `Popover`, `ContextMenu`, `ConfirmDialog`, `Toast` ; clic = édition sur place ; clic droit, « … » ou touche Menu = menu (Modifier, Supprimer, Dupliquer ; séance : Faite, Ouvrir la fiche) ; clic sur une zone vide = création pré-remplie ; annulation de la dernière action (Ctrl+Z et « Annuler ») ; logique pure position ↔ heure testée | 1) Un clic mardi vers 18 h ouvre une création pré-remplie « mardi 18:00–19:00 ». 2) Clic droit sur un créneau → Supprimer → confirmation → il disparaît, et « Annuler » le rétablit. 3) Tout se fait au clavier (Tab, Entrée, Menu, Échap). 4) Appui long sur tactile = menu. 5) Tests de parcours ; lint, test et build verts | §14 Q5 | **fait** (2026-11-19) |
| **P2-M2** — Déplacer, redimensionner, épingler | V1 | Glisser-déposer et redimensionnement (pas de 15 min) ; « cette fois seulement » / « toutes les semaines » (`slotExceptions`) ; séances `pinned` respectées par le planificateur ; alerte de conflit ; formulaires sous la grille remplacés par une liste repliable ; migration `SCHEMA_VERSION` 2 ; format d'import étendu | 1) Déplacer une séance la rend épinglée, et la régénération la laisse en place. 2) Supprimer une seule occurrence d'un cours n'affecte que cette semaine. 3) Les données v1 sont migrées sans perte (test). 4) Déplacement possible au clavier | P2-M1 | **fait** (2026-11-19, `e715a9d`) |
| **P2-M3** — Vacances et semaines paires / impaires | V1 | Périodes de vacances (saisie et import) ; créneaux « jours de cours seulement » ; `weeks` paire / impaire + semaine de référence ; planificateur et grille mis à jour | 1) Pendant une période de vacances, les cours disparaissent de la grille et le planificateur utilise ce temps. 2) Un créneau « semaine impaire » n'apparaît qu'une semaine sur deux. 3) Tests du planificateur sur ces cas | — | **fait** (2026-11-19, `8dfb957`) |
| **P2-M4** — Agenda : événements, vues mois et liste | V1 | Collection `events` (ponctuels et récurrents, catégories, `blocksRevision`) ; écran Agenda (vue mois et vue liste) ; filtres par catégorie ; import et export ; planificateur | 1) Un événement « bloquant » retire son créneau du temps de révision. 2) Un événement annuel (anniversaire) revient chaque année. 3) La vue mois affiche échéances, séances et événements | §14 Q1 et Q2, P2-M1 | **fait** (2026-11-19, `f09bf5c`) |
| **P2-M5** — Agenda : vues semaine et jour, devoirs, bilan du soir | V1 | Vues semaine et jour basées sur la grille interactive ; devoirs à rendre (cochables) ; **bilan du soir** (journal du jour + devoirs analysés localement, aperçu, ajout au calendrier) ; `/semaine` mène à la vue semaine de l'Agenda | 1) Mêmes gestes qu'en P2-M1 et P2-M2 dans l'agenda. 2) Un devoir apparaît dans Aujourd'hui le jour où il est à rendre. 3) « Maths : exercices 12 p. 84 pour jeudi » donne un devoir de maths pour le jeudi suivant | P2-M4 | **fait** (2026-11-19, `515df4c`) |
| **V1-F** — Finitions de la V1 | V1 | Correctifs (PR n° 1, 29 février), petits correctifs, cohérence des écrans, protection des données (copie avant migration, test figé, stockage), passe de tests complète, guide de premier remplissage | Lint, test, build verts ; vérifications de la mission faites ; `docs/journal-finitions-v1.md` complet ; PR ouverte | P2-M5 | **fait** (2026-11-23, branche `v1-finitions`) |
| **P2-M6** — Préférences du planificateur et séances manquées | V1.1 | Début de journée le week-end, pauses, délai après le sport, plages préférées ; replanification optionnelle des séances manquées | Tests : aucune séance avant l'heure de début du week-end, une pause respectée entre deux séances, une séance manquée reproposée si l'option est active | — | **fait** (2026-11-23, branche `v1-finitions`) |
| **P2-M7** — Refonte : direction artistique et fondations | V2 | Palettes claire et sombre en variables CSS, thème manuel (clé `dashboard-cours:theme`, script anti-flash), police auto-hébergée, échelle typographique, élévation, rayons, règles de mouvement ; direction consignée en §9. **Plus de moodboard à faire valider** (2026-11-24) | Contrastes testés dans les deux thèmes ; lint, tests (301) et build verts ; `frozenBackup.test.ts` vert ; aucun changement du store | P2-M6 | **fait** (2026-11-24, `6657078`, PR n° 4) |
| **P2-M8** — Refonte : composants `src/ui` v2 et animations | V2 | Composants refaits sans changer leur interface ; `Stagger`, `AnimatedNumber`, `AnimatedBars` (rejouable au clic), anneau et barres de progression, effets de survol, transition entre pages ; coque : navigation latérale et barre du bas | Tests des composants à logique ; mouvement réduit respecté ; survol réservé aux pointeurs précis ; JS initial +10 % au plus | P2-M7 | **fait** (2026-11-24, `f4eef62`, `158ae83`) |
| **P2-M9** — Refonte : écrans | V2 | Tous les écrans (Aujourd'hui avec bandeau et compteurs, Agenda, Planning, Échéances, Matières et fiches, Importer, Paramètres), illustrations des états vides, barres et anneaux sur les données existantes ; puis retouches après le retour de Romain (même PR) | Écrans vus dans les deux thèmes à 1280 × 800 et 390 × 844 ; hors-ligne et mise à jour intacts ; `docs/journal-v2.md` avec la liste de contrôle ; Romain valide l'aperçu | P2-M8 | **fait** (2026-11-24, `279545d`, `efcb22a`, `ae4d0c5`, PR n° 4 mergée) |
| **V2.1-a** — Formules | V2.1 | KaTeX (+ mhchem) à la demande, alerte d'import sur les antislashs, consigne du chat en LaTeX | Fractions, racines, vecteurs et équations chimiques lisibles dans les deux thèmes ; tests | V2 | **fait** (2026-11-25, `a75b26e`) |
| **V2.1-b** — Chapitres | V2.1 | Collection `chapters` (cours complet, maîtrise), fiches rangées, écrans Chapitre et Matière, import / export, `SCHEMA_VERSION` 8 | Migration testée ; test figé vert ; un chapitre se crée, se rédige et se supprime sans perdre ses fiches | V2.1-a | **fait** (2026-11-25, `461398e`) |
| **V2.1-c** — Échéances par chapitres | V2.1 | Programme d'un DS choisi chapitre par chapitre (pré-coché depuis le dernier DS), maîtrise réglée sur place, planning par chapitre, préparation en chapitres | Parcours testé ; annulation en une étape ; planning par chapitre | V2.1-b | **fait** (2026-11-25) |
| **V2.1-d** — Lien avec Claude | V2.1 | Carte « Demander conseil à Claude » (Aujourd'hui, Importer) : contexte + révisions faites et manquées (14 jours), chapitres pas revus, préparation des échéances, planning (7 jours), bilans du soir, et trois questions prêtes ; prompts du soir pour les chapitres | Texte testé ligne à ligne ; copie testée ; rien ne quitte l'appareil sans l'utilisateur | V2.1-c | **fait** (2026-11-25) |
| **P2-M10** — Cycle et suivi : notes, moyennes et sommeil (idées 2 et 8 ; redéfini le 2026-11-29) | V2.7 | Onglet discret « Cycle et suivi » avec trois modules. **Notes** : saisie d'une note sur N avec son coefficient, moyenne de matière = Σ(note ramenée sur 20 × coefficient de la note) / Σ coefficients, moyenne générale pondérée par `Subject.coef`, affichée comme « estimation » (le calcul du lycée peut différer), graphiques avec `AnimatedBars` ; lien avec les échéances passées, évaluations comprises. **Sommeil** : saisie à la main (coucher, lever, qualité), graphique, croisement avec le temps révisé et les notes. **Temps d'écran** : saisie à la main une fois par jour (total en minutes, lu dans Réglages > Temps d'écran de l'iPhone ; application la plus utilisée facultative), graphique, croisement avec le sommeil, le temps révisé et les notes. La lecture automatique est impossible depuis une PWA (voir §13, 2026-11-29). Module activé par un réglage **par compte** (visible sur le compte de Romain seulement, masqué par défaut pour les autres) | Un compte sans le réglage ne voit ni l'onglet ni ses données ; une moyenne calculée à la main correspond à celle de l'app (test) ; le temps d'écran saisi d'un jour se corrige sans doublon ; les nouvelles collections (sommeil, temps d'écran) démarrent vides avec nouvelle `SCHEMA_VERSION`, étape dans `migrate` et test ; graphiques avec cascade et mouvement réduit respecté ; données privées par compte (règles d'accès testées) | P2-M14 | **fait** (V2.7, version 2.7.0, PR n° 22 **mergée dans `main`** le 2026-12-02 à la demande de Romain, `eb8e8ef`) ; **connecteur redéployé** en dev et en production (version 4, schéma 14, lecture du compte vérifiée) ; reste à Romain : recoller la consigne, activer le module (guide [`27`](prompts-et-consignes/27-cycle-et-suivi.md)) ; essai sur iPhone en attente |
| **P2-M11** — Formules mathématiques (idée 13) | V2.1 | Rendu KaTeX dans les fiches (dépendance validée par Romain le 2026-11-25) | Fractions, racines, vecteurs, chimie lisibles ; consigne du chat en LaTeX | — | **fait** (V2.1-a, 2026-11-25) |
| **P2-M12** — Mode séance (idée 3) | — | **Absorbé par P2-M18 (chronomètre)** le 2026-11-29 | — | — | absorbé |
| **P2-M13** — Parcoursup (idée 1) | V4 | Vœux, dates clés, documents, rappels | À définir ; à remonter si besoin pour les vœux de janvier à mars 2027 (§14 Q16) | — | à faire |
| **P2-M14** — Stockage en ligne et comptes (cadrage puis construction) | V2.2 | Cadrage validé avant de coder, puis : choix du service (§14 Q15, recommandation Supabase), connexion sans mot de passe, **plusieurs comptes dès le départ** (Romain et 2 ou 3 amis, un espace isolé par utilisateur), règles de sécurité, secrets hors du dépôt ; **envoi des données locales de Romain vers son compte sans perte** (export de sauvegarde avant, copie brute avant migration) | Un compte vide retrouve les données envoyées depuis un autre navigateur ; un second compte ne voit rien du premier (test) ; données locales intactes ; `frozenBackup.test.ts` vert ; plan de cadrage validé avant de coder | P2-M9 (fait) | **fait** (2026-11-29, PR n° 9, en production ; commits `5770dd6` à `91461a8` puis la documentation) : service mis en place par Romain, validé sur l'aperçu, premier envoi des vraies données fait par Romain |
| **P2-M15** — Synchronisation multi-navigateurs | V2.2 | Le navigateur reste la source d'usage (hors-ligne) ; envoi et réception du document `AppData` versionné ; détection et résolution des conflits (jamais d'écrasement silencieux) ; copie de sécurité avant chaque synchronisation | Deux navigateurs modifient chacun une fiche : aucune perte, conflit présenté clairement ; hors-ligne puis reconnexion ; `frozenBackup.test.ts` vert | P2-M14 | **fait côté code** (2026-11-29, branche `claude/pensive-volta-vnm9dn`, commits `26577f0`, `a7a54f4`, `0181ac1` puis vérification et documentation) ; vérifié dans Chromium contre un faux Supabase local (deux navigateurs, les 4 critères) ; à essayer par Romain sur deux vrais appareils avant le merge (guide 10) |
| **P2-M16** — Téléphone | V2.3 | Agenda semaine et mois repensés pour le téléphone, installation sur l'écran d'accueil, export .ics et lien avec le calendrier iPhone (§14 Q3) ; **à partir d'ici, tout nouvel écran se dessine mobile d'abord** | Aucun défilement horizontal ; gestes tactiles fiables ; vu sur un vrai iPhone | P2-M15 | **fait côté code** (2026-11-30, branche `claude/agenda-mobile-pwa-cd03d9` : export .ics `bd4c71a`, Agenda téléphone `9b48136`, installation et guide `ab60635`) ; vérifié dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit) ; **reste : essai de Romain sur son iPhone** (guide `12-telephone.md`, partie 5) et Brevo (guide 10, partie 4) |
| **P2-M17** — Révisions sans horaires (Aujourd'hui et Planning) | V2.4 | **Aujourd'hui** : « Révisions du jour » devient une liste de fiches à cocher (fait / à faire), **sans heure** ; disparaissent les séances prévues ou non faites, « 2 h prévues », l'alerte « Surcharge » ; « Prochaines échéances » et « À revoir » restent. **Planning** : seulement les **2 prochains DS** (glissants : dès qu'un DS est passé, le suivant entre ; avec un DS chaque lundi, cela fait 8 à 14 jours) et, pour chacun, les **fiches à faire** (par chapitres ou fiches de l'échéance), sans heure ni tâche ; plus de séances jusqu'en mai 2027. Un DS sans programme précisé affiche « programme à préciser ». Types comptés comme DS : DS, composition, bac blanc ; les petites évaluations n'entrent pas (hypothèse à confirmer, §14 Q20). Cocher une fiche la marque révisée (date, `lastReviewedAt`). **Les « passes » (1re, 2e, 3e) disparaissent de l'interface** : chaque fiche affiche « révisée N fois » (nombre de coches ; champ optionnel ajouté, migration testée ; `pass` reste dans les anciennes données). Le planificateur et `revisionTasks` ne sont plus utilisés par l'interface mais **restent dans les données et l'import** (anciens exports acceptés). Carte « Demander conseil à Claude » : plus de séances « manquées » ni de « planning », remplacés par les fiches cochées (et le temps chronométré une fois P2-M18 livré). Option : indice d'urgence par matière (poids du DS × proximité × maîtrise), sans horaire | Aucune heure de révision affichée nulle part ; cocher une fiche la marque révisée avec sa date ; import d'un ancien export toujours accepté ; `frozenBackup.test.ts` vert ; migration testée si le schéma change ; textes du bilan pour Claude testés ligne à ligne ; sortie **avec** P2-M18 | — (ordre choisi : après P2-M16) | **fait côté code** (2026-11-30, branche `claude/mission-m17-revisions-n8mv8z`, basée sur celle de P2-M16 : données et logique `df22c30`, Aujourd'hui `0d66529`, carte conseil `a7a84f4`, Planning, Agenda et fiches `5087487`, puis vérification et documentation) ; `SCHEMA_VERSION` 9 ; vérifié dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit) ; **reste : essai de Romain sur son iPhone avec ses vraies fiches et DS**, comptage des DS confirmé par Romain le 2026-11-30 (Q20) ; sort **avec P2-M18** |
| **P2-M18** — Chronomètre | V2.4 | Chronomètre façon Focus Tree : choisir matière, fiche ou chapitre et type d'activité (cours, exercices, fiche, entraînement), démarrer, mettre en pause, arrêter ; saisie manuelle si oubli ; alimente le graphique « Cette semaine », le temps par matière, le bloc révision (« fiche X, 30 min ») et un bilan de la semaine. Nouvelle collection `studySessions` (date, début `HH:mm`, durée en minutes, matière, fiche ou chapitre, type ; nouvelle `SCHEMA_VERSION`, **10** : la 9 est prise par P2-M17). Le chronomètre en cours est gardé dans une clé à part (`dashboard-cours:timer`, heure de départ en millisecondes, hors des données et des exports) pour survivre à la fermeture de l'onglet ; à l'arrêt il est converti en date + début + durée (§7.3). Remplace P2-M12 et les idées 3 et 8 | Un chronomètre survit au rechargement ; une session saisie à la main apparaît dans les graphiques ; migration testée, test figé vert ; utilisable d'une main sur téléphone ; mouvement réduit respecté | P2-M17 (même sortie) | **mergé dans `main`** (PR n° 14, 2026-12-01, à la demande de Romain, avant son essai sur iPhone ; code du 2026-11-30, branche `claude/study-sessions-timer-xn17n8`, basée sur `main` après les PR n° 11 à 13 : données `7ef4bdc`, chronomètre et chiffres `2cd01b5`, interface `27a4fb1`, bilan, carte conseil, fiches et Agenda `e346f91`, puis vérification et documentation) ; `SCHEMA_VERSION` 10 ; vérifié dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit, horloge avancée et rechargement en cours de chronomètre) ; **reste : essai de Romain sur son iPhone (écran verrouillé, app fermée), guide 15** |
| **P2-M19** — Niveaux de maîtrise par chapitre | V2.4 | Échelle commune de **0 à 4** par chapitre, avec des libellés selon le type de matière (§14 Q19). **Matières scientifiques** : 0 pas encore appris, 1 cours appris, 2 exercices de base faits ou commencés, 3 approfondissement, 4 niveau bac et sujets difficiles. **Matières littéraires** : 0 sujet et connaissances non appris, 1 peu maîtrisé, 2 moyen, 3 bien (forme bien, contenu bien à moyen), 4 excellent (forme et contenu excellents) ; chaque sujet d'entraînement fait reçoit son niveau et une note libre (forme, contenu). **Le niveau 1 des matières scientifiques est dérivé** (toutes les fiches du chapitre maîtrisées : pas de double saisie) ; les autres niveaux se règlent à la main. `Chapter.status` existant conservé ; champs ajoutés optionnels, migration, import et export, consigne du Projet mise à jour | Le niveau 1 d'un chapitre scientifique se met à jour tout seul ; migration testée, test figé vert ; un chapitre existant garde son statut | P2-M18 | **fait côté code** (2026-12-01, branche `claude/mission-m19-mastery-levels-h3tb52`, PR n° 15, `main` (avec P2-M18, PR n° 14) fusionné dans la branche : données `da27836`, logique pure `6003bd0`, interface `bc238d7`, carte conseil et version 2.4.0 `0f85972`, puis vérification et documentation) ; `SCHEMA_VERSION` 11 ; type de matière `Subject.kind?`, niveau saisi `Chapter.level?`, entraînements notés = `level?` et `note?` sur les sessions du chronomètre ; vérifié dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit) ; **reste : essai de Romain sur son iPhone** ; **la V2.4 est prête à livrer** (P2-M17 et P2-M18 mergés, P2-M19 dans la PR n° 15) |
| **P2-M20** — Type d'échéance « évaluation » | V2.5 | Nouveau type `evaluation` (petite évaluation en cours, contrôle sur 10, QCM) dans `DEADLINE_TYPES`, importance 1 par défaut ; choisi dans le formulaire d'échéance et d'agenda ; import, export et consigne du Projet mis à jour ; affichage dans Aujourd'hui, Échéances, Agenda et Planning (compté comme échéance, pas comme DS). Les échéances déjà saisies en « autre » (par exemple QCM Chimie) restent telles quelles, modifiables à la main | Une évaluation se crée, se range par matière et rattache des fiches ; ancien export accepté ; test figé vert | P2-M17 | **mergé dans `main`** (2026-12-01, `b978ae2`, à la demande de Romain, avant son essai sur iPhone ; code sur `claude/mission-m20-m22-v2-5`, `ab3e36d`) ; `SCHEMA_VERSION` 12 (aucune transformation) ; importance « Normale » à la création seulement ; libellé « Évaluation » partout (export .ics, carte conseil, contexte pour Claude) ; exemple `09-evaluation.json`, consigne du Projet ; **reste : passer à la main tes QCM saisis en « Autre »** |
| **P2-M21** — Aperçu et plein écran (chapitres et fiches) | V2.5 | Dans la page Matière, un chapitre ou une fiche affiche un **aperçu** (premières lignes) et un bouton **« Ouvrir en plein écran »** vers une page pleine largeur (route dédiée, retour au même endroit) ; même comportement sur téléphone. Aucune donnée nouvelle | Aperçu court sans coupure au milieu d'une formule ; plein écran lisible dans les deux thèmes à 1280 et 390 px ; retour conservant la position | — | **mergé dans `main`** (2026-12-01, `b978ae2` ; code `a0aec04`) : `excerpt` pur et testé (180 caractères, 3 blocs, coupe entre deux blocs ou deux mots), `FullScreenReader`, routes `…/plein-ecran`, bouton aussi sur les pages Chapitre et Fiche, retour à la même position et au même bouton (sessionStorage) ; vérifié dans le navigateur intégré (390 × 844 et 1280 px, deux thèmes) |
| **P2-M22** — Profil de prof : résumé et profil complet | V2.5 | La carte du profil affiche un **résumé** (attentes et pièges, déjà dans les données) ; un bouton en haut à gauche de l'onglet ouvre le **profil complet** (`methodNotes`, Markdown) en pleine largeur. Aucune donnée nouvelle | Résumé tenant dans la carte ; profil complet lisible ; aucun changement du schéma | P2-M21 (composant plein écran) | **mergé dans `main`** (2026-12-01, `b978ae2` ; code `41aee82`, `c435576`) : 3 attentes et 3 pièges dans la carte (« + N autres »), bouton en haut à gauche et « Voir le profil complet », page `/matieres/:subjectId/profil` ; aucun changement du schéma |
| **P2-M23** — Profil d'élève et copies numérisées | V2.5 | Onglet « Mon profil » par matière, à côté du profil de prof : points forts et faibles, **copies numérisées** (évaluations, DS, compositions) avec note et analyse, **sujets d'entraînement** numérisés et corrigés. **Copies de référence** de très bons élèves : dans le profil du prof, avec ce qu'elles réussissent et ce dont s'inspirer ; **anonymisées** (pas de nom d'élève). Fichiers (images, PDF) dans le **stockage de fichiers du service en ligne**, jamais dans le stockage du navigateur (limite de taille) ; taille maximale, suppression et règles d'accès par compte | Un fichier déposé n'est visible que de son propriétaire (test) ; suppression effective ; limite de taille expliquée à l'utilisateur ; aucun fichier dans le dépôt | P2-M14, P2-M22 | **mergé dans `main`** (PR n° 16, 2026-12-01, à la demande de Romain, sans essai sur iPhone) ; script `002` **exécuté par Claude le 2026-12-02** dans les projets dev et production (API de gestion, clé d'accès donnée par Romain), règles vérifiées sur les vrais Postgres ; essai sur iPhone en attente |
| **P2-M24** — Claude connecté à l'app | V2.6 | Claude (chat, Projet « Cours - App ») lit et modifie les données de Romain **sans passer par l'import et l'export** (corriger une fiche, ajouter un DS) via un **accès authentifié** du serveur (connecteur ou API, choix au cadrage : §14 Q18). Jeton à portée limitée, révocable ; **compte de Romain seulement** ; consomme les limites de son abonnement Claude, pas d'API payante ; l'IA reste **hors de l'application** (§13, 2026-11-18). Remplace le copier-coller de « Demander conseil à Claude » (V2.1-d), gardé en secours | Claude modifie une fiche et le changement apparaît dans l'app ; un jeton révoqué ne marche plus ; aucun accès aux comptes des autres ; aucun secret dans le dépôt ; plan de cadrage validé avant de coder | P2-M14, P2-M15 | **fait** le 2026-12-02 (commits `cd16938`, `3d32ba7` et documentation ; PR n° 19, mergée par Claude) : connecteur déployé et réglé dans les deux projets, script `003` installé ; connecteur **ajouté dans Claude par Romain le 2026-12-02, essai réussi** (guide [`23`](prompts-et-consignes/23-claude-connecte.md)) |
| **P2-M25** — Tâches planifiées du soir | V2.6 | Tâches planifiées côté Claude, en semaine, le soir : relire les fiches et les DS à venir, demander ce qui a été fait (cours, devoirs, révisions) et mettre à jour les données grâce à P2-M24. Une tâche planifiée ne peut pas attendre la réponse en direct : elle prépare les questions et prévient, et Romain répond dans le chat. Peu de code : surtout des consignes | Le soir, Romain reçoit le bilan à compléter ; ses réponses mettent à jour fiches, devoirs et temps ; aucune modification sans confirmation sur les éléments supprimés | P2-M24 | **fait** le 2026-12-02 (version 2.6.1, PR n° 21) : outil `get_evening_review` et option `progress` de `write_items` (testés sur PGlite avec deux comptes), connecteur redéployé en dev puis en production, consigne « BILAN DU SOIR », texte de la tâche planifiée (02, partie 9), guide [`25`](prompts-et-consignes/25-bilan-du-soir.md) ; **reste à Romain** : recoller la consigne, créer la tâche planifiée de 19 h, premier soir |
| **P2-M26** — Refonte graphique avancée (début de la V3) | V3 | Thèmes et couleurs supplémentaires, au choix manuel ; **couleur de matière partout** (échéances, DS, QCM, jours J-x, barres, graphiques) via `subjectDisplay` à partir de `Subject.color` (donnée existante : aucune migration) ; nouvelles palettes dans `tokens.ts` | Contrastes testés dans **chaque** palette ; chaque matière reconnaissable d'un coup d'œil dans la liste des échéances ; thème conservé hors du store ; mouvement réduit respecté | Toutes les V2.x | **mergé dans `main`** (version 3.0.0, PR n° 24, 2026-12-06) avec les retouches V3.0.1 à V3.0.4 (palettes recalées sur les vraies images, Glace liquide claire et nuit avec fonds et icônes de ChatGPT, verre liquide, pleine largeur sur ordinateur) |
| **P2-M27** — Nettoyage | V3.1 | **Programme automatique** des DS (chapitres depuis le DS précédent ; composition = depuis la composition précédente), corrigeable à la main ; **une seule échelle 0 à 4** pour les chapitres (le statut disparaît de l'interface) ; **recherche générale** (loupe partout, Ctrl+K, champ dans Matières) ; « Importer » rangé dans Paramètres ; réglages sans effet retirés. Planning et Échéances restent séparés | Un DS à venir montre ses chapitres sans saisie, partout pareil ; un programme manuel ne bouge jamais seul ; aucun niveau inventé ; une fiche se trouve sans accent et par son contenu ; `SCHEMA_VERSION` reste 14 | P2-M26 | **mergé dans `main`** (2026-12-29, version 3.1.0, PR n° 27) ; connecteur redéployé en dev et en production ; reste : recoller la consigne, essai sur iPhone ; guide [`32`](prompts-et-consignes/32-v3-1-nettoyage.md) |
| **P2-M28** — Révisions : flashcards et révisions espacées | V3.2 | **Flashcards** écrites par Claude (connecteur) à partir des fiches ; **révisions espacées** à délais fixes (3, 7, 14, 30, 60 jours), 40 cartes par jour au plus dont 15 nouvelles ; bouton **« Réviser ce DS »** ; statut d'une fiche **calculé** par ses cartes ; **temps compté tout seul** (cartes, lecture) et bouton **« Je bosse »** ; envois en ligne regroupés pendant une session | Jamais plus de 40 cartes par jour (simulation de 60 jours) ; deux appareils hors ligne sans perte ni conflit affiché ; l'avancement survit à une réécriture par Claude ; anciennes sauvegardes acceptées ; `SCHEMA_VERSION` 15, migration testée ; connecteur redéployé | P2-M27 | **à faire**, prompt [`31`](prompts-et-consignes/31-prompt-m28-revisions-v3-2.md) prêt à lancer |

Petits jalons techniques à placer quand c'est utile : découpage du bundle, sauvegarde automatique. (Annonce de mise à jour et nettoyage de §11 n° 14 : faits en V1-F.)

### §12.1 Modèle Claude et effort par mission
Règles de choix (décision du 2026-11-29, jugement de Claude, **consommation non mesurée** : à ajuster après les deux premières missions en notant la consommation réelle dans le journal) :
- **Sonnet 5.5** par défaut. **Opus 5.5** pour ce qui touche la sécurité, les comptes, les fichiers privés ou le risque de perdre des données.
- **Haiku 5.5** : non utilisé (seulement pour une retouche de texte sans code, si besoin).
- **Effort moyen** par défaut ; **élevé** pour un changement de schéma avec migration, un retrait transversal ou une logique de calcul. **Jamais au-dessus d'élevé** (pas de niveau supérieur sauf blocage décidé par Romain).
- Le **cadrage** (plans de P2-M14 et P2-M24) se fait dans le chat avec Claude, avant de lancer Claude Code.
- P2-M20, P2-M21 et P2-M22 peuvent se lancer dans la même session (titre `Mission M20-M22 V2.5`) ; P2-M17 et P2-M18 aussi (`Mission M17-M18 V2.4`).

| Jalon | Modèle | Effort | Pourquoi | Titre de session |
|---|---|---|---|---|
| P2-M14 — Stockage et comptes | Opus 5.5 | élevé | Sécurité des comptes, règles d'accès, migration des données de Romain sans perte | `Mission M14 V2.2` |
| P2-M15 — Synchronisation | Opus 5.5 | élevé | Conflits de synchronisation, risque de perte de données | `Mission M15 V2.2` |
| P2-M16 — Téléphone | Sonnet 5.5 | moyen | Mise en page adaptative ; à vérifier sur un vrai iPhone | `Mission M16 V2.3` |
| P2-M17 — Révisions sans horaires | Sonnet 5.5 | élevé | Retrait transversal du planificateur de l'interface, beaucoup de tests à réécrire, aucune donnée perdue | `Mission M17 V2.4` |
| P2-M18 — Chronomètre | Sonnet 5.5 | élevé | Nouvelle collection, migration, graphiques rebranchés | `Mission M18 V2.4` |
| P2-M19 — Niveaux de maîtrise | Sonnet 5.5 | moyen | Champs optionnels et écrans simples | `Mission M19 V2.4` |
| P2-M20 — Type « évaluation » | Sonnet 5.5 | moyen | Petite extension d'énumération, import et consigne | `Mission M20 V2.5` |
| P2-M21 — Aperçu et plein écran | Sonnet 5.5 | moyen | Interface seulement | `Mission M21 V2.5` |
| P2-M22 — Profil de prof résumé et complet | Sonnet 5.5 | moyen | Interface seulement, données existantes | `Mission M22 V2.5` |
| P2-M23 — Profil d'élève et copies | Opus 5.5 | élevé | Fichiers privés (copies), règles d'accès, limites de taille | `Mission M23 V2.5` |
| P2-M24 — Claude connecté | Opus 5.5 | élevé | Authentification d'un accès externe en écriture | `Mission M24 V2.6` |
| P2-M25 — Tâches planifiées du soir | Sonnet 5.5 | moyen | Surtout des consignes et un réglage, peu de code | `Mission M25 V2.6` |
| P2-M10 — Cycle et suivi | Sonnet 5.5 | élevé | Formules de moyenne, module activé par compte | `Mission M10 V2.7` |
| P2-M26 — Refonte graphique avancée | Sonnet 5.5 | élevé | Design et contrastes dans chaque palette ; passer à Opus 5.5 en effort moyen si le rendu déçoit | `Mission M26 V3.0` (retouches : `Mission M26 V3.0.1`, `V3.0.2`…) |
| P2-M27 — Nettoyage | Sonnet 5.5 | élevé | Retrait transversal d'un affichage et logique de calcul, sans changement de données | `Mission M27 V3.1` |
| P2-M28 — Révisions | Opus 5.5 | élevé | Nouveau schéma, fusion entre appareils, écriture par le connecteur | `Mission M28 V3.2` |
| P2-M13 — Parcoursup (V4) | à décider | à décider | Périmètre à définir au lancement | `Mission M13 V4` |

---

## §13 Décisions

| Date | Décision | Raison | Statut |
|---|---|---|---|
| 2026-11-18 | Site web installable (PWA) plutôt qu'application de bureau | Usage principal sur PC, simplicité (SPEC §2.1) | En vigueur |
| 2026-11-18 | Pas de synchronisation : un appareil, sauvegarde par export JSON | Simplicité, vie privée (SPEC §2.2) | En vigueur, à réexaminer (§14 Q6) |
| 2026-11-18 | Aucune IA dans l'application : calculs déterministes | Fiabilité ; Claude intervient par le chat et l'import (SPEC §2.3) | En vigueur |
| 2026-11-18 | Dépôt privé ; site public sans donnée personnelle | Les données restent dans le navigateur (SPEC §2.4) | En vigueur |
| 2026-11-18 | Mise en ligne dès M0 ; aucun bandeau parasite en production | SPEC §2.5 et §2.7 | Fait, vérifié |
| 2026-11-18 | Esthétique soignée renvoyée à la phase 2 | SPEC §2.6 | → §10.3 |
| 2026-11-18 | Stack figée (§4.1), dont Tailwind 3 avec une configuration qui lit `src/ui/tokens.ts` | Tokens centralisés, configuration en TypeScript | En vigueur |
| 2026-11-18 | `HashRouter` | Pas de 404 au rechargement, aucune configuration serveur | En vigueur |
| 2026-11-18 | Pas de backend : localStorage via Zustand `persist`, avec migrations | Simplicité, hors-ligne, vie privée | En vigueur |
| 2026-11-18 | Moteur Markdown maison plutôt que react-markdown | Pas de nouvelle dépendance sans accord ; rendu sûr sans HTML | Provisoire (§14 Q4) |
| 2026-11-18 | Un seul écran d'import (Importer) ; Paramètres y renvoie | Une seule interface complète (aperçu, erreurs) | En vigueur |
| 2026-11-18 | Import strict et sans suppression ; statuts de révision conservés par défaut | Fiabilité ; ne pas perdre la progression quand Claude renvoie une fiche | En vigueur |
| 2026-11-18 | Format d'import étendu à `revisionTasks` | Sauvegardes complètes | En vigueur |
| 2026-11-18 | Planificateur : renumérotation des passes, passes ordonnées, étalement, placement au plus tôt | Première révision complète, résultat simple et prévisible | En vigueur (placement à revoir, §10.4) |
| 2026-11-18 | Planning généré à la demande, avec empreinte pour signaler qu'il est périmé ; id de séances déterministes | Pas de séances qui bougent toutes seules ; régénérations stables | En vigueur |
| 2026-11-18 | Plusieurs jalons par session, un commit par jalon, push sur demande | Rythme de travail (CLAUDE.md) | En vigueur |
| 2026-11-18 | Données personnelles dans un fichier d'import hors dépôt | Vie privée | En vigueur |
| 2026-11-18 | Contrastes vérifiés par un test ; animations coupées en « mouvement réduit » | Accessibilité | En vigueur |
| 2026-11-18 | Documentation de référence : `conception.md` + `conception-resume.md` ; `SPEC.md` devient historique | Une source à jour, lisible par sections | En vigueur |
| 2026-11-19 | L'Agenda (vues jour, semaine, mois, liste) remplace l'écran Semaine ; `/semaine` y mène | Un seul endroit pour tout ce qui est daté (§14 Q1) | En vigueur |
| 2026-11-19 | Un événement avec horaire bloque le temps de révision par défaut | Recommandation suivie (§14 Q2) | En vigueur |
| 2026-11-19 | Popover, menus, messages et glisser-déposer faits maison | Pas de nouvelle dépendance (§14 Q5) | En vigueur |
| 2026-11-19 | Vacances saisies à la main ; parité des semaines par une semaine paire de référence (numéros de semaine ISO) | Pas d'appel réseau ; s'adapte à l'établissement (§14 Q7, Q8) | En vigueur |
| 2026-11-22 | Récurrence mensuelle : un événement du 29 au 31 tombe le dernier jour des mois plus courts ; sans semaine de référence, la parité est comptée depuis le lundi 2026-01-05 | Avant, l'événement sautait ces mois ; le numéro ISO donnait deux semaines impaires de suite fin 2026 (53 semaines) | En vigueur |
| 2026-11-23 | Versions : V1 (jusqu'à P2-M5 + finitions), V2 (refonte, sans rien ressaisir), V3 (idées validées) | Livrer une V1 utilisable tout de suite (mission finitions) | En vigueur |
| 2026-11-23 | Un événement annuel du 29 février tombe le 28 les autres années | Cohérent avec la récurrence mensuelle | En vigueur |
| 2026-11-23 | Import jusqu'à 5 Mo ; copie brute du stockage avant toute migration ; test figé de la V1 | Une sauvegarde doit toujours pouvoir être restaurée ; aucune mise à jour ne doit perdre de données | En vigueur |
| 2026-11-23 | P2-M6 fait dans la foulée de la V1, sur la même branche | Demande de Romain | Fait |
| 2026-11-23 | Préférences du planificateur facultatives et par défaut inactives ; plage préférée essayée jour par jour (le jour cible reste prioritaire) ; séance manquée = jour passé ou finie avant l'heure actuelle | Comportement prévisible ; aucun changement pour qui ne règle rien | En vigueur |
| 2026-11-24 | Refonte V2 faite **en un bloc**, sans moodboard validé d'avance ; retouches dans une seconde passe sur la même PR (pas de V2.1) | Romain veut une V2 rapide et juge sur l'aperçu | En vigueur |
| 2026-11-24 | Thèmes clair et sombre au choix **manuel** ; préférence dans la clé `dashboard-cours:theme`, hors du store, non exportée | La V2 ne touche pas aux données (§5.5) | En vigueur |
| 2026-11-24 | Police dédiée auto-hébergée (`@fontsource-variable`), illustrations SVG en ligne ; Playwright en `devDependency` autorisé pour les captures de vérification | Choix de Romain ; aucune dépendance au bundle sauf la police | En vigueur |
| 2026-11-24 | Interface responsive dès la V2 (barre du bas sous `md`) ; Agenda semaine et mois sur téléphone en V3.1 | On ne dessine pas deux fois | En vigueur |
| 2026-11-24 | V3 = stockage en ligne, comptes et synchronisation ; V3.1 = téléphone ; V4 = idées (notes, formules, séance, Parcoursup) | Romain veut ses données sur plusieurs ordinateurs avant le téléphone ; remplace « Sans serveur pour l'instant » (Q6) | En vigueur |
| 2026-11-19 | Bilan du soir : journal du jour + devoirs analysés localement (sans IA), avec aperçu | Besoin exprimé par Romain ; principe « pas d'IA dans l'app » | En vigueur |
| 2026-11-19 | Idées retenues et ordre : notes et moyennes avec graphiques, formules KaTeX, mode séance, Parcoursup | Choix de Romain (§14 Q9) | En vigueur |
| 2026-11-19 | `PROMPT_DEMARRAGE.md` supprimé | Périmé (§14 Q14) | Fait |
| 2026-11-24 | Identité V2 bleu → violet → rouge, avec le rouge de la marque (framboise) distinct du rouge d'urgence (vermillon) | Goût de Romain (bleu et rouge ensemble, un peu de violet pour adoucir) ; le rouge signale déjà l'urgence dans l'app | En vigueur |
| 2026-11-24 | V2 validée telle quelle : thème sombre par défaut, bandeau d'accueil toujours sombre, barre du bas à cinq entrées + « Plus » | Aperçu Vercel regardé par Romain, aucune retouche demandée | En vigueur |
| 2026-11-25 | Parité des semaines : réglage facultatif « Suivre le numéro de semaine » (numéro ISO aligné sur la semaine de référence), inactif par défaut | Le lycée de Romain repart en « paire » le 04/01/2027 après le 14/12/2026 « paire » ; l'alternance simple se décalait après Noël | En vigueur |
| 2026-11-29 | **Révisions sans horaires** : plus de séances planifiées ni d'alerte de surcharge dans l'interface ; fiches à cocher (fait / à faire) ; Planning = les **2 prochains DS** (glissants) + leurs fiches à faire, sans heure. Le planificateur et `revisionTasks` restent dans les données, sans suppression | Romain ne peut pas tenir des horaires (une fiche prend plus ou moins de temps), ne sait pas quels chapitres seront interrogés longtemps à l'avance, et le planning s'étendait jusqu'au 30 mai 2027 | En vigueur (P2-M17) |
| 2026-11-29 | Le **temps de révision est mesuré** par un chronomètre (matière, fiche ou chapitre, type) au lieu d'être planifié ; remplace le mode séance (P2-M12) | Remplir les graphiques et le bilan avec le temps réel, sans planification | En vigueur (P2-M18) |
| 2026-11-29 | **Stockage en ligne en premier, plusieurs comptes dès le départ** (Romain et 2 ou 3 amis), même si l'app reste personnelle pour l'instant | Ajouter les comptes après coup coûterait plus cher ; Romain veut pouvoir la partager à quelques amis | En vigueur (P2-M14) |
| 2026-11-29 | **Pas d'agent IA dans l'application** (clé API payante, hors budget) ; Claude accède aux données **depuis l'extérieur** (Projet Claude) par un accès authentifié, sur le compte de Romain, avec les limites de son abonnement | « Aucune IA dans l'application » (2026-11-18) reste vrai ; coût de l'API | En vigueur (P2-M24) |
| 2026-11-29 | Temps d'écran ajouté au module « Cycle et suivi » (P2-M10), en **saisie manuelle quotidienne** : une PWA ne peut pas lire le Temps d'écran d'iOS, et le nouveau stockage n'y change rien. Une lecture automatique demanderait une application iOS native (autorisations Apple dédiées), hors périmètre | Romain veut suivre son temps d'écran à côté du sommeil et des notes | En vigueur (P2-M10) |
| 2026-11-29 | Module « Cycle et suivi » (notes, sommeil) **activé par réglage de compte**, masqué par défaut pour les autres. Masquer n'est pas protéger : la confidentialité repose sur les comptes et les règles d'accès | Romain ne veut pas que son établissement ou ses amis voient ces outils | En vigueur (P2-M10) |
| 2026-11-29 | Petites évaluations : **type d'échéance « évaluation »** (pas une catégorie d'événement) | Lien avec les fiches du programme, la note et les listes d'échéances | En vigueur (P2-M20) |
| 2026-11-29 | Niveau de maîtrise « cours appris » d'un chapitre **dérivé** des fiches maîtrisées (fiche et cours = même chose pour Romain) ; niveaux supérieurs saisis à la main | Pas de double saisie | En vigueur (P2-M19) |
| 2026-11-29 | **Planning = les 2 prochains DS**, glissants (dès qu'un DS est passé, le suivant entre) ; échelle de maîtrise commune de **0 à 4**, libellés littéraires donnés par Romain (excellent, bien, moyen, peu maîtrisé, non appris) | Romain a des DS tous les lundis : le planning couvre 8 à 14 jours, sans horizon fixe en jours | En vigueur (P2-M17, P2-M19) |
| 2026-11-29 | **Plus de « passes »** (1re, 2e, 3e) : chaque fiche affiche « révisée N fois » | Romain ne s'en sert pas et ne les comprenait pas ; sans séances planifiées, elles n'ont plus de sens | En vigueur (P2-M17) |
| 2026-11-29 | Versions réorganisées : V2.2 stockage, V2.3 téléphone, V2.4 révisions sans horaires, V2.5 agenda et matières, V2.6 Claude connecté, V2.7 suivi, **V3 = refonte graphique avancée**, V4 = Parcoursup. Chaque mission a un **modèle et un effort** fixés (§12.1) : Sonnet 5.5 par défaut, Opus 5.5 pour sécurité et fichiers, jamais au-dessus d'effort élevé | Priorités de Romain (stockage d'abord, téléphone au début) ; limites d'abonnement | En vigueur |
| 2026-11-29 | **Supabase** pour le stockage et les comptes (Q15) : connexion sans mot de passe, Postgres, sécurité par ligne testable, région UE, formule gratuite, données exportables (moins de verrouillage que Firestore) | Recommandation de Claude acceptée par Romain | En vigueur (P2-M14) |
| 2026-11-29 | Serveur : **un document `AppData` versionné par compte** (+ 5 versions précédentes), écriture conditionnée à la révision vue ; inscriptions fermées (comptes ajoutés par Romain) ; deux projets (production, dev) | Le plus simple et le plus sûr pour P2-M15 ; isolation stricte ; aucun essai dans le vrai compte | En vigueur (P2-M14, §5.6) |
| 2026-11-29 | Connexion par **code e-mail** en plus du lien ; état du compte et copies dans des **clés à part** (pas de nouvelle `SCHEMA_VERSION`) ; échanges **explicites** (boutons) jusqu'à P2-M15 | L'app installée sur iPhone n'a pas le stockage de Safari ; ne pas toucher au store ; jamais d'écrasement silencieux | En vigueur (P2-M14) |
| 2026-11-29 | Dépendances acceptées : `@supabase/supabase-js` (chargé à la demande) et `@electric-sql/pglite` (tests seulement) | Accord de Romain (« fais ce qui te semble le mieux ») | En vigueur |
| 2026-11-29 | Synchronisation (P2-M15) : **fusion à trois voies champ par champ** (même fiche, champs différents : fusion sans question ; même champ : conflit) ; base de fusion dans **IndexedDB**, repli sur l'historique du serveur, sinon fusion sans base (rien supprimé) ; synchronisation 3 s après un changement, à l'ouverture, au retour sur l'app et du réseau, chaque minute ; **pas de temps réel** ; pas de SQL `002` | Plan de Claude accepté par Romain (« Oui fais ça ») : 5 versions sur le serveur ne suffisent pas comme base avec une synchronisation toutes les quelques secondes ; localStorage limité à 5 Mo | En vigueur (P2-M15, §5.6) |
| 2026-11-29 | Matière supprimée d'un côté mais utilisée par un élément ajouté ou modifié de l'autre : **gardée automatiquement** (message), au lieu d'un conflit | Rien n'est perdu ; un conflit de plus aurait demandé de garder aussi les éléments rattachés sur le compte | En vigueur (P2-M15) |
| 2026-11-29 | Code à 6 chiffres : **guide Brevo écrit dans P2-M15** (guide 10, partie 4), à faire par Romain quand il veut | Sans code, l'app installée sur l'iPhone ne peut pas se connecter ; aucune ligne de code à changer | En vigueur |
| 2026-11-29 | **Une mission = une session Claude Code** : prompt détaillé écrit par Claude dans le chat, à coller tel quel ; titre de session `Mission M<n> V<version>` (§8.6, §12.1) | Une session par mission garde le contexte propre ; un prompt complet rend Claude Code efficace ; un titre fixe retrouve vite les sessions | En vigueur |
| 2026-11-30 | P2-M16 : (1) sous 1024 px (`COMPACT_QUERY`), la semaine de l'Agenda est une **liste jour par jour** (la grille avec heures reste pour la vue Jour et au-dessus de 1024 px) et le mois des **points de couleur** avec la liste du jour touché dessous ; (2) **appui long** = menu (Modifier, Marquer fait, Supprimer), **balayage** horizontal (64 px, deux fois plus horizontal que vertical, moins de 0,8 s) = période suivante ou précédente, sans rien déclencher quand on fait défiler la page ; (3) **export .ics** : échéances et événements (devoirs, répétitions) des 30 derniers jours au futur, un seul fichier, UID stables, fuseau Europe/Paris (VTIMEZONE), pas de séances ni de cours fixes ; partage iOS d'abord sur écran tactile, téléchargement sinon ; (4) installation : balises Apple, barre d'état **noire** (lisible dans les deux thèmes), champs à 16 px sous 768 px (pas de zoom iOS), marges de zone sûre ; guide `12-telephone.md` | Lisibilité à 390 px, aucun geste involontaire, calendrier de l'iPhone sans serveur | En vigueur, à confirmer sur iPhone |
| 2026-11-30 | P2-M17 : (1) **« Révisions du jour »** = les fiches (ou chapitres) du programme des 2 prochains DS, les moins maîtrisées d'abord puis le DS le plus proche, dix à faire au plus, **une fiche cochée reste en place, cochée**, une fiche présente dans deux DS n'apparaît qu'une fois ; (2) **« révisée N fois » = nombre de jours cochés** (`reviewedOn?`, au plus une fois par jour), pas un compteur : décocher le même jour rend la date précédente, deux appareils fusionnent par union ; une date seule d'avant compte pour une révision ; (3) un DS **sans chapitres ni fiches** affiche « programme à préciser » (il ne veut plus dire « toute la matière » dans le Planning) ; (4) comptés comme DS : DS, composition, bac blanc (pas les oraux, ni « autre ») ; (5) l'indice d'urgence par matière **n'est pas fait** (idée) ; (6) l'Agenda ne montre plus de séances et perd son filtre « Révisions » ; Paramètres → « Planning de révision » reste en place, sans effet visible (à retirer plus tard) ; (7) `SCHEMA_VERSION` 9 ; P2-M18 prendra 10 | Romain ne tient pas d'horaires ; une liste de jours rend la décoche exacte et la fusion sans conflit ; ne pas inventer « toute la matière » pour un DS dont le programme n'est pas connu | En vigueur (P2-M17) ; Q20 confirmée par Romain le 2026-11-30 |
| 2026-11-30 | P2-M18 : (1) chronomètre **sobre** avec anneau (un tour par 25 min), sans arbre ni jeu, ni son, ni notification ; (2) carte « Chronomètre » dans Aujourd'hui (matière puis type = démarrage) et **barre** sur les autres écrans tant qu'il existe ; (3) une session qui franchit minuit reste au jour du départ ; (4) « Cocher la fiche (ou le chapitre) » proposé à l'arrêt, **jamais automatique** ; (5) supprimer une matière supprime ses sessions, supprimer une fiche ou un chapitre garde la session sans le lien ; (6) le « bloc révision » = lignes sans heure (Aujourd'hui, vue Jour de l'Agenda), jamais de bloc dans la grille ; (7) types `cours`, `exercices`, `fiche`, `entrainement`, matière seule permise ; (8) arrêt au-delà de 4 h : confirmation et durée corrigible ; moins d'une minute : rien ; (9) chronomètre propre à chaque appareil (clé `dashboard-cours:timer`) ; (10) `SCHEMA_VERSION` 10 | Plan de Claude accepté par Romain (« ok ») | En vigueur (P2-M18) |
| 2026-12-01 | P2-M19 : (1) **type de matière** `Subject.kind?` réglé dans le formulaire de la matière, ou sur la page du chapitre (deux boutons, suggestion pré-cochée d'après le nom, jamais appliquée sans validation) ; histoire-géo, philosophie, français, langues, HLP → littéraire ; maths, physique-chimie, SVT, NSI → scientifique ; **SES et EPS : aucune suggestion** (Romain n'a pas les SES) ; (2) niveau **saisi** stocké (`Chapter.level?`), niveau **affiché** calculé, le niveau 1 dérivé n'est jamais stocké ; (3) `status` et niveau **indépendants**, le tri garde le statut, le niveau s'affiche en badge « Niv. N » ; (4) entraînements = sessions du chronomètre avec `level?` et `note?`, proposés seulement pour les matières littéraires (le schéma les accepte pour tout entraînement) ; à l'arrêt du chronomètre, fenêtre « Noter cet entraînement » (« Plus tard » possible) ; (5) un entraînement ne change **jamais** le niveau du chapitre : proposition « Mettre le chapitre au niveau N » ; (6) fusion par la règle générale ; (7) ancien sélecteur « Maîtrise du chapitre » renommé « Statut du chapitre » pour ne pas le confondre avec le niveau ; (8) libellé court du niveau 3 scientifique « Avancé » sur le bouton (« Approfondi » ne tenait pas à 390 px), mot complet « Approfondissement » dès qu'il est choisi ; schéma 11 | Échelle commune de 0 à 4 donnée par Romain (§14 Q19) ; pas de double saisie pour le niveau 1 ; pas de surprise entre statut et niveau | En vigueur (P2-M19) |
| 2026-12-02 | Cadrage de P2-M24 dans le chat (Q18) : (1) **connecteur personnalisé** de Claude = serveur MCP distant dans une **Edge Function** Supabase, connexion par le **serveur OAuth 2.1 de Supabase Auth** (inscription dynamique), page de consentement dans l'app ; (2) **compte de Romain seulement** (liste autorisée en secret de la fonction), droits de l'utilisateur, jamais `service_role` ; (3) **écriture directe** au format d'import (mêmes validations), **aucune suppression**, journal `claude_changes` et bouton « Déconnecter Claude » ; (4) Claude voit les **photos des copies sur demande** ; (5) Romain a donné une **clé d'accès Supabase** (limitée aux deux projets, 30 jours) : Claude fait les réglages, scripts et déploiements lui-même, et merge les missions une fois vérifiées | Romain n'a pas le temps de tester ni de régler Supabase ; réponses aux trois questions du cadrage | En vigueur (P2-M24) |
| 2026-12-02 | P2-M24 réalisé, détails techniques ajustés à la documentation (§5.6) : (1) serveur MCP **écrit à la main** (JSON-RPC, réponses JSON sans flux ni session) plutôt qu'une bibliothèque : aucune dépendance nouvelle ; (2) code de l'app **regroupé par esbuild** au déploiement (`scripts/deploy-connector.mjs`), l'Edge Function n'a que 10 lignes ; (3) page de consentement à l'adresse `site_url` + `/` (`oauth_server_authorization_path` = `/`, puis `#/connexion-claude`), car un vrai chemin donnerait une 404 sur Vercel ; (4) jeton vérifié par `/auth/v1/user` à chaque appel (session révoquée = refus), **claim `client_id` exigé** (une session de l'app est refusée) ; `verify_jwt` désactivé pour répondre 401 avec l'adresse de connexion ; (5) `write_items` refuse aussi `settings` et, dans une copie, `files` et `anonymized` (réglés dans l'app) ; `dry_run` pour vérifier ; un lien déjà cassé dans les données ne bloque pas Claude ; (6) journal `claude_changes` écrit seulement par un jeton de client OAuth, 200 lignes gardées ; (7) photos : miniatures (6) ou un fichier en taille réelle par appel (limite d'environ 150 000 caractères par résultat chez Claude), PDF joint en ressource intégrée ; (8) comptes de test non créés dans le projet dev (refusé par le garde-fou de la session) : l'essai avec un vrai jeton est le premier essai de Romain | Documentation de Claude et de Supabase (2026-12-02), prompt `22` | En vigueur |
| 2026-12-02 | P2-M25, **choix de la tâche du soir** après lecture de la documentation : (1) une **tâche planifiée dans le cloud** de Claude (« scheduled tasks », ex-« routines », créée sur claude.ai/code/routines ou dans l'onglet Code de l'app de bureau) : disponible avec l'abonnement **Pro** (« research preview »), tourne **ordinateur éteint**, horaire **cron personnalisé** avec fuseau (`CRON_TZ=Europe/Paris 0 19 * * 1-5` = 19 h du lundi au vendredi ; une heure pile peut partir avec quelques minutes de retard), **connecteurs de claude.ai inclus par défaut** (donc « Dashboard Cours »), chaque soir une **nouvelle session** où Romain **répond quand il veut**, y compris depuis l'app Claude de l'iPhone ; notification de fin (**push** sur le téléphone, e-mail en option) réglée dans la tâche ; compte dans les limites de l'abonnement, au plus une exécution par heure ; (2) une tâche planifiée **ne lit pas la consigne d'un Projet claude.ai** : le texte de la tâche demande de lire la partie « Bilan du soir » de `01-consigne-projet-claude.md` dans le dépôt (cloné par la session) ; (3) écartées : tâche planifiée de **Cowork** (notifications et réponse sur iPhone non documentées, application de bureau à régler) et tâche « Desktop » (ordinateur allumé) ; **repli** : rappel « Raccourcis » de l'iPhone à 19 h qui ouvre le Projet avec un message prêt (guide `25`) ; (4) **écart à la décision 4 du prompt `24`** imposé par le code : `write_items` garde le statut et les jours cochés existants (`keepProgress`, P2-M24), donc Claude ne pouvait pas cocher une fiche le soir ; ajout d'une option **`progress`** à `write_items` (pas de nouvel outil) : statut envoyé appliqué, jours cochés **ajoutés** sans jamais en retirer (décocher reste dans l'app), niveau saisi toujours gardé | Sources : [support.claude.com, Schedule recurring tasks in Claude Cowork](https://support.claude.com/en/articles/13854387-schedule-recurring-tasks-in-claude-cowork), [code.claude.com/docs/en/routines](https://code.claude.com/docs/en/routines), [code.claude.com/docs/en/claude-projects](https://code.claude.com/docs/en/claude-projects), [réglage des notifications (guide tiers)](https://automationace.com/guides/claude-code-scheduled-task-notifications-slack-email-push) ; lues le 2026-12-02, la page des notifications n'est pas officielle : à confirmer par Romain dans l'écran de la tâche | En vigueur (P2-M25) |
| 2026-12-01 | P2-M23, plan accepté par Romain (« Ok ») : (1) collections `studentProfiles` (une par matière, id `profil-<subjectId>`) et `copies` (`kind` : copie, entraînement, référence), **`SCHEMA_VERSION` 13** ; une copie ne garde que la **référence** de ses fichiers, chemin **sans l'id du compte** ; (2) note `{ value, outOf }` + `coef?`, sans moyenne (P2-M10) ; (3) bucket privé `copies`, chemins `<compte>/<dossier>/<fichier>`, lecture, ajout et suppression dans son dossier seulement, rien sur place ; (4) **10 Mo** par fichier, photos réduites dans le navigateur (`canvas`, 2 048 px, JPEG) avec miniature, HEIC jamais envoyé tel quel ; (5) adresses signées de 10 min ; texte utilisable sans compte ni réseau ; (6) fichiers effacés **60 s** après la suppression (« Annuler »), seulement quand le navigateur est à jour avec son compte, balayage quotidien des fichiers sans copie de plus de 24 h ; compte supprimé = dossier à vider à la main ; (7) référence : rappel et case « J'ai masqué le nom » obligatoire ; (8) carte du prof à deux onglets « Prof » \| « Mon profil » + carte « Copies et sujets » ; pages de copie chargées à la demande ; plein écran = pages l'une sous l'autre (au lieu de « Précédente / Suivante » annoncé au cadrage : plus simple au pouce et zoom natif) ; (9) contexte pour Claude sans fichier, consigne : ni note inventée ni `files` ; version **2.5.1** (2.6 réservée à Claude connecté) | Recommandations du cadrage suivies | En vigueur (P2-M23) |
| 2026-12-01 | V2.5 (P2-M20 à P2-M22), plan accepté par Romain (« Oui ») : (1) type d'échéance `evaluation` avec **`SCHEMA_VERSION` 12** sans transformation (un appareil en retard se met en pause au lieu de refuser le document), jamais de conversion des « autre » ; (2) importance « Normale » proposée **à la création seulement**, jamais sur une échéance existante ni après un choix à la main ; (3) seul `DeadlineForm` crée une échéance (l'Agenda renvoie vers Échéances) ; (4) aperçu = 180 caractères et 3 blocs au plus, toujours visible sous le titre, titres, tableaux et code sautés, liens en texte ; (5) plein écran = routes dédiées hors de la coque (`…/plein-ecran`, `/matieres/:subjectId/profil`), composant commun `FullScreenReader`, bouton aussi sur les pages Chapitre et Fiche, retour par l'historique et position rétablie depuis `sessionStorage` ; (6) carte du prof : 3 attentes et 3 pièges, notes de méthode seulement dans le profil complet | Plan court proposé au cadrage ; recommandations suivies | En vigueur (P2-M20 à P2-M22) |
| 2026-12-01 | Planning : **la semaine de composition** s'affiche en plus des 2 prochains DS, dès 5 semaines avant son lundi (toutes les compositions de la semaine d'un coup), pour les trimestres 2 et 3 ; **fond framboise** (`accent`, distinct du rouge d'urgence, contrastes ≥ 5:1 dans les deux thèmes) pour les compositions dans Échéances et dans le Planning ; « Aujourd'hui » et le bilan pour Claude gardent les 2 prochains DS | Demande de Romain : préparer les compositions un bon mois avant ; les repérer d'un coup d'œil | En vigueur |
| 2026-12-02 | P2-M10 (V2.7), cadrage décidé par Claude (le prompt de mission demandait de décider sans attendre, sauf blocage) : (1) **une seule source pour les notes** : nouvelle collection `grades` (note sur N, coefficient, matière, date, titre et échéance facultatifs) **plus** les copies de type « copie » déjà notées (P2-M23), comptées automatiquement et corrigées dans leur copie ; les entraînements et copies de référence ne comptent pas ; une note saisie liée à une échéance qui a déjà une copie notée est signalée « en double » et **pas comptée** ; (2) moyenne de matière = Σ(note sur 20 × coef) / Σ coef, moyenne générale pondérée par `Subject.coef` sur les matières notées, toujours « estimation », « — » sans note ; (3) **sommeil** : une entrée par nuit, datée du **jour du réveil**, id fixe `sommeil-AAAA-MM-JJ` (pas de doublon, même entre deux appareils), coucher et lever en `HH:mm` (nuit qui passe minuit comprise, 16 h au plus), **qualité facultative de 1 à 5** (très mauvaise à très bonne) ; régularité = écart type des heures de coucher et de lever ; (4) **temps d'écran** : une entrée par jour, id fixe `ecran-AAAA-MM-JJ`, total en minutes, appli la plus utilisée facultative, aide « où lire le chiffre » ; aucune lecture automatique ; (5) **croisements** : partage à la médiane de l'élève, affichés seulement avec **7 jours appariés au moins et 3 de chaque côté** (en dessous, un jour inhabituel suffit à renverser la moyenne), libellés comme des observations, jamais des causes ; (6) **activation** : `Settings.cycleTracking?` dans le document du compte (synchronisé, désactivé par défaut) ; désactivé, ni menu, ni barre du bas, ni route `/suivi` ; (7) **confidentialité** : mêmes règles d'accès que le reste du document (test PGlite avec deux comptes) ; le connecteur ne lit pas ces collections et **refuse de les écrire** ; contexte du chat et bilans pour Claude inchangés ; (8) format d'import : trois listes facultatives (`grades`, `sleepLogs`, `screenTimeLogs`) pour que la sauvegarde les garde, **`SCHEMA_VERSION` 14** | Demande de Romain (prompt de mission `26`) | En vigueur (P2-M10) |
| 2026-12-02 | P2-M26 (V3.0, version 3.0.0), décisions de Romain : (1) **numérotation** : V3.0 = la refonte graphique avancée, chaque retouche graphique = 3.0.1, 3.0.2… (une session « Mission M26 V3.0.x » chacune), V3.1 = fonctions techniques seulement ; (2) la **V2.7** (P2-M10) est menée en parallèle et a été mergée avant la PR de la V3 : `main` fusionné dans la branche, ses écrans utilisent déjà `subjectDisplay` et les tokens ; (3) **palettes** : les six des planches A et B (Bleu nuit, Crème & sauge, Aurore, Bleu glacier, Néon, Émeraude), plus Papier clair (colonne « Papier clair » de la maquette 4) ; Indigo et Indigo clair inchangés, Indigo reste le défaut ; bonus faits : Néon violet, Papier & sauge ; (4) **styles** : Standard, Verre (maquette 3, référence), Papier (palettes claires) ; maquette 5 non reproduite ; (5) **non copié des maquettes** : noms « RéviLyce » et « Mon Cours », logo, série de jours, cloche, recherche globale, avatar, « Déconnexion », pourcentages et niveaux inventés, libellés de navigation ; navigation, routes et libellés gardés (les liens retour gardent le nom de leur destination). Détail en §9.7. | Romain (prompt de mission) |
| 2026-12-21 | **V3.1 et V3.2 cadrées** d'après l'usage réel (échéances sans programme, 18 chapitres sur 24 jamais cochés, chronomètre utilisé 9 fois) et les réponses de Romain : (1) programme d'un DS = chapitres depuis le DS précédent, calculé et jamais enregistré, le choix manuel gagne ; (2) **une seule échelle**, 0 à 4, pour les chapitres ; statut des fiches calculé par les flashcards ; (3) Planning et Échéances **non fusionnés** ; (4) recherche **générale** ; (5) « Importer » sort du menu ; (6) flashcards : 10 minutes par jour au plus (environ 40), en maths, physique-chimie, histoire-géo, philosophie et langues ; bouton « Réviser ce DS », rythme normal inchangé avant un DS ; (7) temps compté seul pour les cartes et la lecture, bouton « Je bosse » pour le papier ; (8) mise en ligne après essai de l'aperçu par Romain | Moins de saisie : « c'est chiant », et il oublie | À réaliser (P2-M27, P2-M28) |
| 2026-12-21 | Les prompts des missions à venir sont **rangés dans le dépôt** et lancés par leur numéro (§8.6) | Demande de Romain : ne plus rien coller | En vigueur |
| 2026-12-28 | P2-M27, choix faits en la réalisant : (1) un chapitre commencé **le jour** d'un DS compte pour le suivant ; (2) un chapitre sans date va au prochain DS à venir ; (3) après un programme choisi à la main, le DS suivant reprend après ses chapitres ; (4) un chapitre non évalué passe **avant** les autres et n'est jamais compté comme prêt ; (5) l'ancien statut n'est ni converti en niveau ni effacé, il est seulement rappelé dans « chapitres à évaluer » ; (6) la recherche ne montre ni les données privées ni la note d'une copie | Ne rien inventer, ne rien perdre, moins de saisie | En vigueur |

---

## §14 Questions ouvertes

| # | Question | Recommandation de Claude | Bloque |
|---|---|---|---|
| Q1 | L'Agenda remplace-t-il l'écran Semaine ? | **Oui** : un seul écran Agenda (vues mois, semaine, jour, liste), dont la vue semaine est la grille actuelle ; `/semaine` y mène | P2-M4 |
| Q2 | Les événements de l'agenda bloquent-ils le temps de révision ? | **Oui par défaut** pour les événements avec horaire, avec une case « ne bloque pas » | P2-M4 |
| Q3 | Faut-il un export vers le calendrier du téléphone (.ics) ? | **Tranché le 2026-11-30 (P2-M16)** : oui, fichier généré localement (aucun serveur) avec les échéances, les événements (devoirs et répétitions compris), des 30 derniers jours au futur ; sans les séances ni les cours fixes ; un seul fichier, identifiants stables. Abonnement « webcal » : idée pour plus tard (serveur public) | P2-M16 |
| Q4 | Garder le moteur Markdown maison ou passer à react-markdown ? Afficher des formules ? | **Tranché le 2026-11-25** : moteur maison conservé, formules avec KaTeX (dépendance validée par Romain), chargé à la demande | idée 13 |
| Q5 | Popover, menus et glisser-déposer : faits maison ou bibliothèque ? | Maison pour le popover, le menu et les messages ; bibliothèque (dnd-kit par exemple) seulement si le glisser-déposer maison est fragile au tactile ou au clavier | P2-M1, P2-M2 |
| Q6 | Synchroniser PC et téléphone ? Avec ou sans serveur ? | **Tranché le 2026-11-24** : avec un serveur, en V3 (comptes, stockage en ligne, copie locale conservée) ; le téléphone suit en V3.1. Détails en Q15 | P2-M14 |
| Q7 | Vacances : saisie manuelle ou calendrier officiel ? | Saisie manuelle des périodes (et import JSON), pas d'appel réseau | P2-M3 |
| Q8 | Comment définir la parité des semaines ? | Par une semaine paire de référence, dans les réglages | P2-M3 |
| Q9 | Quelles idées de §10.5 garder, et dans quel ordre ? | Parcoursup en premier (calendrier), puis formules (13), mode séance + auto-évaluation (3 et 4), notes et moyennes (2) | P2-M10+ |
| Q10 | Refonte : thème sombre ? police dédiée ? | **Tranché le 2026-11-24** : thèmes clair et sombre au choix manuel, police dédiée auto-hébergée, quelques illustrations simples (§10.3) | — |
| Q11 | Faire évoluer le format d'import en v1 (champs additifs) ou passer en v2 ? | Champs optionnels ajoutés en v1 ; `version: 2` avec conversion dès qu'un changement est incompatible (quiz, nouvelles structures) | P2-M2, P2-M4 |
| Q12 | De vraies notifications push ? | Non (il faudrait un serveur) ; des rappels locaux suffisent | idée 9 |
| Q13 | Annoncer les nouvelles versions de l'application ? | Oui, avec un bouton Recharger, sans rechargement automatique | petit jalon |
| Q14 | ~~Que faire de `PROMPT_DEMARRAGE.md` ?~~ | **Tranché le 2026-11-19** : supprimé | — |
| Q15 | ~~Quel service pour le stockage en ligne et les comptes (V2.2) ?~~ **Tranché le 2026-11-29 : Supabase** (§5.6, §13) | **Supabase** (comptes par lien magique, base Postgres, règles de sécurité par ligne, formule gratuite suffisante) : le plus court chemin pour un seul développeur ; alternative : Firebase. À cadrer en début de P2-M14 : modèle de synchronisation (un document `AppData` versionné par utilisateur, conflits présentés à Romain), vie privée, coût, sauvegarde | P2-M14 |
| Q16 | Parcoursup (P2-M13) doit-il passer avant la fin des versions V2.x ? | Les vœux se font de janvier à mars 2027. Si l'outil doit servir pour cette période, le remonter avant la V3 ; sinon il n'arrivera qu'en V4, après les vœux | ordre des versions |
| Q17 | Garder la notion de **passes** (1re, 2e, 3e) d'une fiche maintenant que les séances disparaissent ? | **Tranché le 2026-11-29** (recommandation suivie), **mis en œuvre le 2026-11-30 (P2-M17)** : retirées de l'interface, remplacées par « révisée N fois » = nombre de jours cochés (`reviewedOn?`, une coche par jour au plus ; les minutes du chronomètre s'y ajouteront avec P2-M18) ; `pass` reste dans les anciennes données | P2-M17 |
| Q18 | ~~Comment Claude accède-t-il aux données ?~~ **Tranché le 2026-12-02** : connecteur personnalisé de Claude (serveur MCP distant dans une Edge Function Supabase), connexion OAuth par Supabase Auth, compte de Romain seulement, écriture directe sans suppression, photos des copies sur demande (§13) ; **mis en œuvre** en P2-M24 le 2026-12-02 (§5.6) | Connecteur | P2-M24 |
| Q19 | Échelle de maîtrise des matières littéraires | **Tranché le 2026-11-29** à partir des exemples de Romain (« forme et contenu excellents » ; « forme bien, contenu bien voire moyen » ; « peu maîtrisé » ; « sujet et connaissances non appris ») : échelle commune de 0 à 4, libellés littéraires 0 non appris, 1 peu maîtrisé, 2 moyen, 3 bien, 4 excellent ; libellés scientifiques en P2-M19 | P2-M19 ; **mise en œuvre en P2-M19 (2026-12-01)** : libellés scientifiques de la ligne §12, voir §5.1 et §13 |
| Q20 | Combien de DS affiche-t-on dans le Planning ? | **Tranché le 2026-11-29** : les **2 prochains DS**, glissants (DS chaque lundi : de 8 à 14 jours). **Mis en œuvre le 2026-11-30 (P2-M17)** avec DS, composition et bac blanc comme « DS » (ni oral ni « autre » : les petites évaluations ont leur type « évaluation » depuis P2-M20, 2026-12-01, et ne comptent pas comme DS). **Confirmé par Romain le 2026-11-30** : la composition et le bac blanc comptent comme DS. | P2-M17 |
| Q21 | Synchroniser la palette et le style entre appareils ? | Idée pour plus tard (non codée) : aujourd'hui le choix est par appareil, hors des données ; il faudrait un champ facultatif hors `AppData` ou dans les réglages du compte | — |
| Q22 | Que mettre dans la V4 « dashboard vie », et dans quel ordre ? | Parcoursup d'abord (les vœux ouvrent le 18 janvier 2027), puis argent : solde, dépenses, rentrées, avec un bouton « corriger mon solde ». Ensuite, à discuter : projets (prochaine action), sport. Chaque module doit demander très peu de saisie | V4 |

**Tranchées le 2026-11-19** (réponses de Romain, ou recommandation de Claude quand Romain s'y est fié) :
- **Q1** : oui, l'Agenda remplace Semaine, avec des vues jour, semaine, mois (et liste).
- **Q2** : recommandation suivie ; un événement avec horaire bloque le temps de révision par défaut (case pour désactiver).
- **Q5** : recommandation suivie ; composants faits maison, sans nouvelle dépendance.
- **Q7 et Q8** : recommandations suivies ; vacances saisies à la main, parité par une semaine paire de référence.
- **Q9** : idées retenues, dans cet ordre : notes et moyennes avec graphiques (notes, moyennes, temps de révision), formules mathématiques (KaTeX), mode séance (à approfondir avant de le construire), puis Parcoursup.
- **Nouveau besoin** : un « bilan du soir » dans l'Agenda, où Romain note ce qui s'est passé dans la journée et ses devoirs, qui vont directement dans le calendrier (§10.2).

---

## §15 Glossaire

| Terme | Définition |
|---|---|
| **Fiche** | Contenu de cours en Markdown, rattaché à une matière, avec un statut de maîtrise |
| **Statut** | `a_revoir`, `moyen` ou `maitrise` : il fixe la durée des séances (facteurs 1,5, 1 et 0,5) |
| **Échéance** | DS, composition, bac blanc, oral ou autre : date, heure facultative, importance (1 à 3), périmètre |
| **Périmètre** | Fiches concernées par une échéance ; une liste vide veut dire toutes les fiches de la matière |
| **Passe** | Une des révisions prévues d'une fiche avant une échéance : 1 (J-7), 2 (J-3), 3 (J-1) |
| **Séance** | Une passe placée dans le temps (`RevisionTask`) : date, début, fin, faite ou non |
| **J-x** | Nombre de jours avant l'échéance ; « J-1 » = la veille |
| **Créneau fixe** | Occupation qui revient chaque semaine (`BusySlot`) : cours, sport, trajet… |
| **Indisponibilité ponctuelle** | Occupation datée (`ManualBlock`) : rendez-vous, sortie… |
| **Temps libre** | Fenêtre de la journée moins les créneaux fixes, les indisponibilités et les échéances |
| **Plafond quotidien** | Nombre maximal de minutes de révision par jour (semaine ou week-end) |
| **Séance verrouillée** | Séance faite, passée ou déjà commencée : la régénération ne la touche pas |
| **Séance épinglée** | (Phase 2) séance placée à la main que la régénération respecte |
| **Empreinte** | Résumé des données utiles au planning ; si elle change, le planning est périmé |
| **Bloc d'import** | Objet JSON `dashboard-import` v1, produit par le chat Claude ou par un export |
| **Contexte pour Claude** | Texte copié depuis l'écran Importer qui liste les identifiants existants |
| **Semaine paire / impaire** | Alternance de l'emploi du temps propre à l'établissement (phase 2) |
| **Jalon** | Étape livrée en un commit (M0 à M8 en phase 1, P2-Mx en phase 2) |

---

## §16 Journal du document

| Date | Modification | Par |
|---|---|---|
| 2026-11-18 | Création du dossier de conception à la fin de la phase 1 (M0 à M8) : état réel du code, règles, phase 2 (planning interactif, agenda, refonte, idées), feuille de route, décisions, questions ouvertes | Claude |
| 2026-11-19 | Décisions de Romain : Agenda à la place de Semaine, bilan du soir, idées retenues et leur ordre (P2-M10 à P2-M13) ; `PROMPT_DEMARRAGE.md` supprimé | Claude |
| 2026-11-19 | Nuit en autonomie : P2-M1 à P2-M5 faits (grille interactive, glisser-déposer et épingles, vacances et parité, Agenda jour / semaine / mois / liste, devoirs, bilan du soir) ; §3.2, §5 et §6 mis à jour ; `SCHEMA_VERSION` 5 ; exemple d'import `05` | Claude |
| 2026-11-22 | Correctifs : récurrence mensuelle (29 au 31) et parité des semaines sans référence (§5.1, §13) ; tests ajoutés | Claude |
| 2026-11-23 | Finitions de la V1 (branche `v1-finitions`) : PR n° 1 intégrée, 29 février, rappel à 7 jours, annonce de mise à jour, stockage et copie avant migration, test figé, import 5 Mo, bloc coupé, téléphone (séances, zones tactiles, vue jour), libellés ; versions V1 / V2 / V3 (§12) ; règles permanentes de protection des données (§5.5) ; mise en production (§8.4) ; détail dans [`journal-finitions-v1.md`](journal-finitions-v1.md) | Claude |
| 2026-11-23 | P2-M6 : préférences du planificateur (début le week-end, pause, délai après le sport, plage préférée, séances manquées), `SCHEMA_VERSION` 6 (§5.1, §5.4, §6.1, §11, §12, §13) | Claude |
| 2026-11-24 | Plan de la V2 (refonte en un bloc, thèmes clair et sombre manuels, animations, illustrations, police) et de la suite : V3 = stockage et comptes, V3.1 = téléphone, V4 = idées ; §1, §10.3, §12, §13, §14 (Q6, Q10, Q15, Q16) ; prompt de la mission : `prompts-et-consignes/06-prompt-v2-refonte.md` | Claude |
| 2026-11-24 | V2 livrée en PR n° 4 (P2-M7 à P2-M9) : palettes claire et sombre en variables CSS, thème manuel (`dashboard-cours:theme`, sombre par défaut), police Manrope, composants `src/ui` refaits, composants d'animation, coque avec barre du bas, bandeau d'accueil, graphiques et illustrations ; §4.1, §4.2, §7.4, §9, §11, §12 ; détail dans [`journal-v2.md`](journal-v2.md). Police choisie : Manrope, grotesque géométrique très lisible en petit, avec chiffres tabulaires, qui n'est ni Inter ni la police système | Claude |
| 2026-11-24 | V2, demande de Romain en cours de mission : identité bleu → violet → rouge (au lieu de menthe et pêche), fond noir teinté indigo, icônes refaites ; rouge de la marque séparé du rouge d'urgence (§9.1, §13) | Claude |
| 2026-11-25 | Parité par numéro de semaine (`Settings.parityByWeekNumber`, `SCHEMA_VERSION` 7, migration et tests) ; mise en page de la carte Calendrier scolaire sur téléphone ; §5.1, §5.4, §10.4, §13 | Claude |
| 2026-11-25 | V2.1-a : formules LaTeX (KaTeX + mhchem à la demande), alerte d'import sur les antislashs, consigne du chat en LaTeX, exemple 03 réécrit ; §4.1, §6.4, §11, §12, §14 Q4 | Claude |
| 2026-11-25 | V2.1-b : chapitres (cours complet, statut de maîtrise, fiches rangées), `SCHEMA_VERSION` 8 et migration, planificateur par unités (fiche ou chapitre), import et export, contexte pour Claude, écrans Chapitre et Matière, exemple `06-chapitres.json`, consigne du chat ; test figé adapté à la nouvelle collection vide (données V1 toujours comparées à l'identique) ; §5.1, §5.2, §5.4, §6.1 | Claude |
| 2026-11-25 | V2.1-c : programme des échéances par chapitres (suggestion depuis le dernier DS, maîtrise réglée dans le formulaire, enregistrement et annulation en une étape), préparation et description du programme en chapitres ; §12 (lignes V2.1) | Claude |
| 2026-11-25 | V2.1-d : « Demander conseil à Claude » ([`coach.ts`](../src/features/importer/coach.ts), [`CoachCard.tsx`](../src/features/importer/CoachCard.tsx)) ; prompts du soir 0 (cours complet d'un chapitre) et 8 (conseil) ; §6.3, §12 | Claude |
| 2026-11-25 | Version affichée (Paramètres → Version : version de `package.json` passée à 2.1.0, commit, date de construction) et recherche de mise à jour (à l'ouverture, au retour au premier plan, toutes les heures, et bouton « Vérifier les mises à jour ») : l'app installée sur l'iPhone ne recevait pas la V2.1 | Claude |
| 2026-11-29 | Feuille de route réorganisée à la demande de Romain (idées dictées le même jour) : V2.2 à V2.7 et V3 (§12), nouveaux jalons P2-M17 à P2-M26, P2-M10 redéfini (cycle et suivi), P2-M12 absorbé par le chronomètre, modèle et effort par mission (§12.1), décisions (§13), questions Q17 à Q20 (§14), avertissement sur le planificateur (§6.1) ; aucun code modifié | Claude |
| 2026-11-29 | Réponses de Romain : Planning = 2 prochains DS glissants (Q20), échelle de maîtrise littéraire 0 à 4 (Q19), passes à confirmer (Q17), accès de Claude reporté à P2-M24 (Q18) ; §12 (P2-M17, P2-M19), §13, §14 | Claude |
| 2026-11-29 | Q17 tranchée : passes remplacées par « révisée N fois » (§12 P2-M17, §13, §14) | Claude |
| 2026-11-29 | Règle « une mission = une session Claude Code » : §8.6 (prompt détaillé, titre `Mission M<n> V<version>`, limite de `/rename`), §12 règle 5, §12.1 (colonne « Titre de session »), §13 | Claude |
| 2026-11-29 | Temps d'écran ajouté à P2-M10 (saisie manuelle, §12 et §13) | Claude |
| 2026-11-29 | P2-M14 (V2.2) : stockage en ligne et comptes, code livré sur `v2-2-stockage` (5 commits) : document par compte, règles du serveur testées sur Postgres en mémoire, connexion par code e-mail, carte « Compte en ligne », copies de sécurité, guide de mise en place (08) et prompt archivé (07) ; vérifié dans Chromium contre un faux Supabase local (vraies règles SQL) ; §3.2, §4, §5.4, §5.6 (nouveau), §11, §12, §13, §14 Q15 | Claude |
| 2026-11-29 | P2-M14, mise en place : projets Supabase et variables Vercel créés par Romain ; modèle d'e-mail avec code bloqué par Supabase (service d'e-mail gratuit) : connexion par le lien en attendant un SMTP (V2.3) ; adresse du projet réduite à son origine (un `/rest/v1/` copié cassait les appels) ; parcours validé par Romain sur l'aperçu (deux navigateurs) | Claude |
| 2026-11-29 | P2-M15 (V2.2) : synchronisation automatique sur `claude/pensive-volta-vnm9dn` : fusion à trois voies (`merge.ts`), moteur (`syncEngine.ts`, base IndexedDB `syncStore.ts`, repli sur l'historique du serveur), nuage dans la coque, écran `/synchro`, interrupteur et « Fusionner les deux » dans Compte en ligne, 10 copies avant synchronisation ; vérifié dans Chromium (deux navigateurs, faux Supabase avec le vrai SQL) ; guide 10 (avec Brevo) et prompt archivé (09) ; P2-M14 passé à « fait » ; version 2.2.0 ; §3.2, §3.3, §5.4, §5.6, §11, §12, §13 | Claude |
| 2026-11-30 | P2-M16 (V2.3) : Agenda téléphone, installation sur l'écran d'accueil, export .ics, sur `claude/agenda-mobile-pwa-cd03d9` (basée sur la branche de P2-M15, PR n° 11 à merger d'abord) : `src/lib/ics.ts` (RFC 5545 : échappements, repli à 75 octets, VTIMEZONE Europe/Paris, RRULE alignées sur `eventOccursOn`), `calendarExport.ts`, `phoneAgenda.ts`, `WeekList`, `MonthCompact`, `DayRows`, `useLongPress` / `useSwipe` (`lib/gestures.ts`), balises Apple, marges de zone sûre, champs à 16 px, carte « Sur ton téléphone » dans Paramètres, guide 12 et prompt archivé 11 ; 657 tests, lint et build verts, JS initial 778 kB (243 kB gzip) ; vérifié dans Chromium (390 px iPhone 13 émulé avec vrais gestes tactiles par CDP, 1280 px, thèmes clair et sombre, mouvement réduit) ; non vérifié : vrai iPhone, installation, import dans Calendrier, connexion par code (Brevo) ; aucune donnée ni schéma modifiés | Claude |
| 2026-11-30 | P2-M17 (V2.4) sur `claude/mission-m17-revisions-n8mv8z` (basée sur la branche de P2-M16 : PR n° 11 et n° 12 à merger d'abord ; ne pas merger avant P2-M18 sauf décision de Romain) : `reviewedOn?` sur fiches et chapitres (`SCHEMA_VERSION` 9, migration sans transformation), `revisions.ts` (jours de révision, 2 prochains DS, « Révisions du jour »), `setReviewed`, fusion par union, écrans Aujourd'hui, Planning, fiche et chapitre (« révisée N fois »), Agenda sans séances ni filtre « Révisions », import sans « Régénérer », carte « Demander conseil » refaite et testée ligne à ligne, textes de formulaires ; consigne du Projet et exemples : le champ `reviewedOn` n'est jamais produit par Claude ; un test de migration ne devait pas ajouter `reviewedOn` aux anciennes données (le test figé de la V1 l'a montré) ; vérifié dans Chromium (390 px iPhone 13 émulé, 1280 px, deux thèmes, mouvement réduit : aucune heure de révision, aucun défilement horizontal, coche et décoche conservées) ; 706 tests ; §3.2, §4.2, §4.3, §5.1, §5.2, §5.4, §5.6, §6.1, §6.3, §11, §12, §13, §14, prompt archivé `13` | Claude |
| 2026-11-30 | P2-M18 (V2.4) sur `claude/study-sessions-timer-xn17n8` (basée sur `main`) : collection `studySessions` (`SCHEMA_VERSION` 10, migration sans transformation, import, export, `checkReferences`, fusion, `repairReferences`, libellés de conflit sans heure), chronomètre pur dans `dashboard-cours:timer` (`src/features/study/timer.ts`), chiffres (`study.ts`, `weekReview.ts`, `weekLoad` remplacé), carte Chronomètre, barre, saisie et correction, « Cette semaine », temps sur fiches, chapitres et matières, ligne « Temps révisé » de l'Agenda, section « temps chronométré » de la carte conseil ; exemple `07-temps-de-revision.json`, consigne du Projet, guide 15 et prompt archivé (14) ; §3.2, §5.1, §5.2, §5.4, §5.6, §6.2, §6.3, §7.3, §11, §12, §13, §14 | Claude |
| 2026-12-01 | P2-M18 mergé dans `main` (PR n° 14) à la demande de Romain, avant son essai sur iPhone ; prompt de P2-M19 (`16-prompt-m19-maitrise.md`) adapté : branche depuis `main` | Claude |
| 2026-12-01 | P2-M19 (V2.4) sur `claude/mission-m19-mastery-levels-h3tb52` (basée sur la branche de P2-M18 ; la PR n° 14 (P2-M18) a été mergée dans `main` entre-temps et `main` a été fusionné dans la branche, PR n° 15) : étape 1 `da27836` (`Subject.kind?`, `Chapter.level?`, `StudySession.level?` et `note?`, `SCHEMA_VERSION` 11, migration sans transformation testée, import avec message « Le niveau va de 0 à 4 », `keepProgress` et `kind` conservés, exemple `08-niveaux-de-maitrise.json`, consigne du Projet, tests de fusion), étape 2 `6003bd0` (`mastery.ts` : mots, `effectiveLevel`, `suggestKind`, résumé des entraînements, libellés de conflit « Niveau N – … »), étape 3 `bc238d7` (sélecteur de niveau à cinq boutons, choix du type, badges, notation des entraînements, carte « Entraînements »), étape 4 `0f85972` (contexte du chat, carte conseil, `package.json` 2.4.0). Vérifié dans Chromium (390 px iPhone 13 émulé, 1280 px, thèmes clair et sombre, mouvement réduit : aucun débordement horizontal, aucune erreur) : « Approfondi » se coupait à 390 px, devenu « Avancé » sur le bouton. 817 tests, lint et build verts, JS initial 799 kB. `frozenBackup.test.ts` vert. **Reste : essai de Romain sur son iPhone** (types de ses vraies matières, réglage d'une main, chronomètre de P2-M18). | Claude |
| 2026-12-01 | V2.5 sur `claude/mission-m20-m22-v2-5` (basée sur `main` avec P2-M17 à P2-M19) : P2-M20 type d'échéance `evaluation` (`SCHEMA_VERSION` 12 sans transformation, importance « Normale » à la création, libellé partout, contexte pour Claude avec le type, exemple `09`, consigne) `ab3e36d` ; P2-M21 aperçu (`excerpt`) et lecture plein écran (`FullScreenReader`, `readerReturn`, routes hors de la coque) `a0aec04` ; P2-M22 carte du prof résumée et profil complet `41aee82`, `c435576` ; version 2.5.0 ; §3.2, §4.4, §5.1, §5.4, §6.2, §6.3, §9.2, §12, §13, §14 Q20 | Claude |
| 2026-12-01 | V2.5 (P2-M20 à P2-M22) **mergée dans `main`** (`b978ae2`, fusion directe à la demande de Romain, sans PR ni essai préalable sur l'aperçu) ; prompt de P2-M23 rangé dans `prompts-et-consignes/20-prompt-m23-profil-eleve.md` | Claude |
| 2026-12-01 | P2-M23 (V2.5) sur `claude/mission-m23-v2-5-uqf2ps` (basée sur `main`) : profil d'élève et copies numérisées, `SCHEMA_VERSION` 13 (migration, import, export, fusion, contexte, consigne, exemple 10), stockage de fichiers privé (script `002`, règles testées sur PGlite avec deux comptes, client à la demande, réduction des photos, nettoyage des fichiers), écrans (onglets Prof / Mon profil, Copies et sujets, pages de copie, plein écran), vérifié dans Chromium contre un faux Supabase intercepté ; version 2.5.1 ; guide `21` ; §3.2, §5.1, §5.2, §5.4, §5.6, §6.2, §6.3, §12, §13 | Claude |
| 2026-12-01 | P2-M23 **mergé dans `main`** (PR n° 16) à la demande de Romain, sans le script `002` ni l'essai sur iPhone (pas d'accès à Supabase ni à l'aperçu Vercel protégé depuis la session) ; message clair quand l'espace des fichiers n'existe pas encore | Claude |
| 2026-12-01 | Planning : semaine de composition affichée 5 semaines avant (`planningDeadlines`, `planningPrograms` dans `revisions.ts`), fond framboise des compositions (échéances et Planning, ton `accent` du `Card`), à la demande de Romain ; aucun changement de données ni de schéma ; tests ajoutés | Claude |
| 2026-12-02 | Script `002` exécuté par Claude dans les projets dev et production (API de gestion de Supabase, clé d'accès de Romain), règles vérifiées sur les vrais Postgres ; cadrage de P2-M24 (§13, §14 Q18) et prompt [`22`](prompts-et-consignes/22-prompt-m24-claude-connecte.md) | Claude |
| 2026-12-02 | P2-M24 **Claude connecté** (V2.6, version 2.6.0) : connecteur MCP `claude-connector` (Edge Function), OAuth 2.1 de Supabase Auth, page de consentement, carte « Claude connecté », script `003` installé et vérifié dans les deux projets, fonction déployée et secrets posés par Claude ; §3.2, §4.2, §4.6, §5.5, §5.6, §6.3, §11, §12, §13, §14 ; consigne du Projet mise à jour, guide [`23`](prompts-et-consignes/23-claude-connecte.md) | Claude |
| 2026-12-02 | P2-M24 : connecteur ajouté dans Claude par Romain, essai réussi (§12) ; P2-M25 cadré (bilan du soir à 19 h en semaine, outil `get_evening_review`, tâche planifiée de Claude à vérifier), prompt [`24`](prompts-et-consignes/24-prompt-m25-taches-du-soir.md) | Claude |
| 2026-12-02 | P2-M25 **bilan du soir** (V2.6, version 2.6.1) : choix de la tâche planifiée de Claude avec les sources (§13) ; outil `get_evening_review` et option `progress` de `write_items` (§5.6), connecteur redéployé en dev et en production ; §6.3, §11, §12 ; consigne du Projet (partie « BILAN DU SOIR », à recoller), texte de la tâche (02, partie 9), guide [`25`](prompts-et-consignes/25-bilan-du-soir.md) | Claude |
| 2026-12-02 | P2-M10 **cycle et suivi** (V2.7, version 2.7.0) sur `claude/fervent-hamilton-g7tili` : cadrage décidé (§13) ; `SCHEMA_VERSION` 14 (`grades`, `sleepLogs`, `screenTimeLogs` vides au départ, `Settings.cycleTracking?`), import et sauvegarde (une entrée par jour), fusion (`repairReferences`, un relevé par jour), libellés de conflit, connecteur qui refuse ces collections ; logique pure `tracking.ts` (moyenne vérifiée à la main : 11,55) ; réglage par compte, entrée de menu et route `/suivi` seulement si activé ; écrans Notes, Sommeil, Écran, Croisements (`AnimatedBars` avec mode `dense`, infobulles bornées à l'écran) ; tests : migration, aller-retour de sauvegarde, pas de doublon, module invisible, deux comptes sur PGlite, connecteur ; captures 390 et 1280 px en clair et en sombre (données fictives) ; §3.2, §5.1, §5.4, §12, §13 ; consigne du Projet (une règle, à recoller), `docs/examples/README.md`, prompt [`26`](prompts-et-consignes/26-prompt-m10-cycle-et-suivi.md), guide [`27`](prompts-et-consignes/27-cycle-et-suivi.md) | Claude |
| 2026-12-02 | P2-M10 **mergé dans `main`** (PR n° 22, `eb8e8ef`) à la demande de Romain ; connecteur `claude-connector` redéployé par Claude depuis `main` dans dev puis production (version 4, schéma 14) : appel sans jeton refusé (401), `get_context` sur le compte de Romain lu sans erreur | Claude |
| 2026-12-02 | P2-M26 **refonte graphique avancée** (V3.0, version 3.0.0) sur `claude/mission-m26-v3-refonte-jdy76v`, PR n° 24 (brouillon) : §9.7 (palettes, styles Verre et Papier, lisibilité du verre, replis), §9.2 (`Appearance`, `SubjectChip`), §10.3, §12, §12.1, §13 (décisions du 2026-12-02), §14 (Q21) ; `main` (V2.7) fusionné dans la branche | Claude |
| 2026-12-02 | P2-M26 retouche V3.0.1 (même branche, PR n° 24) à partir des images réelles envoyées par Romain : palettes Bleu nuit, Crème & sauge, Aurore, Bleu glacier, Néon, Émeraude, Papier clair recalées sur les planches 1 et 2 ; nouvelles palettes `glace` et `glace-nuit` (maquette 3, style Verre) ; §9.7, §12 | Claude |
| 2026-12-02 | P2-M26 retouche V3.0.2 (même PR n° 24) : fonds photo et illustrations 3D générés par ChatGPT intégrés à Glace liquide (Romain lève la règle « pas d'image matricielle » pour ces palettes ; fichiers livrés et précachés, hors ligne intact) ; composants en verre liquide ; Aujourd'hui sur grand écran ; §9.7 | Claude |
| 2026-12-02 | P2-M26 retouche V3.0.3 (PR n° 24) : verre liquide façon iOS 26 pour Glace liquide (fond en mouvement, bords lumineux, ondes au toucher, capsule d'onglets, réfraction sur Chromium) ; §9.7 | Claude |
| 2026-12-06 | P2-M26 retouche V3.0.4 et largeur : fond fixe de Glace liquide, contenu sur presque toute la largeur de l'ordinateur (marges de 1 rem, plus de largeur maximale) ; `main` (P2-M10 mergé) fusionné dans la branche ; **V3.0 mergée dans `main`** (PR n° 24) à la demande de Romain, qui a fait une sauvegarde avant | Claude |
| 2026-12-21 | Cadrage de P2-M27 (V3.1, nettoyage) et P2-M28 (V3.2, révisions) dans le chat avec Romain ; prompts [`30`](prompts-et-consignes/30-prompt-m27-nettoyage-v3-1.md) et [`31`](prompts-et-consignes/31-prompt-m28-revisions-v3-2.md) ; missions lancées par leur numéro (§8.6, `CLAUDE.md`) ; §12, §12.1, §13, §14 (Q22) ; aucun code modifié | Claude |
| 2026-12-28 | P2-M27 (V3.1, version 3.1.0, PR n° 27) : programme automatique des DS, une seule échelle 0 à 4 pour les chapitres, recherche générale, « Importer » dans Paramètres, réglages du planificateur retirés de l'écran (`PlannerSettingsForm.tsx` et `plannerPreferences.ts` supprimés, données gardées) ; aucun changement de schéma ; §3.2, §3.3, §4.2, §5.1, §6.3, §6.6, §9.6, §11, §12, §13 ; guide [`32`](prompts-et-consignes/32-v3-1-nettoyage.md) | Claude |
| 2026-12-29 | P2-M27 : retouche demandée par Romain (sur ordinateur, la recherche est une petite loupe en bas de la barre latérale, qui se déroule au survol) ; PR n° 27 mergée par Romain, V3.1 en production ; connecteur redéployé dans les deux projets (version 5) ; §3.3, §9.6, §12 | Claude |
