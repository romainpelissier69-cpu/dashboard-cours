# Résumé de conception — à lire au début de chaque session

> Résumé de [conception.md](conception.md), qui fait foi en cas de doute. Il est mis à jour à la fin de chaque jalon.
> Dernière mise à jour : 2026-11-18 (fin de la phase 1, commit `eda99c8`).

## État actuel
1. **Phase 1 (v1) terminée** : jalons M0 à M8, en ligne sur https://dashboard-cours.vercel.app (Vercel déploie `main`).
2. **Stack** : PWA locale React 18 + TypeScript strict + Vite 7 + Tailwind 3 + Zustand `persist` + zod 4 + date-fns + framer-motion. Pas de serveur ; les données restent dans le navigateur.
3. **Écrans** : Aujourd'hui, Semaine, Planning, Échéances, Matières (et fiches), Importer, Paramètres.
4. **Qualité** : 177 tests Vitest (20 fichiers), lint et build verts. Bundle JS de 560 kB (avertissement Vite).
5. **Prochaine étape** : phase 2, jalon **P2-M1** (grille interactive), voir conception §12.

## Les 10 règles d'or
1. **Langues** : réponses et interface en français ; code, fichiers et commits en anglais.
2. **Messages dictés à la voix** : interpréter les erreurs de transcription (« MC » = « M6 ») ; une seule question courte en cas de vraie ambiguïté.
3. **Logique pure** : la logique métier vit dans des fonctions pures testées (`src/lib`, `src/features/<domaine>/<domaine>.ts`), jamais dans les composants.
4. **Types et données** : les types viennent des schémas zod (`src/lib/schemas.ts`) ; toute modification passe par une opération pure (`src/store/operations.ts`).
5. **Dates et heures** : `YYYY-MM-DD` et `HH:mm` ; jamais de `Date` sérialisée.
6. **Design** : uniquement via les tokens (`src/ui/tokens.ts`) et les composants de `src/ui` ; contrastes testés (`tokens.test.ts`) ; Markdown sans HTML.
7. **Évolution des données** : changer la forme persistée impose une migration (`SCHEMA_VERSION`) ; changer le format d'import impose de mettre à jour le schéma d'import, `docs/examples` et la consigne du Projet Claude (conception §5.5).
8. **Dépendances** : aucune nouvelle dépendance sans l'accord de Romain.
9. **Terminé** = lint + test + build verts, vérification dans le navigateur **en local seulement** (jamais de données de test en production), doc mise à jour, un commit par jalon, `git push` seulement sur demande.
10. **Données personnelles** : jamais dans le dépôt. Elles vivent dans un fichier d'import hors dépôt (`Documents\dashboard-cours-donnees`).

**Déroulé d'un jalon** : plan court et attente du « ok », ou, en mode autonomie, plan en une ligne puis on avance (notification seulement si blocage). Plusieurs jalons possibles par session.

## Carte du code
```
src/app/          App (MotionConfig + HashRouter), AppRoutes, Layout (barre latérale), navigation.ts, pages/HomePage
src/features/     deadlines · fiches · importer (importFormat, chatContext) · planner (planner.ts)
                  · schedule (grille Semaine) · settings · subjects   → logique pure <domaine>.ts + écrans
src/lib/          schemas (zod), dates, time, markdown, backup, ids, text, color, download, clipboard
src/store/        data (AppData, PlanMeta), operations (pures), migrations (clé dashboard-cours:v1, v1), useAppStore
src/ui/           tokens, styles, Button, Card (tone, flush), Badge, Field, EmptyState, PageHeader, Markdown
src/test/         setup (correctif localStorage), fixtures, resetStore
docs/             conception.md (maître), conception-resume.md, SPEC.md (historique v1), examples/
scripts/          generate-icons.mjs (icônes PWA)
```

## Feuille de route (extrait de conception §12)

| Jalon | Sujet | Statut |
|---|---|---|
| P2-M1 | Grille interactive : édition sur place, menu contextuel (clic droit, « … », clavier, appui long), création au clic, annulation | **à faire (prochain)** |
| P2-M2 | Glisser-déposer, « cette fois seulement / toutes les semaines », séances épinglées, migration v2 | à faire |
| P2-M3 | Vacances scolaires, semaines paires / impaires | à faire |
| P2-M4 | Agenda : événements, vues mois et liste | à faire |

Ensuite : P2-M5 (agenda : semaine, jour, devoirs), P2-M6 (préférences du planificateur), P2-M7 à P2-M9 (refonte premium), P2-M10+ (idées validées). Parcoursup passe avant la refonte s'il est validé.

## Décisions récentes (2026-11-19, conception §13 et §14)
- L'**Agenda** (vues jour, semaine, mois, liste) remplace Semaine ; il contient un **bilan du soir** (journal du jour + devoirs analysés localement, ajoutés au calendrier).
- Composants faits maison ; vacances saisies à la main ; parité par une semaine de référence ; un événement avec horaire bloque la révision par défaut.
- Idées retenues après l'Agenda : notes et moyennes avec graphiques, formules (KaTeX), mode séance, Parcoursup.

## Questions encore ouvertes
1. **Q3** : export .ics vers le calendrier du téléphone ?
2. **Q4** : dépendance KaTeX pour les formules (à confirmer au jalon P2-M11).
3. **Q6** : synchronisation PC ↔ téléphone.

## Où lire quoi dans conception.md

| Sujet | Sections |
|---|---|
| Vision, principes, utilisateur | §1, §2 |
| Ce qui existe, écran par écran | §3 |
| Architecture, routes, PWA, tests | §4 |
| Modèle de données, persistance, migrations | §5 |
| Modifier le planificateur | §6.1, §11, §12 |
| Import / export, contrat avec le chat Claude | §6.2, §6.3, `docs/examples/README.md` |
| Markdown des fiches | §6.4, §14 Q4 |
| Règles de code, définition de « terminé », pièges | §7 |
| Façon de travailler ensemble, modèle de prompt | §8 |
| Couleurs, composants, accessibilité, refonte | §9, §10.3 |
| Planning interactif | §10.1, §12 (P2-M1, P2-M2) |
| Agenda | §10.2, §14 Q1 à Q3 |
| Vacances, semaines paires, préférences | §10.4, §12 (P2-M3, P2-M6) |
| Idées à valider | §10.5, §14 Q9 |
| Limites connues, écarts avec la SPEC | §11 |
| Décisions déjà prises | §13 |

## Pièges rapides
- **Node introuvable** (Windows) : `$env:Path = "C:\Program Files\nodejs;" + $env:Path` (PowerShell).
- **Tests** : l'avertissement `ExperimentalWarning: localStorage` est normal (corrigé dans `src/test/setup.ts`).
- **Après un déploiement** : recharger la page (service worker). Vérifier la production en lecture seule.
- **Fin de jalon** : mettre à jour conception §12 (statut), §16 (journal) et ce résumé.
