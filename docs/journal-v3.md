# Journal de la V3 — refonte graphique avancée (P2-M26)

> Référence : conception §9.7. Mission : prompt [`28`](prompts-et-consignes/28-prompt-m26-refonte-v3.md). Guide pour Romain : [`29`](prompts-et-consignes/29-palettes-et-styles.md).

## Version 3.0.0 (2026-12-02, PR n° 24, brouillon)

**Fait** : 9 palettes demandées + 2 bonus, styles Standard / Verre / Papier, sélecteur (Paramètres et panneau de la navigation), couleur de matière (pastille teintée, lavis de coin, barres), bouton « Retour » en trois états, chronomètre (boutons ronds, matière teintée), sélecteur de niveau (case pleine), icônes de matière.

**Combinaisons non proposées** : Papier sur une palette sombre (grisé avec l'explication ; une valeur stockée retombe sur Standard).

**Vérifié en local** (Chromium, Playwright, jeu fictif hors dépôt tiré de `docs/examples` + matières fictives) :
- 22 combinaisons (11 palettes en Standard, 11 en Verre, 5 claires en Papier) × Aujourd'hui et Échéances × 1280 × 800 et 390 × 844 : aucun défilement horizontal, aucune erreur.
- Tous les écrans (Aujourd'hui, Agenda jour / semaine / mois, Planning, Échéances, Matières, page de matière, fiche, lecture plein écran, Paramètres) pour Indigo standard, Néon verre, Bleu glacier verre, Papier clair papier, aux deux tailles.

**Non vérifié** : vrai iPhone (flou du verre, performance au défilement, barre d'état), écrans de P2-M10 (Cycle et suivi, module caché par défaut) dans chaque palette, connexion, Importer.

## Retouche V3.0.1 (2026-12-02, images réelles)

- Romain a envoyé les cinq images. Planches 1 et 2 = référence des couleurs ; maquette 3 (verre) = la préférée, à copier ; maquette 5 = détails seulement.
- Palettes recalées : Bleu nuit en bleu marine (plus en noir), Crème & sauge avec une sauge plus franche, Aurore en violet saturé avec halos rose et violet, Émeraude en vert sapin avec halos vert et bleu, Néon plus magenta, bleus plus vifs pour Bleu glacier et Papier clair.
- Nouvelles palettes **Glace liquide** (claire, bandeau d'accueil clair) et **Glace liquide nuit**, fond du verre copié sur la maquette 3 ; les choisir depuis Standard active Verre.
- Limites : Émeraude reste plus sombre que la planche (sinon les couleurs de matière ne se lisent plus) ; le bleu vif de Glace liquide est un peu plus foncé que l'image pour que le texte blanc des boutons reste lisible.
- Ordinateur : le contenu prend toute la largeur à droite de la navigation (limite 112 rem au lieu de 64 rem, ~1 800 px) ; la fiche garde 72 caractères par ligne pour la lecture.
- Correction : sur une fiche, un chapitre ou une copie, l'onglet actif de la navigation (Matières) était vide en style Verre (`NavLink` remplaçait `aria-current`) ; liens simples à la place.

## Retouche V3.0.2 (2026-12-02, images ChatGPT)

- Romain lève la règle « pas d'image » : les fonds de ChatGPT sont intégrés (WebP, ~14 ko chacun, reflets roses et cyan adoucis et voile ajouté sinon le texte devenait illisible), les 12 icônes 3D sont détourées et servent d'icônes de matière, de chronomètre et de calendrier en Glace liquide.
- Boutons en pilule avec lueur, anneau et barres lumineux, bandeau en verre, statistiques à droite du titre et Chronomètre + Devoirs côte à côte sur ordinateur.
- Limite : le texte des boutons de Glace liquide nuit reste foncé sur le dégradé clair (du blanc sur ce bleu vif ne se lit pas assez) ; les écrans de ChatGPT ne sont pas intégrés en image, ils servent de modèle.

## Retouche V3.0.3 (2026-12-02, verre liquide)

- Fond en mouvement lent (eau), bords lumineux et lueur interne, ondes au toucher, capsule d'onglets flottante sur téléphone, reflet qui suit la souris, réfraction du fond sur Chrome/Edge (pas sur Safari ni iPhone : le navigateur ne le permet pas).
- À surveiller : fluidité sur iPhone (le fond animé oblige à recalculer le flou), et le texte qui passe sur une zone plus claire pendant que le fond bouge.
- V3.0.4 : le fond ne bouge plus ; seuls les cadres glissent par-dessus. Flou réduit pour voir le fond à travers, réfraction plus forte sur Chrome/Edge (le fond se déforme différemment selon la position du cadre).

## Liste de contrôle à remplir par Romain (aperçu Vercel puis iPhone)

| Écran | Glace liquide (verre) | Glace liquide nuit (verre) | Néon (verre) | Papier clair (papier) | Crème & sauge |
|---|---|---|---|---|---|
| Aujourd'hui | | | | | |
| Agenda (jour, semaine, mois) | | | | | |
| Planning | | | | | |
| Échéances (matière lisible sans lire ?) | | | | | |
| Matières et page de matière | | | | | |
| Fiche et lecture plein écran | | | | | |
| Chronomètre | | | | | |
| Cycle et suivi (si activé) | | | | | |
| Paramètres → Apparence | | | | | |

Retouches : une session « Mission M26 V3.0.1 », puis 3.0.2…
