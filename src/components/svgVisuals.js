// Visualizaciones SVG interactivas hechas a mano (sin librerías externas)
// 1. Diagrama As-Is Legacy (04_Arquitectura_AsIs_Legacy.svg)
// 2. Grafo Interactivo de Trazabilidad (Etapa 7)
// 3. Diagrama de Ensamblaje Multi-Repo + CI/CD (Consumo Onboarding)
// 4. Mapa Hemisférico Diseño <-> Consumo

export function renderAsIsDiagramSvg() {
  return `
  <div style="background:#ffffff;border:1px solid #e5e5e0;border-radius:8px;padding:10px;overflow-x:auto;">
    <svg viewBox="0 0 860 300" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Arquitectura As-Is Legacy UC-042" style="width:100%;height:auto;display:block;">
      <defs>
        <marker id="arrow-asis" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#52525b"/>
        </marker>
      </defs>
      <text x="18" y="24" fill="#b45309" font-family="monospace" font-size="11.5" font-weight="bold">DIAGRAMA VISUAL REPORTADO (AS-IS LEGACY) — 04_Arquitectura_AsIs_Legacy.svg</text>

      <rect x="24" y="48" width="185" height="54" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/>
      <text x="116" y="71" text-anchor="middle" fill="#92400e" font-size="12" font-weight="bold">Core Oracle (CRED)</text>
      <text x="116" y="89" text-anchor="middle" fill="#52525b" font-family="monospace" font-size="10">T_CRED_SALDOS + OFICINAS</text>

      <rect x="24" y="124" width="185" height="54" rx="8" fill="#fffbeb" stroke="#d97706" stroke-width="1.5"/>
      <text x="116" y="147" text-anchor="middle" fill="#92400e" font-size="12" font-weight="bold">SFTP Regulador</text>
      <text x="116" y="165" text-anchor="middle" fill="#52525b" font-family="monospace" font-size="10">tasas_ref_YYYYMM.txt</text>

      <rect x="24" y="200" width="185" height="54" rx="8" fill="#fff1f2" stroke="#be123c" stroke-dasharray="4 3" stroke-width="1.5"/>
      <text x="116" y="223" text-anchor="middle" fill="#9f1239" font-size="12" font-weight="bold">Archivo Manual Correo</text>
      <text x="116" y="241" text-anchor="middle" fill="#52525b" font-family="monospace" font-size="10">ajustes_finmes.csv</text>

      <rect x="292" y="90" width="230" height="122" rx="10" fill="#f5f3ff" stroke="#6d28d9" stroke-width="1.8"/>
      <text x="407" y="118" text-anchor="middle" fill="#5b21b6" font-size="13" font-weight="bold">Servidor ETL Software X</text>
      <text x="407" y="140" text-anchor="middle" fill="#6d28d9" font-family="monospace" font-size="11">Job: EXT_CARTERA_MENSUAL.dsx</text>
      <text x="407" y="164" text-anchor="middle" fill="#52525b" font-size="10.5">Filtros + Lookup Tasas/Ajustes</text>
      <text x="407" y="184" text-anchor="middle" fill="#52525b" font-size="10.5">Cálculo MORA_PONDERADA</text>

      <rect x="598" y="110" width="235" height="82" rx="10" fill="#ecfdf5" stroke="#047857" stroke-width="1.8"/>
      <text x="715" y="138" text-anchor="middle" fill="#065f46" font-size="12.5" font-weight="bold">BD Staging / Datamart</text>
      <text x="715" y="159" text-anchor="middle" fill="#047857" font-family="monospace" font-size="11">DM_CARTERA_CONSOLIDADA</text>
      <text x="715" y="179" text-anchor="middle" fill="#52525b" font-size="10">Consumido por Riesgos (UC-089)</text>

      <path d="M 209 75 C 250 75, 250 124, 290 124" fill="none" stroke="#52525b" stroke-width="1.5" marker-end="url(#arrow-asis)"/>
      <path d="M 209 151 L 290 151" fill="none" stroke="#52525b" stroke-width="1.5" marker-end="url(#arrow-asis)"/>
      <path d="M 209 227 C 250 227, 250 180, 290 180" fill="none" stroke="#be123c" stroke-dasharray="4 3" stroke-width="1.5" marker-end="url(#arrow-asis)"/>
      <path d="M 522 151 L 596 151" fill="none" stroke="#047857" stroke-width="1.8" marker-end="url(#arrow-asis)"/>

      <text x="24" y="284" fill="#71717a" font-size="11">En el Paso 2, el extractor visual convierte estas cajas y flechas en relaciones dirigidas explícitas.</text>
    </svg>
  </div>`;
}

