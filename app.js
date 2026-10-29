/**
 * Project Work Pegaso PW 23 - Script JavaScript per Dashboard Logistica
 * Autore: Nicole Rocchi (Matr. ***REMOVED***)
 * Funzionamento 100% nativo (Vanilla JS) - Nessuna libreria o CDN esterna
 */

// Dati dell'istanza e dei risultati ottimi (calcolati dal solutore Python)
const APP_DATA = {
    nodes: [
        { id: 0, name: "Molinella (BO)", type: "depot", role: "Deposito & Packaging", demand: 0, lat: 44.6186, lon: 11.6698 },
        { id: 1, name: "Baricella (BO)", type: "client", role: "Bottega Bio", demand: 25, lat: 44.6468, lon: 11.5345 },
        { id: 2, name: "Budrio (BO)", type: "client", role: "Coop Natura", demand: 30, lat: 44.5381, lon: 11.5342 },
        { id: 3, name: "Minerbio (BO)", type: "client", role: "Emporio Bassa", demand: 20, lat: 44.6239, lon: 11.4806 },
        { id: 4, name: "Medicina (BO)", type: "client", role: "Bio Market", demand: 35, lat: 44.4839, lon: 11.6372 },
        { id: 5, name: "Argenta (FE)", type: "client", role: "GAS Valli & Reno", demand: 30, lat: 44.6142, lon: 11.8360 }
    ],
    distMatrix: [
        [0.0, 14.5, 17.5, 17.0, 22.0, 16.0],
        [14.5, 0.0, 12.0,  5.0, 20.5, 30.5],
        [17.5, 12.0, 0.0, 14.0, 12.0, 31.0],
        [17.0,  5.0, 14.0,  0.0, 23.0, 33.0],
        [22.0, 20.5, 12.0, 23.0,  0.0, 26.0],
        [16.0, 30.5, 31.0, 33.0, 26.0,  0.0]
    ],
    timeMatrix: [
        [0.0, 18.0, 18.0, 20.0, 27.0, 20.0],
        [18.0, 0.0, 15.0,  8.0, 25.0, 28.0],
        [18.0, 15.0, 0.0, 16.0, 15.0, 28.0],
        [20.0,  8.0, 16.0,  0.0, 25.0, 35.0],
        [27.0, 25.0, 15.0, 25.0,  0.0, 30.0],
        [20.0, 28.0, 28.0, 35.0, 30.0,  0.0]
    ],
    s1: {
        route: [0, 1, 3, 2, 4, 5, 0],
        distKm: 87.5,
        driveTimeMin: 107.0,
        laborHours: 2.783,
        loadBoxes: 140,
        capacity: 150
    },
    s2: {
        v1: {
            route: [0, 1, 3, 2, 0],
            distKm: 51.0,
            driveTimeMin: 60.0,
            laborHours: 1.60,
            loadBoxes: 75,
            capacity: 85
        },
        v2: {
            route: [0, 4, 5, 0],
            distKm: 64.0,
            driveTimeMin: 77.0,
            laborHours: 1.683,
            loadBoxes: 65,
            capacity: 85
        },
        combinedDistKm: 115.0,
        combinedDriveTimeMin: 137.0,
        totalLaborHours: 3.283,
        makespanHours: 1.683
    }
};

// Stato globale della visualizzazione interattiva
let currentView = 's1'; // 's1', 's2', 'both'

// Mapping coordinate geografiche (lat/lon) a spazio SVG (width: 800, height: 460)
function getSvgCoords(lat, lon, width = 800, height = 460) {
    // Bounding box geografica
    const minLat = 44.4600;
    const maxLat = 44.6650;
    const minLon = 11.4500;
    const maxLon = 11.8600;
    
    const padX = 70;
    const padY = 55;
    
    const x = padX + ((lon - minLon) / (maxLon - minLon)) * (width - 2 * padX);
    // Latitudine invertita (maxLat in alto)
    // Riserviamo la fascia inferiore alla legenda, così non copre i nodi
    // e le relative etichette (in particolare Medicina).
    const mapHeight = height - 84;
    const y = mapHeight - padY - ((lat - minLat) / (maxLat - minLat)) * (mapHeight - 2 * padY);
    
    return { x: Math.round(x), y: Math.round(y) };
}

