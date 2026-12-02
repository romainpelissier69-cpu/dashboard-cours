# Archive : prompt de la mission P2-M10 (cycle et suivi, V2.7)

> Prompt collé tel quel dans la session Claude Code du 2026-12-02. Réalisation : conception §12 (P2-M10), §13 et §16 ;
> guide d'utilisation : [`27-cycle-et-suivi.md`](27-cycle-et-suivi.md).

```
Mission M10 V2.7

Premier geste : applique ce titre à la session si tu en as le moyen ; sinon écris en une ligne « Titre à appliquer : /rename Mission M10 V2.7 » et continue sans attendre.

# RÉGLAGE
Modèle recommandé : Sonnet 5.5, effort élevé (jamais au-dessus d'élevé). À lancer sur le PC de Romain pour pouvoir vérifier l'interface.

# À LIRE D'ABORD
1. CLAUDE.md
2. docs/conception-resume.md
3. docs/conception.md : §12 (ligne P2-M10 et statut de toutes les missions), §12.1 (modèle et effort), §13 (décisions sur « Cycle et suivi »), §5.5 (migrations), §14 (questions ouvertes), §16 (journal)
4. Le code réel : src/store/ (données, migrations, store, opérations), src/lib/backup.ts, src/lib/schemas.ts, src/test/frozenBackup.test.ts et sa fixture, le composant AnimatedBars, les écrans de graphiques existants, les Réglages, la navigation.

# VÉRIFICATIONS AVANT DE COMMENCER (le dépôt a pu bouger depuis la rédaction de ce prompt)
- Confirme dans §12 que P2-M10 n'est pas déjà faite et quelle est sa version actuelle (elle était en V2.7 au 2026-11-29 ; la numérotation a pu changer : le 2 déc. 2026, V3.0 = refonte graphique). Si la version ou le titre diffère, dis-le en une ligne et utilise le bon titre « Mission M10 V<version> ».
- Repère ce qui existe déjà et que tu dois réutiliser sans le dupliquer : comptes et stockage en ligne (P2-M14/M15), chronomètre et `studySessions` (P2-M18), type d'échéance « évaluation » (P2-M20), copies avec `grade` et `coef` (P2-M23), réglages par compte, connecteur « Dashboard Cours » (P2-M24). Décris en 5 lignes max ce que tu as trouvé avant de coder.

# OBJECTIF (mots de Romain)
Un onglet DISCRET « Cycle et suivi » avec trois modules : notes et moyennes, sommeil, temps d'écran. Romain veut le cacher si l'app est montrée à d'autres, surtout à son lycée. Il le veut seulement sur son propre compte.

## Module 1 : Notes
- Saisie d'une note sur N (N saisi librement : 20, 10, 40…) avec son coefficient, la matière, la date, un titre facultatif et, si possible, un lien vers une échéance passée (DS, composition, évaluation) ou une copie existante.
- Moyenne de matière = Σ(note ramenée sur 20 × coefficient de la note) / Σ des coefficients des notes.
- Moyenne générale = moyenne pondérée des moyennes de matière par `Subject.coef`.
- Toujours affichée comme « estimation » (le calcul du lycée peut différer). Matière sans note : afficher « — », jamais 0.
- Saisie avec virgule française acceptée (14,5), validation (N > 0, 0 ≤ note ≤ N, coefficient > 0).
- Graphiques avec AnimatedBars (par matière, évolution dans le temps).
- Question à trancher dans ton plan : si des notes existent déjà dans les copies (`grade`, `coef`), réutilise-les (une seule source de vérité) plutôt que de les ressaisir. Propose une option et recommande-la.

## Module 2 : Sommeil
- Saisie à la main : heure de coucher, heure de lever, qualité (échelle simple, par ex. 1 à 5, à toi de proposer). Une seule entrée par nuit, corrigeable sans doublon. Gère la nuit qui passe minuit.
- Durée calculée. Graphique de la durée et de la régularité (7 et 30 jours).
- Croisement avec le temps révisé (chronomètre) et avec les notes : affichage simple et honnête (pas de causalité affirmée, message « pas assez de données » sous un seuil que tu justifies).

## Module 3 : Temps d'écran
- Saisie à la main, une fois par jour : total en minutes (lu dans Réglages > Temps d'écran de l'iPhone), application la plus utilisée facultative. Une seule entrée par jour, corrigeable sans doublon.
- La lecture automatique est IMPOSSIBLE depuis une PWA (décision du 2026-11-29) : ne tente rien dans ce sens. Prévois un rappel d'aide à la saisie clair (où lire le chiffre sur l'iPhone).
- Graphique et croisement avec le sommeil, le temps révisé et les notes.

## Confidentialité (point central)
- Module désactivé PAR DÉFAUT, activé par un réglage de compte (Romain l'active sur le sien). Désactivé, il ne doit apparaître nulle part : menu, navigation mobile, recherche, accueil, raccourcis, URL listées.
- ATTENTION : masquer n'est pas protéger. La vraie confidentialité vient des comptes : ces données sont stockées par utilisateur, avec les règles d'accès déjà en place. Vérifie qu'un autre compte ne peut ni lire ni écrire ces collections et ajoute un test automatisé si le cadre de test existant le permet.
- Aucune donnée réelle dans le dépôt, les tests ni les captures : uniquement des données fictives.

# PÉRIMÈTRE
Dans la mission : les trois modules, leur stockage, leur migration, leur activation par compte, leurs graphiques, les tests.
Hors périmètre (ne PAS faire) : accès de Claude à ces données par le connecteur (laisse le connecteur et le format d'import inchangés, mais vérifie que rien ne fuite par l'export de contexte), synchronisation avancée, refonte graphique, nouvelles fonctions non demandées. Si une idée utile sort du périmètre, note-la dans ton compte rendu au lieu de la coder.

# RÈGLES SUR LES DONNÉES (non négociables)
- Ne JAMAIS changer `STORAGE_KEY`. Aucune donnée existante supprimée ni modifiée.
- Nouvelles collections (notes, sommeil, temps d'écran) : démarrent vides, nouvelle `SCHEMA_VERSION`, étape dans `migrate`, test de migration. `frozenBackup.test.ts` doit rester vert sans toucher à sa fixture.
- Les nouvelles collections doivent être incluses dans l'export de sauvegarde et la restauration (aller-retour testé), et dans le stockage en ligne si celui-ci est en place.
- Si tu changes le format d'import, mets à jour docs/prompts-et-consignes/01-consigne-projet-claude.md et signale à Romain qu'il doit recopier la consigne dans le Projet « Cours - App » (tu ne peux pas la modifier). Sinon, écris explicitement « format d'import inchangé ».
- Tout nouvel écran est dessiné MOBILE D'ABORD (390 px), puis 1280 px, dans les thèmes clair et sombre.

# PLAN PAR ÉTAPES (un commit par étape)
1. Cadrage court : ce que tu as trouvé, tes choix sur les points ouverts (notes déjà dans les copies ? échelle de qualité du sommeil ? seuil « pas assez de données »), une question courte à la fois SEULEMENT si tu es vraiment bloqué. Sinon, décide, justifie en une ligne et avance.
2. Modèle de données, `SCHEMA_VERSION`, migration, schémas, sauvegarde/restauration + tests.
3. Logique pure (moyennes, durées de sommeil, regroupements, croisements) avec ses tests AVANT l'interface. Test clé : une moyenne calculée à la main sur un jeu d'exemple égale celle de l'app.
4. Réglage d'activation par compte et onglet discret (invisible si désactivé) + test.
5. Module Notes (interface, graphiques).
6. Module Sommeil.
7. Module Temps d'écran.
8. Croisements, états vides, messages « pas assez de données », accessibilité (contrastes, tailles tactiles, libellés).
9. Documentation et compte rendu.

# CRITÈRES D'ACCEPTATION
1. Une moyenne calculée à la main correspond à celle de l'app (test).
2. Une entrée de sommeil ou de temps d'écran d'un même jour se corrige sans doublon (test).
3. Les nouvelles collections démarrent vides ; migration testée ; `frozenBackup.test.ts` vert ; sauvegarde puis restauration sans perte (test).
4. Module désactivé : aucune trace dans l'interface. Un autre compte ne voit rien (test d'accès si faisable ; sinon dis précisément ce qui n'a pas pu être testé).
5. `npm run lint`, `npm run test` et `npm run build` passent.
6. Captures d'écran à 390 px et 1280 px, thèmes clair et sombre, avec données fictives, de chaque module.

# GIT
Une branche dédiée, un commit par étape, une pull request vers main. Ne PAS merger : Romain dira « merge ».

# DOCUMENTATION À METTRE À JOUR
- docs/conception.md : statut de P2-M10 en §12, décisions en §13, journal en §16.
- docs/conception-resume.md.
- Range ce prompt dans docs/prompts-et-consignes/ (numéro suivant) et ajoute-le à l'index du README de ce dossier.

# COMPTE RENDU FINAL
En français, court : ce qui a été fait, une ligne par vérification (réussie, échouée, ou « non vérifiable sans Romain » avec la raison), les décisions que tu as prises seul, les idées hors périmètre notées, et ce que Romain doit faire de son côté (merger la PR, éventuellement la consigne du Projet, activer le module dans ses Réglages).
```
