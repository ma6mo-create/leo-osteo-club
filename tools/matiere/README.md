# Matières du cabinet

Le jeu reste une page statique. Le décor de fond, les personnages et la table conservent leur géométrie et leurs systèmes de coordonnées respectifs. Les outils de ce dossier servent uniquement à reconstruire les ressources.

## Sources et échelle

Les cinq jeux de textures [Poly Haven](https://polyhaven.com/license) sont sous licence CC0. Le script `fetch.py` récupère les JPG 2K de chaque matériau et vérifie les empreintes fournies par le catalogue. Les canaux `arm` regroupent l’occlusion ambiante, la rugosité et la métallicité. Les normales sont au format OpenGL. Une unité du monde 3D vaut un mètre.

| Source | Surface de référence | Destination |
| --- | --- | --- |
| [White Stucco 02](https://polyhaven.com/a/white_stucco_02) | 1,80 m | Crépi et détails de terre cuite |
| [Oak Veneer 01](https://polyhaven.com/a/oak_veneer_01) | 1,83 m | Bureau |
| [Cotton Jersey](https://polyhaven.com/a/cotton_jersey) | 26,4 cm | Hauts et coussin |
| [Denim Fabric 04](https://polyhaven.com/a/denim_fabric_04) | 27,3 × 26,9 cm | Pantalons |
| [Leather White](https://polyhaven.com/a/leather_white) | 30 cm | Table |
| [Lebombo](https://polyhaven.com/a/lebombo) | Panorama HDR 1K | Éclairage indirect partagé avec le [sol](../sol/) |

L’albédo des visages vient des portraits déjà intégrés au jeu. Le grain de peau est synthétique, avec une répétition de 8,7 cm. Le placage du bureau suit le sens des panneaux. Les images du bureau, du crépi et du sol sont rendues hors ligne avec Three.js pour garder le décor fixe léger sur téléphone. La météo sélectionne le rendu chaud ou couvert.

## Premier plan en temps réel

- `pack.mjs` réunit quatre matières en deux atlas linéaires 2K de quatre cases de 1 024 pixels de côté. `trame.ktx2` stocke la luminance relative de l’albédo, l’occlusion et la rugosité. `normales.ktx2` porte les normales. Les teintes, coutures et détails des vêtements restent pilotés par le matériau du personnage.
- Le worker de `vendor` transcode les douze niveaux de mipmaps en ETC2 ou BC1. L’anisotropie est limitée à 8×. Les deux WebP de secours font 1 024 pixels de côté. La projection utilise la position au repos du maillage, avant déformation. Les coutures, l’usure et les ombres de contact sont des effets de surface.
- Le fichier `lebombo.pmrem` contient un environnement CubeUV précalculé de 336 × 256 pixels. La luminance est stockée sur une échelle logarithmique par canal. Le moteur reconstruit une texture HDR demi-flottante, avec une seule lumière directionnelle, un remplissage hémisphérique et des ombres PCF douces.
- Sur WebGL 2 compatible, le premier plan reçoit une passe combinant huit échantillons d’occlusion, un halo discret, un lissage de contours et une sortie ACES/sRGB. Au-delà de 2,25 millions de pixels, en cas de rendu trop coûteux ou de tampon HDR indisponible, le moteur utilise directement le rendu anticrénelé. La version logicielle conserve son rendu d’origine des personnages.

## Reconstruction

Sur Linux x86-64 avec Node 24, Python 3, curl et EGL/OpenGL ES 3, lancer depuis ce dossier les deux commandes ci-dessous. Les fichiers reconstruits sont écrits dans `../../assets/matiere/`. Les intermédiaires restent dans `surfaces/`.

```sh
npm ci
npm run bake
```

Le transcodeur [Basis Universal](https://github.com/BinomialLLC/basis_universal) provient de Three.js 0.160.0, dossier `examples/jsm/libs/basis`. Sa [licence Apache 2.0](../../vendor/BASIS-LICENSE.txt) est incluse. Aucune ressource graphique n’est téléchargée depuis Poly Haven pendant une partie.
