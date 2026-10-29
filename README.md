# Project Work Pegaso PW 23: Sviluppo di un codice Python per la pianificazione e il confronto economico dei percorsi di consegna di un'impresa agroalimentare

**Università Telematica Pegaso**  
**Corso di Laurea:** Informatica per le Aziende Digitali (L-31)  
**Tema n. 1:** La digitalizzazione dell'impresa  
**Anno Accademico:** 2026/2027  
**Sessione:** Ordinaria Primaverile (Aprile - Maggio 2027)  

---

## 1. Descrizione del Progetto

Il presente Project Work affronta un problema concreto di logistica distributiva e digitalizzazione dei processi nell'ambito della filiera agroalimentare a corto raggio. Facendo riferimento ai modelli classici della Ricerca Operativa:
- **Traveling Salesman Problem (TSP)**: per la pianificazione di un itinerario chiuso a singolo veicolo;
- **Capacitated Vehicle Routing Problem (CVRP)**: per la distribuzione coordinata con flotta a veicoli multipli con vincoli di portata;

è stato sviluppato un applicativo software in linguaggio **Python** che individua la soluzione ottima globale tramite un approccio deterministico ad **enumerazione completa (brute-force esatto)**, escludendo l'uso di euristiche approssimate o solutori commerciali chiusi.

L'istanza è basata su un caso territoriale didattico:
- **Sede Deposito Centrale:** Molinella (BO)
- **Impresa simulata:** *AgroBio Valli Bolognesi S.r.l.* (distribuzione di ortofrutta biologica a km 0 in cassette da 10 kg a temperatura controllata);
- **Clienti serviti:** 5 esercizi commerciali e gruppi d'acquisto in comuni limitrofi reali della pianura bolognese/ferrarese:
  1. Baricella (BO) - 25 cassette (250 kg)
  2. Budrio (BO) - 30 cassette (300 kg)
  3. Minerbio (BO) - 20 cassette (200 kg)
  4. Medicina (BO) - 35 cassette (350 kg)
  5. Argenta (FE) - 30 cassette (300 kg)