export function renderTraceabilityGraphSvg(graph, selectedNodeId) {
  const palette = {
    doc: { fill: '#231b10', stroke: '#f59e0b', text: '#fde68a' },
    legacy: { fill: '#221735', stroke: '#a78bfa', text: '#ddd6fe' },
    entity: { fill: '#0e2923', stroke: '#10b981', text: '#a7f3d0' },
    gap: { fill: '#2e1019', stroke: '#f43f5e', text: '#fecdd3' },
    code: { fill: '#0c2330', stroke: '#22d3ee', text: '#a5f3fc' },
    table: { fill: '#17253a', stroke: '#60a5fa', text: '#bfdbfe' }
  };

  const edgeColors = {
    match: '#10b981',
    anchor: '#22d3ee',
    cicd: '#38bdf8',
    gap: '#f59e0b',
    missing: '#f43f5e',
    table: '#a78bfa'
  };

  const nodeById = Object.fromEntries(graph.nodes.map((n) => [n.id, n]));
  const connected = new Set();
  if (selectedNodeId) {
    connected.add(selectedNodeId);
    graph.edges.forEach((e) => {
      if (e.from === selectedNodeId) connected.add(e.to);
      if (e.to === selectedNodeId) connected.add(e.from);
    });
  }

  const edgesSvg = graph.edges
    .map((e) => {
      const a = nodeById[e.from];
      const b = nodeById[e.to];
      if (!a || !b) return '';
      const isHighlighted = !selectedNodeId || e.from === selectedNodeId || e.to === selectedNodeId;
      const stroke = edgeColors[e.type] || '#64748b';
      const dash = e.type === 'missing' ? '5 4' : e.type === 'gap' ? '3 3' : '';
      const opacity = isHighlighted ? 0.92 : 0.16;
      const x1 = a.x + 74;
      const y1 = a.y;
      const x2 = b.x - 74;
      const y2 = b.y;
      const mx = (x1 + x2) / 2;
      const my = (y1 + y2) / 2;
      return `
        <g opacity="${opacity}">
          <path d="M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}" fill="none" stroke="${stroke}" stroke-width="${isHighlighted && selectedNodeId ? 2.2 : 1.4}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>
          ${isHighlighted && selectedNodeId ? `<rect x="${mx - 34}" y="${my - 9}" width="68" height="16" rx="4" fill="#090d16" stroke="${stroke}" stroke-width="0.8"/><text x="${mx}" y="${my + 3}" text-anchor="middle" fill="${stroke}" font-family="monospace" font-size="9">${e.label}</text>` : ''}
        </g>`;
    })
    .join('');

  const nodesSvg = graph.nodes
    .map((n) => {
      const style = palette[n.group] || palette.doc;
      const isSelected = n.id === selectedNodeId;
      const isDim = selectedNodeId && !connected.has(n.id);
      const lines = n.label.split('\n');
      return `
        <g class="graph-node" data-node-id="${n.id}" opacity="${isDim ? 0.28 : 1}">
          <rect x="${n.x - 74}" y="${n.y - 25}" width="148" height="50" rx="9" fill="${style.fill}" stroke="${isSelected ? '#ffffff' : style.stroke}" stroke-width="${isSelected ? 2.6 : 1.5}"/>
          <text x="${n.x}" y="${n.y - 4}" text-anchor="middle" fill="${style.text}" font-size="11" font-weight="700">${lines[0]}</text>
          ${lines[1] ? `<text x="${n.x}" y="${n.y + 12}" text-anchor="middle" fill="#cbd5e1" font-family="monospace" font-size="9.5">${lines[1]}</text>` : ''}
        </g>`;
    })
    .join('');

  return `
    <div class="svg-stage">
      <svg viewBox="0 0 925 520" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Grafo interactivo de trazabilidad UC-042">
        <text x="95" y="24" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="10.5" font-weight="bold">1. FUENTES &amp; LEGACY</text>
        <text x="335" y="24" text-anchor="middle" fill="#34d399" font-family="monospace" font-size="10.5" font-weight="bold">2. MATCH &amp; BRECHAS</text>
        <text x="590" y="24" text-anchor="middle" fill="#22d3ee" font-family="monospace" font-size="10.5" font-weight="bold">3. MULTI-REPO DEV + CI/CD</text>
        <text x="820" y="24" text-anchor="middle" fill="#93c5fd" font-family="monospace" font-size="10.5" font-weight="bold">4. TABLAS</text>
        ${edgesSvg}
        ${nodesSvg}
      </svg>
    </div>`;
}

