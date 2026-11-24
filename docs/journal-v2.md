# Journal de la V2 — refonte graphique (P2-M7 à P2-M9)

> Mission : [`prompts-et-consignes/06-prompt-v2-refonte.md`](prompts-et-consignes/06-prompt-v2-refonte.md). Référence : conception §9, §10.3, §12.

## Plan (une ligne)
Branche de session partie de `v2-plan` (le plan V2 n’était pas encore mergé sur `main`) → fondations (tokens en variables CSS, deux thèmes, police) → composants `src/ui` et animations → coque → écrans → finition et captures Playwright → documentation ; un commit par étape, PR vers `main` mise à jour à chaque étape.

## État de départ (2026-11-24)
- Tests : **301** (34 fichiers), lint et build verts.
- JS initial : **641,30 kB** brut, **200,86 kB** gzip (un seul fichier). CSS : 23,06 kB (5,28 kB gzip). Précache PWA : 16 entrées, 663 Ko.
- Budget : JS initial au plus +10 % (705 kB brut, 221 kB gzip).

## Étapes
| Étape | Contenu | Commit |
|---|---|---|
| 0–1 | Cadrage, fondations : tokens en variables CSS, palettes claire et sombre, module de thème et script anti-flash, police Manrope, échelle typographique, élévation, mouvement ; contrastes testés dans les deux thèmes | — |