// Disegno del grafo topologico su SVG
function drawRouteMap() {
    const svg = document.getElementById("route-map");
    if (!svg) return;
    
    const width = svg.clientWidth || 800;
    const height = 460;
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    
    let html = `
        <defs>
            <marker id="arrow-s1" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#2563eb" />
            </marker>
            <marker id="arrow-v1" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#d97706" />
            </marker>
            <marker id="arrow-v2" viewBox="0 0 10 10" refX="22" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#7c3aed" />
            </marker>
            <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="1" dy="2" stdDeviation="2" flood-color="#000" flood-opacity="0.15"/>
            </filter>
        </defs>
    `;
    
    // Griglia e sfondo stilizzato
    html += `<rect width="${width}" height="${height}" fill="#f8fafc" />`;
    
    // Archi della viabilità provinciale sottostante (linee sottili tratteggiate grigie)
    for (let i = 0; i < APP_DATA.nodes.length; i++) {
        for (let j = i + 1; j < APP_DATA.nodes.length; j++) {
            const p1 = getSvgCoords(APP_DATA.nodes[i].lat, APP_DATA.nodes[i].lon, width, height);
            const p2 = getSvgCoords(APP_DATA.nodes[j].lat, APP_DATA.nodes[j].lon, width, height);
            html += `<line x1="${p1.x}" y1="${p1.y}" x2="${p2.x}" y2="${p2.y}" stroke="#e2e8f0" stroke-width="1.2" stroke-dasharray="3,3" />`;
        }
    }
    
    // Disegno percorsi attivi in base alla modalità
    if (currentView === 's1' || currentView === 'both') {
        const route = APP_DATA.s1.route;
        for (let i = 0; i < route.length - 1; i++) {
            const p1 = getSvgCoords(APP_DATA.nodes[route[i]].lat, APP_DATA.nodes[route[i]].lon, width, height);
            const p2 = getSvgCoords(APP_DATA.nodes[route[i+1]].lat, APP_DATA.nodes[route[i+1]].lon, width, height);
            const offset = (currentView === 'both') ? -4 : 0;
            html += `<line x1="${p1.x + offset}" y1="${p1.y + offset}" x2="${p2.x + offset}" y2="${p2.y + offset}" stroke="#2563eb" stroke-width="3.5" marker-end="url(#arrow-s1)" opacity="0.9" />`;
        }
    }
    
    if (currentView === 's2' || currentView === 'both') {
        // Veicolo 1 (cluster ovest: 0 -> 1 -> 3 -> 2 -> 0)
        const r1 = APP_DATA.s2.v1.route;
        for (let i = 0; i < r1.length - 1; i++) {
            const p1 = getSvgCoords(APP_DATA.nodes[r1[i]].lat, APP_DATA.nodes[r1[i]].lon, width, height);
            const p2 = getSvgCoords(APP_DATA.nodes[r1[i+1]].lat, APP_DATA.nodes[r1[i+1]].lon, width, height);
            const offset = (currentView === 'both') ? 4 : 0;
            html += `<line x1="${p1.x + offset}" y1="${p1.y + offset}" x2="${p2.x + offset}" y2="${p2.y + offset}" stroke="#d97706" stroke-width="3" marker-end="url(#arrow-v1)" opacity="0.9" />`;
        }
        
        // Veicolo 2 (cluster sud-est: 0 -> 4 -> 5 -> 0)
        const r2 = APP_DATA.s2.v2.route;
        for (let i = 0; i < r2.length - 1; i++) {
            const p1 = getSvgCoords(APP_DATA.nodes[r2[i]].lat, APP_DATA.nodes[r2[i]].lon, width, height);
            const p2 = getSvgCoords(APP_DATA.nodes[r2[i+1]].lat, APP_DATA.nodes[r2[i+1]].lon, width, height);
            const offset = (currentView === 'both') ? 4 : 0;
            html += `<line x1="${p1.x + offset}" y1="${p1.y + offset}" x2="${p2.x + offset}" y2="${p2.y + offset}" stroke="#7c3aed" stroke-width="3" marker-end="url(#arrow-v2)" opacity="0.9" />`;
        }
    }
    
    // Disegno Nodi
    APP_DATA.nodes.forEach(node => {
        const pt = getSvgCoords(node.lat, node.lon, width, height);
        const isDepot = (node.type === 'depot');
        
        if (isDepot) {
            // Deposito (quadrato evidenziato con stella/cerchio)
            html += `
                <g filter="url(#shadow)">
                    <rect x="${pt.x - 14}" y="${pt.y - 14}" width="28" height="28" rx="6" fill="#1b4332" stroke="#52b788" stroke-width="2.5" />
                    <circle cx="${pt.x}" cy="${pt.y}" r="5" fill="#fef08a" />
                    <text x="${pt.x}" y="${pt.y - 20}" text-anchor="middle" font-size="12" font-weight="700" fill="#081c15">${node.name}</text>
                    <text x="${pt.x}" y="${pt.y + 26}" text-anchor="middle" font-size="10" font-weight="600" fill="#1b4332">[DEPOSITO CENTRALE]</text>
                </g>
            `;
        } else {
            // Clienti (cerchio blu con carico)
            const nameX = node.id === 1 ? pt.x - 17 : pt.x;
            const nameAnchor = node.id === 1 ? "end" : "middle";
            const nameY = node.id === 1 ? pt.y - 12 : pt.y - 16;
            const demandX = node.id === 1 ? pt.x - 17 : pt.x;
            const demandAnchor = node.id === 1 ? "end" : "middle";
            const demandY = node.id === 1 ? pt.y - 27 : pt.y + 22;
            html += `
                <g filter="url(#shadow)">
                    <circle cx="${pt.x}" cy="${pt.y}" r="11" fill="#ffffff" stroke="#1f2937" stroke-width="2.5" />
                    <circle cx="${pt.x}" cy="${pt.y}" r="5" fill="#3b82f6" />
                    <text x="${nameX}" y="${nameY}" text-anchor="${nameAnchor}" font-size="11" font-weight="700" fill="#1f2937">${node.name}</text>
                    <text x="${demandX}" y="${demandY}" text-anchor="${demandAnchor}" font-size="10" font-weight="600" fill="#4b5563">${node.demand} cass. (${node.demand*10} kg)</text>
                </g>
            `;
        }
    });
    
    // Legenda compatta nella fascia inferiore riservata, sotto tutti i nodi.
    const legendWidth = Math.min(265, width - 32);
    const legendX = 16;
    const legendY = height - 72;
    html += `
        <g transform="translate(${legendX}, ${legendY})">
            <rect width="${legendWidth}" height="70" rx="7" fill="#ffffff" fill-opacity="0.97" stroke="#cbd5e1" stroke-width="1.2" />
            <text x="12" y="14" font-size="10" font-weight="700" fill="#1e293b">LEGENDA TRACCIATI</text>
            <line x1="14" y1="28" x2="38" y2="28" stroke="#2563eb" stroke-width="3" />
            <text x="47" y="32" font-size="9" fill="#1e293b">S1: Veicolo singolo (87,5 km)</text>
            <line x1="14" y1="45" x2="38" y2="45" stroke="#d97706" stroke-width="3" />
            <text x="47" y="49" font-size="9" fill="#1e293b">S2: V1 Ovest (51 km)</text>
            <line x1="14" y1="62" x2="38" y2="62" stroke="#7c3aed" stroke-width="3" />
            <text x="47" y="66" font-size="9" fill="#1e293b">S2: V2 Sud-Est (64 km)</text>
        </g>
    `;
    
    svg.innerHTML = html;
}

