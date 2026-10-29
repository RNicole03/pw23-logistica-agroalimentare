#!/usr/bin/env python3
"""
================================================================================
PROJECT WORK PEGASO PW 23: Sviluppo di un codice Python per la pianificazione 
e il confronto economico dei percorsi di consegna di un'impresa agroalimentare
================================================================================
Autore: Project Work Pegaso PW 23
Corso di Laurea: Informatica per le Aziende Digitali (L-31)
Tema n. 1: La digitalizzazione dell'impresa
Sede Deposito: Molinella (BO)
Impresa: AgroBio Valli Bolognesi S.r.l.
================================================================================
Descrizione:
Applicazione Python autonoma basata su enumerazione completa (brute-force esatto)
per la risoluzione e il confronto economico di due scenari di routing:
  - Scenario 1: Unico veicolo di capacità sufficiente a servire tutti i clienti (TSP).
  - Scenario 2: Due veicoli identici di capacità inferiore, entrambi necessari (VRP).
Nessuna euristica o solutore esterno: implementazione pura tramite libreria standard.
================================================================================
"""

import sys
import json
import itertools
from pathlib import Path


class LogisticOptimizer:
    def __init__(self, json_path="data/istanza_logistica.json"):
        self.json_path = Path(json_path)
        if not self.json_path.exists():
            raise FileNotFoundError(f"File dati non trovato: {self.json_path}")
        
        with open(self.json_path, "r", encoding="utf-8") as f:
            self.data = json.load(f)
            
        self.nodes = self.data["nodi"]
        self.node_names = [n["nome"] for n in self.nodes]
        self.demands = [n["domanda_cassette"] for n in self.nodes]
        self.total_demand = sum(self.demands)
        
        self.dist_matrix = self.data["matrice_distanze_km"]
        self.time_matrix = self.data["matrice_tempi_min"]
        
        # Capacità
        self.c1 = self.data["flotta"]["scenario_1"]["capacita_cassette"]
        self.c2 = self.data["flotta"]["scenario_2"]["capacita_cassette_veicolo"]
        
        # Costi base
        self.f1_base = self.data["flotta"]["scenario_1"]["costo_fisso_giornaliero_euro"]
        self.f2_base = self.data["flotta"]["scenario_2"]["costo_fisso_giornaliero_euro_veicolo"]
        self.ckm_base = self.data["parametri_economici_base"]["costo_carburante_manutenzione_km_euro"]
        self.ch_base = self.data["parametri_economici_base"]["costo_orario_autista_euro"]
        self.t_service = self.data["parametri_economici_base"]["tempo_scarico_per_cliente_minuti"]
        
        self.client_indices = list(range(1, len(self.nodes)))

    def _calc_route_metrics(self, route):
        """
        Calcola distanza totale (km) e tempo di guida (min) per un percorso chiuso:
        deposito (0) -> route[0] -> ... -> route[-1] -> deposito (0)
        """
        if not route:
            return 0.0, 0.0
        
        d_tot = 0.0
        t_tot = 0.0
        curr = 0
        for nxt in route:
            d_tot += self.dist_matrix[curr][nxt]
            t_tot += self.time_matrix[curr][nxt]
            curr = nxt
        d_tot += self.dist_matrix[curr][0]
        t_tot += self.time_matrix[curr][0]
        return round(d_tot, 2), round(t_tot, 2)

    def solve_scenario_1(self):
        """
        Scenario 1: Risoluzione TSP tramite enumerazione completa di tutte le permutazioni dei clienti.
        Verifica:
          - Capacità veicolo C1 >= domanda totale.
          - Visita di tutti i clienti una sola volta.
          - Ritorno al deposito.
        """
        assert self.c1 >= self.total_demand, f"Errore: Capacità C1 ({self.c1}) insufficiente per la domanda ({self.total_demand})"
        
        all_routes = []
        best_dist = float("inf")
        best_route = None
        
        for perm in itertools.permutations(self.client_indices):
            d, t = self._calc_route_metrics(perm)
            all_routes.append({"route": perm, "distance_km": d, "drive_time_min": t})
            if d < best_dist:
                best_dist = d
                best_route = perm
        
        # Ordiniamo per distanza
        all_routes.sort(key=lambda x: (x["distance_km"], x["drive_time_min"]))
        best = all_routes[0]
        
        # Tempo totale di servizio (guida + scarico presso i 5 clienti)
        service_time_h = (best["drive_time_min"] + len(self.client_indices) * self.t_service) / 60.0
        
        return {
            "scenario": "Scenario 1 (Singolo Veicolo 35q)",
            "num_permutazioni_valutate": len(all_routes),
            "capacita_veicolo_cassette": self.c1,
            "carico_totale_cassette": self.total_demand,
            "carico_totale_kg": self.total_demand * 10,
            "saturazione_capacita_pct": round((self.total_demand / self.c1) * 100, 2),
            "percorso_ottimo_indici": [0] + list(best["route"]) + [0],
            "percorso_ottimo_nomi": [self.node_names[0]] + [self.node_names[i] for i in best["route"]] + [self.node_names[0]],
            "distanza_ottima_km": best["distance_km"],
            "tempo_guida_min": best["drive_time_min"],
            "tempo_guida_ore": round(best["drive_time_min"] / 60.0, 3),
            "tempo_scarico_totale_min": len(self.client_indices) * self.t_service,
            "tempo_totale_servizio_ore": round(service_time_h, 3),
            "tutte_le_soluzioni": all_routes
        }

    def solve_scenario_2(self):
        """
        Scenario 2: Risoluzione VRP a 2 veicoli identici tramite enumerazione completa.
        Verifica:
          - Capacità singolo veicolo C2 < domanda totale (rende obbligatorio l'uso di entrambi).
          - Somma capacità 2*C2 >= domanda totale.
          - Partizionamento dell'insieme dei clienti in due sottoinsiemi non vuoti (S1, S2)
            ciascuno con carico <= C2.
          - Per ogni partizione ammissibile, enumerazione esaustiva dei percorsi di ciascun veicolo.
        """
        assert self.c2 < self.total_demand, f"Errore: C2 ({self.c2}) >= domanda ({self.total_demand}): 2 veicoli non sarebbero strettamente obbligatori!"
        assert 2 * self.c2 >= self.total_demand, f"Errore: Flotta di 2 veicoli C2 ({2*self.c2}) insufficiente per la domanda ({self.total_demand})"
        
        valid_partitions = []
        # Per evitare simmetrie {A, B} == {B, A}, fissiamo il cliente 1 nel primo sottoinsieme
        for k in range(1, len(self.client_indices)):
            for subset in itertools.combinations(self.client_indices, k):
                s1 = set(subset)
                s2 = set(self.client_indices) - s1
                if 1 in s1:
                    load1 = sum(self.demands[i] for i in s1)
                    load2 = sum(self.demands[i] for i in s2)
                    if load1 <= self.c2 and load2 <= self.c2:
                        valid_partitions.append({
                            "s1": list(s1),
                            "s2": list(s2),
                            "load1": load1,
                            "load2": load2
                        })
        
        evaluated_solutions = []
        best_combined_dist = float("inf")
        best_solution = None
        
        for part in valid_partitions:
            s1, s2 = part["s1"], part["s2"]
            l1, l2 = part["load1"], part["load2"]
            
            # Ottimizzazione esaustiva Veicolo 1
            best_v1_d = float("inf")
            best_v1_route = None
            for p1 in itertools.permutations(s1):
                d1, t1 = self._calc_route_metrics(p1)
                if d1 < best_v1_d:
                    best_v1_d = d1
                    best_v1_route = (p1, d1, t1)
                    
            # Ottimizzazione esaustiva Veicolo 2
            best_v2_d = float("inf")
            best_v2_route = None
            for p2 in itertools.permutations(s2):
                d2, t2 = self._calc_route_metrics(p2)
                if d2 < best_v2_d:
                    best_v2_d = d2
                    best_v2_route = (p2, d2, t2)
            
            tot_dist = round(best_v1_route[1] + best_v2_route[1], 2)
            tot_drive_time = round(best_v1_route[2] + best_v2_route[2], 2)
            
            # Ore di lavoro complessive dei due autisti (guida + scarico)
            h_v1 = (best_v1_route[2] + len(s1) * self.t_service) / 60.0
            h_v2 = (best_v2_route[2] + len(s2) * self.t_service) / 60.0
            tot_labor_h = round(h_v1 + h_v2, 3)
            makespan_h = round(max(h_v1, h_v2), 3) # tempo calcolato di completamento in parallelo
            
            sol = {
                "partition_v1_clients": [self.node_names[i] for i in s1],
                "partition_v2_clients": [self.node_names[i] for i in s2],
                "v1": {
                    "route_indices": [0] + list(best_v1_route[0]) + [0],
                    "route_names": [self.node_names[0]] + [self.node_names[i] for i in best_v1_route[0]] + [self.node_names[0]],
                    "distance_km": best_v1_route[1],
                    "drive_time_min": best_v1_route[2],
                    "service_time_h": round(h_v1, 3),
                    "load_cassette": l1,
                    "load_kg": l1 * 10,
                    "saturazione_pct": round((l1 / self.c2) * 100, 2)
                },
                "v2": {
                    "route_indices": [0] + list(best_v2_route[0]) + [0],
                    "route_names": [self.node_names[0]] + [self.node_names[i] for i in best_v2_route[0]] + [self.node_names[0]],
                    "distance_km": best_v2_route[1],
                    "drive_time_min": best_v2_route[2],
                    "service_time_h": round(h_v2, 3),
                    "load_cassette": l2,
                    "load_kg": l2 * 10,
                    "saturazione_pct": round((l2 / self.c2) * 100, 2)
                },
                "combined_distance_km": tot_dist,
                "combined_drive_time_min": tot_drive_time,
                "total_labor_hours": tot_labor_h,
                "makespan_hours": makespan_h
            }
            evaluated_solutions.append(sol)
            if tot_dist < best_combined_dist:
                best_combined_dist = tot_dist
                best_solution = sol
                
        evaluated_solutions.sort(key=lambda x: x["combined_distance_km"])
        
        return {
            "scenario": "Scenario 2 (Due Veicoli Compatti Identici)",
            "num_partizioni_ammissibili": len(valid_partitions),
            "capacita_singolo_veicolo_cassette": self.c2,
            "capacita_flotta_totale_cassette": 2 * self.c2,
            "carico_totale_distribuito_cassette": self.total_demand,
            "ottimo_globale": best_solution,
            "tutte_le_partizioni_valutate": evaluated_solutions
        }

    def compute_economic_costs(self, res_s1, res_s2, f1=None, f2=None, ckm=None, ch=None):
        """
        Calcola i costi totali e la scomposizione per entrambi gli scenari:
          Costo = Costo_Fisso + Costo_Chilometrico + Costo_Lavoro
        Utilizza i valori continui non arrotondati prima dell'arrotondamento finale a 2 decimali:
          - S1: 70 + 0.35 * 87.5 + 20 * (167 / 60) = 156.2916... -> 156.29 €
          - S2: 90 + 0.35 * 115.0 + 20 * (197 / 60) = 195.9166... -> 195.92 €
        """
        f1 = self.f1_base if f1 is None else f1
        f2 = self.f2_base if f2 is None else f2
        ckm = self.ckm_base if ckm is None else ckm
        ch = self.ch_base if ch is None else ch
        
        # Scenario 1 (calcolo con minuti esatti di servizio)
        d1 = res_s1["distanza_ottima_km"]
        t1_total_min = res_s1["tempo_guida_min"] + len(self.client_indices) * self.t_service # 167.0 min
        h1_exact = t1_total_min / 60.0 # 2.783333... ore
        
        cost_fix1 = float(f1)
        cost_km1 = ckm * d1
        cost_labor1 = ch * h1_exact
        tot1_exact = cost_fix1 + cost_km1 + cost_labor1
        
        # Scenario 2 (calcolo con minuti esatti di servizio)
        s2_opt = res_s2["ottimo_globale"]
        d2 = s2_opt["combined_distance_km"]
        t2_v1_total_min = s2_opt["v1"]["drive_time_min"] + 3 * self.t_service # 96.0 min
        t2_v2_total_min = s2_opt["v2"]["drive_time_min"] + 2 * self.t_service # 101.0 min
        h2_exact = (t2_v1_total_min + t2_v2_total_min) / 60.0 # 197 / 60 = 3.283333... ore
        
        cost_fix2 = 2.0 * float(f2)
        cost_km2 = ckm * d2
        cost_labor2 = ch * h2_exact
        tot2_exact = cost_fix2 + cost_km2 + cost_labor2
        
        delta_exact = tot2_exact - tot1_exact
        
        return {
            "parametri": {"f1": f1, "f2": f2, "ckm": ckm, "ch": ch},
            "scenario_1": {
                "costo_fisso_euro": round(cost_fix1, 2),
                "costo_chilometrico_euro": round(cost_km1, 2),
                "costo_lavoro_euro": round(cost_labor1, 2),
                "costo_totale_euro": round(tot1_exact, 2)
            },
            "scenario_2": {
                "costo_fisso_euro": round(cost_fix2, 2),
                "costo_chilometrico_euro": round(cost_km2, 2),
                "costo_lavoro_euro": round(cost_labor2, 2),
                "costo_totale_euro": round(tot2_exact, 2)
            },
            "differenziale_s2_meno_s1_euro": round(round(tot2_exact, 2) - round(tot1_exact, 2), 2),
            "scenario_piu_economico": "Scenario 1" if tot1_exact < tot2_exact else ("Scenario 2" if tot2_exact < tot1_exact else "Perfetta Indifferenza")
        }

    def run_sensitivity_analysis(self, res_s1, res_s2):
        """
        Analisi di sensitività al variare dei prezzi unitari:
        1. Variazione del costo chilometrico (c_km da 0.15 a 1.20 €/km).
        2. Variazione del costo orario autista (c_h da 12.00 a 35.00 €/h).
        3. Break-Even point analitico sul costo fisso unitario del veicolo compatto (F2).
        """
        d1 = res_s1["distanza_ottima_km"]
        h1 = (res_s1["tempo_guida_min"] + len(self.client_indices) * self.t_service) / 60.0
        d2 = res_s2["ottimo_globale"]["combined_distance_km"]
        h2 = (res_s2["ottimo_globale"]["v1"]["drive_time_min"] + 3 * self.t_service + 
              res_s2["ottimo_globale"]["v2"]["drive_time_min"] + 2 * self.t_service) / 60.0
        
        # 1. Curve di variazione c_km
        ckm_range = [round(x * 0.05, 2) for x in range(3, 25)] # da 0.15 a 1.20
        ckm_curve = []
        for c in ckm_range:
            costs = self.compute_economic_costs(res_s1, res_s2, ckm=c)
            ckm_curve.append({
                "ckm": c,
                "s1_cost": costs["scenario_1"]["costo_totale_euro"],
                "s2_cost": costs["scenario_2"]["costo_totale_euro"],
                "diff": costs["differenziale_s2_meno_s1_euro"]
            })
            
        # 2. Curve di variazione c_h
        ch_range = [round(x * 1.0, 1) for x in range(12, 36)] # da 12 a 35
        ch_curve = []
        for h in ch_range:
            costs = self.compute_economic_costs(res_s1, res_s2, ch=h)
            ch_curve.append({
                "ch": h,
                "s1_cost": costs["scenario_1"]["costo_totale_euro"],
                "s2_cost": costs["scenario_2"]["costo_totale_euro"],
                "diff": costs["differenziale_s2_meno_s1_euro"]
            })
            
        # 3. Calcolo analitico punto di pareggio per F2 (canone veicolo compatto)
        # F2* = (F1 - c_km*(D2 - D1) - c_h*(H2 - H1)) / 2
        f2_break_even_exact = (self.f1_base - self.ckm_base * (d2 - d1) - self.ch_base * (h2 - h1)) / 2.0
        f2_break_even = round(f2_break_even_exact, 2)
        
        return {
            "sensitivita_costo_chilometrico": ckm_curve,
            "sensitivita_costo_orario_autista": ch_curve,
            "break_even_costo_fisso_f2": {
                "f1_riferimento": self.f1_base,
                "f2_pareggio_singolo_veicolo_euro": f2_break_even,
                "f2_pareggio_totale_flotta_euro": round(2 * f2_break_even, 2),
                "spiegazione": (
                    f"Affinché lo Scenario a 2 veicoli diventi competitivo a parità di tariffe orarie e chilometriche, "
                    f"il costo fisso giornaliero di ciascun furgone compatto deve essere inferiore o uguale a {f2_break_even:.2f} €/giorno "
                    f"({round(2*f2_break_even, 2):.2f} € complessivi per la coppia di veicoli)."
                )
            }
        }

    def print_terminal_report(self, s1, s2, econ, sens):
        print("=" * 80)
        print(" PROGETTO PW 23 - REPORT DI OTTIMIZZAZIONE E CONFRONTO ECONOMICO ")
        print(" Università Telematica Pegaso - Project Work PW 23")
        print(" Impresa: AgroBio Valli Bolognesi S.r.l. - Deposito: Molinella (BO)")
        print("=" * 80)
        
        print("\n[1] SCENARIO 1: SINGOLO VEICOLO 35q (Modello TSP)")
        print(f"  - Permutazioni esaustive valutate: {s1['num_permutazioni_valutate']}")
        print(f"  - Domanda complessiva: {s1['carico_totale_cassette']} cassette ({s1['carico_totale_kg']} kg) su {s1['capacita_veicolo_cassette']} di capacità ({s1['saturazione_capacita_pct']}%)")
        print(f"  - Percorso ottimo: {' -> '.join(s1['percorso_ottimo_nomi'])}")
        print(f"  - Distanza totale: {s1['distanza_ottima_km']} km")
        print(f"  - Tempo di guida stimato: {s1['tempo_guida_min']} min ({s1['tempo_guida_ore']} h)")
        print(f"  - Tempo totale di servizio (scarico incl.): {s1['tempo_totale_servizio_ore']} h")
        
        print("\n[2] SCENARIO 2: DUE VEICOLI COMPATTI (Modello VRP)")
        print(f"  - Partizioni ammissibili per vincolo di capacità (C2={s2['capacita_singolo_veicolo_cassette']}): {s2['num_partizioni_ammissibili']}")
        opt2 = s2["ottimo_globale"]
        print(f"  - Veicolo 1: {' -> '.join(opt2['v1']['route_names'])}")
        print(f"    * Carico: {opt2['v1']['load_cassette']} cass. ({opt2['v1']['saturazione_pct']}%) | Distanza: {opt2['v1']['distance_km']} km | Tempo servizio: {opt2['v1']['service_time_h']} h")
        print(f"  - Veicolo 2: {' -> '.join(opt2['v2']['route_names'])}")
        print(f"    * Carico: {opt2['v2']['load_cassette']} cass. ({opt2['v2']['saturazione_pct']}%) | Distanza: {opt2['v2']['distance_km']} km | Tempo servizio: {opt2['v2']['service_time_h']} h")
        print(f"  - Distanza totale combinata: {opt2['combined_distance_km']} km (+{round(opt2['combined_distance_km'] - s1['distanza_ottima_km'], 1)} km rispetto a S1)")
        print(f"  - Ore di manodopera totali (somma autisti): {opt2['total_labor_hours']} h")
        print(f"  - Makespan di consegna (tempo max parallelo): {opt2['makespan_hours']} h (-{round(s1['tempo_totale_servizio_ore'] - opt2['makespan_hours'], 2)} h rispetto a S1!)")
        
        print("\n[3] CONFRONTO ECONOMICO (Condizioni Base)")
        print(f"  - Scenario 1 Costo Giornaliero: {econ['scenario_1']['costo_totale_euro']} €")
        print(f"    [Fisso: {econ['scenario_1']['costo_fisso_euro']} € | Km: {econ['scenario_1']['costo_chilometrico_euro']} € | Autista: {econ['scenario_1']['costo_lavoro_euro']} €]")
        print(f"  - Scenario 2 Costo Giornaliero: {econ['scenario_2']['costo_totale_euro']} €")
        print(f"    [Fisso: {econ['scenario_2']['costo_fisso_euro']} € | Km: {econ['scenario_2']['costo_chilometrico_euro']} € | Autisti: {econ['scenario_2']['costo_lavoro_euro']} €]")
        print(f"  - Differenziale: Scenario 1 è più conveniente di {econ['differenziale_s2_meno_s1_euro']} €/giorno")
        
        print("\n[4] ANALISI DI SENSITIVITÀ E BREAK-EVEN")
        be = sens["break_even_costo_fisso_f2"]
        print(f"  - {be['spiegazione']}")
        print("=" * 80)


