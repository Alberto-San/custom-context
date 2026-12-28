import { describeField } from './fieldDictionary.js';
// Contratos de Subflujos de Conectores (alineados 100% con Flujo 1 — sin duplicar Gatekeeper)
// + Diagrama 2: Consumo de Datos (Lookup Catálogo + Cálculo Runtime BM25/HNSW/RRF + Cruce Padres×Grafo 1-hop + Señal title · Sin recorte)
// Nota AI-DLC: Se eliminó el huérfano PRODUCTION_DIAGRAM (reemplazado por PRODUCTION_FLOWS en productionFlowsData.js).

export const AST_SAMPLES = {
  dsx: {
    title: 'AST del Job Legacy — EXT_CARTERA_MENSUAL.dsx (Stateless por archivo)',
    language: 'DSL DataStage (.dsx) → JobAST',
    description: 'Parsea un único archivo .dsx de forma independiente y emite su árbol sintáctico tipado etiquetado con su file_id.',
    tree: {
      type: 'DSJobNode [file_id: doc-dsx-legacy]',
      name: 'EXT_CARTERA_MENSUAL',
      children: [
        { type: 'StageNode [OracleConnector]', name: 'V0S1 :: OCI_Read_Saldos', attrs: { source_table: 'T_CRED_SALDOS', filter_param: 'FECHA_CORTE = #pFechaCorte#' } },
        {
          type: 'StageNode [Transformer]',
          name: 'V0S2 :: XFM_Reglas_Mora',
          children: [
            {
              type: 'BinaryExpr [AND]',
              name: 'Constraint',
              children: [
                { type: 'ComparisonExpr [<>]', name: "LinkSaldos.EST_CTA <> 'C'", attrs: { semantica: 'Excluir cuentas castigadas' } },
                { type: 'ComparisonExpr [<>]', name: "LinkSaldos.COD_SUC <> '999'", attrs: { semantica: 'Excluir sucursales piloto' } }
              ]
            },
            { type: 'DerivationExpr [DIV]', name: 'MORA_PONDERADA', attrs: { expr: '(SALDO_CAP * DIAS_MORA * FACTOR_REG) / TOTAL_SALDO_SEG' } }
          ]
        },
        { type: 'StageNode [Lookup]', name: 'V0S3 :: LKP_Tasas_Oficinas', attrs: { lookup_sources: ['tasas_ref_YYYYMM.txt', 'T_OFICINAS_MAESTRO', 'ajustes_finmes.csv'] } },
        { type: 'StageNode [DbTarget]', name: 'V0S4 :: TGT_DM_CARTERA', attrs: { target_table: 'DM_CARTERA_CONSOLIDADA' } }
      ]
    }
  },
  multirepo: {
    title: 'AST Stateless por Archivo de Código (HCL / YAML / SQL / Workflow)',
    language: 'SingleFileAST por extensión (el emparejamiento entre archivos ocurre en el Motor de Cruce)',
    description: 'Parsea cada archivo aislado según su extensión (.tf → HclAST, .yaml → YamlAST, .github/workflows/*.yml → WorkflowAST) y emite 1 SingleFileAST por file_id.',
    tree: {
      type: 'SingleFileAST Outputs (1 AST por cada file_id procesado)',
      name: 'Cada archivo se parsea aislado, sin necesitar otros archivos en memoria',
      children: [
        { type: 'HclModuleAST [.tf]', name: 'repo-01/envs/dev/uc042_cartera.tf', attrs: { file_id: 'repo-01-infra', exports: ['infra.dev_raw_cartera_uc042', 'infra.curated_cartera_dev'] } },
        { type: 'YamlConfigAST [.yaml]', name: 'repo-02/configs/uc042/ing_saldos_core.yaml', attrs: { file_id: 'repo-02-ingesta', reads: 'T_CRED_SALDOS', uses_ref: '${infra.dev_raw_cartera_uc042}' } },
        { type: 'WorkflowAST [.github/workflows/*.yml]', name: 'repo-02/.github/workflows/register-ingestion.yml', attrs: { paths_filter: 'configs/**/*.yaml', cli_cmd: 'framework-cli register-ingestion' } },
        { type: 'TransformAST [.yaml + SQL]', name: 'repo-03/configs/uc042/trf_mora_ponderada.yaml', attrs: { file_id: 'repo-03-transform', rules: ['exclude_status:["C"]'], sql_metric: 'MORA_PONDERADA' } },
        { type: 'DagSpecAST [.yaml]', name: 'repo-04/dags/uc042_cartera_mensual.yaml', attrs: { file_id: 'repo-04-orchestration', invokes: ['ing_uc042_saldos_core', 'ing_uc042_tasas_sftp', 'trf_uc042_mora_ponderada'] } }
      ]
    }
  }
};

