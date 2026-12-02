> This is a translation. It states no binding terms. The English text binds where they differ. [English](../../README.md)
>
> Questa è una traduzione. Non stabilisce alcun termine vincolante. Il testo inglese è vincolante dove i due testi differiscono.
>
> Segue l'inglese del 2026-11-25. Paragrafi mostrati in inglese: 0.

[English](../../README.md) · [Deutsch](../de/README.md) · [Français](../fr/README.md) · **Italiano**

# Eruko

Provalo su https://stilyanx.github.io/eruko/. Non installi niente, e i tuoi dati restano nel tuo browser.

Eruko è un'app di studio gratuita per chiunque studi. Funziona in un browser. Non ha account né tracciamento, e i tuoi dati restano sui tuoi dispositivi.

Puoi aprire qualsiasi pagina in qualsiasi momento.

## Unità

Ogni unità insegna una materia. La Pagina iniziale di un'unità dice che cosa serve all'unità prima della sua prima sessione. Un'unità è la sua cartella in `src/units/`: `npm run gen` elenca per l'app ogni cartella che si trova lì, quindi un'unità si aggiunge o si toglie con la sua cartella e `npm run gen`. [`STATUS.md`](../../STATUS.md) dà a ogni unità l'etichetta "Draft", "Testing" o "Ready". [`PRACTICE.md`](../../PRACTICE.md) dice che cosa ritorna per l'esercizio, e quando.

| Unità | Disciplina | Corso |
| --- | --- | --- |
| Aritmetica | Matematica | 51 argomenti in 7 sezioni, fatti numerici, esercizi misti e un livello finale |
| Algebra | Matematica | 145 argomenti in 23 sezioni, dalla prima equazione ai problemi delle olimpiadi, esercizi misti e un livello finale |
| Augusto | Biografia | 56 lezioni |
| Corso di Go | Go | Le regole del Go in 5 parti, poi 22 tipi di problema in 3 sezioni |
| Corso di C++ | Programmazione | 74 tipi di programma in 2 sezioni, poi il percorso del linguaggio: 304 tipi in 9 tappe |

## Che cosa rifiuta Eruko

Qualsiasi cosa dell'elenco qui sotto, se la trovi nell'app, è un difetto.

- Un punto, un distintivo, una moneta, un livello, una serie o uno sblocco dato per aver iniziato, finito o fatto punti in un compito
- Una notifica che non hai chiesto
- Pubblicità su una schermata in cui leggi
- La posizione in classifica di un altro studente mostrata a te
- Un compito che unisce studenti senza un obiettivo comune e una parte di cui ogni studente risponde
- L'app che usa i tuoi dati per farti continuare senza una tua scelta
- Un elenco che carica altri elementi mentre scorri
- Una funzione giudicata da come vanno gli studenti durante la lezione stessa

## I tuoi dati

I tuoi dati restano sui tuoi dispositivi. Eruko non invia niente su di te a nessuno, tranne ciò che serve a un servizio in "Services outside your browser" quando lo usi. Ogni browser tiene i dati nella propria memoria, e cancellare i dati del browser cancella quella copia.

Servito da `npm start`, Eruko tiene i dati anche sul computer che lo serve, in `~/.local/share/eruko` o nella cartella indicata da `ERUKO_DATA`, così ogni dispositivo che lo apre lì condivide gli stessi dati. Un salvataggio fatto mentre quel computer non è raggiungibile aspetta nel browser e parte quando il computer torna raggiungibile. Con `ERUKO_DATA=off`, ogni browser tiene i propri dati da solo. Un semplice server web ([`DEPLOY.md`](../../DEPLOY.md)) non tiene dati.

Impostazioni salva un file di backup in JSON, un formato di testo semplice. Caricare un file di backup sostituisce ogni dato.

## Il progetto

[`RELEASES.md`](../../RELEASES.md) dice come sono numerate le versioni, e [`TRADEMARK.md`](../../TRADEMARK.md) come si chiama una copia modificata. Per dare una mano, leggi [`CONTRIBUTING.md`](../../CONTRIBUTING.md). Segnala una falla di sicurezza come dice [`SECURITY.md`](../../SECURITY.md#italiano), e una barriera come dice [`ACCESSIBILITY.md`](ACCESSIBILITY.md).