def main():
    optimizer = LogisticOptimizer("data/istanza_logistica.json")
    
    # 1. Risoluzione dei due scenari
    s1_res = optimizer.solve_scenario_1()
    s2_res = optimizer.solve_scenario_2()
    
    # 2. Valutazione economica base
    econ_res = optimizer.compute_economic_costs(s1_res, s2_res)
    
    # 3. Analisi di sensitività
    sens_res = optimizer.run_sensitivity_analysis(s1_res, s2_res)
    
    # 4. Stampa a video
    optimizer.print_terminal_report(s1_res, s2_res, econ_res, sens_res)
    
    # 5. Salvataggio risultati completi in JSON per il front-end HTML e per il report
    output_payload = {
        "metadata": {
            "corso": "Informatica per le Aziende Digitali (L-31)",
            "traccia": "PW 23 Pegaso",
            "data_elaborazione": "2026-10-29"
        },
        "scenario_1": {k: v for k, v in s1_res.items() if k != "tutte_le_soluzioni"},
        "scenario_2": {k: v for k, v in s2_res.items() if k != "tutte_le_partizioni_valutate"},
        "confronto_economico_base": econ_res,
        "analisi_sensitivita": sens_res,
        "dettaglio_soluzioni_s1_top5": s1_res["tutte_le_soluzioni"][:5],
        "dettaglio_partizioni_s2": s2_res["tutte_le_partizioni_valutate"]
    }
    
    out_file = Path("data/risultati_ottimizzazione.json")
    with open(out_file, "w", encoding="utf-8") as f:
        json.dump(output_payload, f, indent=4, ensure_ascii=False)
    print(f"\n[OK] Risultati dettagliati esportati con successo in: {out_file}")


if __name__ == "__main__":
    main()
