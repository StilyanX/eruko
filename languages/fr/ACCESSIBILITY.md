> This is a translation. It states no binding terms. The English text binds where they differ. [English](../../ACCESSIBILITY.md)
>
> Ceci est une traduction. Elle n’énonce aucune condition contraignante. Le texte anglais fait foi en cas de divergence.
>
> Suit le texte anglais du 2026-11-25. Paragraphes affichés en anglais : 0.

[English](../../ACCESSIBILITY.md) · [Deutsch](../de/ACCESSIBILITY.md) · **Français** · [Italiano](../it/ACCESSIBILITY.md)

# Accessibilité

Eruko est conçue pour respecter les WCAG 2.2 au niveau AA, dans chaque thème, au clavier, avec un lecteur d’écran, avec un zoom à 400 % et avec la réduction des animations.

Ce que les tests de navigateur vérifient sur chaque page, à 320 pixels de large (la largeur d’un zoom à 400 %) :

- axe ne trouve aucun échec WCAG 2.2 de niveau A ou AA, dans les thèmes clair et sombre et dans les deux thèmes à contraste élevé.
- Rien ne défile horizontalement, et aucun texte n’est coupé quand l’interligne et l’espacement des lettres et des mots sont portés aux valeurs de WCAG 1.4.12.
- Rien ne bouge quand l’appareil demande la réduction des animations.

Ce qui est aussi intégré :

- Un lien d’évitement en premier sur chaque page. Une nouvelle page place le focus sur son titre, et chaque page a son propre titre.
- Un anneau de la couleur d’accent sur chaque commande qui a le focus clavier, et sur tout élément qui reçoit le focus et n’est pas un titre.
- Quand un appui retire son propre bouton, le focus passe à l’élément suivant sur lequel appuyer, dans la même étape, et la page défile jusqu’à lui.
- Une ligne d’état sur chaque page d’étude indique à un lecteur d’écran ce qui a changé : la première ligne d’une nouvelle étape, ce que montre un dévoilement, et la bonne réponse après une mauvaise.
- Une question est le libellé ou la description de son champ de réponse, et reste visible quand le champ prend le focus sur un téléphone.
- Un bouton verrouillé affiche sa raison en dessous, lue comme sa description, dès qu’il s’affiche.
- Une formule, un plateau ou une figure plus large que sa colonne défile dans une zone que le clavier peut atteindre, nommée par ce qu’elle contient et « défile horizontalement ».
- Aucune commande ne fait moins de 44 pixels dans un sens ou dans l’autre, sauf un lien dans une phrase. Rien ne joue de son tout seul.
- « Lire à voix haute », en haut de chaque page, lit la page phrase par phrase et surligne la phrase lue. Les voix sont produites sur votre appareil : cela fonctionne hors ligne et dans tous les navigateurs, et les formules mathématiques sont lues en mots.

Les contrôles automatiques ne trouvent qu’une partie de ce qui bloque un apprenant. Aucun lecteur d’écran n’a encore été testé par une personne, donc aucune unité n’est classée « Ready » ([`STATUS.md`](../../STATUS.md)) tant que des apprenants handicapés, bénévoles, ne l’ont pas étudiée lors d’une série de tests sans y trouver d’obstacle non résolu.

Signalez un obstacle dans une issue : la page, ce que vous avez utilisé (navigateur, lecteur d’écran, zoom) et ce qui vous a arrêté.
