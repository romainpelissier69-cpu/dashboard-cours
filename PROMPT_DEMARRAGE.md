# Démarrage avec Claude Code (à faire une seule fois)

## A. Préparer l'ordinateur (Windows)
1. Installe **Node.js (version LTS)** et **Git** si ce n'est pas déjà fait.
2. Installe **Claude Code** en suivant la documentation officielle (docs.claude.com) et connecte-toi avec ton compte Claude.
3. Crée un dépôt GitHub **privé** nommé `dashboard-cours`.
4. Crée un dossier `dashboard-cours` sur ton PC, ouvre un terminal dedans, puis `git init` et lie-le au dépôt GitHub (GitHub te montre les commandes à copier).
5. Mets dans ce dossier : `CLAUDE.md` à la racine, et `docs/SPEC.md` (crée le dossier `docs`).
6. Lance `claude` dans le dossier.

## B. Premier prompt (jalon M0) — à coller tel quel

```
Lis CLAUDE.md puis docs/SPEC.md sections §1, §2, §3 et §9 (jalon M0 uniquement).
Exécute UNIQUEMENT le jalon M0.
Avant de coder, donne-moi un plan en 8 lignes maximum et attends mon « ok ».
Ensuite : crée le projet, fais passer lint/test/build, fais un commit, et dis-moi précisément
les réglages à saisir sur l'hébergeur (commande de build, dossier de sortie) pour publier le site
depuis mon dépôt GitHub privé. Ne passe pas aux jalons suivants.
```

Après le « ok » et la fin de M0 : pousse le code (`git push`), connecte le dépôt à l'hébergeur (Vercel ou Cloudflare Pages) avec les réglages indiqués, puis vérifie les critères de M0 (installation, rechargement d'une sous-page, hors-ligne, pas d'icône parasite en bas à droite). **Ne démarre M1 que quand M0 est en ligne et validé.**

## C. Prompts suivants (un par jalon, modèle)

```
/clear
Lis docs/SPEC.md sections §4 et M1 (§9). Exécute UNIQUEMENT le jalon M1.
Plan court d'abord, puis code, tests, lint, build, commit.
```

Remplace M1 et les sections par celles du jalon :
- M1 → §4, §7 (export), §9
- M2 → §4, §5 (écrans 5 et 6), §9
- M3 → §4, §5 (écran 3), §9
- M4 → §4, §5 (écran 2), §9
- M5 → §4, §6, §9 (plan d'abord, puis code)
- M6 → §5 (écran 1), §9
- M7 → §7, §9 (plan d'abord, puis code)
- M8 → §5, §8, §9

## D. Pour économiser tes limites
- Une session par jalon ; `/clear` entre deux jalons.
- Ne colle jamais le SPEC entier dans la conversation : il est dans le dépôt, Claude Code le lit à la demande.
- Si une session part dans une mauvaise direction, arrête-la et reprends après `/clear` avec un prompt plus précis plutôt que de corriger pendant 10 messages.
- Les tâches de rédaction (fiches, profils de profs, import du soir) se font dans un chat Claude normal avec un Projet, pas dans Claude Code.

## E. Plus tard (partie 2)
Esthétique (référence : le dashboard de la vidéo), graphiques, puis modules de vie perso, synchronisation, Notion, calendrier, temps d'écran.
