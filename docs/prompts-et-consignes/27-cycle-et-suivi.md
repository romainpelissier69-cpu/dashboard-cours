# Cycle et suivi : notes, sommeil, temps d'écran (V2.7, P2-M10)

Un onglet **privé** de l'app : tes notes et moyennes estimées, ton sommeil, ton temps d'écran, et ce qu'ils donnent côte à côte.
Il est **désactivé par défaut** et n'apparaît nulle part tant que tu ne l'as pas activé.

## 1. Après le merge (une seule fois)

1. **Claude redéploie le connecteur** (dev puis production) juste après le merge : les données passent au format 14 et le
   connecteur resté au format 13 refuserait de lire ton compte (bilan du soir compris). Demande-le dans la session :
   « redéploie le connecteur ».
2. **Recolle la consigne du Projet** « Cours - App » ([`01-consigne-projet-claude.md`](01-consigne-projet-claude.md)) : une ligne
   ajoutée dit à Claude de ne jamais produire ces données.
3. Sur ton iPhone ou ton PC : **Paramètres → Cycle et suivi** (en bas de la page) → coche **« Afficher l'onglet »**.
   Le réglage suit ton compte en ligne : il arrive tout seul sur tes autres appareils. Le compte d'un ami garde le sien (désactivé).

L'onglet apparaît dans la barre latérale (PC) ou sous **Plus** (iPhone), jamais dans la barre du bas.

## 2. Le cacher avant de montrer l'app

Paramètres → Cycle et suivi → décoche. L'onglet disparaît du menu et son adresse ramène à l'accueil. **Tes données sont gardées.**
Masquer n'est pas protéger : ce qui protège vraiment, c'est ton compte (un autre compte ne lit ni n'écrit rien de tes données, c'est testé).

## 3. Notes

- **Ajouter une note** : matière, note (virgule acceptée : 14,5), barème (sur 20, 10, 40…), coefficient, date, titre et échéance passée facultatifs.
- Les notes de tes **copies** (Matières → Copies et sujets, type « copie ») comptent toutes seules : ne les ressaisis pas.
  Si tu choisis une échéance qui a déjà sa copie notée, l'app te le dit et refuse le doublon.
- **Moyenne de matière** = Σ(note sur 20 × coef) / Σ coef ; **moyenne générale** pondérée par le coefficient de chaque matière.
  C'est une **estimation** : le lycée peut compter autrement. Une matière sans note affiche « — ».

## 4. Sommeil

- Chaque matin : **Saisir la nuit dernière** (coucher, lever, qualité de 1 à 5 facultative). La nuit porte la date du **réveil**.
- Une nuit déjà saisie se **corrige** (jamais deux nuits le même jour). Une nuit qui passe minuit est comptée juste.
- 7 ou 30 jours : durée moyenne, régularité (« ± 25 min » = écart habituel de tes heures), graphique des heures de coucher et de lever.

## 5. Temps d'écran

- Le matin, pour **la veille** : iPhone → **Réglages › Temps d'écran**, touche le graphique (ou « Afficher toute l'activité »),
  onglet **Jour**, recule d'un jour. Recopie le total (heures et minutes) et, si tu veux, l'appli la plus utilisée.
  (Les libellés exacts d'iOS peuvent varier selon la version.)
- L'app ne peut pas lire ce chiffre toute seule : c'est une limite des apps web sur iPhone.

## 6. Croisements

Sommeil et temps révisé, sommeil et notes, temps d'écran et sommeil, temps d'écran et temps révisé, temps d'écran et notes.
Chaque comparaison partage tes jours en deux moitiés autour de ta valeur médiane. Elle n'apparaît qu'avec **7 jours (ou notes)
au moins où les deux valeurs sont saisies, dont 3 de chaque côté** : avant, « pas assez de données ». Ce sont des observations, pas des causes.

## 7. Ce qu'il faut vérifier sur ton iPhone

- Activer le module, le retrouver sous **Plus**, le désactiver : plus rien nulle part.
- Saisir une note avec une virgule, une nuit qui passe minuit, le temps d'écran d'hier ; corriger chacun sans créer de doublon.
- Les graphiques en clair et en sombre, à une main.
- Sur un deuxième appareil relié à ton compte : le module et les données arrivent.
