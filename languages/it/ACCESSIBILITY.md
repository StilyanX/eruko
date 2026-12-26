> This is a translation. It states no binding terms. The English text binds where they differ. [English](../../ACCESSIBILITY.md)
>
> Questa è una traduzione. Non stabilisce alcun termine vincolante. Il testo inglese è vincolante dove i due testi differiscono.
>
> Segue l'inglese del 2026-12-26. Paragrafi mostrati in inglese: 2.

[English](../../ACCESSIBILITY.md) · [Deutsch](../de/ACCESSIBILITY.md) · [Français](../fr/ACCESSIBILITY.md) · **Italiano**

# Accessibilità

Eruko è costruito per rispettare le WCAG 2.2 al livello AA, in ogni tema, da tastiera, con un lettore di schermo, con lo zoom al 400% e con il movimento ridotto.

Che cosa controllano i test nel browser su ogni pagina, a 320 pixel di larghezza (la larghezza dello zoom al 400%):

- axe non trova nessun errore WCAG 2.2 di livello A o AA, nel tema chiaro, in quello scuro e in entrambi i temi ad alto contrasto.
- Niente scorre in orizzontale, e nessun testo viene tagliato quando la spaziatura tra righe, lettere e parole sale ai valori di WCAG 1.4.12.
- Niente si muove quando il dispositivo chiede il movimento ridotto.

Che cos'altro è integrato:

- Un link per saltare al contenuto, per primo su ogni pagina. Una nuova pagina mette il focus sul suo titolo, e ogni pagina ha un titolo proprio.
- Un anello nel colore d'accento su ogni controllo che ha il focus della tastiera, e su tutto ciò che riceve il focus e non è un titolo.
- Quando premere un pulsante lo rimuove, il focus passa al prossimo elemento da premere nello stesso passo, e la pagina scorre fino a mostrarlo.
- Una riga di stato su ogni pagina di studio dice a un lettore di schermo che cosa è cambiato: la prima riga di un nuovo passo, ciò che appare quando premi "Mostra" e la risposta giusta dopo una sbagliata.
- Una domanda è l'etichetta o la descrizione del suo campo di risposta, e resta visibile quando il campo riceve il focus su un telefono.
- _(in inglese)_ A locked button shows its reason beside it or over it, read as its description, from the moment it is drawn.
- Una formula, un goban o una figura più larga della sua colonna scorre dentro un riquadro che la tastiera può raggiungere, con il nome di ciò che contiene e "scorre in orizzontale".
- Nessun controllo è più piccolo di 44 pixel in nessuna direzione, salvo un link dentro una frase. Niente emette suoni da solo.
- _(in inglese)_ Listen, at the top of every page, reads the page a sentence at a time and marks the sentence it reads. The voices are made on your device, so it works offline and in every browser, and maths is read as words.

I controlli automatici trovano solo una parte di ciò che blocca chi studia. Nessun lettore di schermo è ancora stato provato da una persona, quindi nessuna unità ha l'etichetta "Ready" ([`STATUS.md`](../../STATUS.md)) finché studenti con disabilità, come volontari, non l'hanno studiata in un ciclo di test e non hanno trovato più nessuna barriera aperta.

Segnala una barriera con una issue: la pagina, che cosa hai usato (browser, lettore di schermo, zoom) e che cosa ti ha bloccato.