// Aggiorna le schede del percorso attivo
function updateRouteInfo() {
    const container = document.getElementById("route-details-panel");
    if (!container) return;
    
    if (currentView === 's1') {
        container.innerHTML = `
            <div class="stat-box s1-accent">
                <div class="stat-label">Scenario 1 - Singolo Veicolo 35q (TSP)</div>
                <div class="stat-value">87.5 km</div>
                <div class="stat-sub">Tempo guida: 1 ora e 47 minuti | Servizio totale: 2 ore e 47 minuti</div>
            </div>
            <div style="margin-top: 0.75rem;">
                <h4 style="font-size: 0.9rem; margin-bottom: 0.5rem; color: #1e3a8a;">Sequenza tappe del tour ottimo:</h4>
                <div class="route-step-card"><strong>Tappa 1:</strong> Molinella (BO) &rarr; Baricella (BO) [14.5 km, 18 min] | Scarico 25 cass. (250 kg)</div>
                <div class="route-step-card"><strong>Tappa 2:</strong> Baricella (BO) &rarr; Minerbio (BO) [5.0 km, 8 min] | Scarico 20 cass. (200 kg)</div>
                <div class="route-step-card"><strong>Tappa 3:</strong> Minerbio (BO) &rarr; Budrio (BO) [14.0 km, 16 min] | Scarico 30 cass. (300 kg)</div>
                <div class="route-step-card"><strong>Tappa 4:</strong> Budrio (BO) &rarr; Medicina (BO) [12.0 km, 15 min] | Scarico 35 cass. (350 kg)</div>
                <div class="route-step-card"><strong>Tappa 5:</strong> Medicina (BO) &rarr; Argenta (FE) [26.0 km, 30 min] | Scarico 30 cass. (300 kg)</div>
                <div class="route-step-card"><strong>Rientro:</strong> Argenta (FE) &rarr; Molinella (BO) [16.0 km, 20 min] | Scarico completato</div>
            </div>
            <div class="callout info" style="margin-top: 0.5rem;">
                <strong>Verifica vincolo:</strong> Carico totale = 140 cassette (1.400 kg) &le; Capacit&agrave; 150 cassette (1.500 kg di portata utile netta). Saturazione al 93.3% (margine residuo: 10 cassette / 100 kg).
            </div>
        `;
    } else if (currentView === 's2') {
        container.innerHTML = `
            <div class="grid-2">
                <div class="stat-box s2-accent">
                    <div class="stat-label">Veicolo 1 (Cluster Ovest)</div>
                    <div class="stat-value">51.0 km</div>
                    <div class="stat-sub">Tempo guida: 1 ora | Servizio: 1 ora e 36 minuti | Carico: 75/85 cass. (88.2%)</div>
                </div>
                <div class="stat-box" style="border-left: 4px solid #7c3aed; background-color: #faf5ff;">
                    <div class="stat-label">Veicolo 2 (Cluster Sud-Est)</div>
                    <div class="stat-value">64.0 km</div>
                    <div class="stat-sub">Tempo guida: 1 ora e 17 minuti | Servizio: 1 ora e 41 minuti | Carico: 65/85 cass. (76.5%)</div>
                </div>
            </div>
            <div style="margin-top: 0.75rem;">
                <h4 style="font-size: 0.9rem; margin-bottom: 0.5rem; color: #78350f;">Itinerari dei due veicoli:</h4>
                <div class="route-step-card" style="border-left-color: #d97706;">
                    <strong>V1 (Ovest):</strong> Molinella &rarr; Baricella (25 c.) &rarr; Minerbio (20 c.) &rarr; Budrio (30 c.) &rarr; Molinella
                    <div style="font-size: 0.8rem; color: #64748b;">Distanza: 51.0 km | Tempo: 1 ora di guida + 36 min di scarico = 1 ora e 36 minuti</div>
                </div>
                <div class="route-step-card" style="border-left-color: #7c3aed;">
                    <strong>V2 (Sud-Est):</strong> Molinella &rarr; Medicina (35 c.) &rarr; Argenta (30 c.) &rarr; Molinella
                    <div style="font-size: 0.8rem; color: #64748b;">Distanza: 64.0 km | Tempo: 1 ora e 17 min di guida + 24 min di scarico = 1 ora e 41 minuti</div>
                </div>
            </div>
            <div class="callout warning" style="margin-top: 0.5rem;">
                <strong>Vantaggio Temporale (Makespan):</strong> Entrambi i veicoli operano in contemporanea: tutte le consegne terminano in <strong>1h 41m</strong> (101 min), anticipando il completamento di <strong>66 minuti</strong> rispetto allo Scenario 1! Con partenza alle ore 07:30, il rientro avviene alle 09:11 anzich&eacute; alle 10:17 (confronto condizionato agli orari effettivi dei singoli clienti).
            </div>
        `;
    } else {
        container.innerHTML = `
            <div class="grid-2">
                <div class="stat-box s1-accent">
                    <div class="stat-label">Scenario 1 (1 Veicolo 35q)</div>
                    <div class="stat-value">87.5 km</div>
                    <div class="stat-sub">Tempo servizio: 2 ore e 47 minuti | Costo chilometrico minore</div>
                </div>
                <div class="stat-box s2-accent">
                    <div class="stat-label">Scenario 2 (2 Veicoli compatti)</div>
                    <div class="stat-value">115.0 km</div>
                    <div class="stat-sub">Completamento: 1 ora e 41 minuti (-39.5%) | Freschezza & Rapidit&agrave;</div>
                </div>
            </div>
            <div class="table-responsive" style="margin-top: 0.75rem;">
                <table class="data-table">
                    <thead>
                        <tr><th>Parametro Operativo</th><th>Scenario 1 (1 Mezzo)</th><th>Scenario 2 (2 Mezzi)</th><th>Differenziale</th></tr>
                    </thead>
                    <tbody>
                        <tr><td>Distanza totale</td><td><strong>87.5 km</strong></td><td>115.0 km</td><td>+27.5 km (+31.4%)</td></tr>
                        <tr><td>Tempo di guida complessivo</td><td><strong>1 ora e 47 minuti</strong></td><td>2 ore e 17 minuti</td><td>+30 minuti (+28.0%)</td></tr>
                        <tr><td>Ore lavoro autisti retribuite</td><td><strong>2 ore e 47 minuti</strong></td><td>3 ore e 17 minuti</td><td>+30 minuti (+18.0%)</td></tr>
                        <tr><td>Tempo completamento servizio</td><td>2 ore e 47 minuti</td><td><strong>1 ora e 41 minuti</strong></td><td><strong>-66 minuti (-39.5%)</strong></td></tr>
                        <tr><td>Capacit&agrave; residua flotta</td><td>20 cassette (12.5%)</td><td>30 cassette (17.6%)</td><td>+10 cassette</td></tr>
                    </tbody>
                </table>
            </div>
        `;
    }
}

