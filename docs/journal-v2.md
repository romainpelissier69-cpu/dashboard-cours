# Journal de la V2 — refonte graphique (P2-M7 à P2-M9)

> Mission : [`prompts-et-consignes/06-prompt-v2-refonte.md`](prompts-et-consignes/06-prompt-v2-refonte.md). Référence : conception §9, §10.3, §12. PR n° 4.

## Plan (une ligne)
Branche de session partie de `v2-plan` (le plan V2 n’était pas encore mergé sur `main`) → fondations (tokens en variables CSS, deux thèmes, police) → composants `src/ui` et animations → coque → écrans → finition et captures Playwright → documentation ; un commit par étape, PR vers `main` mise à jour à chaque étape.

## État de départ (2026-11-24)
- Tests : **301** (34 fichiers), lint et build verts.
- JS initial : **641,30 kB** brut, **200,86 kB** gzip (un seul fichier). CSS : 23,06 kB (5,28 kB gzip). Précache PWA : 16 entrées, 663 Ko.
- Budget : JS initial au plus +10 % (705 kB brut, 221 kB gzip).

## Étapes
| Étape | Contenu | Commit |
|---|---|---|
| 0–1 | Cadrage ; fondations : tokens en variables CSS (`--c-<nom>`), palettes claire et sombre, module de thème (`dashboard-cours:theme`) et script anti-flash, police Manrope, échelle typographique, élévation, mouvement ; contrastes testés dans les deux thèmes | `6657078` |
| 2 | Composants `src/ui` refaits (mêmes interfaces) ; `Stagger`, `AnimatedNumber`, `AnimatedBars`, `AnimatedRing`, `ProgressBar`, `Pop`, reflet qui suit le pointeur, illustrations SVG | `f4eef62` |
| 3 | Coque : barre latérale avec pastille qui glisse, barre du bas sur téléphone (+ « Plus »), bouton de thème, transition entre pages et cascade | `158ae83` |
| 4 | Écrans : bandeau d’accueil et compteurs, graphiques (fiches par statut, fiches par matière, heures par jour rejouables, avancement), comptes à rebours et jauge de préparation, Agenda, Importer, Paramètres (Apparence), états vides illustrés | `279545d` |
| 5 | Finition : apostrophes typographiques dans les libellés, infobulles qui restent dans l’écran, vérifications (hors-ligne, mouvement réduit, performance, non-régression des données) | `efcb22a` |
| 6 | Documentation : conception §4.1, §4.2, §7.4, §9, §10.3, §11, §12, §16, résumé, `CLAUDE.md`, ce journal | `806ca7c` |
| 7 | **Demande de Romain en cours de mission** : identité bleu → violet → rouge (au lieu de menthe → turquoise et pêche), fond noir teinté indigo, bandeau, graphiques, favicon et icônes de la PWA ; contrastes du dégradé et du bandeau testés | (commit « blue, violet and red ») |

## Mesures
| | Avant | Après |
|---|---|---|
| Tests | 301 (34 fichiers) | **410** (40 fichiers) |
| JS initial | 641,30 kB / 200,86 kB gzip | **678,82 kB / 212,67 kB gzip** (+5,8 % / +5,9 %) |
| CSS | 23,06 kB / 5,28 kB gzip | 43,8 kB / 9,1 kB gzip (deux palettes) |
| Police | — | 24,8 kB (woff2 latin, en précache) |
| Précache PWA | 16 entrées, 663 Ko | 17 entrées, 744 Ko |

Nouveaux tests : `theme.test.ts`, `color.test.ts` (couleurs des matières par thème), `tokens.test.ts` (chaque paire dans les deux palettes), `motion.test.ts` (cascade, compteurs, barres), `animated.test.tsx` (composants d’animation), `stats.test.ts` (chiffres des graphiques), `navigation.test.ts`.

## Vérifications faites (session cloud, Chromium de Playwright)
- `npm run lint`, `npm run test`, `npm run build` : verts.
- **Captures regardées** : tous les écrans, clair et sombre, 1280 × 800 et 390 × 844, avec un jeu de données **fictif hors dépôt** ; états vides aussi. Défauts vus et corrigés : titre du bandeau illisible en clair, infobulle qui débordait à 390 px, illustration d’Importer sur le texte, contenu de fiche centré.
- **Aucun défilement horizontal** de la page à 390 px (contrôle automatique sur chaque écran).
- **Hors-ligne** : après installation du service worker, l’application et la police se chargent sans réseau.
- **Mouvement réduit** : les compteurs affichent directement la valeur finale, les cartes ne bougent pas.
- **Performance** (CPU ralenti ×4, Chromium sans carte graphique) : Aujourd’hui 59 images/s en moyenne, Agenda semaine 58 images/s, une seule image longue (le changement de page).
- **Survol** : les effets ne s’appliquent qu’aux pointeurs précis (`@media (hover: hover) and (pointer: fine)` vérifié dans le CSS construit).
- **Non-régression des données** : la sauvegarde figée `v1-backup.json` chargée dans un build de `main` et dans le build V2, puis exportée par « Exporter » : **export identique** (hors horodatage) et état stocké identique (version 6). Aucun fichier du store, des schémas, du format d’import, de `docs/examples` ni des fixtures n’a changé.

## Ce que je n’ai pas pu vérifier
- **iPhone réel** : Safari, marges de l’encoche et de la barre d’accueil, application installée sur l’écran d’accueil, flou de la barre du bas.
- **Mise à jour annoncée** de bout en bout (nouveau service worker) : le code de `UpdateNotice` n’a changé que de style, son test passe.
- **Performance sur un vrai téléphone** : la mesure ci-dessus vient d’un navigateur sans carte graphique.
- Les animations elles-mêmes : les captures sont des images fixes (j’ai vu l’état final et mesuré la fluidité, pas jugé le « ressenti »).

