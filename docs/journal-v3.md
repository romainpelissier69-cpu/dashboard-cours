# Journal de la V3 — refonte graphique avancée (P2-M26)

> Référence : conception §9.7. Mission : prompt [`28`](prompts-et-consignes/28-prompt-m26-refonte-v3.md). Guide pour Romain : [`29`](prompts-et-consignes/29-palettes-et-styles.md).

## Version 3.0.0 (2026-12-02, PR n° 24, brouillon)

**Fait** : 9 palettes demandées + 2 bonus, styles Standard / Verre / Papier, sélecteur (Paramètres et panneau de la navigation), couleur de matière (pastille teintée, lavis de coin, barres), bouton « Retour » en trois états, chronomètre (boutons ronds, matière teintée), sélecteur de niveau (case pleine), icônes de matière.

**Combinaisons non proposées** : Papier sur une palette sombre (grisé avec l'explication ; une valeur stockée retombe sur Standard).

**Vérifié en local** (Chromium, Playwright, jeu fictif hors dépôt tiré de `docs/examples` + matières fictives) :
- 22 combinaisons (11 palettes en Standard, 11 en Verre, 5 claires en Papier) × Aujourd'hui et Échéances × 1280 × 800 et 390 × 844 : aucun défilement horizontal, aucune erreur.
- Tous les écrans (Aujourd'hui, Agenda jour / semaine / mois, Planning, Échéances, Matières, page de matière, fiche, lecture plein écran, Paramètres) pour Indigo standard, Néon verre, Bleu glacier verre, Papier clair papier, aux deux tailles.

**Non vérifié** : vrai iPhone (flou du verre, performance au défilement, barre d'état), écrans de P2-M10 (Cycle et suivi, module caché par défaut) dans chaque palette, connexion, Importer.

## Liste de contrôle à remplir par Romain (aperçu Vercel puis iPhone)

| Écran | Indigo | Néon (verre) | Bleu glacier (verre) | Papier clair (papier) | Crème & sauge |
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