export const CONTRADICTIONS_REPORT = [
  {
    id: 'conf-999',
    topic: 'Filtro de sucursales piloto (COD_SUC != "999")',
    sourceA: { id: 'doc-dsx-legacy', label: '05_Job_Legacy.dsx + 03_Transcript.txt', claim: 'Exigen excluir COD_SUC <> "999" (sucursales piloto); sin ese filtro se infla ~4% el saldo.' },
    sourceB: { id: 'repo-03-transform', label: '01_Negocio.pdf + repo-03/trf_mora_ponderada.yaml', claim: 'El PDF y el código de DEV (trf_mora_ponderada.yaml) no incluyen el filtro COD_SUC != 999.' },
    reason: 'Regla agregada históricamente en DataStage nunca reflejada en el PDF funcional ni incluida en DEV.'
  },
  {
    id: 'conf-ajustes',
    topic: 'Existencia y canal de ajustes_finmes.csv',
    sourceA: { id: 'doc-excel-fuentes', label: '02_Fuentes_Juan.xlsx + 05_Job_Legacy.dsx', claim: 'Confirman que ajustes_finmes.csv es indispensable para cuadrar contabilidad (llega manual por correo).' },
    sourceB: { id: 'doc-pdf-negocio', label: '01_Negocio.pdf + repo-02', claim: 'El PDF solo lista 3 fuentes y repo-02 no tiene ningún YAML de ingesta para ajustes.' },
    reason: 'Alcance documental incompleto y definición de canal destino aún bloqueada.'
  },
  {
    id: 'conf-oficinas',
    topic: 'Estado de T_OFICINAS_MAESTRO en DEV',
    sourceA: { id: 'doc-pdf-negocio', label: '01_Negocio.pdf + 05_Job_Legacy.dsx', claim: 'Declaran T_OFICINAS_MAESTRO como fuente obligatoria.' },
    sourceB: { id: 'doc-analista-notas', label: '06_Analisis_Maria.xlsx + repo-02', claim: 'Aplazado a Sprint 2 en notas de la analista; sin YAML todavía en repo-02.' },
    reason: 'Entrega incremental por Sprints (alcance completo vs MVP Sprint 1).'
  }
];

