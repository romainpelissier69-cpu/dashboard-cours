# Coder le dashboard depuis le téléphone (PC éteint)

Quand le PC est allumé, tu pilotes Claude Code sur le PC à distance (Remote Control).
Quand il est **éteint**, tu lances une **session cloud** : Claude travaille sur une machine d'Anthropic,
à partir du code qui est sur GitHub. Il n'a besoin ni du PC ni de toi pendant qu'il code.

```text
Téléphone (app Claude) ──► session cloud ──► branche + pull request sur GitHub
                                                   │
                       toi, dans l'app GitHub : tu relis et tu merges
                                                   │
                                   Vercel met le site à jour (≈ 1 min)
```

## À préparer une fois (PC allumé, 5 minutes)

1. **App Claude** sur le téléphone, connectée au même compte que sur le PC. Ouvre l'onglet **Code**
   (ou va sur https://claude.ai/code dans le navigateur du téléphone).
2. Vérifie que le dépôt **dashboard-cours** apparaît quand tu crées une session.
   S'il n'y est pas : connecte GitHub dans claude.ai/code et autorise l'app Claude sur ce dépôt.
3. Installe l'**app GitHub** sur le téléphone et connecte-toi : c'est là que tu merges.
4. **Fais un essai** avant de partir : le prompt « Petit essai » plus bas. Si une PR apparaît sur GitHub, tout marche.

## Lancer une session

1. App Claude → **Code** → nouvelle session.
2. Dépôt : **dashboard-cours** · environnement : **Default** · branche de départ : **main**.
3. Colle un des prompts ci-dessous, puis envoie. Tu peux fermer l'app : tu recevras une notification à la fin.

Le fichier `CLAUDE.md` du dépôt explique déjà à Claude les règles du projet et comment travailler en cloud
(installer les dépendances, une branche par session, une PR vers `main`, ne jamais merger lui-même).

## Prompts à copier

### Petit essai

```text
Session cloud de test. Lis docs/conception-resume.md, lance npm ci, puis npm run lint, npm run test et npm run build.
Dis-moi en 3 lignes l'état du projet et le prochain jalon de la feuille de route. Ne modifie aucun fichier.
```

### Démarrer le prochain jalon

```text
Lis docs/conception-resume.md puis les sections utiles de docs/conception.md.
Fais le prochain jalon de la feuille de route (conception §12). Propose-moi d'abord un plan court et attends mon accord.
```

### Enchaîner des jalons en autonomie

```text
Lis docs/conception-resume.md puis les sections utiles de docs/conception.md.
Enchaîne en autonomie les jalons [P2-M6, P2-M7…] dans l'ordre de la feuille de route, un commit par jalon,
en suivant tes recommandations si tu hésites. Pousse la branche et ouvre une pull request vers main à la fin.
Arrête-toi après [DERNIER JALON]. Résume-moi ce que je dois vérifier sur mon téléphone.
```

### Corriger un problème vu dans l'app

```text
Dans le Dashboard Cours, [ÉCRAN] : [CE QUE TU AS FAIT] → [CE QUI SE PASSE] alors que [CE QUI DEVRAIT SE PASSER].
Trouve la cause, corrige-la avec un test qui la reproduit, puis ouvre une pull request vers main.
```

### Petite modification

```text
Dans le Dashboard Cours, [TA DEMANDE : texte à changer, couleur, réglage…].
Fais la modification, vérifie lint, tests et build, puis ouvre une pull request vers main.
```

## Mettre en ligne ce que Claude a fait

1. À la fin, Claude donne le lien de la **pull request** (PR).
2. Dans l'app **GitHub**, ouvre la PR et lis son résumé. Si Vercel y a mis un lien **Preview**, tu peux essayer
   cette version avant : c'est un autre site, donc tes données n'y sont pas (c'est normal, n'y saisis rien d'important).
3. Si ça te va : **Merge pull request** → **Confirm merge**.
4. Vercel met https://dashboard-cours.vercel.app à jour en une minute environ.
   Ferme puis rouvre l'appli sur le téléphone pour avoir la nouvelle version (parfois deux fois).

Pas satisfait ? Réponds dans la même session Claude (« change ceci… ») : il met la même PR à jour.
Tu ne merges qu'une fois content.

## Bon à savoir

- Une session à la fois sur le même sujet : deux sessions qui modifient les mêmes fichiers se gênent.
  Merge la première PR avant d'en lancer une autre.
- Claude en cloud **ne voit pas tes données** (elles sont dans ton téléphone) et ne peut pas tester dans un navigateur :
  c'est toi qui vérifies sur le téléphone après le merge.
- Il n'a pas accès à ton fichier d'emploi du temps personnel, qui reste sur le PC, hors du dépôt.
- Les sessions cloud utilisent ton forfait Claude, comme les sessions sur le PC.
- De retour sur le PC : demande simplement à Claude de récupérer `main` (`git pull`) avant de continuer.