// Calcolo dinamico dei costi con i cursori (sliders)
function recalculateCosts() {
    const ckm = parseFloat(document.getElementById("slider-ckm").value);
    const ch = parseFloat(document.getElementById("slider-ch").value);
    const f1 = parseFloat(document.getElementById("slider-f1").value);
    const f2 = parseFloat(document.getElementById("slider-f2").value);
    
    // Aggiorna etichette slider
    document.getElementById("val-ckm").innerText = `${ckm.toFixed(2)} €/km`;
    document.getElementById("val-ch").innerText = `${ch.toFixed(2)} €/h`;
    document.getElementById("val-f1").innerText = `${f1.toFixed(1)} €/giorno`;
    document.getElementById("val-f2").innerText = `${f2.toFixed(1)} €/giorno`;
    
    // Scenario 1 (calcolo con valori continui non arrotondati)
    const d1 = APP_DATA.s1.distKm;
    const t1_min = APP_DATA.s1.driveTimeMin + 5 * 12.0; // 167 min
    const h1_exact = t1_min / 60.0;
    const costFix1 = f1;
    const costKm1 = ckm * d1;
    const costLabor1 = ch * h1_exact;
    const tot1 = costFix1 + costKm1 + costLabor1; // 156.2916... -> 156.29 €
    
    // Scenario 2 (calcolo con valori continui non arrotondati)
    const d2 = APP_DATA.s2.combinedDistKm;
    const t2_min = (APP_DATA.s2.v1.driveTimeMin + 3 * 12.0) + (APP_DATA.s2.v2.driveTimeMin + 2 * 12.0); // 197 min
    const h2_exact = t2_min / 60.0;
    const costFix2 = 2 * f2;
    const costKm2 = ckm * d2;
    const costLabor2 = ch * h2_exact;
    const tot2 = costFix2 + costKm2 + costLabor2; // 195.9166... -> 195.92 €
    
    const delta = tot2 - tot1; // 39.625... -> 39.63 €
    
    // Output a video
    document.getElementById("cost-s1-tot").innerText = `${tot1.toFixed(2)} €`;
    document.getElementById("cost-s1-fix").innerText = `${costFix1.toFixed(2)} €`;
    document.getElementById("cost-s1-km").innerText = `${costKm1.toFixed(2)} €`;
    document.getElementById("cost-s1-labor").innerText = `${costLabor1.toFixed(2)} €`;
    
    document.getElementById("cost-s2-tot").innerText = `${tot2.toFixed(2)} €`;
    document.getElementById("cost-s2-fix").innerText = `${costFix2.toFixed(2)} €`;
    document.getElementById("cost-s2-km").innerText = `${costKm2.toFixed(2)} €`;
    document.getElementById("cost-s2-labor").innerText = `${costLabor2.toFixed(2)} €`;
    
    const deltaEl = document.getElementById("cost-delta-badge");
    if (delta > 0) {
        deltaEl.className = "callout success";
        deltaEl.innerHTML = `<strong>Scenario 1 &egrave; pi&ugrave; conveniente di ${delta.toFixed(2)} &euro;/giorno</strong> (+${((delta/tot1)*100).toFixed(1)}% rispetto a S1).`;
    } else if (delta < 0) {
        deltaEl.className = "callout success";
        deltaEl.style.backgroundColor = "#faf5ff";
        deltaEl.style.borderLeftColor = "#7c3aed";
        deltaEl.innerHTML = `<strong>Scenario 2 &egrave; pi&ugrave; conveniente di ${Math.abs(delta).toFixed(2)} &euro;/giorno</strong> grazie ai minori costi fissi!`;
    } else {
        deltaEl.className = "callout warning";
        deltaEl.innerHTML = `<strong>Punto di perfetto pareggio economico (Break-Even)!</strong> Entrambi gli scenari hanno lo stesso costo giornaliero di ${tot1.toFixed(2)} &euro;.`;
    }
    
    // Break-even analitico di F2 con i parametri ckm e ch correnti
    const f2_be = (f1 - ckm * (d2 - d1) - ch * (h2_exact - h1_exact)) / 2.0;
    document.getElementById("dynamic-f2-be").innerText = `${f2_be.toFixed(2)} €/giorno`;
    
    drawCostBars(costFix1, costKm1, costLabor1, costFix2, costKm2, costLabor2);
    drawSensitivityCanvas(ckm, ch, f1, f2);
}

