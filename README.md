# Dashboard Cours

Application web installable (PWA) pour organiser ses cours de Terminale : matières, fiches de révision,
échéances, emploi du temps et planning de révision calculé automatiquement.
Tout reste dans le navigateur : pas de compte, pas de serveur.

En ligne : https://dashboard-cours.vercel.app (Chrome ou Edge → icône « Installer » dans la barre d'adresse).

## Les écrans

| Écran | À quoi il sert |
|---|---|
| **Aujourd'hui** | Révisions du jour à cocher, prochaines échéances avec leur compte à rebours, alertes |
| **Semaine** | Grille du lundi au dimanche ; créneaux fixes (cours, sport, trajets) et indisponibilités ponctuelles |
| **Planning** | Génère les séances de révision (passes à J-7, J-3 et J-1) sur ton temps libre ; signale le temps qui manque |
| **Échéances** | DS, compositions, oraux : date, importance, fiches concernées |
| **Matières** | Matières et coefficients ; pour chacune, ses fiches (Markdown) et le profil du prof |
| **Importer** | Colle un bloc préparé par le chat Claude ou charge une sauvegarde, avec un aperçu avant d'appliquer |
| **Paramètres** | Export de sauvegarde et réglages du planning (horaires, temps maximum par jour, durée des séances) |

## Au quotidien

1. Le soir, dans le chat Claude, colle le **Contexte pour Claude** (écran Importer → « Copier le contexte »)
   et demande tes fiches ou tes échéances. La consigne à donner au chat est dans
   [`docs/examples/README.md`](docs/examples/README.md).
2. Colle la réponse dans **Importer**, vérifie l'aperçu, puis « Appliquer l'import ».
3. Clique sur « Régénérer le planning » : tes révisions sont placées sur ton temps libre.
4. Coche les séances faites dans **Aujourd'hui**. Quand tu maîtrises une fiche, passe-la en « Maîtrisée » :
   ses prochaines séances seront plus courtes.

**Sauvegarde** : Paramètres → « Exporter (JSON) ». Un rappel s'affiche si la dernière sauvegarde a plus de 14 jours.
Pour restaurer (nouvel ordinateur, cache vidé) : écran Importer → « Charger un fichier ».

## Pour développer

Prérequis : Node.js 20 ou plus.

```bash
npm install
npm run dev      # serveur de développement
npm run test     # tests (Vitest)
npm run lint     # ESLint
npm run build    # version de production dans dist/
npm run preview  # sert dist/ en local
npm run icons    # régénère les icônes PWA
```

Hébergement : Vercel, branché sur la branche `main` (commande `npm run build`, dossier `dist`).

## Documentation

- [`docs/conception-resume.md`](docs/conception-resume.md) : le résumé à lire au début de chaque session de travail.
- [`docs/conception.md`](docs/conception.md) : le dossier de conception complet (état du projet, architecture, règles, phase 2, feuille de route).
- [`docs/SPEC.md`](docs/SPEC.md) : la spécification historique de la v1.
- [`docs/examples/README.md`](docs/examples/README.md) : le format d'import et la consigne pour le Projet Claude.
- [`CLAUDE.md`](CLAUDE.md) : les consignes de travail pour Claude Code.
