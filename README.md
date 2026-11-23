# Dashboard Cours

Application web installable (PWA) pour organiser ses cours de Terminale : matières, fiches de révision,
échéances, emploi du temps et planning de révision calculé automatiquement.
Tout reste dans le navigateur : pas de compte, pas de serveur.

En ligne : https://dashboard-cours.vercel.app (Chrome ou Edge → icône « Installer » dans la barre d'adresse).

## Les écrans

| Écran | À quoi il sert |
|---|---|
| **Aujourd'hui** | Révisions du jour à cocher, devoirs, prochaines échéances avec leur compte à rebours, alertes |
| **Agenda** | Vues jour, semaine, mois et liste : cours, sport, trajets, événements, devoirs, échéances et séances ; bilan du soir |
| **Planning** | Génère les séances de révision (passes à J-7, J-3 et J-1) sur ton temps libre ; signale le temps qui manque |
| **Échéances** | DS, compositions, oraux : date, importance, fiches concernées |
| **Matières** | Matières et coefficients ; pour chacune, ses fiches (Markdown) et le profil du prof |
| **Importer** | Colle un bloc préparé par le chat Claude ou charge une sauvegarde, avec un aperçu avant d'appliquer |
| **Paramètres** | Sauvegarde, stockage (espace utilisé, copie de sécurité), calendrier scolaire et réglages du planning |

## Au quotidien

1. Le soir, dans le chat Claude, colle le **Contexte pour Claude** (écran Importer → « Copier le contexte »)
   et demande tes fiches ou tes échéances. La consigne à donner au chat et les prompts à copier sont dans
   [`docs/prompts-et-consignes`](docs/prompts-et-consignes/README.md).
2. Colle la réponse dans **Importer**, vérifie l'aperçu, puis « Appliquer l'import ».
3. Clique sur « Régénérer le planning » : tes révisions sont placées sur ton temps libre.
4. Coche les séances faites dans **Aujourd'hui**. Quand tu maîtrises une fiche, passe-la en « Maîtrisée » :
   ses prochaines séances seront plus courtes.

**Sauvegarde** : Paramètres → « Exporter (JSON) ». Un rappel s'affiche si la dernière sauvegarde a plus de 7 jours.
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
Mise en production : branche de travail, pull request avec aperçu Vercel, sauvegarde depuis le site, puis merge sur `main`
([conception §8.4](docs/conception.md)). Chaque aperçu Vercel et chaque `localhost` a son propre stockage, vide.

## Documentation

- [`docs/conception-resume.md`](docs/conception-resume.md) : le résumé à lire au début de chaque session de travail.
- [`docs/conception.md`](docs/conception.md) : le dossier de conception complet (état du projet, architecture, règles, phase 2, feuille de route).
- [`docs/SPEC.md`](docs/SPEC.md) : la spécification historique de la v1.
- [`docs/prompts-et-consignes`](docs/prompts-et-consignes/README.md) : le guide d'utilisation (consigne du Projet Claude, prompts du soir, transfert PC ↔ téléphone, premier remplissage).
- [`docs/examples/README.md`](docs/examples/README.md) : le format d'import et ses exemples.
- [`docs/journal-finitions-v1.md`](docs/journal-finitions-v1.md) : le détail des finitions de la V1.
- [`CLAUDE.md`](CLAUDE.md) : les consignes de travail pour Claude Code.
