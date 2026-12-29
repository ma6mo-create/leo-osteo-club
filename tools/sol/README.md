# Sol témoin du cabinet

Le cabinet est un décor fixe peint sur un canevas. Les personnages et la table sont animés par une caméra Three.js indépendante. Le matériau du sol est rendu en perspective avec la caméra du décor, une fois par cadrage et par éclairage. Le jeu prend le rendu en cache au format WebP. Son plan transparent Three.js reçoit toujours les ombres mobiles, ainsi que les ombres de contact des quatre patins. Aucune modification de la géométrie de jeu.

## Sources

Les fichiers de travail se trouvent dans `assets/sol` à la racine du dépôt. Le téléphone charge uniquement la variante WebP correspondant au cadrage et au ciel. Le dessin historique reste utilisable en cas d’échec réseau.

- [Terracotta Floor Tiles](https://polyhaven.com/a/terracotta_floor_tiles), Dimitrios Savva, Poly Haven, [CC0](https://polyhaven.com/license). La zone numérisée mesure 2,08 × 2,08 m, avec neuf carreaux par côté. Une unité scène représente un mètre.
- [Lebombo](https://polyhaven.com/a/lebombo), Poly Haven, [CC0](https://polyhaven.com/license). Le panorama HDR de 1 024 × 512 pixels est préfiltré par PMREM.

| Source Poly Haven | Fichier dans le dépôt | Traitement |
| --- | --- | --- |
| terracotta_floor_tiles_diff_2k.jpg | terre.ktx2 | albédo sRGB, ETC1S |
| terracotta_floor_tiles_nor_gl_2k.jpg | normale.ktx2 | normales OpenGL, linéaire, UASTC |
| terracotta_floor_tiles_arm_2k.jpg et terracotta_floor_tiles_disp_2k.jpg | relief.ktx2 | R occlusion, G rugosité, B hauteur, linéaire, UASTC |
| lebombo_1k.hdr | lebombo_1k.hdr | éclairage ambiant HDR |

Les trois textures de 2 048 × 2 048 pixels ont douze niveaux de mipmaps. Elles sont retournées verticalement à l’encodage. Le rendu utilise un filtrage anisotrope jusqu’à 8×.

## Régénérer le sol

Les six rendus sont fournis. Pour les recalculer sur Linux avec Node 24, EGL et OpenGL ES 3, lancer depuis ce dossier les commandes suivantes.

```sh
npm ci
npm run bake
```

Pour recalculer le seul rendu mobile ensoleillé, lancer `npm run bake -- 850 0`. Les trois cadrages utilisent les largeurs de référence 850, 1130 et 1450. La valeur 0 indique le soleil ou le vent et 1 la pluie ou la neige.

- `maps.mjs` décode les fichiers KTX2 et prépare l’environnement HDR.
- `surface.mjs` règle le MeshStandardMaterial, la projection, le relief, la patine, les occlusions et la source directionnelle à ombres PCF douces. Les volumes qui projettent ces ombres restent hors du jeu.
- `finish.mjs` applique une occlusion en espace écran à partir de la profondeur, un léger halo, puis ACES et la conversion vers sRGB.
- `bake.mjs` effectue le suréchantillonnage et la réduction finale.

Le jeu ne dépend pas de Node. Servir la racine du dépôt avec un serveur HTTP statique pour tester cette branche. Pour comparer les vues, sélectionner la même position et la même météo dans les deux versions. Le classement public demeure celui du jeu en ligne.
