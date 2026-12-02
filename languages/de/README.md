> This is a translation. It states no binding terms. The English text binds where they differ. [English](../../README.md)
>
> Dies ist eine Übersetzung. Sie enthält keine verbindlichen Bestimmungen. Wo die Fassungen voneinander abweichen, ist der englische Text verbindlich.
>
> Folgt dem englischen Text vom 2026-11-25. Absätze auf Englisch: 0.

[English](../../README.md) · **Deutsch** · [Français](../fr/README.md) · [Italiano](../it/README.md)

# Eruko

Probieren Sie es unter https://stilyanx.github.io/eruko/ aus. Sie installieren nichts, und Ihre Daten bleiben in Ihrem Browser.

Eruko ist eine kostenlose Lern-App für alle Lernenden. Sie läuft im Browser. Sie hat kein Konto und kein Tracking, und Ihre Daten bleiben auf Ihren eigenen Geräten.

Sie können jede Seite jederzeit öffnen.

## Einheiten

Jede Einheit lehrt ein Fach. Die Startseite einer Einheit sagt, was die Einheit vor der ersten Sitzung braucht. Eine Einheit ist ihr Ordner in `src/units/`: `npm run gen` listet dort jeden Ordner für die App auf. Eine Einheit wird also mit ihrem Ordner und `npm run gen` hinzugefügt oder entfernt. [`STATUS.md`](../../STATUS.md) kennzeichnet jede Einheit als „Draft“, „Testing“ oder „Ready“. [`PRACTICE.md`](../../PRACTICE.md) sagt, was zum Üben wiederkommt und wann.

| Einheit | Fach | Kurs |
| --- | --- | --- |
| Arithmetik | Mathematik | 51 Themen in 7 Abschnitten, Grundwissen Zahlen, gemischte Übungen und eine Endstufe |
| Algebra | Mathematik | 145 Themen in 23 Abschnitten, von der ersten Gleichung bis zu Olympiade-Aufgaben, gemischte Übungen und eine Endstufe |
| Augustus | Biografie | 56 Lektionen |
| Go-Kurs | Go | Die Regeln von Go in 5 Teilen, dann 22 Arten von Aufgaben in 3 Abschnitten |
| C++-Kurs | Programmieren | 74 Arten von Programmen in 2 Abschnitten, dann der Sprachpfad: 304 Arten in 9 Stufen |

## Was Eruko ablehnt

Alles hier unten ist ein Fehler, wenn es sich in der App findet.

- Ein Punkt, Abzeichen, eine Münze, ein Level, eine Serie oder eine Freischaltung für das Beginnen, Beenden oder Punkten bei einer Aufgabe
- Eine Benachrichtigung, um die Sie nicht gebeten haben
- Werbung auf einem Bildschirm, auf dem Sie lesen
- Der Rang anderer Lernender, der Ihnen gezeigt wird
- Eine Aufgabe, die Lernende zusammenbringt, ohne ein gemeinsames Ziel und ohne einen Teil, für den jeder Lernende einsteht
- Dass die App Ihre Daten nutzt, um Sie bei der Stange zu halten, ohne dass Sie das gewählt haben
- Eine Liste, die beim Scrollen weitere Einträge lädt
- Eine Funktion, die danach beurteilt wird, wie Lernende während der Lektion selbst abschneiden

## Ihre Daten

Ihre Daten bleiben auf Ihren eigenen Geräten. Eruko sendet niemandem etwas über Sie, außer dem, was ein Dienst aus „Services outside your browser“ braucht, wenn Sie ihn nutzen. Jeder Browser bewahrt die Daten in seinem eigenen Speicher auf. Wenn Sie die Browserdaten löschen, ist diese Kopie gelöscht.

Wenn `npm start` Eruko bereitstellt, bewahrt Eruko die Daten auch auf dem Computer auf, der es bereitstellt, in `~/.local/share/eruko` oder in dem Ordner, den `ERUKO_DATA` nennt. So teilen alle Geräte, die es dort öffnen, dieselben Daten. Wird gespeichert, während dieser Computer nicht erreichbar ist, wartet die Speicherung im Browser und wird gesendet, sobald er wieder erreichbar ist. Mit `ERUKO_DATA=off` bewahrt jeder Browser seine eigenen Daten für sich auf. Ein einfacher Webserver ([`DEPLOY.md`](../../DEPLOY.md)) bewahrt keine Daten auf.

Die Einstellungen speichern eine Sicherungsdatei in JSON, einem reinen Textformat. Das Laden einer Sicherungsdatei ersetzt alle Daten.

## Das Projekt

[`RELEASES.md`](../../RELEASES.md) sagt, wie Versionen nummeriert werden, und [`TRADEMARK.md`](../../TRADEMARK.md), wie eine geänderte Kopie heißt. Wenn Sie helfen möchten, lesen Sie [`CONTRIBUTING.md`](../../CONTRIBUTING.md). Melden Sie eine Sicherheitslücke so, wie [`SECURITY.md`](../../SECURITY.md#deutsch) es sagt, und eine Barriere so, wie [`ACCESSIBILITY.md`](ACCESSIBILITY.md) es sagt.