// Disegno istogramma a barre per confronto componenti di costo
function drawCostBars(fix1, km1, lab1, fix2, km2, lab2) {
    const container = document.getElementById("cost-bars-container");
    if (!container) return;
    
    const tot1 = fix1 + km1 + lab1;
    const tot2 = fix2 + km2 + lab2;
    const maxVal = Math.max(tot1, tot2) * 1.1;
    
    function makeBar(label, fix, km, lab, tot, colorClass) {
        const pFix = (fix / tot) * 100;
        const pKm = (km / tot) * 100;
        const pLab = (lab / tot) * 100;
        const barWidth = (tot / maxVal) * 100;
        
        return `
            <div style="margin-bottom: 1.25rem;">
                <div style="display: flex; justify-content: space-between; font-size: 0.88rem; font-weight: 600; margin-bottom: 4px;">
                    <span>${label}</span>
                    <span>${tot.toFixed(2)} €</span>
                </div>
                <div style="width: 100%; height: 26px; background-color: #f1f5f9; border-radius: 6px; overflow: hidden; display: flex;">
                    <div style="width: ${(fix/maxVal)*100}%; background-color: #64748b; title='Fisso: ${fix.toFixed(2)}€'" title="Costo Fisso: ${fix.toFixed(2)}€"></div>
                    <div style="width: ${(km/maxVal)*100}%; background-color: #0284c7; title='Km: ${km.toFixed(2)}€'" title="Costo Km: ${km.toFixed(2)}€"></div>
                    <div style="width: ${(lab/maxVal)*100}%; background-color: #10b981; title='Lavoro: ${lab.toFixed(2)}€'" title="Costo Autisti: ${lab.toFixed(2)}€"></div>
                </div>
                <div style="display: flex; gap: 1rem; font-size: 0.75rem; color: #64748b; margin-top: 3px;">
                    <span><span style="color:#64748b;">&#9632;</span> Fisso: ${fix.toFixed(2)}€</span>
                    <span><span style="color:#0284c7;">&#9632;</span> Km: ${km.toFixed(2)}€</span>
                    <span><span style="color:#10b981;">&#9632;</span> Lavoro: ${lab.toFixed(2)}€</span>
                </div>
            </div>
        `;
    }
    
    container.innerHTML = makeBar("Scenario 1 (1 Mezzo 35q)", fix1, km1, lab1, tot1, "s1") +
                          makeBar("Scenario 2 (2 Mezzi Compatti)", fix2, km2, lab2, tot2, "s2");
}