// =========================================================================
// SUBFLUJOS DE CONECTORES ALINEADOS 100% CON FLUJO 1 (Cierra GAP-05)
// Cada Conector solo hace su responsabilidad: leer config manual (caso_uso + ruta + patrón),
// listar archivos filtrados ignorando temporales, y emitir el Inventario de Lote + Candidatos
// al Gatekeeper del Flujo 1 (sin duplicar Gatekeeper ni saltarse catalog_files!).
// =========================================================================
function buildAlignedSharePointConnectorSubflow({ id, rootPath, pattern, sampleFile, tipo }) {
  return {
    id,
    title: `Subflujo Conector SharePoint (${pattern}) — Responsabilidad única en Flujo 1`,
    worldW: 1360,
    worldH: 390,
    lanes: [
      { x: 12, w: 296, label: '1. CONFIG MANUAL', sub: 'Recibe caso_uso + patrón', bg: 'rgba(190, 18, 60, 0.035)' },
      { x: 342, w: 318, label: '2. LISTADO FILTRADO', sub: `Solo ${pattern} (− temporales)`, bg: 'rgba(245, 158, 11, 0.04)' },
      { x: 694, w: 306, label: '3. LECTOR METADATA', sub: 'Ruta + mtime + bytes', bg: 'rgba(180, 83, 9, 0.04)' },
      { x: 1034, w: 312, label: '4. SALIDA AL FLUJO 1', sub: 'Hacia Gatekeeper SHA-256', bg: 'rgba(15, 118, 110, 0.045)' }
    ],
    nodes: [
      { id: 'c-cfg', col: 1, x: 160, y: 205, w: 252, h: 92, kind: 'runtime', badge: '🧑‍💻 Config Manual', title: 'Parámetros Conector', subtitle: `caso_uso + ${pattern}`, plainRole: `Recibe desde sources_registry: caso_uso="UC-042", root_path="${rootPath}", file_pattern="${pattern}" e ignore_patterns=["~$*"].` },
      { id: 'c-list', col: 2, x: 501, y: 205, w: 274, h: 92, kind: 'source_sp', badge: 'ListFiles Filtrado', title: `Listador (${pattern})`, subtitle: 'Ignora ~$*, .tmp, .DS_Store', plainRole: `Enumera únicamente las rutas que cumplen ${pattern} para armar el inventario completo del lote (usado luego por el Anti-Join del Gatekeeper).` },
      { id: 'c-fetch', col: 3, x: 847, y: 205, w: 262, h: 92, kind: 'processor_fork', badge: 'ForEach Metadatos', title: 'Empaquetador Candidatos', subtitle: 'Adjunta caso_uso + tipo + mtime', plainRole: `Por cada archivo listado adjunta caso_uso, tipo="${tipo}", source_path y referencia de lectura para el cálculo SHA-256 en el Gatekeeper.` },
      { id: 'c-out-gate', col: 4, x: 1190, y: 205, w: 268, h: 96, kind: 'store_meta', badge: 'Salida Única · Flujo 1', title: 'Gatekeeper SHA-256', subtitle: 'Inventario lote + candidatos', plainRole: 'Entrega el inventario completo del lote (para Anti-Join DELETED) y la lista de candidatos al Gatekeeper del Flujo 1. Este conector NO escribe directo a parsers ni a BDs destino.' }
    ],
    edges: [
      { id: 'ce-s1', from: 'c-cfg', to: 'c-list', kind: 'query', label: 'root_path + patrón', contract: 'ConnectorConfig', sample: JSON.stringify({ caso_uso: 'UC-042', root_path: rootPath, file_pattern: pattern, ignore: ['~$*', '*.tmp'] }) },
      { id: 'ce-s2', from: 'c-list', to: 'c-fetch', kind: 'ingest', label: 'batch_paths[]', contract: 'FilteredInventory', sample: JSON.stringify({ caso_uso: 'UC-042', tipo, batch_paths: [`${rootPath}${sampleFile}`] }) },
      { id: 'ce-s3', from: 'c-fetch', to: 'c-out-gate', kind: 'metadata', label: 'Hacia Gatekeeper', contract: 'BatchAndCandidates', sample: JSON.stringify({ caso_uso: 'UC-042', origen: 'SharePoint', tipo, batch_paths: [`${rootPath}${sampleFile}`], candidate: { source_path: `${rootPath}${sampleFile}`, mtime: '2026-02-18T14:20:00Z' } }) }
    ],
    scenarios: [
      { id: 'sc-run', label: `Barrido normal (${sampleFile})`, desc: `Recibe caso_uso="UC-042" de Registro de Fuentes → lista solo ${pattern} → entrega inventario del lote y candidatos al Gatekeeper del Flujo 1.`, nodes: ['c-cfg', 'c-list', 'c-fetch', 'c-out-gate'] }
    ]
  };
}

export const SUBDIAGRAM_SP_PDF = buildAlignedSharePointConnectorSubflow({
  id: 'sub-sp-pdf', rootPath: 'SharePoint:/UC-042/', pattern: '*.pdf, *.svg', sampleFile: '01_Negocio_UC042_CarteraComercial.pdf', tipo: 'PDF'
});
export const SUBDIAGRAM_SP_EXCEL = buildAlignedSharePointConnectorSubflow({
  id: 'sub-sp-excel', rootPath: 'SharePoint:/UC-042/', pattern: '*.xlsx, *.csv', sampleFile: '02_Fuentes_Proactivo_Juan.xlsx', tipo: 'EXCEL'
});
export const SUBDIAGRAM_SP_TXT = buildAlignedSharePointConnectorSubflow({
  id: 'sub-sp-txt', rootPath: 'SharePoint:/UC-042/', pattern: '*.txt', sampleFile: '03_Transcript_Discovery_UC042.txt', tipo: 'TRANSCRIPT'
});
export const SUBDIAGRAM_SP_DSX = buildAlignedSharePointConnectorSubflow({
  id: 'sub-sp-dsx', rootPath: 'SharePoint:/UC-042/02_Legacy/', pattern: '*.dsx', sampleFile: '05_EXT_CARTERA_MENSUAL.dsx', tipo: 'DSX'
});