- **Domanda complessiva:** 140 cassette (1.400 kg).
- **Rete Viaria e Fonti:** 15 link Maps testati; distanze e tempi sono stime cartografiche da verificare sul campo (rilevazione del 29 Ottobre 2026 tramite servizi online Rome2rio, PercorsoKm, OpenStreetMap/OSRM, DistanzeChilometriche.net; l'esito del test di raggiungibilità conferma la corretta apertura degli URL ma non certifica da solo la correttezza della distanza o del percorso reale).

---

## 2. Scenari a Confronto e Risultati Calcolati dal Programma

### Scenario 1: Singolo Veicolo di Portata Superiore (35 quintali)
- **Capacità:** 150 cassette ($140 \le 150$, vincolo ampiamente soddisfatto, saturazione del 93,33%).
- **Metodo:** Enumerazione completa di tutte le $5! = 120$ permutazioni dei clienti.
- **Percorso Ottimo:** Molinella &rarr; Baricella &rarr; Minerbio &rarr; Budrio &rarr; Medicina &rarr; Argenta &rarr; Molinella.
- **Distanza Totale:** **87.5 km**.
- **Tempo di Guida:** 107 minuti (1.78 ore).
- **Tempo Totale di Servizio (incluso scarico):** 2.78 ore.

### Scenario 2: Due Veicoli Identici di Capacità Inferiore (Furgoni Compatti)
- **Capacità per Veicolo:** 85 cassette ($85 < 140$, un solo veicolo non è sufficiente; $2 \times 85 = 170 \ge 140$, due veicoli sono strettamente necessari).
- **Metodo:** Partizionamento esaustivo in cluster ammissibili ed enumerazione dei percorsi per ciascun mezzo.
- **Partizione Ottima:**
  - **Veicolo 1 (Cluster Ovest):** Molinella &rarr; Baricella &rarr; Minerbio &rarr; Budrio &rarr; Molinella  
    *Carico: 75 cassette (88.2%) | Distanza: 51.0 km | Tempo Servizio: 1.60 ore*
  - **Veicolo 2 (Cluster Sud-Est):** Molinella &rarr; Medicina &rarr; Argenta &rarr; Molinella  
    *Carico: 65 cassette (76.5%) | Distanza: 64.0 km | Tempo Servizio: 1.68 ore*
- **Distanza Totale Combinata:** **115.0 km** (+27.5 km rispetto a S1).
- **Tempo di Completamento in Parallelo (Makespan):** **1.68 ore (101 minuti)** (-66 minuti rispetto a S1, abbattimento del 39.5% sul tempo massimo di consegna ai clienti!).

---

## 3. Confronto Economico e Break-Even

Parametri base:
- Costo chilometrico variabile ($c_{km}$): €0.35/km (gasolio, manutenzione, pneumatici da tabelle ACI);
- Costo orario autista ($c_h$): €20.00/h (CCNL Trasporto Merci e Logistica, comprensivo di oneri e ratei);
- Quota fissa veicolo 35q ($F_1$): €70.00/giorno;
- Quota fissa veicolo compatto ($F_2$): €45.00/giorno ciascuno (€90.00 totali per 2 veicoli).

### Spesa Giornaliera:
- **Scenario 1:** **€156,29/giorno** (Fisso: €70,00 | Km: €30,62 | Lavoro: €55,67)
- **Scenario 2:** **€195,92/giorno** (Fisso: €90,00 | Km: €40,25 | Lavoro: €65,67)
- **Differenziale:** Scenario 1 è più economico di **€39,63 al giorno** (valori non arrotondati: Delta = €39,625).

### Trade-Off e Condizione di Pareggio:
1. **Break-Even sui costi fissi ($F_2$):** Se il canone giornaliero di ciascun furgone compatto scende sotto **€25,19/giorno** (€50,38 per la coppia), lo Scenario 2 diventa il più conveniente dal punto di vista economico.
2. **Trade-Off di Servizio nel Fresco:** Lo Scenario 2 comporta una spesa aggiuntiva di circa €40/giorno (precisamente 39,63 €), ma riduce il tempo massimo di completamento (makespan) da 167 min (2h 47m) a **101 min (1h 41m)**, con un risparmio netto di **66 minuti** (-39,5%). Ipotizzando convenzionalmente una partenza alle **ore 07:30**, il rientro avviene alle **ore 09:11** (contro le **10:17** dello Scenario 1). Tale stima costituisce un confronto condizionato agli orari commerciali di apertura dei singoli clienti: per gli esercizi che aprono alle 09:00, un completamento alle 09:11 non garantisce una consegna antecedente all'apertura, ma riduce fortemente il ritardo rispetto allo Scenario 1. La conformità commerciale dipende strettamente dall'orario di partenza stabilito dall'impresa e dalle specifiche finestre concordate cliente per cliente, senza poter generalizzare un recapito prima dell'apertura per tutti.

---

## 4. Specifiche Tecniche dei Mezzi e Compatibilità con la Portata Utile

- **Scenario 1 ("Furgone 35q", Patente B):** La dicitura "35q" indica la **Massa Complessiva a Pieno Carico (MCPC / Peso Totale a Terra = 3.500 kg)**, limite legale massimo per la guida con patente di categoria B (artt. 54 e 116 CdS). Sottraendo alla MCPC la tara stimata con furgonatura isotermica e gruppo frigo (~2.000 kg comprensivi di conducente a bordo), la **portata utile netta omologata** risulta pari esattamente a **1.500 kg** (pari a **150 cassette** standard da 10 kg). Il carico complessivo trasportato di **140 cassette (1.400 kg)** è dunque pienamente conforme e a norma di legge (saturazione del **93,33%** della portata utile, con 100 kg di margine di sicurezza senza sovraccarico).
- **Scenario 2 ("Due Veicoli Compatti", Patente B):** Furgonette isotermiche (tipo Doblò Cargo Maxi) con MCPC di ~2.300 kg, tara di ~1.450 kg e **portata utile netta omologata di 850 kg ciascuna** (pari alla capacità modellata di 85 cassette da 10 kg). I carichi trasportati (V1 = 75 cassette / 750 kg, saturazione dell'88,24%; V2 = 65 cassette / 650 kg, saturazione del 76,47%) rientrano perfettamente nei limiti di portata utile.

---

## 4. Struttura dei File del Progetto

```
pw23-logistica-agroalimentare/
├── data/
│   ├── istanza_logistica.json       # Dataset con nodi, matrici, coordinate e ipotesi
│   ├── matrice_distanze.csv        # Matrice distanze stradali (km) in formato CSV
│   ├── matrice_tempi.csv           # Matrice tempi di percorrenza (min) in formato CSV
│   └── risultati_ottimizzazione.json # Risultati analitici calcolati dal programma Python
├── ottimizzazione_percorsi.py       # Script Python stand-alone ad enumerazione completa
├── index.html                       # Dashboard HTML5 responsive interattiva per visualizzazione locale
├── styles.css                       # Foglio di stile CSS3 personalizzato
├── app.js                           # Motore JavaScript nativo per rendering SVG e ricalcolo costi
└── README.md                        # Presentazione e documentazione del progetto
```

---

## 5. Istruzioni per l'Esecuzione

### Requisiti di Sistema
- **Python 3.8 o superiore** (utilizza esclusivamente moduli della libreria standard: zero installazioni `pip`).
- Qualsiasi browser web moderno (Google Chrome, Apple Safari, Mozilla Firefox, Microsoft Edge).

### Esecuzione dello Script Python
Aprire il terminale nella cartella del progetto ed eseguire:
```bash
python3 ottimizzazione_percorsi.py
```
Il programma:
1. Carica l'istanza territoriale da `data/istanza_logistica.json`;
2. Esegue l'enumerazione completa per lo Scenario 1 e per lo Scenario 2;
3. Verifica formalmente il rispetto dei vincoli di capacità e di copertura;
4. Calcola la composizione economica e la sensitività dei costi;
5. Stampa a video il prospetto riassuntivo completo;
6. Aggiorna il file `data/risultati_ottimizzazione.json`.

### Visualizzazione della Dashboard HTML
La pagina HTML funziona interamente **in locale** senza necessità di server web, connessione internet o API esterne.
Per visualizzarla:
- **macOS:** fare doppio clic su `index.html` oppure digitare da terminale:
  ```bash
  open index.html
  ```
- **Windows:** fare doppio clic su `index.html` oppure:
  ```cmd
  start index.html
  ```
- **Linux:**
  ```bash
  xdg-open index.html
  ```

---

## 6. Pubblicazione su Repository GitHub (Istruzioni per lo Studente)

Se si desidera rendere pubblico il progetto su GitHub:
1. Creare una nuova repository pubblica su GitHub denominata ad esempio `pw23-logistica-agroalimentare`.
2. Inizializzare git ed effettuare il push:
   ```bash
   git init
   git add .
   git commit -m "Project Work Pegaso PW 23 - logistica agroalimentare"
   git branch -M main
   git remote add origin https://github.com/RNicole03/pw23-logistica-agroalimentare.git
   git push -u origin main
   ```
3. Abilitare **GitHub Pages** (dalle impostazioni della repository, sezione *Pages*, selezionare branch `main` e root `/`) per visualizzare la pagina online all'indirizzo:
   URL GitHub Pages mostrato nelle impostazioni del repository dopo l’attivazione.


> Nota per la pubblicazione: questa copia contiene il codice, la dashboard e i dati necessari all’esecuzione. Il rapporto DOCX/PDF, il template Pegaso e gli allegati personali sono esclusi.