export function renderMultiRepoChainSvg() {
  return `
  <div class="svg-stage" style="margin-top:12px;">
    <svg viewBox="0 0 900 225" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Ensamblaje de los 4 repositorios DEV y CI/CD">
      <defs>
        <marker id="arrow-chain" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee"/>
        </marker>
      </defs>
      <text x="16" y="22" fill="#67e8f9" font-family="monospace" font-size="11.5" font-weight="bold">ENSAMBLAJE MULTI-REPOSITORIO RESUELTO POR EL GRAFO (FRAMEWORK CONFIG-DRIVEN + CI/CD)</text>

      <!-- Repo 1 -->
      <rect x="16" y="46" width="175" height="122" rx="10" fill="#0c2330" stroke="#22d3ee" stroke-width="1.6"/>
      <text x="103" y="68" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="10.5" font-weight="bold">repo-01-cloud-infra</text>
      <text x="103" y="88" text-anchor="middle" fill="#e2e8f0" font-size="11">uc042_cartera.tf</text>
      <text x="103" y="110" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">Crea: dev_raw_cartera_uc042</text>
      <text x="103" y="126" text-anchor="middle" fill="#94a3b8" font-family="monospace" font-size="9.5">curated_cartera_dev</text>
      <rect x="34" y="138" width="138" height="20" rx="5" fill="#133447"/>
      <text x="103" y="152" text-anchor="middle" fill="#a5f3fc" font-family="monospace" font-size="9">Publica claves \${infra.*}</text>

      <!-- Repo 2 -->
      <rect x="234" y="46" width="185" height="122" rx="10" fill="#0c2330" stroke="#22d3ee" stroke-width="1.6"/>
      <text x="326" y="68" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="10.5" font-weight="bold">repo-02-ingestion-config</text>
      <text x="326" y="88" text-anchor="middle" fill="#e2e8f0" font-size="11">ing_saldos + ing_tasas.yaml</text>
      <text x="326" y="109" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="9.5">GHA: register-ingestion.yml</text>
      <text x="326" y="125" text-anchor="middle" fill="#94a3b8" font-size="9.5">Matricula configs vía CLI</text>
      <rect x="250" y="138" width="152" height="20" rx="5" fill="#2e1019" stroke="#f43f5e" stroke-width="0.9"/>
      <text x="326" y="152" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="9">Faltan Oficinas + Ajustes</text>

      <!-- Repo 3 -->
      <rect x="462" y="46" width="188" height="122" rx="10" fill="#0c2330" stroke="#a78bfa" stroke-width="1.6"/>
      <text x="556" y="68" text-anchor="middle" fill="#c4b5fd" font-family="monospace" font-size="10.5" font-weight="bold">repo-03-transform-config</text>
      <text x="556" y="88" text-anchor="middle" fill="#e2e8f0" font-size="11">trf_mora_ponderada.yaml</text>
      <text x="556" y="109" text-anchor="middle" fill="#fde68a" font-family="monospace" font-size="9.5">GHA: deploy-transform.yml</text>
      <text x="556" y="125" text-anchor="middle" fill="#94a3b8" font-size="9.5">Lee Raw + REF_CALENDARIO</text>
      <rect x="478" y="138" width="156" height="20" rx="5" fill="#2e1019" stroke="#f43f5e" stroke-width="0.9"/>
      <text x="556" y="152" text-anchor="middle" fill="#fda4af" font-family="monospace" font-size="9">Omite COD_SUC != '999'</text>

      <!-- Repo 4 -->
      <rect x="692" y="46" width="192" height="122" rx="10" fill="#0d2622" stroke="#10b981" stroke-width="1.8"/>
      <text x="788" y="68" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="10.5" font-weight="bold">repo-04-etl-orchestration</text>
      <text x="788" y="88" text-anchor="middle" fill="#e2e8f0" font-size="11">uc042_cartera_mensual.yaml</text>
      <text x="788" y="109" text-anchor="middle" fill="#a7f3d0" font-family="monospace" font-size="9.5">Cron: día 2 a las 06:00</text>
      <text x="788" y="125" text-anchor="middle" fill="#94a3b8" font-size="9.5">Publica DM_CARTERA_CONSOLIDADA</text>
      <rect x="708" y="138" width="160" height="20" rx="5" fill="#133a31"/>
      <text x="788" y="152" text-anchor="middle" fill="#6ee7b7" font-family="monospace" font-size="9">Consumidor: UC-089 Riesgos</text>

      <!-- Arrows -->
      <path d="M 191 106 L 232 106" stroke="#22d3ee" stroke-width="2" marker-end="url(#arrow-chain)"/>
      <path d="M 419 106 L 460 106" stroke="#22d3ee" stroke-width="2" marker-end="url(#arrow-chain)"/>
      <path d="M 650 106 L 690 106" stroke="#10b981" stroke-width="2" marker-end="url(#arrow-chain)"/>

      <text x="16" y="202" fill="#94a3b8" font-size="11">Ningún repositorio por separado cuenta la historia completa: el conocimiento emerge al resolver las referencias simbólicas y los workflows CI/CD.</text>
    </svg>
  </div>`;
}

