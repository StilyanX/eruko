> This is a translation. It states no binding terms. The English text binds where they differ. [English](../../README.md)
>
> Ceci est une traduction. Elle n’énonce aucune condition contraignante. Le texte anglais fait foi en cas de divergence.
>
> Suit le texte anglais du 2026-11-25. Paragraphes affichés en anglais : 0.

[English](../../README.md) · [Deutsch](../de/README.md) · **Français** · [Italiano](../it/README.md)

# Eruko

Essayez-la sur https://stilyanx.github.io/eruko/. Vous n’installez rien, et vos données restent dans votre navigateur.

Eruko est une application d’étude gratuite pour chaque apprenant. Elle fonctionne dans un navigateur. Elle n’a ni compte ni pistage, et vos données restent sur vos propres appareils.

Vous pouvez ouvrir n’importe quelle page à tout moment.

## Unités

Chaque unité enseigne une matière. La page de démarrage d’une unité indique ce dont l’unité a besoin avant sa première séance. Une unité est son dossier dans `src/units/` : `npm run gen` liste pour l’application chaque dossier qui s’y trouve, si bien qu’une unité s’ajoute ou se retire avec son dossier et `npm run gen`. [`STATUS.md`](../../STATUS.md) classe chaque unité « Draft », « Testing » ou « Ready ». [`PRACTICE.md`](../../PRACTICE.md) indique ce qui revient pour l’entraînement, et quand.

| Unité | Discipline | Cours |
| --- | --- | --- |
| Arithmétique | Mathématiques | 51 sujets en 7 sections, faits numériques, exercices variés et un niveau final |
| Algèbre | Mathématiques | 145 sujets en 23 sections, de la première équation aux problèmes d’olympiade, exercices variés et un niveau final |
| Augustus | Biographie | 56 leçons |
| Cours de go | Go | Les règles du go en 5 parties, puis 22 types de problèmes en 3 sections |
| Cours de C++ | Programmation | 74 types de programmes en 2 sections, puis le parcours de langage : 304 types en 9 étapes |

## Ce qu’Eruko refuse

Tout ce qui suit, s’il se trouve dans l’application, est un défaut.

- Un point, un badge, une pièce, un niveau, une série ou un déblocage donné pour commencer, terminer ou marquer des points sur une tâche
- Une notification que vous n’avez pas demandée
- De la publicité sur un écran où vous lisez
- Le rang d’un autre apprenant, que l’on vous montre
- Une tâche qui réunit des apprenants sans leur donner à la fois un but commun et une part dont chacun répond
- L’application qui utilise vos données pour vous faire continuer sans que vous l’ayez choisi
- Une liste qui charge plus d’éléments à mesure que vous faites défiler
- Une fonction jugée sur la façon dont les apprenants réussissent pendant la leçon elle-même

## Vos données

Vos données restent sur vos propres appareils. Eruko n’envoie rien sur vous à personne, sauf ce dont un service de « Services outside your browser » a besoin quand vous l’utilisez. Chaque navigateur garde les données dans son propre stockage, et effacer les données du navigateur efface cette copie.

Quand `npm start` sert Eruko, l’application garde aussi les données sur l’ordinateur qui la sert, dans `~/.local/share/eruko` ou dans le dossier que `ERUKO_DATA` indique, si bien que chaque appareil qui l’ouvre à cet endroit partage les mêmes données. Un enregistrement fait pendant que cet ordinateur est injoignable attend dans le navigateur et part quand l’ordinateur redevient joignable. Avec `ERUKO_DATA=off`, chaque navigateur garde seul ses propres données. Un simple serveur web ([`DEPLOY.md`](../../DEPLOY.md)) ne garde aucune donnée.

Paramètres enregistre un fichier de sauvegarde en JSON, un format de texte simple. Charger un fichier de sauvegarde remplace toutes les données.

## Le projet

[`RELEASES.md`](../../RELEASES.md) indique comment les versions sont numérotées, et [`TRADEMARK.md`](../../TRADEMARK.md) comment s’appelle une copie modifiée. Pour aider, lisez [`CONTRIBUTING.md`](../../CONTRIBUTING.md). Signalez une faille de sécurité comme l’indique [`SECURITY.md`](../../SECURITY.md#français), et un obstacle comme l’indique [`ACCESSIBILITY.md`](ACCESSIBILITY.md).
