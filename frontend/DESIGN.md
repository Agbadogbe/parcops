# DESIGN.md — ParcOps

Système visuel de l'interface Angular. Il adapte à un outil d'exploitation l'analyse du langage de Vercel publiée dans [VoltAgent/awesome-design-md](https://github.com/VoltAgent/awesome-design-md) (licence MIT). On en reprend les règles, pas la marque : pas de logo, pas de dégradé, pas de nom.

Les jetons sont définis dans [`src/styles.scss`](src/styles.scss) (`:root`). Toute nouvelle couleur ou taille passe par eux.

## Intention

Un outil qu'on garde ouvert pendant une intervention : dense, calme, lisible d'un coup d'œil. La couleur sert uniquement à dire l'état d'un serveur. Tout le reste est encre noire, gris et filets d'1 px.

## Couleurs

| Jeton | Valeur | Usage |
| --- | --- | --- |
| `--encre` | `#171717` | Texte principal, bouton principal, onglet actif |
| `--texte` | `#4d4d4d` | Texte secondaire, liens de navigation inactifs |
| `--discret` | `#888888` | Légendes, placeholders, en-têtes de colonnes |
| `--filet` | `#ebebeb` | Bordures de cartes, lignes de tableau, champs |
| `--filet-fort` | `#a1a1a1` | Survol des champs, séparateurs appuyés |
| `--fond` | `#fafafa` | Fond de page |
| `--surface` | `#ffffff` | Cartes, barre de navigation |
| `--surface-2` | `#f5f5f5` | En-têtes de tableau, pied de formulaire, zones encastrées |
| `--ok` | `#29bc9b` | Point « actif » / « joignable » |
| `--attention` | `#f5a623` | Point « maintenance » |
| `--erreur` | `#ee0000` | Point « injoignable », erreurs, suppression |
| `--lien` | `#0070f3` | Liens dans le texte, anneau de focus |

L'état s'affiche toujours **point coloré + libellé en encre**, jamais en texte coloré ni en pastille colorée.

## Typographie

- **Geist** pour toute l'interface, graisses 400, 500 et 600 (jamais 700).
- **Geist Mono** pour ce qui est technique : noms d'hôtes, IP, groupes Ansible, commandes, horodatages, et les en-têtes de colonnes ou étiquettes de section en petites capitales (12 px, `letter-spacing: 0.04em`).
- Titres en casse de phrase avec interlettrage négatif : 24 px / 600 / `-0.96px` pour un titre de page, 16 px / 600 / `-0.32px` pour un titre de carte.
- Corps de texte 14 px / 20 px.

## Formes et profondeur

- Rayon 6 px pour les boutons et les champs, 8 px pour les cartes, 9999 px pour les pastilles grises.
- Cartes : filet `0 0 0 1px` + ombre empilée très légère (`0 1px 1px #00000005, 0 2px 2px #0000000a`). Jamais d'ombre floue unique.
- Champs : 40 px de haut (32 px dans les barres de filtres).
- Espacements multiples de 4 px.

## Composants

- **En-tête** : bande blanche de 64 px (logo, nom, compte), puis rangée d'onglets soulignés en encre (2 px).
- **Bouton principal** : fond encre, texte blanc. **Secondaire** : fond blanc, filet. **Danger** : texte rouge, fond blanc.
- **Tableau** : en-tête mono en capitales sur `--surface-2`, lignes séparées par `--filet`, cellule principale sur deux lignes (nom puis IP en gris).
- **Formulaire** : une carte découpée en sections ; à gauche le titre et l'explication, à droite les champs ; pied de carte gris avec les actions.
- **Bloc de commande** : fond encre, texte Geist Mono 13 px.

## À ne pas faire

- Pas de dégradé, pas d'effet de lueur, pas d'émoji, pas de rangée de cartes « KPI » colorées.
- Pas de nouvelle couleur d'accent.
- Pas de majuscules hors des étiquettes mono.