// Disegno della curva di sensitività su Canvas HTML5 nativo
function drawSensitivityCanvas(currentCkm, currentCh, currentF1, currentF2) {
    const canvas = document.getElementById("sensitivity-canvas");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const width = canvas.width;
    const height = canvas.height;
    
    ctx.clearRect(0, 0, width, height);
    
    const padL = 50, padR = 25, padT = 30, padB = 40;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;
    
    // Asse X: c_km da 0.15 a 1.00 €/km
    const minCkm = 0.15, maxCkm = 1.00;
    // Asse Y: da 100 a 280 €
    const minY = 100, maxY = 280;
    
    function toX(c) { return padL + ((c - minCkm) / (maxCkm - minCkm)) * plotW; }
    function toY(v) { return padT + plotH - ((v - minY) / (maxY - minY)) * plotH; }
    
    // Griglia
    ctx.strokeStyle = "#e2e8f0";
    ctx.lineWidth = 1;
    for (let c = 0.2; c <= 1.0; c += 0.2) {
        ctx.beginPath();
        ctx.moveTo(toX(c), padT);
        ctx.lineTo(toX(c), padT + plotH);
        ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = "10px sans-serif";
        ctx.fillText(c.toFixed(1) + "€", toX(c) - 10, padT + plotH + 16);
    }
    for (let yVal = 120; yVal <= 260; yVal += 40) {
        ctx.beginPath();
        ctx.moveTo(padL, toY(yVal));
        ctx.lineTo(padL + plotW, toY(yVal));
        ctx.stroke();
        ctx.fillStyle = "#64748b";
        ctx.font = "10px sans-serif";
        ctx.fillText(yVal + "€", padL - 35, toY(yVal) + 3);
    }
    
    // Etichette assi
    ctx.fillStyle = "#1e293b";
    ctx.font = "11px sans-serif";
    ctx.fillText("Costo chilometrico (€/km)", padL + plotW / 2 - 50, height - 10);
    ctx.save();
    ctx.rotate(-Math.PI / 2);
    ctx.fillText("Costo totale giornaliero (€)", -height / 2 - 40, 16);
    ctx.restore();
    
    const d1 = APP_DATA.s1.distKm;
    const h1 = APP_DATA.s1.laborHours;
    const d2 = APP_DATA.s2.combinedDistKm;
    const h2 = APP_DATA.s2.totalLaborHours;
    
    // Curva S1 (Blu)
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let c = minCkm; c <= maxCkm; c += 0.05) {
        const cost1 = currentF1 + c * d1 + currentCh * h1;
        const x = toX(c);
        const y = toY(cost1);
        if (c === minCkm) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    
    // Curva S2 (Arancione/Viola)
    ctx.strokeStyle = "#d97706";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let c = minCkm; c <= maxCkm; c += 0.05) {
        const cost2 = 2 * currentF2 + c * d2 + currentCh * h2;
        const x = toX(c);
        const y = toY(cost2);
        if (c === minCkm) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
    }
    ctx.stroke();
    
    // Punto corrente
    const curY1 = toY(currentF1 + currentCkm * d1 + currentCh * h1);
    const curY2 = toY(2 * currentF2 + currentCkm * d2 + currentCh * h2);
    const curX = toX(currentCkm);
    
    ctx.fillStyle = "#2563eb";
    ctx.beginPath();
    ctx.arc(curX, curY1, 5, 0, Math.PI * 2);
    ctx.fill();
    
    ctx.fillStyle = "#d97706";
    ctx.beginPath();
    ctx.arc(curX, curY2, 5, 0, Math.PI * 2);
    ctx.fill();
    
    // Legenda interna
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(padL + 10, padT + 10, 180, 50);
    ctx.strokeStyle = "#cbd5e1";
    ctx.strokeRect(padL + 10, padT + 10, 180, 50);
    
    ctx.fillStyle = "#2563eb";
    ctx.fillRect(padL + 20, padT + 22, 16, 4);
    ctx.fillStyle = "#1e293b";
    ctx.font = "11px sans-serif";
    ctx.fillText("Scenario 1 (87.5 km)", padL + 44, padT + 27);
    
    ctx.fillStyle = "#d97706";
    ctx.fillRect(padL + 20, padT + 42, 16, 4);
    ctx.fillStyle = "#1e293b";
    ctx.fillText("Scenario 2 (115.0 km)", padL + 44, padT + 47);
}

// Inizializzazione eventi al caricamento DOM
document.addEventListener("DOMContentLoaded", () => {
    // Pulsanti cambio vista mappa
    document.querySelectorAll(".btn-tab").forEach(btn => {
        btn.addEventListener("click", (event) => {
            const selectedButton = event.currentTarget;
            document.querySelectorAll(".btn-tab").forEach(button => button.classList.remove("active"));
            selectedButton.classList.add("active");
            currentView = selectedButton.getAttribute("data-view");
            drawRouteMap();
            updateRouteInfo();
        });
    });
    
    // Ascoltatori slider
    ["slider-ckm", "slider-ch", "slider-f1", "slider-f2"].forEach(id => {
        const el = document.getElementById(id);
        if (el) {
            el.addEventListener("input", recalculateCosts);
        }
    });
    
    // Responsive redraw su ridimensionamento finestra
    window.addEventListener("resize", () => {
        drawRouteMap();
        recalculateCosts();
    });

    // Render iniziale dopo aver collegato i controlli, così un errore in un
    // grafico non impedisce ai pulsanti della mappa di continuare a funzionare.
    drawRouteMap();
    updateRouteInfo();
    recalculateCosts();
});