export const SUBDIAGRAM_CODE = {
  id: 'sub-code',
  title: 'Subflujo Conector Carpeta Código (*.tf, *.yaml, *.sql) — Responsabilidad única en Flujo 1',
  worldW: 1360,
  worldH: 390,
  lanes: [
    { x: 12, w: 296, label: '1. CONFIG MANUAL', sub: 'caso_uso + root_paths[]', bg: 'rgba(190, 18, 60, 0.035)' },
    { x: 342, w: 318, label: '2. LISTADO RECURSIVO', sub: 'Ignora .git y node_modules', bg: 'rgba(29, 78, 216, 0.04)' },
    { x: 694, w: 306, label: '3. NORMALIZADOR PATH', sub: 'relative_path + ext + file_uri', bg: 'rgba(37, 99, 235, 0.04)' },
    { x: 1034, w: 312, label: '4. SALIDA AL FLUJO 1', sub: 'Hacia Gatekeeper SHA-256', bg: 'rgba(15, 118, 110, 0.045)' }
  ],
  nodes: [
    { id: 'cc-cfg', col: 1, x: 160, y: 205, w: 252, h: 92, kind: 'runtime', badge: '🧑‍💻 Config Manual', title: 'Parámetros Código', subtitle: 'CARPETA_CODIGO + ignore', plainRole: 'Recibe desde sources_registry: caso_uso="UC-042", root_paths=["repos/repo-01..04/"] e ignore_dirs=[".git","node_modules"].' },
    { id: 'cc-list', col: 2, x: 501, y: 205, w: 274, h: 92, kind: 'source_gh', badge: 'ListFolders Recursivo', title: 'Listador Carpetas Código', subtitle: '*.tf · *.yaml · *.sql · *.yml', plainRole: 'Enumera todos los archivos de código en subcarpetas sin depender de ramas ni mensajes de commit Git.' },
    { id: 'cc-norm', col: 3, x: 847, y: 205, w: 262, h: 92, kind: 'processor_fork', badge: 'ForEach Path', title: 'Empaquetador Código', subtitle: 'Asigna tipo por extensión', plainRole: 'Por cada archivo construye {caso_uso, repo_folder, relative_path, ext, file_uri} para enviar al Gatekeeper.' },
    { id: 'cc-out-gate', col: 4, x: 1190, y: 205, w: 268, h: 96, kind: 'store_meta', badge: 'Salida Única · Flujo 1', title: 'Gatekeeper SHA-256', subtitle: 'Inventario lote + candidatos', plainRole: 'Entrega el inventario completo y candidatos al Gatekeeper del Flujo 1. Los Flujos 3, 4 y 5 leerán después desde catalog_files.' }
  ],
  edges: [
    { id: 'cce-1', from: 'cc-cfg', to: 'cc-list', kind: 'query', label: 'root_paths[]', contract: 'CodeConnectorConfig', sample: '{ "caso_uso": "UC-042", "source_type": "CARPETA_CODIGO", "root_paths": ["repos/repo-01-cloud-infra", "repos/repo-02-ingestion-config", "repos/repo-03-transform-config", "repos/repo-04-etl-orchestration"], "ignore_dirs": [".git", "node_modules"] }' },
    { id: 'cce-2', from: 'cc-list', to: 'cc-norm', kind: 'ingest_code', label: 'CodePaths[12]', contract: 'CodeFolderInventory', sample: '{ "caso_uso": "UC-042", "total_files": 12, "batch_paths": ["repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "repo-03-transform-config/configs/uc042/trf_mora_ponderada.yaml"] }' },
    { id: 'cce-3', from: 'cc-norm', to: 'cc-out-gate', kind: 'metadata', label: 'Hacia Gatekeeper', contract: 'CodeBatchAndCandidates', sample: '{ "caso_uso": "UC-042", "origen": "Carpeta Código", "tipo": "TERRAFORM", "relative_path": "repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "file_uri": "file://repos/repo-01-cloud-infra/envs/dev/uc042_cartera.tf" }' }
  ],
  scenarios: [
    { id: 'gsc-run', label: 'Barrido 4 repos DEV (12 archivos)', desc: 'Lee configuración manual de UC-042 → lista recursivamente ignorando .git/ → entrega inventario de lote y candidatos al Gatekeeper del Flujo 1.', nodes: ['cc-cfg', 'cc-list', 'cc-norm', 'cc-out-gate'] }
  ]
};

