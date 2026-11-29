# Prompts et consignes

Tout ce qu'il faut pour utiliser le Dashboard Cours au quotidien avec le chat Claude, à copier-coller.
Site : https://dashboard-cours.vercel.app

| Fichier | Quand l'utiliser |
|---|---|
| [`01-consigne-projet-claude.md`](01-consigne-projet-claude.md) | **Une seule fois** : la consigne à mettre dans les instructions de ton Projet Claude |
| [`02-prompts-du-soir.md`](02-prompts-du-soir.md) | **Tous les soirs** : les prompts pour créer des fiches, ajouter un DS, corriger une erreur… |
| [`03-transferer-ses-donnees.md`](03-transferer-ses-donnees.md) | Passer tes données du PC au téléphone (ou l'inverse) et faire une sauvegarde |
| [`04-coder-depuis-le-telephone.md`](04-coder-depuis-le-telephone.md) | Continuer le code du dashboard depuis le téléphone, PC éteint (sessions cloud) |
| [`05-premier-remplissage.md`](05-premier-remplissage.md) | **Une seule fois** : l'ordre pour remplir tes vraies données, et le prompt pour ton emploi du temps |
| [`06-prompt-v2-refonte.md`](06-prompt-v2-refonte.md) | **Une seule fois** : le prompt à coller dans Claude Code pour lancer la refonte V2 |
| [`07-prompt-m14-stockage.md`](07-prompt-m14-stockage.md) | Archive : le prompt de la mission P2-M14 (stockage en ligne et comptes, V2.2) |
| [`08-stockage-en-ligne.md`](08-stockage-en-ligne.md) | **Une seule fois** : créer le service en ligne (Supabase), le brancher au site, envoyer tes données sur ton compte, ajouter un ami |

Astuce : ce dossier est aussi sur GitHub. Sur ton téléphone, ouvre le fichier sur GitHub et copie le prompt directement.

## La routine du soir en 6 étapes

1. **App → Importer → Copier le contexte.** Ce texte donne à Claude les identifiants de tes matières, fiches et DS.
2. **Chat Claude** (dans ton Projet) : colle le contexte, puis un prompt de [`02-prompts-du-soir.md`](02-prompts-du-soir.md),
   puis tes notes ou les photos du cours.
3. Claude répond avec **un bloc ```json**. Copie toute sa réponse (le bloc est repéré tout seul).
4. **App → Importer** : colle la réponse dans la zone de texte et lis l'**aperçu** (ajouts, mises à jour, erreurs).
5. Clique sur **Appliquer l'import**, puis sur **Régénérer le planning**.
6. **App → Agenda → vue Jour → Bilan du soir** : écris ta journée et tes devoirs (pas besoin de Claude pour les devoirs,
   l'app les comprend toute seule : « Maths : exercices 12 p. 84 pour jeudi »).

Si l'import est refusé : bouton **Copier les erreurs pour Claude**, puis le prompt « Corriger une erreur d'import ».

## À retenir

- Les données restent **dans le navigateur de chaque appareil**. Le PC et le téléphone ne se synchronisent pas tout seuls :
  voir [`03-transferer-ses-donnees.md`](03-transferer-ses-donnees.md), ou, depuis la V2.2, ton **compte en ligne**
  (Paramètres → Compte en ligne : « Envoyer » puis « Récupérer » sur l'autre appareil, voir [`08-stockage-en-ligne.md`](08-stockage-en-ligne.md)).
- L'import **ne supprime jamais rien**. Réimporter le même bloc ne change rien.
- Fais une sauvegarde (**Paramètres → Exporter (JSON)**) au moins une fois par semaine.
