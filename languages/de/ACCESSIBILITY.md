> This is a translation. It states no binding terms. The English text binds where they differ. [English](../../ACCESSIBILITY.md)
>
> Dies ist eine Übersetzung. Sie enthält keine verbindlichen Bestimmungen. Wo die Fassungen voneinander abweichen, ist der englische Text verbindlich.
>
> Folgt dem englischen Text vom 2026-12-26. Absätze auf Englisch: 2.

[English](../../ACCESSIBILITY.md) · **Deutsch** · [Français](../fr/ACCESSIBILITY.md) · [Italiano](../it/ACCESSIBILITY.md)

# Barrierefreiheit

Eruko ist so gebaut, dass es WCAG 2.2 auf Stufe AA erfüllt: in jedem Design, mit der Tastatur, mit einem Screenreader, bei 400 % Zoom und mit reduzierter Bewegung.

Was die Browsertests auf jeder Seite bei 320 Pixeln Breite (der Breite bei 400 % Zoom) prüfen:

- axe findet keinen Verstoß gegen WCAG 2.2 A oder AA, im hellen, im dunklen und in beiden Designs mit hohem Kontrast.
- Nichts scrollt seitwärts, und kein Text wird abgeschnitten, wenn Zeilen-, Buchstaben- und Wortabstand auf die Werte von WCAG 1.4.12 erhöht werden.
- Nichts bewegt sich, wenn das Gerät reduzierte Bewegung verlangt.

Was sonst eingebaut ist:

- Ein Sprunglink als Erstes auf jeder Seite. Eine neue Seite setzt den Fokus auf ihren Titel, und jede Seite hat ihren eigenen Titel.
- Ein Ring in der Akzentfarbe um jedes Bedienelement, das den Tastaturfokus hat, und um alles, was kein Titel ist und auf das der Fokus verschoben wird.
- Wenn sich eine Schaltfläche beim Drücken selbst entfernt, geht der Fokus im selben Schritt zum nächsten Element, das man drücken kann, und wird in den sichtbaren Bereich gescrollt.
- Eine Statuszeile auf jeder Lernseite sagt einem Screenreader, was sich geändert hat: die erste Zeile eines neuen Schritts, was ein Aufdecken zeigt, und die richtige Antwort nach einer falschen.
- Eine Frage ist die Beschriftung oder die Beschreibung ihres Antwortfelds und bleibt sichtbar, wenn das Feld auf einem Telefon den Fokus erhält.
- _(Englisch)_ A locked button shows its reason beside it or over it, read as its description, from the moment it is drawn.
- Eine Formel, ein Brett oder eine Abbildung, die breiter als ihre Spalte ist, scrollt in einem Kasten, den die Tastatur erreicht. Der Kasten ist nach seinem Inhalt und „scrollt seitwärts“ benannt.
- Kein Bedienelement ist in einer Richtung kleiner als 44 Pixel, außer einem Link in einem Satz. Nichts spielt von selbst Ton ab.
- _(Englisch)_ Listen, at the top of every page, reads the page a sentence at a time and marks the sentence it reads. The voices are made on your device, so it works offline and in every browser, and maths is read as words.

Automatische Prüfungen finden nur einen Teil dessen, was Lernende behindert. Noch hat kein Mensch einen Screenreader getestet. Deshalb wird keine Einheit als „Ready“ ([`STATUS.md`](../../STATUS.md)) gekennzeichnet, bevor Lernende mit Behinderung sie als Freiwillige in einer Testrunde gelernt und keine offene Barriere mehr gefunden haben.

Melden Sie eine Barriere als Issue: die Seite, was Sie benutzt haben (Browser, Screenreader, Zoom) und was Sie aufgehalten hat.