// =========================================================================
// DIAGRAMA 2: CONSUMO DE DATOS (AI-DLC Unit 2 — Cierra GAP-02, GAP-06, GAP-12)
// Incluye explícitamente (Opción B — en sync con PoC 4180):
// - Paso 1a: Lookup síncrono ida-y-vuelta a BD Metadatos
// - Paso 1b: Cálculo Runtime BM25(TF×IDF) + HNSW + RRF en Índice Dual → devuelve chunk_ids + distinct_parent_ids[]
// - Paso 1c (Cruce Padres × Grafo + Señal title): Almacén 5 expande Padres Principales (PRIMARY_RRF) + Padres Vecinos
//   1-hop (GRAPH_1HOP desde neighbor_nodes/edges/linked_files) y señaliza influencia con expanded_terms sobre parent_store.title
// - Paso 2: Verificador / Armador recibe el 100% del contexto sin recortes (A+B1+B2+C+D) y expone contradicciones relevantes
// =========================================================================
export const CONSUMPTION_DIAGRAM = {
  id: 'consumption',
  title: 'Diagrama 2 · Consumo de Datos (BM25+HNSW → Cruce Padres×Grafo 1-hop + Señal title → Contradicciones · Sin recorte)',
  worldW: 1500,
  worldH: 650,
  lanes: [
    { x: 12, w: 198, label: '1. FRENTES DE USUARIO', sub: '3 perfiles de consulta', bg: 'rgba(190, 18, 60, 0.03)' },
    { x: 244, w: 232, label: '2. PLANIFICADOR (PASO 1)', sub: 'Lookup Catálogo → Queries', bg: 'rgba(109, 40, 217, 0.035)' },
    { x: 512, w: 304, label: '3. LOS 5 ALMACENES + PARENT', sub: 'BM25(IDF)+HNSW → Expandir Padre', bg: 'rgba(4, 120, 87, 0.045)' },
    { x: 852, w: 266, label: '4. VERIFICADOR (PASO 2)', sub: 'Cruce Padres×Grafo + Señal title', bg: 'rgba(29, 78, 216, 0.035)' },
    { x: 1154, w: 332, label: '5. RESPUESTA TRANSPARENTE', sub: 'Citas + Conflictos + Causas', bg: 'rgba(180, 83, 9, 0.035)' }
  ],
  nodes: [
    { id: 'u-onboarding', col: 1, x: 111, y: 155, w: 174, h: 74, kind: 'runtime', badge: 'Frente 1', title: 'Onboarding Guiado', subtitle: 'Nuevo integrante', plainRole: 'Sigue preguntas estructuradas para entender el caso de uso y cómo se ensamblan los 4 repositorios.' },
    { id: 'u-track', col: 1, x: 111, y: 320, w: 174, h: 74, kind: 'runtime', badge: 'Frente 2', title: 'Validación de Track', subtitle: 'PO / Tech Lead', plainRole: 'Audita avance real en DEV exponiendo contradicciones con citas de ambos lados.' },
    { id: 'u-hybrid', col: 1, x: 111, y: 485, w: 174, h: 74, kind: 'runtime', badge: 'Frente 3', title: 'Pregunta Híbrida', subtitle: 'Docs + Código + Tablas', plainRole: 'Pregunta abierta que combina SharePoint, Excels, .dsx y las carpetas de código.' },

    { id: 'c-planner', col: 2, x: 360, y: 286, w: 202, h: 112, kind: 'processor_fork', badge: 'Paso 1 · Descubrimiento', title: 'Planificador & Router', subtitle: '1) Catálogo ↔ 2) SQL/Dual/Grafo', plainRole: 'Hace Lookup síncrono ida-y-vuelta a BD Metadatos para saber qué tablas SQL y archivos activos existen en UC-042; luego dispara SQL, Índice Dual y Grafo.' },

    { id: 'c-db-metadata', col: 3, x: 664, y: 102, w: 274, h: 68, kind: 'store_meta', badge: 'Almacén 1 · Lookup', title: 'BD Catálogo Metadatos', subtitle: 'Tablas SQL · Rutas · file_ids', plainRole: 'Responde al Planificador con las tablas SQL y file_ids activos (INDEXED), y aporta las rutas exactas para citas.' },
    { id: 'c-db-tabular', col: 3, x: 664, y: 206, w: 274, h: 66, kind: 'store', badge: 'Almacén 2 · SQL', title: 'BD Tabular (SQL)', subtitle: 'Filas exactas de Excels', plainRole: 'Responde consultas SELECT exactas sobre las tablas limpias del Excel de Juan y la matriz de María.' },
    { id: 'c-db-dual', col: 3, x: 664, y: 314, w: 274, h: 76, kind: 'store', badge: 'Almacén 3 · Runtime BM25+HNSW', title: 'Índice Dual (BM25 + Vec)', subtitle: 'Calcula TF×IDF + Coseno → parent_ids', plainRole: 'AQUÍ se calcula el score BM25 con IDF global del corpus y se fusiona con similitud coseno HNSW. Devuelve los top chunks junto con sus parent_id para expandir el contexto completo en Almacén 5.' },
    { id: 'c-db-graph', col: 3, x: 664, y: 428, w: 274, h: 68, kind: 'store', badge: 'Almacén 4 · Grafo', title: 'Grafo de Relaciones', subtitle: 'Cadena 4 Repos + Conflictos', plainRole: 'Aporta la cadena de los 4 repositorios, linaje de tablas y contradicciones pre-registradas.' },
    { id: 'c-db-mirror', col: 3, x: 664, y: 548, w: 274, h: 80, kind: 'store', badge: 'Almacén 5 · Parent Store + title', title: 'Almacén de Padres y Señal title', subtitle: 'Principales + Vecinos 1-hop + Títulos', plainRole: 'Resuelve Parent + Graph Expansion en runtime (sin grep): devuelve el 100% de los Padres Principales (PRIMARY_RRF desde F3), expande Padres Vecinos 1-hop (GRAPH_1HOP desde neighbor_nodes/edges/linked_files de F4), señaliza influencia con expanded_terms sobre parent_store.title (ALTA/MEDIA/CONTEXTO sin descartar ninguno) y arma un índice genérico de títulos.' },

    { id: 'c-verifier', col: 4, x: 985, y: 320, w: 234, h: 126, kind: 'processor', badge: 'Paso 2 · Fusión y Verificación', title: 'Verificador & Contradicciones', subtitle: '1) Padres+Vecinos · 2) Edges+title · 3) Conflictos', plainRole: 'Cruza las fuentes F3×F4×F5 enviando el 100% del contenido recuperado sin recortes: Padres Principales con señal de título (Bloque A), aristas del Grafo (Bloque B1), Padres Vecinos 1-hop (Bloque B2), índice genérico de títulos (Bloque C) y contradicciones relevantes filtradas (Bloque D), dando igual peso a todas las fuentes.' },
    { id: 'c-response', col: 5, x: 1320, y: 320, w: 294, h: 118, kind: 'runtime', badge: 'Salida al Usuario', title: 'Respuesta + Contradicciones', subtitle: 'Basada en Padres completos + citas', plainRole: 'Genera la respuesta usando el contexto completo de las unidades padre (evitando respuestas a medias por chunks cortados) más la tabla de Contradicciones con citas a ambos documentos.' }
  ],
  edges: [
    { id: 'ce-1', from: 'u-onboarding', to: 'c-planner', kind: 'query', label: 'UserQuery', contract: 'UserQuery (Onboarding)', sample: '{ "front": "onboarding", "use_case": "UC-042", "text": "¿Cómo se ensamblan los 4 repos?" }' },
    { id: 'ce-2', from: 'u-track', to: 'c-planner', kind: 'query', label: 'UserQuery', contract: 'UserQuery (Track)', sample: '{ "front": "track", "use_case": "UC-042", "text": "¿Cuál es el avance real y qué contradicciones hay?" }' },
    { id: 'ce-3', from: 'u-hybrid', to: 'c-planner', kind: 'query', label: 'UserQuery', contract: 'UserQuery (Híbrida)', sample: '{ "front": "hybrid", "use_case": "UC-042", "text": "Impacto de ajustes por SFTP + filtro sucursales piloto" }' },

    { id: 'ce-p-m', from: 'c-planner', to: 'c-db-metadata', kind: 'meta_use', label: '1a. Lookup Catálogo', contract: 'CatalogSchemaLookup (Request)', sample: '{ "caso_uso": "UC-042", "status": "INDEXED", "request": ["available_sql_tables", "active_file_ids"] }' },
    { id: 'ce-m-p', from: 'c-db-metadata', to: 'c-planner', kind: 'metadata', label: '1b. Tablas + file_ids', contract: 'CatalogSchemaResponse (Sync)', sample: '{ "caso_uso": "UC-042", "available_sql_tables": ["tbl_fuentes_proactivo_juan", "tbl_matriz_maria"], "active_files": 10 }' },

    { id: 'ce-p-s', from: 'c-planner', to: 'c-db-tabular', kind: 'fork_sql', label: 'SQL Query', contract: 'SqlToolCall', sample: '{ "sql": "SELECT * FROM tbl_fuentes_proactivo_juan;" }' },
    { id: 'ce-p-d', from: 'c-planner', to: 'c-db-dual', kind: 'store', label: 'HybridSearch', contract: 'HybridSearchCall (BM25+HNSW)', sample: '{ "query": "excluir cuentas castigadas RN-01", "alpha": 0.6, "filter": {"caso_uso": "UC-042"}, "expand_parents": true }' },
    { id: 'ce-p-g', from: 'c-planner', to: 'c-db-graph', kind: 'ast', label: 'MultiHop(2)', contract: 'GraphTraversalCall', sample: '{ "seed": "UC-042", "hops": 2, "include_contradictions": true }' },

    { id: 'ce-m-v', from: 'c-db-metadata', to: 'c-verifier', kind: 'meta_use', label: 'SourceLinks[]', contract: 'SourceLinks[] (igual peso)', sample: '[{ "_id": "doc-pdf-negocio", "source_path": "/UC-042/01_Negocio.pdf" }, { "_id": "doc-dsx-legacy", "source_path": "/UC-042/05_EXT_CARTERA.dsx" }]' },
    { id: 'ce-s-v', from: 'c-db-tabular', to: 'c-verifier', kind: 'fork_sql', label: 'SqlRows[4]', contract: 'SqlResultSet', sample: '{ "row_count": 4, "highlight": "ajustes_finmes.csv -> manual" }' },
    { id: 'ce-d-v', from: 'c-db-dual', to: 'c-verifier', kind: 'store', label: 'TopChunks + parent_ids', contract: 'RankedChunksWithParentIds', sample: '{ "scoring": "RRF 1/(60+rank_BM25) + 1/(60+rank_HNSW)", "distinct_parent_ids": ["par_pdf_sec2", "par_repo01_uc042_tf"], "top_hits": [{ "chunk_id": "chk_pdf_rn01", "parent_id": "par_pdf_sec2", "score": 0.91 }, { "chunk_id": "chk_repo01_01", "parent_id": "par_repo01_uc042_tf", "score": 0.86 }] }' },
    { id: 'ce-g-v', from: 'c-db-graph', to: 'c-verifier', kind: 'ast', label: 'Subgraph + Conflicts', contract: 'SubgraphBundle', sample: '{ "seed_nodes": ["UC-042", "RN-01"], "neighbor_nodes": ["COD_SUC", "repo-03-transform"], "edges": ["05_EXT_CARTERA.dsx ─[EXIGE]→ COD_SUC"], "relevant_contradictions": ["CONF-01", "CONF-02"] }' },

    // CRUCE PADRES × GRAFO 1-HOP + SEÑALIZACIÓN POR TITLE (SIN GREP NI RECORTES)
    { id: 'ce-v-grep', from: 'c-verifier', to: 'c-db-mirror', kind: 'ack', label: 'parent_ids + neighbors + title_terms', contract: 'ParentAndGraphExpansionCall', sample: '{ "primary_parent_ids": ["par_pdf_sec2", "par_repo01_uc042_tf"], "neighbor_nodes": ["COD_SUC", "repo-03-transform"], "expanded_terms": ["uc-042", "rn-01", "cartera", "dev"] }' },
    { id: 'ce-r-v', from: 'c-db-mirror', to: 'c-verifier', kind: 'ingest_code', label: 'Padres + Vecinos + Títulos (100%)', contract: 'ExpandedParentsWithTitleSignals', sample: '{ "primary_parents": [{ "parent_id": "par_pdf_sec2", "influence_level": "ALTA_INFLUENCIA" }], "graph_expanded_parents": [{ "parent_id": "par_repo03_trf", "via_edge": "RN-01 ─[IMPL]→ repo-03" }], "title_index_count": 12, "truncated_chars": 0 }' },

    { id: 'ce-v-r', from: 'c-verifier', to: 'c-response', kind: 'query', label: 'Padres + Conflicts', contract: 'GroundedPromptWithParents', sample: '{ "context_level": "FULL_UNTRUNCATED_CONTEXT", "policy": "equal_weight_expose_contradictions", "edges_sent": 18, "conflicts_exposed": 2, "verified_citations": 9 }' }
  ],
  traces: [
    { id: 'c-all', label: 'Consumo Completo (Padres×Grafo + title)', focusNode: 'c-verifier', desc: 'Paso 1: Catálogo ↔ Planificador → SQL/Dual(BM25+HNSW+RRF)/Grafo. Paso 2: Verificador cruza Padres Principales (F3) + Vecinos 1-hop/edges/conflictos (F4) + señalización genérica en parent_store.title (F5), enviando 100% sin recortes.', nodes: ['u-onboarding','u-track','u-hybrid','c-planner','c-db-metadata','c-db-tabular','c-db-dual','c-db-graph','c-db-mirror','c-verifier','c-response'] },
    { id: 'c-parent', label: 'Ver Parent Document Retrieval', focusNode: 'c-db-dual', desc: 'Muestra por qué no basta con el chunk: Índice Dual calcula BM25(TF×IDF)+HNSW+RRF y devuelve distinct_parent_ids → Verificador trae el 100% de los padres y señaliza su influencia por title.', nodes: ['u-hybrid','c-planner','c-db-dual','c-verifier','c-db-mirror','c-response'] },
    { id: 'c-verify', label: 'Ver cruce Padres × Grafo 1-hop + Conflictos', focusNode: 'c-verifier', desc: 'Los neighbor_nodes y edges del Grafo expanden padres vecinos 1-hop en Almacén 5 y las contradicciones relevantes viajan literales al LLM junto con los padres principales.', nodes: ['u-track','c-planner','c-db-graph','c-verifier','c-db-mirror','c-response'] },
    { id: 'c-onb', label: 'Onboarding Guiado', focusNode: 'c-response', desc: 'Consulta Catálogo, Grafo (cadena 4 repos), BD Tabular e Índice Dual + Padres + Vecinos 1-hop.', nodes: ['u-onboarding','c-planner','c-db-metadata','c-db-tabular','c-db-dual','c-db-graph','c-db-mirror','c-verifier','c-response'] }
  ]
};