## Choix faits seul (pour annuler, dire lequel)
| Choix | Avant → après | Commit |
|---|---|---|
| Police | pile système → **Manrope** (grotesque géométrique très lisible en petit, chiffres tabulaires, ni Inter ni police système) | `6657078` |
| Palette | une seule palette claire (vert, menthe, pêche) → **bleu → violet → rouge** à ta demande : noir teinté indigo (sombre), blanc froid lavande (clair) ; valeurs en conception §9.1 | `6657078`, puis l’étape 7 |
| Rouge de la marque | — → framboise (`accent-strong`), **séparé du rouge d’urgence** (vermillon, `danger`), pour que l’interface ne ressemble pas à une alerte permanente | étape 7 |
| Icône de l’app | vert foncé, barres menthe et pêche → indigo, barres bleu, violet, rouge (favicon et PNG régénérés par `npm run icons`) | étape 7 |
| Thème par défaut | — → **sombre** à la première visite (une ligne : `DEFAULT_THEME` dans `src/lib/themeConfig.ts`) | `6657078` |
| Couleur de la barre du navigateur | vert foncé → couleur de fond du thème (barre fondue dans la page) | `6657078` |
| Bandeau d’accueil | — → îlot **toujours sombre**, aussi en thème clair | `279545d` |
| Barres colorées sur le bord des lignes (échéances, puces de l’Agenda) | barre de couleur → pastille de la couleur de la matière | `279545d` |
| Navigation téléphone | barre latérale réduite à des icônes → barre du bas (5 entrées + « Plus » : Importer, Paramètres, thème) | `158ae83` |
| Page inconnue | redirection vers Aujourd’hui **conservée** (un test la vérifie) ; l’illustration « introuvable » sert pour une fiche ou une matière supprimée | `279545d` |
| Découpage du JS (`React.lazy`, `LazyMotion`) | **non fait** : il obligeait à réécrire une soixantaine de tests synchrones, et le budget (+10 %) est tenu sans lui | — |
| Playwright | pas ajouté à `package.json` : le navigateur préinstallé de la session cloud a suffi | — |
| Branche | `v2-refonte` demandée par la mission → branche de la session cloud, `claude/fervent-noether-nw45ep` (seule branche où la session peut pousser) ; la PR n° 4 tient lieu de `v2-refonte` | — |
| Apostrophes | ’ dans tous les libellés affichés ; **pas** dans le format d’import ni dans les libellés d’erreur d’import (« ce qu'il valorise »), ni dans l’analyse des devoirs | `efcb22a` |

## À décider par Romain
1. Thème **sombre par défaut** à la première visite : on garde ? (Ton choix est déjà mémorisé dès que tu cliques sur le bouton.)
2. **Bandeau d’accueil toujours sombre** (indigo avec halos bleu et rouge), même en thème clair : on garde, ou version claire ?
3. Barre du bas sur téléphone : les 5 entrées (Aujourd’hui, Agenda, Planning, Échéances, Matières) te conviennent-elles, Importer et Paramètres restant sous « Plus » ?

## Liste de contrôle pour Romain (aperçu Vercel de la PR n° 4)
1. **Aujourd’hui** : salutation selon l’heure, trois compteurs qui montent depuis 0, puis les blocs qui arrivent en cascade.
2. **Bouton de thème** (bas de la barre latérale, ou en haut à droite sur téléphone) et **Paramètres → Apparence** : bascule clair / sombre sans flash au rechargement.
3. **Survol à la souris** : cartes qui se soulèvent avec un reflet qui suit le curseur, boutons qui se pressent, pastille de navigation qui glisse.
4. **Planning** : barres d’heures par jour qui montent ; « Rejouer » et les flèches de semaine relancent l’animation ; anneau des séances faites ; infobulle au survol (ou au clavier avec Tab).
5. **Matières** : anneau des fiches par statut, barres par matière ; dans une matière, l’anneau « Avancement ».
   **Couleurs** : le bleu, le violet et le rouge vont-ils bien ensemble partout (bandeau, boutons, barres du Planning) ? Le rouge d’urgence (J-2, « À revoir ») reste-t-il bien reconnaissable à côté du rouge de la marque ?
6. **Échéances** : compte à rebours qui « poppe », jauge « x/y maîtrisées ».
7. **Agenda** : jour, semaine, mois, liste dans les deux thèmes ; glisser-déposer, menu clic droit, fenêtres et toasts toujours lisibles.
8. **Fiches** : titres, listes, citations, tableaux et code lisibles en clair et en sombre.
9. **Téléphone** : barre du bas, « Plus », aucun débordement sur le côté, rien qui reste « collé » après un toucher.
10. **Mouvement réduit** (réglage d’accessibilité du téléphone ou de l’ordinateur) : plus de déplacement, les chiffres apparaissent directement.

## Restes connus
- Vues Semaine et Mois de l’Agenda sur téléphone : elles défilent dans leur cadre (V3.1, P2-M16).
- JS en un seul fichier (avertissement Vite) : découpage par écran à faire avec la V3 (conception §11 n° 13).
- Pas de script de captures dans le dépôt (conception §11 n° 12).

## Ce que Romain fait ensuite
1. Regarder l’aperçu Vercel de la PR n° 4 (liste ci-dessus) et demander les retouches dans la même PR.
2. **Faire une sauvegarde** (Paramètres → Exporter) sur le site de production avant de merger.
3. Merger la PR sur GitHub ; Vercel déploie `main`.
4. Recharger la production (service worker), vérifier que les données sont là ; choisir son thème.