export function renderDesignVsConsumptionDiagramSvg(selectedBridgeId) {
  return `
  <div class="svg-stage">
    <svg viewBox="0 0 920 265" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Separación lógica entre Tiempo de Diseño y Tiempo de Consumo">
      <defs>
        <marker id="arrow-dc" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee"/>
        </marker>
      </defs>

      <!-- Hemisferio 1: Diseño -->
      <rect x="14" y="18" width="295" height="228" rx="14" fill="#121829" stroke="#f59e0b" stroke-width="1.8"/>
      <text x="161" y="42" text-anchor="middle" fill="#fbbf24" font-family="monospace" font-size="11.5" font-weight="bold">TIEMPO DE DISEÑO (Offline / Eventos)</text>
      <text x="161" y="60" text-anchor="middle" fill="#94a3b8" font-size="11">Aquí vive la ingeniería de conocimiento</text>

      <rect x="30" y="76" width="263" height="34" rx="7" fill="#1c253b" stroke="${selectedBridgeId === 'bridge-1' || selectedBridgeId === 'bridge-2' ? '#fbbf24' : '#334155'}"/>
      <text x="161" y="97" text-anchor="middle" fill="#fde68a" font-size="11">Etapas 1–2: Ingesta + Parsers (.dsx, Excel, CI/CD)</text>

      <rect x="30" y="120" width="263" height="34" rx="7" fill="#1c253b" stroke="${selectedBridgeId === 'bridge-3' ? '#fbbf24' : '#334155'}"/>
      <text x="161" y="141" text-anchor="middle" fill="#ddd6fe" font-size="11">Etapa 3: Contexto + Resúmenes de Negocio</text>

      <rect x="30" y="164" width="263" height="34" rx="7" fill="#1c253b" stroke="${selectedBridgeId === 'bridge-5' ? '#fbbf24' : '#334155'}"/>
      <text x="161" y="185" text-anchor="middle" fill="#6ee7b7" font-size="11">Etapas 5–6: Entidades + Match + Auditoría</text>

      <text x="161" y="226" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">Se ejecuta al subir docs o hacer merge de PRs</text>

      <!-- Centro: Artefactos Compartidos -->
      <rect x="348" y="18" width="224" height="228" rx="14" fill="#131e33" stroke="#22d3ee" stroke-width="2"/>
      <text x="460" y="42" text-anchor="middle" fill="#67e8f9" font-family="monospace" font-size="11.5" font-weight="bold">CAPA COMPARTIDA (Etapas 4 y 7)</text>
      <text x="460" y="60" text-anchor="middle" fill="#94a3b8" font-size="11">El puente físico-lógico entre ambos</text>

      <rect x="364" y="76" width="192" height="30" rx="7" fill="#0a1628" stroke="${selectedBridgeId === 'bridge-4' ? '#22d3ee' : '#25344f'}"/>
      <text x="460" y="95" text-anchor="middle" fill="#a5f3fc" font-size="10.8">Índice Dual (BM25 + Embeddings)</text>

      <rect x="364" y="114" width="192" height="30" rx="7" fill="#0a1628" stroke="${selectedBridgeId === 'bridge-4' ? '#22d3ee' : '#25344f'}"/>
      <text x="460" y="133" text-anchor="middle" fill="#fde68a" font-size="10.8">Almacén Tabular (Excels/CSVs)</text>

      <rect x="364" y="152" width="192" height="30" rx="7" fill="#0a1628" stroke="${selectedBridgeId === 'bridge-4' ? '#22d3ee' : '#25344f'}"/>
      <text x="460" y="171" text-anchor="middle" fill="#c4b5fd" font-size="10.8">Espejo Navegable (4 Repos DEV)</text>

      <rect x="364" y="190" width="192" height="34" rx="7" fill="#0d2922" stroke="${selectedBridgeId === 'bridge-6' ? '#10b981' : '#1f5446'}"/>
      <text x="460" y="211" text-anchor="middle" fill="#6ee7b7" font-size="11" font-weight="bold">Grafo Vivo + Vistas Track</text>

      <!-- Hemisferio 2: Consumo -->
      <rect x="612" y="18" width="294" height="228" rx="14" fill="#121829" stroke="#10b981" stroke-width="1.8"/>
      <text x="759" y="42" text-anchor="middle" fill="#34d399" font-family="monospace" font-size="11.5" font-weight="bold">TIEMPO DE CONSUMO (Runtime)</text>
      <text x="759" y="60" text-anchor="middle" fill="#94a3b8" font-size="11">Razonamiento agéntico + mezcla</text>

      <rect x="628" y="76" width="262" height="34" rx="7" fill="#152438" stroke="#22d3ee"/>
      <text x="759" y="97" text-anchor="middle" fill="#e0f2fe" font-size="11">Planificador + Enrutador por Naturaleza</text>

      <rect x="628" y="120" width="262" height="34" rx="7" fill="#152438" stroke="#a78bfa"/>
      <text x="759" y="141" text-anchor="middle" fill="#ede9fe" font-size="11">Recuperación Paralela + Verificación</text>

      <rect x="628" y="164" width="262" height="34" rx="7" fill="#0f2b24" stroke="#10b981"/>
      <text x="759" y="185" text-anchor="middle" fill="#a7f3d0" font-size="11">Frentes: Onboarding · Track · Híbrido</text>

      <text x="759" y="226" text-anchor="middle" fill="#64748b" font-family="monospace" font-size="10">Responde con citas exactas en segundos</text>

      <!-- Flechas -->
      <path d="M 309 132 L 346 132" stroke="#22d3ee" stroke-width="2.2" marker-end="url(#arrow-dc)"/>
      <path d="M 572 132 L 610 132" stroke="#10b981" stroke-width="2.2" marker-end="url(#arrow-dc)"/>
    </svg>
  </div>`;
}


// =========================================================================
// FR28: VISUALIZADORES INTUITIVOS PARA GRAPHRAG (PASO 4) Y EMBEDDINGS 2D (PASO 3)
// =========================================================================