export function getEdgeContractSpec(edge) {
  let parsed = null;
  try {
    parsed = JSON.parse(edge.sample);
  } catch {
    parsed = null;
  }
  const prettySample = parsed ? JSON.stringify(parsed, null, 2) : edge.sample || '{}';
  const overrides = edge.fieldDocs || {};
  const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
  const doc = (path, key) => overrides[path] || overrides[key] || describeField(path, key);

  const schemaFields = [];
  const pushObj = (obj, prefix) => {
    for (const [k, v] of Object.entries(obj)) {
      const path = prefix ? `${prefix}[].${k}` : k;
      const d = doc(path, k);
      schemaFields.push({
        field: path,
        type: typeOf(v),
        desc: d ? d.que : 'Sin documentar',
        origen: d?.origen || '',
        valores: d?.valores || '',
        uso: d?.uso || '',
        documented: !!d,
        nested: !!prefix
      });
      // Expande listas de objetos SOLO si el diccionario documenta sus hijos (ej. tables[].table_name)
      if (!prefix && Array.isArray(v) && v[0] && typeof v[0] === 'object' && !Array.isArray(v[0])) {
        const childKeys = Object.keys(v[0]);
        if (childKeys.some((ck) => overrides[`${k}[].${ck}`] || describeField(`${k}[].${ck}`, null))) {
          pushObj(v[0], k);
        }
      }
    }
  };
  if (parsed && !Array.isArray(parsed)) pushObj(parsed, '');
  else if (Array.isArray(parsed) && parsed[0] && typeof parsed[0] === 'object') pushObj(parsed[0], '');
  return { prettySample, schemaFields };
}