export function renderExtractorVisualSvg(kind) {
  const configs = {
    pdf: {
      header: 'PDF / TRANSCRIPT → ENTIDADES Y RELACIONES (Regex + IA con citas)',
      badge: '⚡ Con IA controlada',
      rawTitle: '1. Entra: Párrafo libre (01_Negocio.pdf)',
      rawLines: ['"El proyecto UC-042 lee los saldos', 'diarios desde T_CRED_SALDOS.', 'RN-01: Toda obligación marcada como', 'castigada debe excluirse."'],
      procTitle: '2. Cómo se procesa',
      procLines: ['A) Regex detecta: T_CRED_SALDOS, RN-01', 'B) IA lee el bloque y extrae 2 entidades', '+ 1 relación CONSUME + 1 afirmación', 'con cita literal exacta (p.2).'],
      nodeA: { label: 'UC-042', type: 'PROCESO', fill: '#eff6ff', stroke: '#1d4ed8', text: '#1e3a8a' },
      edge: 'CONSUME',
      nodeB: { label: 'T_CRED_SALDOS', type: 'FUENTE', fill: '#ecfdf5', stroke: '#047857', text: '#065f46' },
      claim: '📌 Afirmación [REGLA · RN-01]: "Excluir cartera castigada" (cita p.2)'
    },
    excel: {
      header: 'EXCEL → ENTIDADES Y RELACIONES (100% Determinista, sin IA)',
      badge: '⚙️ Sin IA (Regla fija)',
      rawTitle: '1. Entra: Fila de Excel (02_Fuentes_Juan.xlsx)',
      rawLines: ['Fuente: ajustes_finmes.csv', 'Host:   correo_manual', 'User:   manual_finanzas', 'Ojo:    Llega día 2 por correo'],
      procTitle: '2. Cómo se procesa',
      procLines: ['Regla fija por columna (sin IA):', '• Columna Fuente → nodo FUENTE', '• Fila activa → relación CONSUME', '• Columna "Ojo" → claim RIESGO (fila 5)'],
      nodeA: { label: 'UC-042', type: 'PROCESO', fill: '#eff6ff', stroke: '#1d4ed8', text: '#1e3a8a' },
      edge: 'CONSUME',
      nodeB: { label: 'ajustes_finmes.csv', type: 'FUENTE', fill: '#fffbeb', stroke: '#d97706', text: '#92400e' },
      claim: '⚠️ Afirmación [RIESGO]: "Llega manual por correo día 2" (Hoja 1 · fila 5)'
    },
    dsx: {
      header: 'JOB LEGACY (.dsx) → ENTIDADES Y RELACIONES (Parser AST, sin IA)',
      badge: '⚙️ Sin IA (Parser AST)',
      rawTitle: '1. Entra: Código DataStage (.dsx)',
      rawLines: ['Stage: XFM_Reglas_Mora', 'Constraint:', "  EST_CTA <> 'C'", "  AND COD_SUC <> '999'"],
      procTitle: '2. Cómo se procesa',
      procLines: ['Parser lee la sintaxis (sin IA):', '• DSJob → nodo PROCESO', '• Constraint → nodo REGLA + arista', '• Guarda fórmula textual exacta'],
      nodeA: { label: 'EXT_CARTERA', type: 'PROCESO', fill: '#f5f3ff', stroke: '#6d28d9', text: '#5b21b6' },
      edge: 'FILTRA',
      nodeB: { label: "COD_SUC <> '999'", type: 'REGLA', fill: '#fff1f2', stroke: '#be123c', text: '#9f1239' },
      claim: '📌 Afirmación [REGLA · COD_SUC]: "Excluir sucursales piloto" (XFM_Reglas_Mora)'
    },
    code: {
      header: 'CÓDIGO (TERRAFORM / YAML) → ENTIDADES Y RELACIONES (Parser AST, sin IA)',
      badge: '⚙️ Sin IA (Parser AST)',
      rawTitle: '1. Entra: Terraform (uc042_cartera.tf)',
      rawLines: ['module "uc042_data_zone" {', '  raw_bucket_key =', '    "dev_raw_cartera_uc042"', '}'],
      procTitle: '2. Cómo se procesa',
      procLines: ['Parser HCL/YAML lee recursos (sin IA):', '• module → nodo PROCESO', '• raw_bucket_key → nodo FUENTE', '• Crea arista EXPORTA para unir repo-02'],
      nodeA: { label: 'repo-01 (TF)', type: 'PROCESO', fill: '#eff6ff', stroke: '#1d4ed8', text: '#1e3a8a' },
      edge: 'EXPORTA',
      nodeB: { label: 'dev_raw_cartera', type: 'FUENTE', fill: '#ecfdf5', stroke: '#047857', text: '#065f46' },
      claim: '🔗 Afirmación [DEPENDENCIA]: "Bucket consumido por repo-02 via ${infra.*}" (L4)'
    }
  };
  const c = configs[kind] || configs.pdf;
  return `
  <div style="background:#ffffff;border:1px solid #e5e5e0;border-radius:8px;padding:10px;margin-bottom:12px;">
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;flex-wrap:wrap;gap:6px;">
      <span style="font-family:monospace;font-size:11px;font-weight:700;color:#0f766e;">${c.header}</span>
      <span class="tag tag-neutral">${c.badge}</span>
    </div>
    <svg viewBox="0 0 880 190" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">
      <defs>
        <marker id="arr-ext-${kind}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#52525b"/>
        </marker>
      </defs>
      <!-- Col 1: Archivo crudo -->
      <rect x="8" y="8" width="236" height="122" rx="8" fill="#fafaf8" stroke="#d6d3cb"/>
      <text x="20" y="27" font-size="11" font-weight="bold" fill="#b45309">${c.rawTitle}</text>
      ${c.rawLines.map((ln, i) => `<text x="20" y="${50 + i * 19}" font-family="monospace" font-size="10.5" fill="#27272a">${ln.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>`).join('')}

      <path d="M 244 68 L 274 68" stroke="#52525b" stroke-width="1.6" marker-end="url(#arr-ext-${kind})"/>

      <!-- Col 2: Proceso -->
      <rect x="278" y="8" width="248" height="122" rx="8" fill="#f5f3ff" stroke="#c4b5fd"/>
      <text x="290" y="27" font-size="11" font-weight="bold" fill="#5b21b6">${c.procTitle}</text>
      ${c.procLines.map((ln, i) => `<text x="290" y="${50 + i * 19}" font-size="11" fill="#3f3f46">${ln.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</text>`).join('')}

      <path d="M 526 68 L 556 68" stroke="#52525b" stroke-width="1.6" marker-end="url(#arr-ext-${kind})"/>

      <!-- Col 3: Salida visual (Nodos y relación) -->
      <rect x="560" y="8" width="312" height="122" rx="8" fill="#ecfdf5" stroke="#a7f3d0"/>
      <text x="572" y="27" font-size="11" font-weight="bold" fill="#065f46">3. Sale: Contrato Único (Nodos + Arista)</text>
      <rect x="574" y="48" width="96" height="46" rx="22" fill="${c.nodeA.fill}" stroke="${c.nodeA.stroke}" stroke-width="1.6"/>
      <text x="622" y="68" text-anchor="middle" font-size="10.5" font-weight="bold" fill="${c.nodeA.text}">${c.nodeA.label}</text>
      <text x="622" y="83" text-anchor="middle" font-size="9" fill="#71717a">${c.nodeA.type}</text>

      <path d="M 670 71 L 740 71" stroke="#047857" stroke-width="1.8" marker-end="url(#arr-ext-${kind})"/>
      <rect x="677" y="54" width="56" height="15" rx="4" fill="#ffffff" stroke="#a7f3d0"/>
      <text x="705" y="65" text-anchor="middle" font-family="monospace" font-size="8.5" font-weight="bold" fill="#047857">${c.edge}</text>

      <rect x="744" y="48" width="116" height="46" rx="22" fill="${c.nodeB.fill}" stroke="${c.nodeB.stroke}" stroke-width="1.6"/>
      <text x="802" y="68" text-anchor="middle" font-size="10.5" font-weight="bold" fill="${c.nodeB.text}">${c.nodeB.label}</text>
      <text x="802" y="83" text-anchor="middle" font-size="9" fill="#71717a">${c.nodeB.type}</text>

      <!-- Pie: Afirmación con cita -->
      <rect x="8" y="142" width="864" height="36" rx="6" fill="#fffbeb" stroke="#fde68a"/>
      <text x="20" y="164" font-size="11.5" font-weight="600" fill="#92400e">${c.claim}</text>
    </svg>
  </div>`;
}

export function renderLayeredGraphSvg(layers) {
  const { pdf, excel, dsx, code } = layers;
  return `
  <div style="background:#ffffff;border:1px solid #e5e5e0;border-radius:8px;padding:10px;margin-bottom:12px;">
    <svg viewBox="0 0 880 300" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">
      <defs>
        <marker id="arr-lg" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#52525b"/>
        </marker>
        <marker id="arr-lg-red" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M 0 1 L 10 5 L 0 9 z" fill="#be123c"/>
        </marker>
      </defs>

      <!-- Leyenda -->
      <text x="14" y="20" font-size="11" font-weight="bold" fill="#3f3f46">Grafo de Conocimiento en vivo (GraphRAG) — activa las fuentes arriba para ver cómo se conectan los nodos:</text>

      <!-- NODO CENTRAL: UC-042 -->
      <rect x="355" y="122" width="136" height="48" rx="24" fill="#eff6ff" stroke="#1d4ed8" stroke-width="2"/>
      <text x="423" y="144" text-anchor="middle" font-size="12" font-weight="bold" fill="#1e3a8a">Proyecto UC-042</text>
      <text x="423" y="159" text-anchor="middle" font-size="9.5" fill="#1d4ed8">PROCESO CENTRAL</text>

      <!-- CAPA 1: PDF NEGOCIO -->
      ${pdf ? `
        <rect x="44" y="48" width="152" height="44" rx="22" fill="#ecfdf5" stroke="#047857" stroke-width="1.8"/>
        <text x="120" y="68" text-anchor="middle" font-size="11" font-weight="bold" fill="#065f46">T_CRED_SALDOS</text>
        <text x="120" y="82" text-anchor="middle" font-size="9" fill="#047857">FUENTE (ancla compartida)</text>
        <path d="M 360 132 L 198 76" stroke="#047857" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <text x="275" y="96" font-family="monospace" font-size="9" fill="#047857" font-weight="bold">CONSUME</text>

        <rect x="44" y="124" width="152" height="44" rx="22" fill="#f5f3ff" stroke="#6d28d9" stroke-width="1.8"/>
        <text x="120" y="144" text-anchor="middle" font-size="11" font-weight="bold" fill="#5b21b6">RN-01: Sin Castigada</text>
        <text x="120" y="158" text-anchor="middle" font-size="9" fill="#6d28d9">REGLA (PDF p.2)</text>
        <path d="M 355 146 L 198 146" stroke="#6d28d9" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <text x="275" y="140" text-anchor="middle" font-family="monospace" font-size="9" fill="#6d28d9" font-weight="bold">APLICA</text>
      ` : ''}

      <!-- CAPA 2: EXCEL JUAN -->
      ${excel ? `
        <rect x="44" y="206" width="164" height="46" rx="22" fill="#fffbeb" stroke="#d97706" stroke-width="1.8"/>
        <text x="126" y="226" text-anchor="middle" font-size="11" font-weight="bold" fill="#92400e">ajustes_finmes.csv</text>
        <text x="126" y="241" text-anchor="middle" font-size="9" fill="#b45309">RIESGO: manual correo (Excel)</text>
        <path d="M 362 160 L 210 222" stroke="#d97706" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <text x="285" y="206" font-family="monospace" font-size="9" fill="#b45309" font-weight="bold">CONSUME</text>
        ${pdf ? `<text x="120" y="106" text-anchor="middle" font-size="9" fill="#047857">✓ Empatado también con Excel Juan</text>` : ''}
      ` : ''}

      <!-- CAPA 3: JOB .DSX + TRANSCRIPT -->
      ${dsx ? `
        <rect x="335" y="228" width="176" height="46" rx="22" fill="#fff1f2" stroke="#be123c" stroke-width="1.8"/>
        <text x="423" y="248" text-anchor="middle" font-size="11" font-weight="bold" fill="#9f1239">COD_SUC != '999'</text>
        <text x="423" y="263" text-anchor="middle" font-size="9" fill="#be123c">REGLA (.dsx + Transcript)</text>
        <path d="M 423 170 L 423 226" stroke="#be123c" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <text x="432" y="202" font-family="monospace" font-size="9" fill="#be123c" font-weight="bold">FILTRA</text>
      ` : ''}

      <!-- CAPA 4: 4 REPOS CÓDIGO DEV -->
      ${code ? `
        <rect x="652" y="48" width="194" height="44" rx="22" fill="#eff6ff" stroke="#0284c7" stroke-width="1.8"/>
        <text x="749" y="68" text-anchor="middle" font-size="11" font-weight="bold" fill="#075985">repo-01 (Terraform)</text>
        <text x="749" y="82" text-anchor="middle" font-size="9" fill="#0284c7">Exporta dev_raw_cartera</text>

        <rect x="652" y="124" width="194" height="44" rx="22" fill="#eff6ff" stroke="#0284c7" stroke-width="1.8"/>
        <text x="749" y="144" text-anchor="middle" font-size="11" font-weight="bold" fill="#075985">repo-02 (Ingesta YAML)</text>
        <text x="749" y="158" text-anchor="middle" font-size="9" fill="#0284c7">Usa \${infra.*} · lee T_CRED</text>

        <rect x="652" y="206" width="194" height="46" rx="22" fill="#eff6ff" stroke="#0284c7" stroke-width="1.8"/>
        <text x="749" y="226" text-anchor="middle" font-size="11" font-weight="bold" fill="#075985">repo-03 (Transform DEV)</text>
        <text x="749" y="241" text-anchor="middle" font-size="9" fill="#0284c7">Implementa RN-01 (sin 999)</text>

        <path d="M 749 92 L 749 122" stroke="#0284c7" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <path d="M 749 168 L 749 204" stroke="#0284c7" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <path d="M 491 146 L 650 146" stroke="#0284c7" stroke-width="1.6" marker-end="url(#arr-lg)"/>
        <text x="570" y="139" text-anchor="middle" font-family="monospace" font-size="9" fill="#0284c7" font-weight="bold">IMPLEMENTA_EN_DEV</text>

        ${dsx ? `
          <path d="M 511 251 L 650 232" stroke="#be123c" stroke-width="2" stroke-dasharray="5 4" marker-end="url(#arr-lg-red)"/>
          <rect x="524" y="218" width="114" height="17" rx="4" fill="#fff1f2" stroke="#be123c"/>
          <text x="581" y="230" text-anchor="middle" font-size="9" font-weight="bold" fill="#be123c">⚡ CHOQUE: FALTA EN DEV</text>
        ` : ''}
      ` : ''}
    </svg>
  </div>`;
}

export function renderEmbeddings2dSvg() {
  const pts = [
    // Cluster 1: Infra & Storage (arriba izquierda)
    { x: 145, y: 78, color: '#0284c7', label: 'repo-01 (uc042.tf)', group: 'Código' },
    { x: 192, y: 102, color: '#047857', label: '07_ToBe.pdf (zona raw)', group: 'PDF' },
    { x: 122, y: 118, color: '#0284c7', label: 'repo-02 (ing_saldos.yaml)', group: 'Código' },
    // Cluster 2: Reglas Cartera Castigada RN-01 (arriba derecha)
    { x: 545, y: 82, color: '#6d28d9', label: '01_Negocio.pdf (RN-01)', group: 'PDF' },
    { x: 602, y: 104, color: '#0284c7', label: 'repo-03 (exclude_status C)', group: 'Código' },
    { x: 525, y: 120, color: '#b45309', label: '05_Job.dsx (EST_CTA<>C)', group: 'Legacy' },
    // Cluster 3: Riesgo operativo manual (abajo centro)
    { x: 350, y: 210, color: '#d97706', label: '02_Excel_Juan (Ojo manual)', group: 'Excel' },
    { x: 405, y: 230, color: '#be123c', label: '03_Transcript (ajustes día 2)', group: 'Transcript' }
  ];
  return `
  <div style="background:#ffffff;border:1px solid #e5e5e0;border-radius:8px;padding:10px;margin-bottom:12px;">
    <div style="font-family:monospace;font-size:11px;font-weight:700;color:#1d4ed8;margin-bottom:4px;">PROYECCIÓN VISUAL 2D DEL ESPACIO DE EMBEDDINGS (HNSW · VECINOS CERCANOS)</div>
    <svg viewBox="0 0 760 270" xmlns="http://www.w3.org/2000/svg" style="width:100%;height:auto;display:block;">
      <!-- Ejes suaves -->
      <rect x="28" y="16" width="714" height="236" rx="8" fill="#fafaf8" stroke="#e5e5e0"/>
      <line x1="28" y1="134" x2="742" y2="134" stroke="#e5e5e0" stroke-dasharray="3 3"/>
      <line x1="385" y1="16" x2="385" y2="252" stroke="#e5e5e0" stroke-dasharray="3 3"/>

      <!-- Halos de clusters -->
      <ellipse cx="165" cy="98" rx="115" ry="52" fill="rgba(2,132,199,0.07)" stroke="#93c5fd" stroke-dasharray="4 3"/>
      <text x="165" y="38" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#075985">Cluster A · Infraestructura y Storage Raw</text>

      <ellipse cx="565" cy="100" rx="125" ry="52" fill="rgba(109,40,217,0.07)" stroke="#c4b5fd" stroke-dasharray="4 3"/>
      <text x="565" y="38" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#5b21b6">Cluster B · Regla Cartera Castigada (RN-01)</text>

      <ellipse cx="380" cy="218" rx="135" ry="30" fill="rgba(217,119,6,0.08)" stroke="#fcd34d" stroke-dasharray="4 3"/>
      <text x="380" y="182" text-anchor="middle" font-size="10.5" font-weight="bold" fill="#92400e">Cluster C · Riesgo Operativo (Archivos Manuales)</text>

      <!-- Aristas HNSW (vecinos cercanos) -->
      <line x1="145" y1="78" x2="192" y2="102" stroke="#0284c7" stroke-width="1.4" stroke-dasharray="3 2"/>
      <line x1="145" y1="78" x2="122" y2="118" stroke="#0284c7" stroke-width="1.4" stroke-dasharray="3 2"/>
      <line x1="545" y1="82" x2="602" y2="104" stroke="#6d28d9" stroke-width="1.4" stroke-dasharray="3 2"/>
      <line x1="545" y1="82" x2="525" y2="120" stroke="#6d28d9" stroke-width="1.4" stroke-dasharray="3 2"/>
      <line x1="350" y1="210" x2="405" y2="230" stroke="#d97706" stroke-width="1.4" stroke-dasharray="3 2"/>

      <!-- Puntos -->
      ${pts
        .map(
          (p) => `
          <circle cx="${p.x}" cy="${p.y}" r="6" fill="${p.color}" stroke="#ffffff" stroke-width="1.8"/>
          <text x="${p.x + 10}" y="${p.y + 4}" font-size="10" font-weight="600" fill="#27272a">${p.label}</text>`
        )
        .join('')}
    </svg>
    <div style="font-size:11.5px;color:#52525b;margin-top:4px;">
      💡 <strong>Por qué se ven juntos PDF y Código:</strong> gracias al <em>Context Retrieval</em>, el bloque Terraform <code>repo-01</code> y el <code>07_ToBe.pdf</code> caen en el mismo vecindario 2D aunque uno sea código HCL y el otro prosa en español. Las líneas punteadas son las conexiones rápidas que guarda <strong>HNSW</strong>.
    </div>
  </div>`;
}


// =========================================================================
// FR29: IMAGEN MENTAL VISUAL DEL ALGORITMO LÓGICO PASO A PASO
// Usa tarjetas Flexbox con flechas SVG entre pasos para que ningún título
// ni parámetro largo se corte o desborde jamás.
// =========================================================================
export function renderLogicStepsSvg(steps) {
  const styles = {
    det: { fill: '#eff6ff', stroke: '#1d4ed8', tag: '#1e3a8a', badge: '⚙️ Sin IA' },
    llm: { fill: '#fff1f2', stroke: '#be123c', tag: '#9f1239', badge: '⚡ Con IA' },
    store: { fill: '#ecfdf5', stroke: '#047857', tag: '#065f46', badge: '🗄️ Almacén' },
    human: { fill: '#fffbeb', stroke: '#d97706', tag: '#92400e', badge: '🧑‍💻 Equipo' }
  };
  const escHtml = (s) =>
    String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

  const arrowSvg = `
    <div style="display:flex;align-items:center;flex:0 0 22px;justify-content:center;" aria-hidden="true">
      <svg width="22" height="16" viewBox="0 0 22 16" xmlns="http://www.w3.org/2000/svg">
        <path d="M 1 8 L 16 8" stroke="#52525b" stroke-width="1.8" stroke-linecap="round"/>
        <path d="M 13 3 L 20 8 L 13 13 z" fill="#52525b"/>
      </svg>
    </div>`;

  const cardsHtml = steps
    .map((st, i) => {
      const s = styles[st.mode] || styles.det;
      const paramsHtml = st.params?.length
        ? st.params
            .map(
              (p) =>
                `<span style="display:inline-block;background:rgba(255,255,255,0.85);border:1px solid ${s.stroke}40;border-radius:4px;padding:1px 5px;font-family:monospace;font-size:10px;color:#3f3f46;word-break:break-all;">⚙ ${escHtml(p)}</span>`
            )
            .join('')
        : '<span style="font-family:monospace;font-size:10px;color:#71717a;">Sin params extra</span>';

      return `
        <div style="flex:1 1 175px;min-width:165px;background:${s.fill};border:1.6px solid ${s.stroke};border-radius:9px;padding:10px 11px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;box-sizing:border-box;">
          <div>
            <div style="font-family:monospace;font-size:10.5px;font-weight:700;color:${s.tag};margin-bottom:5px;">${escHtml(s.badge)}</div>
            <div style="font-size:12px;font-weight:700;line-height:1.35;color:#18181b;overflow-wrap:break-word;">${escHtml(st.title)}</div>
          </div>
          <div style="display:flex;flex-wrap:wrap;gap:4px;padding-top:4px;border-top:1px dashed ${s.stroke}33;">
            ${paramsHtml}
          </div>
        </div>${i < steps.length - 1 ? arrowSvg : ''}`;
    })
    .join('');

  return `
  <div style="background:#ffffff;border:1px solid #e5e5e0;border-radius:8px;padding:10px 12px;margin-bottom:12px;overflow-x:auto;">
    <div style="display:flex;align-items:stretch;gap:4px;min-width:${Math.min(820, steps.length * 190)}px;">
      ${cardsHtml}
    </div>
  </div>`;
}
