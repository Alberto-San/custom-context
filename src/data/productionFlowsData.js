// 6 Flujos Independientes y Secuenciales de Producción (AI-DLC Construction · Unit 1 & Unit 2)
// Cierra GAP-01 (Purga DELETED), GAP-02 (Parent Document Retrieval), GAP-03 (Context Retrieval Híbrido Explícito),
// GAP-04 (Barrera Join Ack desacoplada para todos los tipos), GAP-09 (Casos borde LLM), GAP-10 (WHERE version=V + TTL).

export const PRODUCTION_FLOWS = [
  // =========================================================================
  // FLUJO 1: INGESTA INCREMENTAL → BD CATÁLOGO METADATOS (CORRE PRIMERO)
  // =========================================================================
  {
    id: 'flow-metadata',
    order: 1,
    shortLabel: '1. BD Metadatos',
    badge: 'FLUJO 1 · INGESTA Y CONTROL (CORRE PRIMERO)',
    title: 'Ingesta Incremental → BD Catálogo Metadatos',
    subtitle: 'Paso 0: el equipo configura caso_uso y rutas en sources_registry (nunca un LLM). Paso 1: calcula SHA-256, omite NO-OP, congela 1 copia temporal en Staging y marca ausentes como DELETED (que purga el Flujo 6).',
    targetStore: 'Almacén 1 · BD Catálogo Metadatos (catalog_files)',
    canvasHeight: 455,
    worldW: 1520,
    worldH: 505,
    lanes: [
      { x: 12, w: 238, label: '0. CONFIG MANUAL', sub: 'Ingresa el desarrollador', bg: 'rgba(190, 18, 60, 0.035)' },
      { x: 278, w: 256, label: '1. CONECTORES', sub: '1 conector por patrón', bg: 'rgba(245, 158, 11, 0.035)' },
      { x: 562, w: 280, label: '2. GATEKEEPER', sub: 'SHA-256 + Anti-Join lote', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 870, w: 294, label: '3. STAGING / DECISIÓN', sub: 'NO-OP · Foto temporal', bg: 'rgba(29, 78, 216, 0.035)' },
      { x: 1192, w: 314, label: '4. ALMACÉN 1 · CATÁLOGO', sub: 'catalog_files (solo archivo)', bg: 'rgba(4, 120, 87, 0.045)' }
    ],
    nodes: [
      { id: 'f1-config', col: 1, x: 131, y: 268, w: 204, h: 124, kind: 'runtime', badge: '🧑‍💻 Configura el equipo', title: 'Registro de Fuentes', subtitle: 'caso_uso + rutas + patrones', plainRole: 'Entrada MANUAL de configuración (sources_registry): declara explícitamente caso_uso="UC-042", rutas y extensiones por conector. Nunca lo adivina un LLM.' },

      { id: 'f1-sp-pdf', col: 2, x: 406, y: 104, w: 222, h: 62, kind: 'process_group', badge: '⊞ Subflujo · *.pdf, *.svg', title: 'Conector SP · PDF/SVG', subtitle: 'List(*.pdf, *.svg)', subdiagramId: 'sub-sp-pdf', artifactId: 'doc-pdf-negocio', plainRole: 'Lista únicamente PDFs y diagramas SVG en la ruta configurada (sin duplicar Gatekeeper).' },
      { id: 'f1-sp-excel', col: 2, x: 406, y: 186, w: 222, h: 62, kind: 'process_group', badge: '⊞ Subflujo · *.xlsx, *.csv', title: 'Conector SP · Excels/CSV', subtitle: 'List(*.xlsx, *.csv)', subdiagramId: 'sub-sp-excel', artifactId: 'doc-excel-fuentes', plainRole: 'Lista únicamente hojas de cálculo y CSV en la ruta configurada.' },
      { id: 'f1-sp-txt', col: 2, x: 406, y: 268, w: 222, h: 62, kind: 'process_group', badge: '⊞ Subflujo · *.txt', title: 'Conector SP · Reuniones', subtitle: 'List(*.txt)', subdiagramId: 'sub-sp-txt', artifactId: 'doc-transcript', plainRole: 'Lista únicamente transcripts y actas en texto plano.' },
      { id: 'f1-sp-dsx', col: 2, x: 406, y: 350, w: 222, h: 62, kind: 'process_group', badge: '⊞ Subflujo · *.dsx', title: 'Conector SP · Legacy .dsx', subtitle: 'List(*.dsx)', subdiagramId: 'sub-sp-dsx', artifactId: 'doc-dsx-legacy', plainRole: 'Lista exportaciones DataStage (.dsx) de Software X.' },
      { id: 'f1-code', col: 2, x: 406, y: 434, w: 222, h: 64, kind: 'process_group', badge: '⊞ Subflujo · Código', title: 'Conector Carpeta Código', subtitle: 'List(*.tf, *.yaml, *.sql)', subdiagramId: 'sub-code', artifactId: 'repo-01-infra', plainRole: 'Recorre carpetas marcadas como CARPETA_CODIGO ignorando .git/ y node_modules/.' },

      { id: 'f1-gate', col: 3, x: 702, y: 268, w: 244, h: 112, kind: 'processor_fork', badge: '⚙️ Cálculo Automático', title: 'Gatekeeper SHA-256', subtitle: 'Huella + Anti-Join lote', plainRole: '1) A nivel de lote (Anti-Join) detecta borrados; 2) Calcula SHA-256 por archivo y decide NO-OP (si SHA==BD & INDEXED), PENDING (si nuevo/cambió, version+1) o DELETED.' },

      { id: 'f1-noop', col: 4, x: 1017, y: 122, w: 254, h: 74, kind: 'terminal_noop', badge: 'FIN · Sin cambios', title: 'Finalizar / Omitir (NO-OP)', subtitle: 'Mismo SHA & INDEXED → 0 pasos', plainRole: 'Actualiza last_seen_at y detiene el flujo: Flujos 2..6 no procesan este archivo.' },
      { id: 'f1-stage', col: 4, x: 1017, y: 268, w: 254, h: 90, kind: 'processor', badge: 'Foto Temporal (Landing)', title: 'Zona Staging (1 descarga)', subtitle: 'Congela bytes para Flujos 2..5', plainRole: 'Descarga SharePoint 1 sola vez para congelar los mismos bytes (evita mezclar v1 y v2 entre flujos) y se purga al cerrar en Flujo 6 (la copia permanente de lectura vive en Almacén 5).' },
      { id: 'f1-del', col: 4, x: 1017, y: 412, w: 254, h: 74, kind: 'runtime', badge: 'Ausente en lote', title: 'Marcar Eliminado (DELETED)', subtitle: 'Consumido por Flujo 6 (Purga)', plainRole: 'Marca status=DELETED en catalog_files. El Worker de Purga del Flujo 6 lee estos registros y limpia SQL, Índice Dual, Grafo y Documentos Padre.' },

      { id: 'f1-db-meta', col: 5, x: 1349, y: 268, w: 274, h: 124, kind: 'store_meta', badge: 'Almacén 1 · Tabla fija', title: 'BD Catálogo Metadatos', subtitle: 'catalog_files (sin flags)', plainRole: 'Guarda únicamente los parámetros propios del archivo (_id, caso_uso, origen, tipo, source_path, checksum, version, staging_uri, status). NO contiene flags de pasos posteriores (eso vive separado en flow_runs).' }
    ],
    edges: [
      { id: 'f1e-cfg1', from: 'f1-config', to: 'f1-sp-pdf', kind: 'query', contract: 'SourceConfig (PDF)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "root_path": "/Migracion_Cartera/UC-042/", "file_pattern": "*.pdf, *.svg" }' },
      { id: 'f1e-cfg2', from: 'f1-config', to: 'f1-sp-excel', kind: 'query', contract: 'SourceConfig (EXCEL)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "root_path": "/Migracion_Cartera/UC-042/", "file_pattern": "*.xlsx, *.csv" }' },
      { id: 'f1e-cfg3', from: 'f1-config', to: 'f1-sp-txt', kind: 'query', contract: 'SourceConfig (TXT)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "root_path": "/Migracion_Cartera/UC-042/", "file_pattern": "*.txt" }' },
      { id: 'f1e-cfg4', from: 'f1-config', to: 'f1-sp-dsx', kind: 'query', contract: 'SourceConfig (DSX)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "root_path": "/Migracion_Cartera/UC-042/02_Legacy/", "file_pattern": "*.dsx" }' },
      { id: 'f1e-cfg5', from: 'f1-config', to: 'f1-code', kind: 'ingest_code', label: 'caso_uso + rutas', contract: 'SourceConfig (CODIGO)', sample: '{ "caso_uso": "UC-042", "origen": "Carpeta Código", "root_paths": ["repos/repo-01..04/"], "ignore_dirs": [".git", "node_modules"] }' },

      { id: 'f1e-1', from: 'f1-sp-pdf', to: 'f1-gate', kind: 'ingest', contract: 'BatchAndCandidates (PDF)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "tipo": "PDF", "batch_paths": ["/UC-042/01_Negocio.pdf"] }' },
      { id: 'f1e-2', from: 'f1-sp-excel', to: 'f1-gate', kind: 'ingest', contract: 'BatchAndCandidates (EXCEL)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "tipo": "EXCEL", "batch_paths": ["/UC-042/02_Fuentes_Juan.xlsx"] }' },
      { id: 'f1e-3', from: 'f1-sp-txt', to: 'f1-gate', kind: 'ingest', contract: 'BatchAndCandidates (TXT)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "tipo": "TRANSCRIPT", "batch_paths": ["/UC-042/03_Transcript.txt"] }' },
      { id: 'f1e-4', from: 'f1-sp-dsx', to: 'f1-gate', kind: 'ingest', contract: 'BatchAndCandidates (DSX)', sample: '{ "caso_uso": "UC-042", "origen": "SharePoint", "tipo": "DSX", "batch_paths": ["/UC-042/02_Legacy/05_EXT_CARTERA.dsx"] }' },
      { id: 'f1e-5', from: 'f1-code', to: 'f1-gate', kind: 'ingest_code', contract: 'BatchAndCandidates (CODIGO)', sample: '{ "caso_uso": "UC-042", "origen": "Carpeta Código", "tipo": "TERRAFORM", "batch_paths": ["repo-01/envs/dev/uc042_cartera.tf"] }' },

      { id: 'f1e-noop', from: 'f1-gate', to: 'f1-noop', kind: 'noop', label: 'Mismo SHA → FIN', contract: 'SkipUnchangedEvent', sample: '{ "file_id": "doc-pdf-negocio", "checksum_match": true, "status": "INDEXED", "action": "STOP_NOOP" }' },
      { id: 'f1e-stg', from: 'f1-gate', to: 'f1-stage', kind: 'fork_sql', label: 'Nuevo / Cambió', contract: 'ChangedFileEvent', sample: '{ "file_id": "doc-excel-fuentes", "caso_uso": "UC-042", "tipo": "EXCEL", "checksum": "sha256:41b0de", "version": 2 }' },
      { id: 'f1e-del', from: 'f1-gate', to: 'f1-del', kind: 'query', label: 'Falta en lote', contract: 'DeletedCandidate', sample: '{ "file_id": "doc-borrador-v0", "tipo": "PDF", "reason": "MISSING_IN_BATCH" }' },

      { id: 'f1e-commit', from: 'f1-stage', to: 'f1-db-meta', kind: 'metadata', label: 'Commit PENDING', contract: 'CatalogPendingUpsert', sample: '{ "_id": "doc-excel-fuentes", "caso_uso": "UC-042", "origen": "SharePoint", "tipo": "EXCEL", "source_path": "/UC-042/02_Fuentes_Juan.xlsx", "checksum": "sha256:41b0de", "version": 2, "staging_uri": "staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx", "status": "PENDING" }' },
      { id: 'f1e-del-db', from: 'f1-del', to: 'f1-db-meta', kind: 'query', label: 'UPDATE DELETED', contract: 'CatalogDeleteMark', sample: '{ "_id": "doc-borrador-v0", "status": "DELETED", "note": "El Flujo 6 (Worker de Purga) limpiará los almacenes y marcará PURGED" }' }
    ]
  },

  // =========================================================================
  // FLUJO 2: ARCHIVOS TABULARES (EXCEL MULTI-HOJA / CSV) → BD TABULAR (SQL) → flow_runs
  // =========================================================================
  {
    id: 'flow-tabular',
    order: 2,
    shortLabel: '2. BD Tabular (SQL)',
    badge: 'FLUJO 2 · DATOS TABULARES (MULTI-HOJA EXCEL / CSV)',
    title: 'Excel (1 tabla por hoja) / CSV → BD Tabular (SQL) → flow_runs',
    subtitle: 'Lee Excels/CSV en PENDING sin checkpoint step_2_sql=OK, recorre cada hoja del libro creando 1 tabla SQL por hoja dentro de 1 transacción, y guarda el recibo (con las tablas creadas) en la tabla separada flow_runs (no en catalog_files).',
    targetStore: 'Almacén 2 · BD Tabular (SQL) + Registro flow_runs',
    canvasHeight: 245,
    worldW: 1460,
    worldH: 260,
    lanes: [
      { x: 12, w: 306, label: '1. LECTURA COLA PENDING', sub: 'EXCEL/CSV sin step_2_sql=OK', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 352, w: 354, label: '2. EXTRACTOR DE HOJAS', sub: 'ForEach hoja → esquema + filas', bg: 'rgba(4, 120, 87, 0.035)' },
      { x: 740, w: 344, label: '3. ALMACÉN 2 · BD SQL', sub: '1 tabla por hoja (1 transacción)', bg: 'rgba(4, 120, 87, 0.05)' },
      { x: 1118, w: 328, label: '4. TABLA 2 · flow_runs', sub: 'Checkpoint step_2_sql + tablas', bg: 'rgba(2, 132, 199, 0.04)' }
    ],
    nodes: [
      { id: 'f2-read-meta', col: 1, x: 165, y: 146, w: 266, h: 88, kind: 'store_meta', badge: 'Trigger · catalog_files', title: 'Leer Pendientes Tabulares', subtitle: 'EXCEL/CSV sin step_2_sql=OK', plainRole: 'Consulta catalog_files (status=PENDING, tipo IN EXCEL/CSV) que aún no tengan step_2_sql=OK en flow_runs para esa versión. Pasa el file_id y la version (heredados del Paso 1) junto con staging_uri.' },
      { id: 'f2-clean', col: 2, x: 529, y: 146, w: 312, h: 88, kind: 'processor_fork', badge: 'Determinista · ForEach Hoja', title: 'Lector de Hojas y Tablas', subtitle: 'Tabulares → SQL · Texto libre → omite', artifactId: 'doc-excel-fuentes', plainRole: 'Abre staging_uri y recorre hoja por hoja (en CSV es 1 sola hoja): detecta la fila real de encabezados (>=2 columnas, saltando notas arriba), normaliza nombres de columna y arma 1 tabla por cada hoja tabular. Si una hoja es solo texto libre sin tabla, la omite en SQL sin fallar el archivo (porque igual entra al Paso 3 y Paso 5).' },
      { id: 'f2-db-sql', col: 3, x: 912, y: 146, w: 300, h: 88, kind: 'store', badge: 'Almacén 2 · BD Relacional', title: 'Base de Tablas (SQL)', subtitle: '1 tabla/hoja · 1 transacción', plainRole: 'Recibe las hojas (esquema + filas) y dentro de 1 sola transacción por archivo ejecuta por cada hoja: CREATE TABLE IF NOT EXISTS → DELETE WHERE file_id → INSERT (agregando file_id y version a cada fila). Si todas pasan hace COMMIT (result="OK"); si falla una hoja hace ROLLBACK total (result="FAILED" + error).' },
      { id: 'f2-flag', col: 4, x: 1282, y: 146, w: 286, h: 88, kind: 'store_meta', badge: 'Tabla 2 · flow_runs (misma BD)', title: 'Registro de Pasos (flow_runs)', subtitle: 'Guarda avance + tablas creadas', plainRole: 'Escribe en flow_runs (tabla separada dentro de la misma BD operacional que catalog_files) el resultado de step="step_2_sql" (constante de este paso) y tables_created[]. Otros flujos leen esto: Paso 6 (cierre y purga), Consumo (saber qué tablas SQL consultar) y reintentos del Paso 2.' }
    ],
    edges: [
      { id: 'f2e-1', from: 'f2-read-meta', to: 'f2-clean', kind: 'ingest', label: 'EXCEL + staging_uri', contract: 'TabularJobInput', sample: '{ "file_id": "doc-excel-fuentes", "caso_uso": "UC-042", "version": 2, "tipo": "EXCEL", "staging_uri": "staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx" }' },
      { id: 'f2e-2', from: 'f2-clean', to: 'f2-db-sql', kind: 'fork_sql', label: 'Hojas[] (esquema+filas)', contract: 'NormalizedSheetTables[]', sample: '{ "file_id": "doc-excel-fuentes", "version": 2, "sheets_count": 3, "skipped_non_tabular_sheets": ["Notas_Libres"], "tables": [{ "sheet_name": "Fuentes_UC042", "table_name": "tbl_fuentes_proactivo_juan", "header_row": 3, "columns": ["fuente","ruta_host","usuario_tecnico","ojo"], "rows": [{ "fuente": "Core Saldos", "ruta_host": "jdbc:oracle://prod/T_CRED_SALDOS", "usuario_tecnico": "svc_cartera_ro", "ojo": "OK" }, { "fuente": "Ajustes FinMes", "ruta_host": "correo_manual", "usuario_tecnico": "manual_finanzas", "ojo": "Llega día 2" }] }, { "sheet_name": "Notas_Acceso", "table_name": "tbl_fuentes_juan_notas", "header_row": 1, "columns": ["tema","detalle"], "rows": [{ "tema": "SFTP", "detalle": "Requiere firewall abierto en DEV" }] }] }' },
      { id: 'f2e-3', from: 'f2-db-sql', to: 'f2-flag', kind: 'ack', label: 'Recibo SQL + tablas[]', contract: 'SqlLoadReceipt', sample: '{ "file_id": "doc-excel-fuentes", "version": 2, "result": "OK", "error": null, "finished_at": "2026-12-21T11:42:10Z", "tables_created": [{ "sheet": "Fuentes_UC042", "sql_table": "tbl_fuentes_proactivo_juan", "rows_inserted": 4 }, { "sheet": "Notas_Acceso", "sql_table": "tbl_fuentes_juan_notas", "rows_inserted": 2 }] }' }
    ]
  },

  // =========================================================================
  // FLUJO 3 (OPCIÓN A · FR30): PREPARAR Y GUARDAR UNIDADES PADRE Y CÓDIGO (1 SOLA LECTURA)
  // =========================================================================
  {
    id: 'flow-parent-store',
    order: 3,
    shortLabel: '3. Unidades Padre y Código',
    badge: 'FLUJO 3 · LECTURA ÚNICA → UNIDADES PADRE + COPIA CÓDIGO (CERO RE-PARSEO)',
    title: 'Preparar y Guardar Unidades Padre (1 sola lectura) → Almacén 3 · Padres y Código',
    subtitle: 'Lee y divide cada archivo UNA sola vez: aplica respaldo de 3 niveles en prosa (Título → Página → Ventana solapada), hojas completas en Excel, Stages en .dsx y funciones/módulos AST con índice ordinal en código. Tanto Paso 4 (Buscador) como Paso 5 (Grafo) consumen estos parents[] ya listos.',
    targetStore: 'Almacén 3 · Documentos Padre y Código (parent_store + code_store AST)',
    canvasHeight: 345,
    worldW: 1460,
    worldH: 375,
    lanes: [
      { x: 12, w: 274, label: '1. LECTURA COLA PENDING', sub: 'Sin step_3_parent=OK', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 320, w: 344, label: '2. PARTICIONADOR ÚNICO', sub: 'Prosa (3 niveles) vs Código (AST)', bg: 'rgba(29, 78, 216, 0.035)' },
      { x: 698, w: 374, label: '3. ALMACÉN 3 · PADRES Y CÓDIGO', sub: 'parent_store + code_store (AST)', bg: 'rgba(4, 120, 87, 0.045)' },
      { x: 1106, w: 340, label: '4. TABLA 2 · flow_runs', sub: 'Habilita Paso 4 y Paso 5', bg: 'rgba(2, 132, 199, 0.04)' }
    ],
    nodes: [
      { id: 'f5-read-meta', col: 1, x: 149, y: 200, w: 234, h: 102, kind: 'store_meta', badge: 'Trigger · catalog_files', title: 'Leer Pendientes Padre', subtitle: 'PENDING sin step_3_parent=OK', plainRole: 'Toma los archivos PENDING que aún no han pasado por la lectura y división única (step_3_parent=OK en flow_runs).' },

      { id: 'f5-parent-doc', col: 2, x: 492, y: 130, w: 304, h: 88, kind: 'processor', badge: 'Docs + Excel · 1 Sola Lectura', title: 'Particionador Documental (3 Niveles)', subtitle: 'PDF/EXCEL/TXT/DSX → parents[]', artifactId: 'doc-pdf-negocio', plainRole: 'Lee Staging UNA sola vez usando particionado jerárquico con respaldo (estándar en RAG): en PDF/TXT intenta primero Nivel 1 (Título/Sección); si no hay encabezados, cae a Nivel 2 (Página); si es texto corrido sin títulos ni páginas, cae a Nivel 3 (Ventana solapada de 800 tokens). En Excel guarda todas las hojas y en .dsx separa por Stage. Emite parents[] hacia parent_store.' },
      { id: 'f5-parent-code', col: 2, x: 492, y: 270, w: 304, h: 88, kind: 'processor_ast', badge: 'Código · AST + Ordinal + Copia', title: 'Particionador AST + Copia Código', subtitle: 'repo-01..04/ → parents[] + code_store', artifactId: 'repo-01-infra', plainRole: 'Parsea el archivo de código con AST y asigna parent_id con índice ordinal (par_{file}_fn{n}_{nombre}, evitando colisión _foo/foo); además sobrescribe la copia intacta en code_store/ para extracción AST en Paso 5A.' },

      { id: 'f5-db-parent', col: 3, x: 885, y: 200, w: 332, h: 120, kind: 'store', badge: 'Almacén 3 · Target DB (Sink puro)', title: 'Documentos Padre y Código', subtitle: '0 salidas · post-commit registra step_3_parent=OK', plainRole: 'Almacén permanente (Target DB / Sink puro: recibe datos y no emite flujos de salida). Guarda parent_store y code_store para que luego otros flujos (Paso 4, Paso 5A y Consumo) lean desde aquí sin re-parsear Staging. Al confirmar la escritura, el hook post-commit del escritor actualiza flow_runs (step_3_parent=OK).' },

      { id: 'f5-flag', col: 4, x: 1276, y: 200, w: 296, h: 90, kind: 'store_meta', badge: 'Tabla 2 · flow_runs (Control)', title: 'Registro de Pasos (flow_runs)', subtitle: 'Actualizado por post-commit (sin cable desde BD)', plainRole: 'Registra en flow_runs la constante step="step_3_parent" con result="OK" mediante el post-commit del escritor (no como un flujo de datos que salga de la base de datos). Esto habilita que arranquen en paralelo Paso 4 y Paso 5A.' }
    ],
    edges: [
      { id: 'f5e-1a', from: 'f5-read-meta', to: 'f5-parent-doc', kind: 'ingest', label: 'PDF/EXCEL/TXT/DSX', contract: 'DocParentTask', sample: '{ "file_id": "doc-pdf-negocio", "version": 1, "tipo": "PDF", "staging_uri": "staging://uc042/doc-pdf-negocio/v1/01_Negocio.pdf" }' },
      { id: 'f5e-1b', from: 'f5-read-meta', to: 'f5-parent-code', kind: 'ingest_code', label: 'CARPETA_CODIGO', contract: 'CodeParentTask', sample: '{ "file_id": "repo-01-infra", "version": 1, "tipo": "TERRAFORM", "file_uri": "file://repos/repo-01-cloud-infra/envs/dev/uc042_cartera.tf" }' },
      { id: 'f5e-2a', from: 'f5-parent-doc', to: 'f5-db-parent', kind: 'store', label: 'Upsert parents[]', contract: 'ParentDocRecords[]', sample: '{ "file_id": "doc-pdf-negocio", "version": 1, "parent_unit": "SECCION_PDF", "parents": [{ "parent_id": "par_pdf_sec1", "title": "Sección 1: Alcance y Fuentes (p.1)", "text": "El caso UC-042 consolida saldos desde T_CRED_SALDOS y tasas_ref..." }, { "parent_id": "par_pdf_sec2", "title": "Sección 2: Reglas de Negocio (p.2)", "text": "Sección 2 completa (RN-01, RN-02, excepciones de cierre y glosario)..." }] }' },
      { id: 'f5e-2b', from: 'f5-parent-code', to: 'f5-db-parent', kind: 'ingest_code', label: 'parents[] + Archivo', contract: 'ParentCodeRecords[]', sample: '{ "file_id": "repo-01-infra", "version": 1, "parent_unit": "ARCHIVO_MODULO_TF", "store_path": "code_store/repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "parents": [{ "parent_id": "par_repo01_fn1_uc042_tf", "title": "module.uc042_data_zone (L1-L28)", "text": "module \\"uc042_data_zone\\" { raw_bucket_key = \\"dev_raw_cartera_uc042\\" ... }" }, { "parent_id": "par_repo01_fn2_outputs", "title": "output.curated_cartera_dev (L30-L38)", "text": "output \\"curated_cartera_dev\\" { value = module.uc042_data_zone.curated_db }" }] }' }
    ]
  },

  // =========================================================================
  // FLUJO 4 (OPCIÓN A · FR30): CONTEXT RETRIEVAL + ÍNDICE DUAL (LEE parents[] DEL PASO 3)
  // =========================================================================
  {
    id: 'flow-dual',
    order: 4,
    shortLabel: '4. Buscador Híbrido (Dual)',
    badge: 'FLUJO 4 · CONTEXT RETRIEVAL + B-TREE · BM25 · HNSW (LEE parents[] DEL PASO 3)',
    title: 'Leer parents[] del Paso 3 → Cortador + Context Retrieval + 3 Índices → chunks_index',
    subtitle: 'NO vuelve a abrir ni parsear PDFs ni Staging: lee directamente las unidades parents[] ya guardadas en el Paso 3 (step_3_parent=OK), las corta en chunks[], agrega cabecera de Context Retrieval y actualiza B-Tree, BM25 y HNSW.',
    targetStore: 'Almacén 4 · Tabla chunks_index (con parent_id)',
    canvasHeight: 320,
    worldW: 1460,
    worldH: 340,
    lanes: [
      { x: 12, w: 356, label: '1. LEER PADRES DEL PASO 3', sub: 'step_3_parent=OK sin step_4_dual=OK', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 404, w: 468, label: '2. CORTADOR + CONTEXT + 3 ÍNDICES', sub: 'Clic → Subflujo (B-Tree · BM25 · HNSW)', bg: 'rgba(109, 40, 217, 0.035)' },
      { x: 908, w: 540, label: '3. ALMACÉN 4 · ÍNDICE DUAL + flow_runs', sub: 'chunks_index + step_4_dual=OK', bg: 'rgba(4, 120, 87, 0.045)' }
    ],
    nodes: [
      { id: 'f3-read-meta', col: 1, x: 190, y: 186, w: 304, h: 112, kind: 'store_meta', badge: 'Trigger · parent_store (Paso 3)', title: 'Leer Unidades Padre (Paso 3)', subtitle: 'step_3_parent=OK sin step_4_dual', plainRole: 'Lee directamente desde parent_store (Paso 3) las unidades parents[] ya divididas para cada archivo PENDING sin step_4_dual=OK. Cero re-lectura de PDFs/Staging.' },

      { id: 'f3-chunker', col: 2, x: 638, y: 186, w: 392, h: 130, kind: 'process_group', badge: '⊞ Subflujo · Context + B-Tree · BM25 · HNSW', title: 'Chunker + Context Retrieval', subtitle: 'parents[] → chunks[] → 3 índices', subdiagramId: 'sub-chunker', plainRole: 'Recibe parents[] ya listos del Paso 3: 1) Corta en fragmentos hijos chunks[] (prosa vs código) conservando parent_id; 2) ⚡ Context Retrieval (Sobre + resumen LLM 1-2 líneas); 3) Alimenta en paralelo B-Tree, BM25 y HNSW.' },

      { id: 'f3-db-dual', col: 3, x: 1178, y: 126, w: 454, h: 96, kind: 'store', badge: 'Almacén 4 · chunks_index', title: 'Índice Dual (BM25 + Vectores)', subtitle: '1 tabla (con parent_id) · 3 índices', plainRole: 'Guarda 1 fila por chunk (chunk_id, parent_id, file_id, text con contexto, embedding[1024]) actualizando B-Tree, Tabla Invertida BM25 y Grafo HNSW.' },
      { id: 'f3-flag', col: 3, x: 1178, y: 256, w: 454, h: 82, kind: 'store_meta', badge: 'Tabla 2 · flow_runs', title: 'Registro de Pasos (flow_runs)', subtitle: 'Guarda step_4_dual=OK', plainRole: 'Registra en flow_runs la constante step="step_4_dual" con result="OK". Si falla (ej. timeout de embeddings), solo se reintenta el Paso 4.' }
    ],
    edges: [
      { id: 'f3e-doc-parents', from: 'f3-read-meta', to: 'f3-chunker', kind: 'process', label: 'parents[] Prosa/Excel/.dsx', contract: 'ParentUnits[] (Docs)', sample: '{ "file_id": "doc-pdf-negocio", "version": 1, "parent_unit": "SECCION_PDF", "parents": [{ "parent_id": "par_pdf_sec1", "title": "Sección 1: Alcance y Fuentes (p.1)", "text": "El caso UC-042 consolida saldos desde T_CRED_SALDOS y tasas_ref..." }, { "parent_id": "par_pdf_sec2", "title": "Sección 2: Reglas de Negocio (p.2)", "text": "RN-01: Excluir cartera castigada (EST_CTA = C). RN-02: Mora ponderada..." }] }' },
      { id: 'f3e-code-parents', from: 'f3-read-meta', to: 'f3-chunker', kind: 'ast', label: 'parents[] Código (AST)', contract: 'ParentUnits[] (Código)', sample: '{ "file_id": "repo-01-infra", "version": 1, "parent_unit": "ARCHIVO_MODULO_TF", "parents": [{ "parent_id": "par_repo01_fn1_uc042_tf", "title": "module.uc042_data_zone (L1-L28)", "text": "module \\"uc042_data_zone\\" { raw_bucket_key = \\"dev_raw_cartera_uc042\\" ... }" }, { "parent_id": "par_repo01_fn2_outputs", "title": "output.curated_cartera_dev (L30-L38)", "text": "output \\"curated_cartera_dev\\" { value = module.uc042_data_zone.curated_db }" }] }' },

      { id: 'f3e-dual', from: 'f3-chunker', to: 'f3-db-dual', kind: 'store', label: 'Replace chunks[]', contract: 'ReplaceChunksByFileId', sample: '{ "table": "chunks_index", "operation": "DELETE_WHERE_FILE_ID_THEN_INSERT", "file_id": "repo-01-infra", "version": 1, "vector_dim": 1024, "indexes_updated": ["B-Tree", "BM25", "HNSW"], "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf" }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf" }] }' },
      { id: 'f3e-flag', from: 'f3-db-dual', to: 'f3-flag', kind: 'ack', label: 'Recibo Dual OK', contract: 'DualLoadReceipt', sample: '{ "file_id": "repo-01-infra", "version": 1, "result": "OK", "error": null, "finished_at": "2026-12-21T10:00:15Z" }' }
    ]
  },

  // =========================================================================
  // FLUJO 5A (FR36 + FR37 · PATRÓN ETL PURO): EXTRACTORES → FUNNEL (UNION ALL) → DEDUPLICADOR → TARGET DB
  // =========================================================================
  {
    id: 'flow-graph-stage',
    order: '5A',
    shortLabel: '5A. Extraer Hechos',
    badge: 'FLUJO 5A · GRAPHRAG INGESTA (EXTRACTORES → FUNNEL UNION ALL → DEDUPLICADOR → TARGET DB)',
    title: 'Paso 5A (Ingesta de Hechos) · Extractores → Funnel (UNION ALL) → Deduplicador → Target BD graph_facts_staging',
    subtitle: 'Cada extractor emite GraphKnowledgeUnit por archivo; el Funnel (UNION ALL, NO Join) reúne las ramas de la corrida en List[GraphKnowledgeUnit]; el Deduplicador aplica [dedup_intra_archivo(u) for u in knowledge_units]; y por el cable fluyen DATOS PUROS hacia el Target Connector (Write Mode: Replace WHERE file_id).',
    targetStore: 'Target BD Intermedia · graph_facts_staging',
    canvasHeight: 430,
    worldW: 1760,
    worldH: 485,
    lanes: [
      { x: 12, w: 224, label: '1. SOURCE · PASO 3', sub: 'Router por tipo (pendientes)', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 292, w: 288, label: '2. EXTRACTORES (1 RAMA)', sub: 'Cada archivo → 1× GKU', bg: 'rgba(109, 40, 217, 0.035)' },
      { x: 648, w: 256, label: '3. FUNNEL (UNION ALL)', sub: 'NO Join → List[GKU]', bg: 'rgba(29, 78, 216, 0.04)' },
      { x: 978, w: 320, label: '4. DEDUPLICADOR', sub: 'for u in units → List[GKU]', bg: 'rgba(180, 83, 9, 0.04)' },
      { x: 1378, w: 370, label: '5. TARGET DB · STAGING', sub: 'Escritor puro (sin salida)', bg: 'rgba(4, 120, 87, 0.045)' }
    ],
    nodes: [
      { id: 'f4-read-meta', col: 1, x: 124, y: 245, w: 196, h: 102, kind: 'store_meta', badge: 'Source · Paso 3', title: 'Leer Padres del Paso 3', subtitle: 'Enruta cada archivo por tipo', plainRole: 'Lee los parents[] del Paso 3 (y code_store/ para código) y enruta CADA archivo por UNA sola rama según su tipo (PDF/TXT o Excel o .dsx o Código).' },

      { id: 'f4-ext-pdf', col: 2, x: 436, y: 106, w: 262, h: 72, kind: 'runtime', badge: '⚡ Regex+Custom + LLM', title: 'Extractor PDF / TXT', subtitle: 'parents[] → 1× GKU', artifactId: 'doc-pdf-negocio', plainRole: 'Recibe parents[] ya divididos del Paso 3: (1) internamente corre 4 patrones Regex base + términos custom para asegurar códigos exactos dentro de entities[] (is_anchor: true); (2) envía cada bloque padre al LLM (ontología 6 tipos + cita literal) para agregar conceptos libres (is_anchor: false), relations[] y claims[]. Al salir emite solo 3 listas limpias: entities[], relations[] y claims[].' },
      { id: 'f4-ext-excel', col: 2, x: 436, y: 196, w: 262, h: 68, kind: 'processor', badge: 'Determinista · Sin IA', title: 'Extractor Excel (Anclas)', subtitle: 'Hojas (P3) → 1× GKU', artifactId: 'doc-excel-fuentes', plainRole: '100% determinista: toma las hojas ya leídas en Paso 3 y traduce tablas origen, hosts y notas "Ojo" al contrato limpio GraphKnowledgeUnit (entities[] con is_anchor: true, relations[], claims[]).' },
      { id: 'f4-ext-dsx', col: 2, x: 436, y: 284, w: 262, h: 68, kind: 'processor_ast', badge: 'AST .dsx · Sin IA', title: 'Parser .dsx → Contrato', subtitle: 'Stages (P3) → 1× GKU', artifactId: 'doc-dsx-legacy', plainRole: '100% determinista (gramática DSL): parsea los Stages del job DataStage ya guardados en Paso 3 y proyecta tablas, procesos y filtros exactos (EST_CTA<>C, COD_SUC<>999) a entities[], relations[] y claims[].' },
      { id: 'f4-ext-code', col: 2, x: 436, y: 374, w: 262, h: 70, kind: 'processor_ast', badge: 'AST Código · Sin IA', title: 'Parser Código → Contrato', subtitle: 'code_store → 1× GKU', artifactId: 'repo-01-infra', plainRole: '100% determinista y stateless: lee el archivo intacto desde code_store/ (Paso 3), lo parsea a AST según extensión y proyecta módulos, recursos, referencias y globs a entities[], relations[] y claims[].' },

      { id: 'f4-funnel', col: 3, x: 776, y: 245, w: 228, h: 98, kind: 'processor_fork', badge: '3 · Funnel (UNION ALL)', title: 'Funnel (Unión de Ramas)', subtitle: 'UNION ALL → List[GKU]', plainRole: 'Stage Funnel clásico de DataStage/NiFi (UNION ALL, NO Join): reúne los GraphKnowledgeUnit que salieron de las ramas activas de la corrida (las ramas sin archivos hoy simplemente aportan []) y emite List[GraphKnowledgeUnit] sin modificar ningún registro.' },
      { id: 'f4-dedup', col: 4, x: 1138, y: 245, w: 290, h: 110, kind: 'processor', badge: '4 · Remove Duplicates', title: 'Deduplicador Intra-Archivo', subtitle: 'for u in units → List[GKU]', plainRole: 'Recibe List[GraphKnowledgeUnit] y ejecuta [dedup_intra_archivo(u) for u in knowledge_units]: aplica DISTINCT dentro de las 3 listas internas de cada archivo (entities[], relations[], claims[]) sin mezclar archivos distintos. Emite List[GraphKnowledgeUnit] limpia (datos puros, sin comandos).' },
      { id: 'f4-stage-write', col: 5, x: 1563, y: 245, w: 326, h: 114, kind: 'store', badge: '5 · Target DB Connector', title: 'Escritor BD: graph_facts_staging', subtitle: 'List[GKU] · Replace file_id (FIN 5A)', plainRole: 'Target DB Connector puro (solo recibe datos, SIN flecha de salida): recibe List[GraphKnowledgeUnit] limpia y, según su propiedad Write Mode = DELETE WHERE file_id THEN INSERT, reemplaza en graph_facts_staging las filas de cada file_id de la lista. Aquí termina el Paso 5A.' }
    ],
    edges: [
      { id: 'f4e-1', from: 'f4-read-meta', to: 'f4-ext-pdf', kind: 'ingest', label: 'PDF/TXT', contract: 'ParentUnits[] (Prosa P3)', sample: '{ "file_id": "doc-transcript", "caso_uso": "UC-042", "version": 1, "source_path": "/UC-042/03_Transcript_Discovery.txt", "parent_unit": "VENTANA_TXT", "parents": [{ "parent_id": "par_txt_win1", "title": "Bloque continuo #1 (min 0-20)", "text": "Ojo: T_CRED_SALDOS y las sucursales piloto COD_SUC 999 nunca deben salir en el consolidado..." }, { "parent_id": "par_txt_win2", "title": "Bloque continuo #2 (solapado min 18-35)", "text": "las sucursales piloto COD_SUC 999 nunca deben salir en el consolidado. Además revisar ajustes_finmes.csv..." }] }' },
      { id: 'f4e-2', from: 'f4-read-meta', to: 'f4-ext-excel', kind: 'ingest', label: 'Excel', contract: 'ParentUnits[] (Excel P3)', sample: '{ "file_id": "doc-excel-fuentes", "caso_uso": "UC-042", "version": 2, "source_path": "/UC-042/02_Fuentes_Juan.xlsx", "parent_unit": "HOJA_EXCEL", "parents": [{ "parent_id": "par_xls_hoja1", "title": "Hoja: Fuentes_UC042", "text": "T_CRED_SALDOS | jdbc:oracle://prod | svc_cartera_ro | ajustes_finmes.csv correo_manual" }] }' },
      { id: 'f4e-3', from: 'f4-read-meta', to: 'f4-ext-dsx', kind: 'ingest', label: '.dsx', contract: 'ParentUnits[] (DSX P3)', sample: '{ "file_id": "doc-dsx-legacy", "caso_uso": "UC-042", "version": 1, "source_path": "/UC-042/02_Legacy/05_EXT_CARTERA.dsx", "parent_unit": "STAGE_DSX", "parents": [{ "parent_id": "par_dsx_xfm_mora", "title": "Stage: XFM_Reglas_Mora", "text": "LinkSaldos.EST_CTA <> C AND LinkSaldos.COD_SUC <> 999" }] }' },
      { id: 'f4e-4', from: 'f4-read-meta', to: 'f4-ext-code', kind: 'ingest_code', label: 'Código', contract: 'CodeStoreTask (P3)', sample: '{ "file_id": "repo-01-infra", "caso_uso": "UC-042", "version": 1, "ext": ".tf", "store_path": "code_store/repo-01-cloud-infra/envs/dev/uc042_cartera.tf" }' },

      { id: 'f4e-m1', from: 'f4-ext-pdf', to: 'f4-funnel', kind: 'query', label: '1× GKU (o)', contract: 'GraphKnowledgeUnit', sample: '{ "file_id": "doc-transcript", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/03_Transcript_Discovery.txt", "extractor_mode": "ONTOLOGIA_LLM", "entities": [{ "name": "COD_SUC", "type": "REGLA", "is_anchor": true }, { "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "Cartera castigada", "type": "GLOSARIO", "is_anchor": false }, { "name": "COD_SUC", "type": "REGLA", "is_anchor": true }], "relations": [{ "from": "UC-042", "type": "CONSUME", "to": "T_CRED_SALDOS" }, { "from": "UC-042", "type": "CONSUME", "to": "T_CRED_SALDOS" }], "claims": [{ "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (999)", "evidence_quote": "las sucursales piloto 999 nunca deben salir", "location": "min 18:05 (win1)" }, { "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (999)", "evidence_quote": "las sucursales piloto 999 nunca deben salir", "location": "min 18:05 (win2)" }] }' },
      { id: 'f4e-m2', from: 'f4-ext-excel', to: 'f4-funnel', kind: 'process', label: '1× GKU (o)', contract: 'GraphKnowledgeUnit', sample: '{ "file_id": "doc-excel-fuentes", "version": 2, "caso_uso": "UC-042", "source_path": "/UC-042/02_Fuentes_Juan.xlsx", "extractor_mode": "DETERMINISTA_EXCEL", "entities": [{ "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "svc_cartera_ro", "type": "FUENTE", "is_anchor": true }, { "name": "ajustes_finmes.csv", "type": "FUENTE", "is_anchor": true }], "relations": [{ "from": "UC-042", "type": "CONSUME", "to": "ajustes_finmes.csv" }], "claims": [{ "kind": "RIESGO", "subject": "ajustes_finmes.csv", "statement": "Llega manual por correo el día 2 de cada mes", "evidence_quote": "correo_manual | manual_finanzas", "location": "Hoja Fuentes_UC042 fila 5" }] }' },
      { id: 'f4e-m3', from: 'f4-ext-dsx', to: 'f4-funnel', kind: 'ast', label: '1× GKU (o)', contract: 'GraphKnowledgeUnit', sample: '{ "file_id": "doc-dsx-legacy", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/02_Legacy/05_EXT_CARTERA.dsx", "extractor_mode": "AST_DSX", "entities": [{ "name": "EXT_CARTERA_MENSUAL", "type": "PROCESO", "is_anchor": true }, { "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "COD_SUC", "type": "REGLA", "is_anchor": true }], "relations": [{ "from": "EXT_CARTERA_MENSUAL", "type": "FILTRA", "to": "COD_SUC" }], "claims": [{ "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (COD_SUC <> 999)", "evidence_quote": "LinkSaldos.COD_SUC <> 999", "location": "Stage XFM_Reglas_Mora" }] }' },
      { id: 'f4e-m4', from: 'f4-ext-code', to: 'f4-funnel', kind: 'ast', label: '1× GKU (o)', contract: 'GraphKnowledgeUnit', sample: '{ "file_id": "repo-01-infra", "version": 1, "caso_uso": "UC-042", "source_path": "repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "extractor_mode": "AST_CODIGO", "entities": [{ "name": "module.uc042_data_zone", "type": "PROCESO", "is_anchor": true }, { "name": "dev_raw_cartera_uc042", "type": "FUENTE", "is_anchor": true }], "relations": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }], "claims": [{ "kind": "DEPENDENCIA", "subject": "dev_raw_cartera_uc042", "statement": "Provisiona bucket raw consumido por repo-02 via ${infra.*}", "evidence_quote": "raw_bucket_key = dev_raw_cartera_uc042", "location": "uc042_cartera.tf:L4" }] }' },

      { id: 'f4e-funnel-out', from: 'f4-funnel', to: 'f4-dedup', kind: 'process', label: 'List[GKU] (cruda)', contract: 'List[GraphKnowledgeUnit]', sample: '{ "knowledge_units": [{ "file_id": "doc-transcript", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/03_Transcript_Discovery.txt", "extractor_mode": "ONTOLOGIA_LLM", "entities": [{ "name": "COD_SUC", "type": "REGLA", "is_anchor": true }, { "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "Cartera castigada", "type": "GLOSARIO", "is_anchor": false }, { "name": "COD_SUC", "type": "REGLA", "is_anchor": true }], "relations": [{ "from": "UC-042", "type": "CONSUME", "to": "T_CRED_SALDOS" }, { "from": "UC-042", "type": "CONSUME", "to": "T_CRED_SALDOS" }], "claims": [{ "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (999)", "evidence_quote": "las sucursales piloto 999 nunca deben salir", "location": "min 18:05 (win1)" }, { "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (999)", "evidence_quote": "las sucursales piloto 999 nunca deben salir", "location": "min 18:05 (win2)" }] }, { "file_id": "repo-01-infra", "version": 1, "caso_uso": "UC-042", "source_path": "repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "extractor_mode": "AST_CODIGO", "entities": [{ "name": "module.uc042_data_zone", "type": "PROCESO", "is_anchor": true }, { "name": "dev_raw_cartera_uc042", "type": "FUENTE", "is_anchor": true }], "relations": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }], "claims": [{ "kind": "DEPENDENCIA", "subject": "dev_raw_cartera_uc042", "statement": "Provisiona bucket raw consumido por repo-02 via ${infra.*}", "evidence_quote": "raw_bucket_key = dev_raw_cartera_uc042", "location": "uc042_cartera.tf:L4" }] }] }' },
      { id: 'f4e-write', from: 'f4-dedup', to: 'f4-stage-write', kind: 'store', label: 'List[GKU] (limpia)', contract: 'List[GraphKnowledgeUnit]', sample: '{ "knowledge_units": [{ "file_id": "doc-transcript", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/03_Transcript_Discovery.txt", "extractor_mode": "ONTOLOGIA_LLM", "entities": [{ "name": "COD_SUC", "type": "REGLA", "is_anchor": true }, { "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "Cartera castigada", "type": "GLOSARIO", "is_anchor": false }], "relations": [{ "from": "UC-042", "type": "CONSUME", "to": "T_CRED_SALDOS" }], "claims": [{ "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (999)", "evidence_quote": "las sucursales piloto 999 nunca deben salir", "location": "min 18:05 (win1)" }] }, { "file_id": "repo-01-infra", "version": 1, "caso_uso": "UC-042", "source_path": "repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "extractor_mode": "AST_CODIGO", "entities": [{ "name": "module.uc042_data_zone", "type": "PROCESO", "is_anchor": true }, { "name": "dev_raw_cartera_uc042", "type": "FUENTE", "is_anchor": true }], "relations": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }], "claims": [{ "kind": "DEPENDENCIA", "subject": "dev_raw_cartera_uc042", "statement": "Provisiona bucket raw consumido por repo-02 via ${infra.*}", "evidence_quote": "raw_bucket_key = dev_raw_cartera_uc042", "location": "uc042_cartera.tf:L4" }] }] }' }
    ]
  },

  // =========================================================================
  // FLUJO 5B (FR36 · PATRÓN ETL PURO): POR CASO_USO · SOURCE DB SIN ENTRADA → MOTOR DE CRUCE → GRAFO → flow_runs
  // =========================================================================
  {
    id: 'flow-graph-match',
    order: '5B',
    shortLabel: '5B. Cruce y Grafo',
    badge: 'FLUJO 5B · GRAPHRAG POR PROYECTO (SOURCE DB SIN ENTRADA → MOTOR DE CRUCE → GRAFO → flow_runs)',
    title: 'Paso 5B (Por Proyecto / caso_uso) · Source BD graph_facts_staging → Motor de Cruce → Grafo → flow_runs',
    subtitle: 'Job independiente desacoplado por BD: arranca en un Source DB Connector SIN flecha de entrada (lee SELECT * FROM graph_facts_staging WHERE caso_uso con lock), entrega List[GraphKnowledgeUnit] de todos los archivos acumulados al Motor de Cruce, persiste el subgrafo en el Grafo y confirma step_5_graph=OK.',
    targetStore: 'Almacén 5 · BD de Grafo de Relaciones',
    canvasHeight: 335,
    worldW: 1580,
    worldH: 365,
    lanes: [
      { x: 12, w: 344, label: '1. SOURCE DB (SIN ENTRADA)', sub: 'SELECT * WHERE caso_uso (Lock)', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 422, w: 336, label: '2. CRUCE Y CONFLICTOS', sub: 'Anclas · ${infra.*} · Igual Peso', bg: 'rgba(180, 83, 9, 0.04)' },
      { x: 828, w: 340, label: '3. TARGET DB · GRAFO', sub: 'Upsert nodos, aristas y choques', bg: 'rgba(4, 120, 87, 0.045)' },
      { x: 1236, w: 332, label: '4. CHECKPOINT (flow_runs)', sub: 'Guarda step_5_graph=OK', bg: 'rgba(29, 78, 216, 0.035)' }
    ],
    nodes: [
      { id: 'f4b-read-stage', col: 1, x: 184, y: 196, w: 308, h: 112, kind: 'store', badge: '1 · Source DB Connector', title: 'Lector BD: graph_facts_staging', subtitle: 'SIN entrada · SELECT * WHERE UC', plainRole: 'Source DB Connector puro (SIN flecha de entrada de datos): se dispara al finalizar el lote de Paso 5A (o tras actualizar 1 archivo), toma lock por caso_uso, ejecuta SELECT * FROM graph_facts_staging WHERE caso_uso = :uc y emite List[GraphKnowledgeUnit] con todos los archivos del proyecto.' },
      { id: 'f4-match', col: 2, x: 590, y: 196, w: 300, h: 118, kind: 'process_group', badge: '2 · Cruce · ⊞ Subflujo', title: 'Motor de Cruce y Conflictos', subtitle: 'Anclas · ${infra.*} · Igual Peso', subdiagramId: 'sub-matcher', plainRole: 'Recibe List[GraphKnowledgeUnit] de todo el caso_uso: (A) unifica entidades por ancla exacta o nombre normalizado, (B) enlaza ${infra.*} y CI/CD entre los 4 repos, y (C) compara claims sobre el mismo subject con igual peso para emitir nodes[], edges[] y contradictions[] citando ambos lados.' },
      { id: 'f4-db-graph', col: 3, x: 998, y: 196, w: 302, h: 108, kind: 'store', badge: 'Almacén 5 · Target DB', title: 'Grafo de Relaciones', subtitle: 'Nodos · Aristas · Conflictos', plainRole: 'Persiste el subgrafo actualizado del caso_uso (entidades, relaciones multi-salto y contradicciones abiertas) y emite el recibo de carga para (updated_file_id, updated_version).' },
      { id: 'f4-flag', col: 4, x: 1402, y: 196, w: 294, h: 98, kind: 'store_meta', badge: 'Tabla 2 · flow_runs', title: 'Registro de Pasos (flow_runs)', subtitle: 'Guarda step_5_graph=OK', plainRole: 'Registra en flow_runs la constante step="step_5_graph" con result="OK" para la versión procesada (sin tocar catalog_files).' }
    ],
    edges: [
      { id: 'f4e-snap', from: 'f4b-read-stage', to: 'f4-match', kind: 'ast', label: 'List[GKU] (UC)', contract: 'UseCaseKnowledgeSnapshot', sample: '{ "caso_uso": "UC-042", "updated_file_id": "repo-01-infra", "updated_version": 1, "lock_acquired": true, "knowledge_units": [{ "file_id": "doc-pdf-negocio", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/01_Negocio_UC042.pdf", "extractor_mode": "ONTOLOGIA_LLM", "entities": [{ "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "Cartera castigada", "type": "GLOSARIO", "is_anchor": false }], "relations": [{ "from": "UC-042", "type": "CONSUME", "to": "T_CRED_SALDOS" }], "claims": [{ "kind": "REGLA", "subject": "RN-01", "statement": "Excluir cartera castigada (EST_CTA = C)", "evidence_quote": "Toda obligación marcada como castigada debe excluirse", "location": "p.2" }] }, { "file_id": "doc-transcript", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/03_Transcript_Discovery.txt", "extractor_mode": "ONTOLOGIA_LLM", "entities": [{ "name": "COD_SUC", "type": "REGLA", "is_anchor": true }, { "name": "Cartera castigada", "type": "GLOSARIO", "is_anchor": false }], "relations": [{ "from": "UC-042", "type": "BLOQUEADO_POR", "to": "ajustes_finmes.csv" }], "claims": [{ "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (999)", "evidence_quote": "las sucursales piloto 999 nunca deben salir", "location": "min 18:05 (win1)" }] }, { "file_id": "doc-dsx-legacy", "version": 1, "caso_uso": "UC-042", "source_path": "/UC-042/02_Legacy/05_EXT_CARTERA.dsx", "extractor_mode": "AST_DSX", "entities": [{ "name": "EXT_CARTERA_MENSUAL", "type": "PROCESO", "is_anchor": true }, { "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "COD_SUC", "type": "REGLA", "is_anchor": true }], "relations": [{ "from": "EXT_CARTERA_MENSUAL", "type": "FILTRA", "to": "COD_SUC" }], "claims": [{ "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (COD_SUC <> 999)", "evidence_quote": "LinkSaldos.COD_SUC <> 999", "location": "Stage XFM_Reglas_Mora" }] }, { "file_id": "repo-01-infra", "version": 1, "caso_uso": "UC-042", "source_path": "repo-01-cloud-infra/envs/dev/uc042_cartera.tf", "extractor_mode": "AST_CODIGO", "entities": [{ "name": "module.uc042_data_zone", "type": "PROCESO", "is_anchor": true }, { "name": "dev_raw_cartera_uc042", "type": "FUENTE", "is_anchor": true }], "relations": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }], "claims": [{ "kind": "DEPENDENCIA", "subject": "dev_raw_cartera_uc042", "statement": "Provisiona bucket raw consumido por repo-02 via ${infra.*}", "evidence_quote": "raw_bucket_key = dev_raw_cartera_uc042", "location": "uc042_cartera.tf:L4" }] }, { "file_id": "repo-02-ingest", "version": 1, "caso_uso": "UC-042", "source_path": "pipelines/uc042/ing_saldos_core.yaml", "extractor_mode": "AST_CODIGO", "entities": [{ "name": "ing_saldos_core.yaml", "type": "PROCESO", "is_anchor": true }, { "name": "T_CRED_SALDOS", "type": "FUENTE", "is_anchor": true }, { "name": "dev_raw_cartera_uc042", "type": "FUENTE", "is_anchor": true }], "relations": [{ "from": "ing_saldos_core.yaml", "type": "REF_INFRA", "to": "${infra.dev_raw_cartera_uc042}" }], "claims": [] }, { "file_id": "repo-04-cicd", "version": 1, "caso_uso": "UC-042", "source_path": ".github/workflows/register-ingestion.yml", "extractor_mode": "AST_CODIGO", "entities": [{ "name": "register-ingestion.yml", "type": "PROCESO", "is_anchor": true }], "relations": [{ "from": "register-ingestion.yml", "type": "GLOB_TARGET", "to": "pipelines/uc042/*.yaml" }], "claims": [] }] }' },
      { id: 'f4e-g', from: 'f4-match', to: 'f4-db-graph', kind: 'store', label: 'Upsert Grafo', contract: 'GraphUpsertPayload', sample: '{ "caso_uso": "UC-042", "updated_file_id": "repo-01-infra", "updated_version": 1, "nodes": [{ "id": "T_CRED_SALDOS", "type": "FUENTE", "sources_count": 3, "linked_file_ids": ["doc-dsx-legacy", "doc-pdf-negocio", "repo-02-ingest"] }, { "id": "dev_raw_cartera_uc042", "type": "FUENTE", "sources_count": 2, "linked_file_ids": ["repo-01-infra", "repo-02-ingest"] }, { "id": "module.uc042_data_zone", "type": "PROCESO", "sources_count": 1, "linked_file_ids": ["repo-01-infra"] }], "edges": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }, { "from": "ing_saldos_core.yaml", "type": "CONSUME", "to": "dev_raw_cartera_uc042" }, { "from": "register-ingestion.yml", "type": "DESPLIEGA", "to": "ing_saldos_core.yaml" }, { "from": "EXT_CARTERA_MENSUAL", "type": "FILTRA", "to": "COD_SUC" }], "contradictions": [{ "subject": "COD_SUC", "source_a": "doc-dsx-legacy (Stage XFM_Reglas_Mora): COD_SUC <> 999", "source_b": "repo-03-transform (trf_mora_ponderada.yaml): filtro ausente en DEV", "reason": "Regla presente en legacy y transcript pero omitida en DEV" }] }' },
      { id: 'f4e-flag', from: 'f4-db-graph', to: 'f4-flag', kind: 'ack', label: 'Recibo OK', contract: 'GraphLoadReceipt', sample: '{ "file_id": "repo-01-infra", "version": 1, "result": "OK", "error": null, "finished_at": "2026-12-21T10:00:19Z" }' }
    ]
  },

  // =========================================================================
  // FLUJO 6: CIERRE DE CICLO (JOIN ACK PARA TODOS LOS TIPOS) Y PURGA DELETED
  // =========================================================================
  {
    id: 'flow-close-purge',
    order: 6,
    shortLabel: '6. Cierre y Purga',
    badge: 'FLUJO 6 · BARRERA JOIN ACK (TODOS LOS TIPOS) + PURGA DELETED',
    title: 'Cierre de Ciclo (PENDING → INDEXED | FAILED) y Purga Real de Eliminados (DELETED → PURGED)',
    subtitle: 'Carril A evalúa checkpoints en flow_runs de TODOS los tipos ([step_3_parent, step_4_dual, step_5_graph] + step_2_sql si Excel) con guarda WHERE version=V y limpia Staging; Carril B purga status=DELETED en los 4 almacenes.',
    targetStore: 'Control Global · catalog_files (INDEXED / PURGED)',
    canvasHeight: 335,
    worldW: 1460,
    worldH: 365,
    lanes: [
      { x: 12, w: 302, label: '1. LECTURA DE CONTROL', sub: 'PENDING (todos) y DELETED', bg: 'rgba(15, 118, 110, 0.04)' },
      { x: 348, w: 364, label: '2. BARRERA / WORKER PURGA', sub: 'Regla por tipo · TTL · DELETE', bg: 'rgba(2, 132, 199, 0.04)' },
      { x: 746, w: 348, label: '3. ACCIÓN EN ALMACENES', sub: 'Limpiar Staging / Borrar file_id', bg: 'rgba(190, 18, 60, 0.035)' },
      { x: 1128, w: 318, label: '4. CIERRE EN CATÁLOGO', sub: 'INDEXED | FAILED | PURGED', bg: 'rgba(4, 120, 87, 0.045)' }
    ],
    nodes: [
      { id: 'f6-poll-pending', col: 1, x: 163, y: 128, w: 264, h: 82, kind: 'store_meta', badge: 'Carril A · Todos los tipos', title: 'Leer PENDING (o TTL vencido)', subtitle: 'PDF · Excel · TXT · .dsx · Código', plainRole: 'Lee todos los registros en status=PENDING (cualquier tipo) y detecta trabajos colgados cuyo locked_at superó el TTL (15 min).' },
      { id: 'f6-poll-deleted', col: 1, x: 163, y: 264, w: 264, h: 82, kind: 'runtime', badge: 'Carril B · Eliminados', title: 'Leer Cola DELETED', subtitle: "WHERE status = 'DELETED'", plainRole: 'Cierra el ciclo de eliminados (GAP-01): consume cada archivo que el Anti-Join del Flujo 1 marcó como DELETED.' },

      { id: 'f6-join-ack', col: 2, x: 530, y: 128, w: 320, h: 90, kind: 'processor_fork', badge: 'Barrera · Join Ack', title: 'Barrera de Cierre (Por Tipo)', subtitle: 'Consulta flow_runs (v=V)', plainRole: 'Cruza catalog_files contra flow_runs para (file_id, version): PDF/TXT/DSX/Código exigen [step_3_parent, step_4_dual, step_5_graph]=OK; EXCEL exige además [step_2_sql]=OK. Solo entonces cierra en INDEXED.' },
      { id: 'f6-purge-worker', col: 2, x: 530, y: 264, w: 320, h: 86, kind: 'runtime', badge: 'Worker de Purga', title: 'Ejecutor de Purga por file_id', subtitle: 'SQL · Padres · Dual · Staging · Grafo', plainRole: 'Ejecuta borrado idempotente WHERE file_id = X en BD Tabular (si Excel usando sql_tables_to_clean[]), Almacén 3 (parent_store/code_store), chunks_index (Dual), graph_facts_staging y recomputa el subgrafo de caso_uso en graph_store.' },

      { id: 'f6-clean-stg', col: 3, x: 920, y: 128, w: 304, h: 82, kind: 'processor', badge: 'Limpieza Temporal', title: 'Purgar Staging Temporal', subtitle: 'Borra staging_uri (padres en Paso 3)', plainRole: 'Una vez confirmado todo OK, libera el archivo temporal de Staging sin perder lectura completa porque las unidades padre ya viven permanentes desde el Paso 3.' },
      { id: 'f6-stores-del', col: 3, x: 920, y: 264, w: 304, h: 82, kind: 'store', badge: 'Almacenes Limpios', title: 'Confirmar Borrado en Almacenes', subtitle: '0 huérfanos + subgrafo recalculado', plainRole: 'Confirma que SQL, parent_store/code_store, chunks_index, graph_facts_staging y graph_store quedaron sin rastro del file_id eliminado.' },

      { id: 'f6-close-db', col: 4, x: 1287, y: 196, w: 274, h: 122, kind: 'store_meta', badge: 'Cierre Definitivo', title: 'BD Catálogo Metadatos', subtitle: 'INDEXED · FAILED · PURGED', plainRole: 'Promueve a INDEXED (habilitando NO-OP en futuras corridas), FAILED (reintentable) o PURGED (archivo borrado completamente).' }
    ],
    edges: [
      { id: 'f6e-1a', from: 'f6-poll-pending', to: 'f6-join-ack', kind: 'metadata', label: 'PENDING + flow_runs', contract: 'PendingCheckpointsJoin', sample: '{ "file_id": "doc-pdf-negocio", "tipo": "PDF", "version": 1, "staging_uri": "staging://uc042/doc-pdf-negocio/v1/01_Negocio.pdf", "flow_runs_ok": ["step_3_parent", "step_4_dual", "step_5_graph"], "flow_runs_failed": [] }' },
      { id: 'f6e-2a', from: 'f6-join-ack', to: 'f6-clean-stg', kind: 'fork_sql', label: 'Todos OK (v=V)', contract: 'StagingCleanupTask', sample: '{ "file_id": "doc-pdf-negocio", "version": 1, "new_status": "INDEXED", "delete_staging_uri": "staging://uc042/doc-pdf-negocio/v1/01_Negocio.pdf" }' },
      { id: 'f6e-3a', from: 'f6-clean-stg', to: 'f6-close-db', kind: 'ack', label: 'status=INDEXED', contract: 'FinalIndexedCommit', sample: '{ "file_id": "doc-pdf-negocio", "version": 1, "new_status": "INDEXED", "staging_deleted": true }' },

      { id: 'f6e-1b', from: 'f6-poll-deleted', to: 'f6-purge-worker', kind: 'query', label: 'status=DELETED', contract: 'DeletedFileTask', sample: '{ "file_id": "doc-borrador-v0", "caso_uso": "UC-042", "tipo": "PDF", "status": "DELETED", "sql_tables_to_clean": [] }' },
      { id: 'f6e-2b', from: 'f6-purge-worker', to: 'f6-stores-del', kind: 'query', label: 'DELETE file_id', contract: 'MultiStorePurgeCommand', sample: '{ "file_id": "doc-borrador-v0", "caso_uso": "UC-042", "stores_cleaned": ["parent_store", "chunks_index", "graph_facts_staging", "graph_store"], "rows_removed": 6, "graph_recomputed_for_uc": "UC-042" }' },
      { id: 'f6e-3b', from: 'f6-stores-del', to: 'f6-close-db', kind: 'metadata', label: 'status=PURGED', contract: 'FinalPurgedCommit', sample: '{ "file_id": "doc-borrador-v0", "caso_uso": "UC-042", "new_status": "PURGED", "stores_cleaned": ["parent_store", "chunks_index", "graph_facts_staging", "graph_store"], "rows_removed": 6, "purged_at": "2026-12-25T10:05:12Z" }' }
    ]
  }
];

export const FLOW_NODE_PROPERTIES = {
  'f1-config': [
    { param: 'caso_uso', owner: 'manual', value: 'UC-042 (Job Parameter / sources_registry)', desc: 'Lo ingresa explícitamente el equipo al registrar la carpeta/proyecto (NUNCA un LLM)' },
    { param: 'sharepoint_root', owner: 'manual', value: 'SharePoint:/Migracion_Cartera/UC-042/', desc: 'Ruta raíz documental configurada por el equipo' },
    { param: 'code_root_paths[]', owner: 'manual', value: 'repos/repo-01..04/ (CARPETA_CODIGO)', desc: 'Carpetas locales/mount marcadas manualmente como repositorios de código' },
    { param: 'file_patterns_by_connector', owner: 'manual', value: '*.pdf/*.svg · *.xlsx/*.csv · *.txt · *.dsx · *.tf/*.yaml/*.sql', desc: 'Patrones explícitos por conector (sin inferencias)' },
    { param: 'on_file_renamed_or_moved', owner: 'manual', value: 'Tratado como (1 nuevo + 1 DELETED) por llave UNIQUE(origen, source_path)', desc: 'Regla determinista explícita (sin duplicados: Flujo 6 purga la ruta anterior)' }
  ],
  'f1-gate': [
    { param: 'file_id_generation_rule', owner: 'auto', value: 'Determinista sobre UNIQUE(origen, source_path) — NO aleatorio', desc: 'Se crea 1 sola vez cuando el archivo aparece por primera vez; se reutiliza idéntico en v2, v3… y en los Pasos 2..6' },
    { param: 'batch_antijoin', owner: 'auto', value: 'SELECT file_id FROM catalog_files WHERE status=INDEXED EXCEPT batch_paths', desc: 'Detecta archivos eliminados a nivel de lote' },
    { param: 'hash_algorithm', owner: 'manual', value: 'SHA-256 (por archivo)', desc: 'Detecta cambios reales ignorando fechas falsas' },
    { param: 'on_unchanged', owner: 'manual', value: 'STOP_NOOP (UPDATE last_seen_at)', desc: 'Corta sin disparar Flujos 2..6' }
  ],
  'f1-stage': [
    { param: 'why_staging', owner: 'manual', value: 'Copia temporal congelada (Landing Zone)', desc: 'Evita pegarle 4 veces a SharePoint; se purga en Flujo 6 porque los padres permanentes se guardan en Almacén 5' },
    { param: 'catalog_write_scope', owner: 'auto', value: 'Solo escribe datos del archivo + status=PENDING (sin flags aguas abajo)', desc: 'Desacopla el Flujo 1: los checkpoints de Pasos 2..5 viven aparte en flow_runs' }
  ],
  'f2-read-meta': [
    { param: 'poll_query', owner: 'manual', value: "catalog_files WHERE tipo IN ('EXCEL','CSV') AND status='PENDING' AND NOT EXISTS (flow_runs step_2_sql=OK)", desc: 'Aísla el Flujo 2 sin ensuciar catalog_files con columnas de otros flujos' },
    { param: 'per_file_error_isolation', owner: 'manual', value: 'try/catch por archivo → registra FAILED en flow_runs y continúa el lote', desc: 'Un Excel corrupto no frena a los demás archivos válidos' }
  ],
  'f2-flag': [
    { param: 'where_it_lives', owner: 'manual', value: 'Tabla flow_runs (MISMA BD operacional que catalog_files, tabla separada)', desc: 'NO es otra base de datos: separar en 2 tablas evita bloqueos cuando Pasos 2..5 escriben en paralelo y mantiene catalog_files limpio' },
    { param: 'step_constant', owner: 'manual', value: 'step = "step_2_sql" (constante fija de este flujo)', desc: 'La Base SQL no necesita saber el nombre del paso; esta caja fija step="step_2_sql" al guardar el recibo' },
    { param: 'checkpoint_key', owner: 'manual', value: 'PK(file_id, version, step)', desc: '1 fila por archivo × versión × paso: un reintento actualiza esa fila y v1 nunca pisa v2' },
    { param: 'who_reads_this', owner: 'auto', value: '1) Paso 2 (saltar/reintentar) · 2) Paso 6 (cerrar a INDEXED y purgar tablas) · 3) Consumo (descubrir tablas SQL)', desc: 'Es el tablero compartido de avance e inventario de tablas SQL creadas' }
  ],
  'f2-clean': [
    { param: 'multi_sheet_strategy', owner: 'manual', value: 'ForEach hoja en libro Excel → 1 tabla SQL por hoja tabular (CSV = 1 hoja)', desc: 'Si un Excel tiene varias hojas tabulares, produce 1 tabla por cada una' },
    { param: 'on_non_tabular_sheet', owner: 'manual', value: 'Omitir en SQL sin fallar (registrar en skipped_non_tabular_sheets[])', desc: 'Hojas de texto libre sin tabla no rompen la carga SQL; igual se indexan en Paso 3 y Paso 5' },
    { param: 'table_naming_rule', owner: 'manual', value: 'tbl_{file_id_slug}_{sheet_name_slug}', desc: 'Nombre determinista de tabla destino por hoja' },
    { param: 'header_detection', owner: 'manual', value: 'Primera fila con >= 2 columnas no vacías (salta notas combinadas)', desc: 'Normaliza títulos a snake_case; la Base SQL inyecta file_id y version' }
  ],
  'f2-db-sql': [
    { param: 'multi_sheet_transaction', owner: 'manual', value: '1 transacción por archivo (BEGIN → todas las hojas → COMMIT o ROLLBACK)', desc: 'Evita que un Excel multi-hoja quede cargado a medias' },
    { param: 'per_sheet_ddl_dml', owner: 'auto', value: 'CREATE TABLE IF NOT EXISTS → DELETE WHERE file_id → INSERT rows[]', desc: 'Reemplazo idempotente sin duplicados en v2+' }
  ],
  'f3-read-meta': [
    { param: 'poll_query', owner: 'manual', value: "catalog_files JOIN flow_runs(step_3_parent=OK) WHERE status='PENDING' AND NOT EXISTS (step_4_dual=OK)", desc: 'Consume directamente parents[] ya preparados en el Paso 3 sin volver a abrir Staging ni depender del Paso 5' }
  ],
  'f4-ext-pdf': [
    { param: 'step_1_regex_base', owner: 'manual', value: '4 Regex base: [A-Z]{2,}_[A-Z0-9_]+ · (RN|RF|UC)-\\d+ · *.csv/*.sql/*.yaml/*.tf · jdbc/sftp/http://', desc: 'Configurados 1 vez por el equipo: capturan convenciones técnicas estándar sin mantener listas manuales de tablas' },
    { param: 'step_1_custom_terms', owner: 'manual', value: 'Patrones o términos custom de la empresa (opcional, ingresado por el equipo)', desc: 'Si tu empresa usa códigos propios o términos en minúsculas que DEBEN quedar marcados como is_anchor: true en entities[], el equipo los añade aquí' },
    { param: 'ontology_light', owner: 'manual', value: '6 tipos: FUENTE · PROCESO · REGLA · DECISION · RIESGO · GLOSARIO', desc: 'Todo concepto libre o término en minúsculas fuera de Regex lo extrae el LLM en entities[]/relations[]/claims[] leyendo cada parent del Paso 3' },
    { param: 'evidence_policy', owner: 'manual', value: 'Cita literal verificada por código (evidence_quote + página/minuto)', desc: 'El código comprueba que la cita exista en el bloque padre; secciones vacías devuelven [] sin inventar' },
    { param: 'on_malformed_json', owner: 'manual', value: 'Validación JSON Schema + máx 2 reintentos → fallback a solo Regex', desc: 'Una salida malformada del LLM nunca tumba el lote' },
    { param: 'prompt_injection_guard', owner: 'manual', value: 'Delimitar texto del bloque padre como <untrusted_document>', desc: 'Impide que texto dentro de un PDF o correo altere instrucciones del modelo' }
  ],
  'f4-funnel': [
    { param: 'funnel_mode', owner: 'manual', value: 'UNION ALL (NO Join — las ramas sin archivos en esta corrida aportan [])', desc: 'Concatena los GraphKnowledgeUnit producidos por las ramas activas de la corrida en una única List[GraphKnowledgeUnit]' },
    { param: 'record_cardinality', owner: 'auto', value: 'N ramas (0..M registros c/u) → List[GraphKnowledgeUnit] (len = total de la corrida)', desc: 'Si hoy solo cambió 1 archivo, emite lista de 1 elemento; si cambiaron 4 de distintos tipos, emite lista de 4' }
  ],
  'f4-dedup': [
    { param: 'granularity', owner: 'auto', value: '[dedup_intra_archivo(u) for u in knowledge_units] → List[GraphKnowledgeUnit] (N → N)', desc: 'Recorre cada archivo u por separado y limpia sus 4 listas internas; NUNCA fusiona dos file_id distintos' },
    { param: 'dedup_keys_4_lists', owner: 'manual', value: 'entities: (norm(name), type) · relations: (from, type, to) · claims: (subject, norm(statement))', desc: 'Elimina duplicados dentro de las 3 listas limpias del archivo (sin columna anchors[] redundante)' },
    { param: 'tie_breaker_claims', owner: 'manual', value: 'KEEP_FIRST (conserva la primera cita/location verificada)', desc: 'Mantiene trazabilidad determinista sin duplicar afirmaciones idénticas' }
  ],
  'f4-stage-write': [
    { param: 'target_table', owner: 'manual', value: 'graph_facts_staging (tablas/colección intermedia en BD operacional o de Grafo)', desc: 'Propiedad del Target Connector — por eso NO viaja el nombre de tabla ni el comando en el cable de datos' },
    { param: 'write_mode', owner: 'manual', value: 'Para cada u en knowledge_units[]: DELETE WHERE file_id = u.file_id THEN INSERT (transaccional)', desc: 'Propiedad del conector destino (como DataStage DB Connector / NiFi PutDatabaseRecord): garantiza 0 residuos de versiones anteriores' }
  ],
  'f4b-read-stage': [
    { param: 'source_query', owner: 'manual', value: 'SELECT * FROM graph_facts_staging WHERE caso_uso = :caso_uso', desc: 'Source DB Connector puro (SIN entrada de datos): lee TODOS los archivos acumulados del proyecto' },
    { param: 'concurrency_lock', owner: 'manual', value: 'Lock exclusivo por caso_uso durante el cruce', desc: 'Evita que dos corridas de Paso 5B escriban un subgrafo inconsistente a la vez' },
    { param: 'trigger_mode', owner: 'manual', value: 'Por lote al terminar Paso 5A (recomendado) o por evento de archivo actualizado', desc: 'Si llegan 10 archivos juntos, correr 5B una sola vez al final del lote evita recalcular el grafo 10 veces' }
  ],
  'f5-parent-doc': [
    { param: 'formats_included', owner: 'manual', value: 'PDF · EXCEL (todas las hojas, incl. notas libres) · TXT · DSX', desc: 'Se lee y divide UNA sola vez aquí; Paso 4 y Paso 5 consumen esta salida sin re-parsear' },
    { param: 'parent_fallback_3_levels', owner: 'manual', value: '1) Título/Sección → 2) Página → 3) Ventana fija con solapamiento (~1.500t)', desc: 'Resuelve documentos y transcripts sin formato ni orden definido' }
  ],
  'f5-parent-code': [
    { param: 'parent_unit_code', owner: 'manual', value: 'Función / Módulo AST + copia fiel en code_store/{repo}/{path}', desc: 'Conserva variables, imports y recursos vecinos + soporta AST en Paso 5A' },
    { param: 'key_format', owner: 'auto', value: 'parent_id = "par_{file_id}_fn{ordinal}_{nombre}"', desc: 'Incluye índice ordinal para evitar colisión entre _broadcast_to y broadcast_to' }
  ],
  'f5-db-parent': [
    { param: 'operations_exposed', owner: 'manual', value: 'read_parents(file_id) [P4/P5] · get_parent(parent_id) [Consumo] · expand_graph_parents() · title_index() · delete_by_file_id()', desc: 'Fuente única de unidades padre para producción (P4/P5) y lectura completa sin recortes en consumo' }
  ],
  'f6-poll-pending': [
    { param: 'stuck_job_ttl', owner: 'manual', value: '15 minutos (si locked_at < NOW()-15m → libera lock o marca FAILED)', desc: 'Corner Checklist AI-DLC: recupera registros PENDING si un worker muere a mitad' }
  ],
  'f6-join-ack': [
    { param: 'steps_rule_by_type', owner: 'manual', value: 'PDF/TXT/DSX/CODIGO→[step_3_parent, step_4_dual, step_5_graph] · EXCEL→+step_2_sql', desc: 'Consulta la tabla separada flow_runs para verificar si todos los pasos del tipo tienen OK' },
    { param: 'version_guard', owner: 'manual', value: 'UPDATE catalog_files SET status="INDEXED" WHERE _id=:id AND version=:v', desc: 'Solo cierra si todos los pasos OK corresponden a la versión actual' }
  ],
  'f6-purge-worker': [
    { param: 'poll_query', owner: 'manual', value: "SELECT _id, caso_uso, tipo FROM catalog_files WHERE status='DELETED' (+ flow_runs.tables_created si EXCEL)", desc: 'Cierra GAP-01: consume archivos borrados detectados por Flujo 1 junto con caso_uso y tablas SQL a limpiar' },
    { param: 'stores_purged', owner: 'manual', value: 'BD Tabular SQL (si Excel) + parent_store/code_store + chunks_index + graph_facts_staging + recomputar graph_store(caso_uso)', desc: 'Elimina todo rastro por file_id, limpia graph_facts_staging y recalcula el subgrafo del caso_uso antes de marcar PURGED' }
  ]
};

export const FLOW_NODE_EMULATORS = {
  'f2-clean': [
    {
      id: 'xlsx-multi', label: 'Excel multi-hoja (2 hojas → 2 tablas SQL)',
      input: { file_id: 'doc-excel-fuentes', caso_uso: 'UC-042', version: 2, tipo: 'EXCEL', staging_uri: 'staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx' },
      steps: [
        '1. Abre el libro .xlsx y detecta 2 hojas: "Fuentes_UC042" y "Notas_Acceso".',
        '2. En Hoja 1 salta la nota combinada de fila 1, toma encabezados en fila 3, normaliza columnas a snake_case e inyecta file_id+version en las 4 filas.',
        '3. En Hoja 2 toma encabezados en fila 1 y extrae sus 2 filas.',
        '4. Emite NormalizedSheetTables[] con las 2 tablas (esquema + filas reales) hacia Base de Tablas (SQL).'
      ],
      outputs: [
        {
          port: 'OUT-1 → Base de Tablas (SQL)',
          payload: {
            file_id: 'doc-excel-fuentes',
            version: 2,
            sheets_count: 2,
            tables: [
              { sheet_name: 'Fuentes_UC042', table_name: 'tbl_fuentes_proactivo_juan', columns: ['file_id', 'version', 'fuente', 'ruta_host', 'usuario_tecnico'], rows_count: 4 },
              { sheet_name: 'Notas_Acceso', table_name: 'tbl_fuentes_juan_notas', columns: ['file_id', 'version', 'tema', 'detalle'], rows_count: 2 }
            ]
          }
        }
      ]
    },
    {
      id: 'csv-single', label: 'CSV plano (1 archivo → 1 tabla SQL)',
      input: { file_id: 'doc-csv-tasas', caso_uso: 'UC-042', version: 1, tipo: 'CSV', staging_uri: 'staging://uc042/doc-csv-tasas/v1/tasas_ref.csv' },
      steps: [
        '1. Trata el CSV como 1 única hoja (delimiter autodetectado "," o ";").',
        '2. Normaliza encabezados e inyecta file_id+version.',
        '3. Emite 1 tabla en NormalizedSheetTables[] hacia Base de Tablas (SQL).'
      ],
      outputs: [
        { port: 'OUT-1 → Base de Tablas (SQL)', payload: { file_id: 'doc-csv-tasas', version: 1, sheets_count: 1, tables: [{ sheet_name: 'default', table_name: 'tbl_doc_csv_tasas', columns: ['file_id', 'version', 'segmento', 'factor_reg'], rows_count: 12 }] } }
      ]
    }
  ],
  'f3-txt-pdf': [
    {
      id: 'pdf-rules', label: 'PDF multi-sección (01_Negocio.pdf → lista parents[])',
      input: { file_id: 'doc-pdf-negocio', caso_uso: 'UC-042', version: 1, tipo: 'PDF', staging_uri: 'staging://uc042/doc-pdf-negocio/v1/01_Negocio.pdf' },
      steps: [
        '1. Parser determinista convierte el PDF a Markdown preservando títulos, tablas y números de página.',
        '2. Recorre cada sección del documento y crea una unidad padre distinta (par_pdf_sec1, par_pdf_sec2, …) bajo parent_unit="SECCION_PDF".',
        '3. Emite la lista completa parents[] hacia el Chunker para que corte cada sección en fragmentos hijos sin perder su parent_id.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Chunker + Context Retrieval',
          payload: {
            file_id: 'doc-pdf-negocio',
            version: 1,
            parent_unit: 'SECCION_PDF',
            parents: [
              { parent_id: 'par_pdf_sec1', title: 'Sección 1: Alcance y Fuentes (p.1)', text: 'Consolida saldos desde T_CRED_SALDOS y tasas_ref...' },
              { parent_id: 'par_pdf_sec2', title: 'Sección 2: Reglas de Negocio (p.2)', text: '## RN-01 Exclusión Cartera Castigada... ## RN-02 Mora Ponderada...' }
            ]
          }
        }
      ]
    },
    {
      id: 'pdf-ctx', label: 'PDF solo contexto base (00_Contexto.pdf → lista parents[])',
      input: { file_id: 'doc-pdf-contexto', caso_uso: 'UC-042', version: 1, tipo: 'PDF', staging_uri: 'staging://uc042/doc-pdf-contexto/v1/00_Contexto.pdf' },
      steps: [
        '1. Parser determinista separa el documento en sus secciones lógicas (Propósito, Glosario).',
        '2. Emite parents[] con 2 parent_id distintos; aunque no tenga reglas, el 100% se indexa en el Buscador Híbrido.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Chunker + Context Retrieval',
          payload: {
            file_id: 'doc-pdf-contexto',
            version: 1,
            parent_unit: 'SECCION_PDF',
            parents: [
              { parent_id: 'par_ctx_sec1', title: 'Sección 1: Propósito del Proyecto (p.1)', text: 'Historia y objetivo regulatorio de la migración...' },
              { parent_id: 'par_ctx_sec2', title: 'Sección 2: Glosario del Negocio (p.2)', text: 'Definición de cartera castigada, mora ponderada...' }
            ]
          }
        }
      ]
    }
  ],
  'f4-ext-pdf': [
    {
      id: 'pdf-rules', label: 'Caso 1: PDF de Negocio (parents[] del Paso 3)',
      input: { file_id: 'doc-pdf-negocio', caso_uso: 'UC-042', version: 1, parent_unit: 'SECCION_PDF', parents: [{ parent_id: 'par_pdf_sec1', title: 'Sección 1 (p.1)' }, { parent_id: 'par_pdf_sec2', title: 'Sección 2 (p.2)' }] },
      steps: [
        '1. Recibe parents[] ya divididos del Paso 3 (NO vuelve a abrir ni cortar el PDF).',
        '2. [Sin IA · 4 Regex base + términos custom] Detecta ["T_CRED_SALDOS", "T_OFICINAS_MAESTRO", "RN-01"] y los inyecta en entities[] con is_anchor: true.',
        '3. [LLM · Ontología 6 tipos + cita verificada] Extrae entities[], relations[] y claims[] y emite GraphKnowledgeUnit.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'doc-pdf-negocio',
            version: 1,
            caso_uso: 'UC-042',
            source_path: '/UC-042/01_Negocio_UC042.pdf',
            extractor_mode: 'ONTOLOGIA_LLM',
            entities: [
              { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
              { name: 'T_OFICINAS_MAESTRO', type: 'FUENTE', is_anchor: true },
              { name: 'RN-01', type: 'REGLA', is_anchor: true },
              { name: 'Cartera castigada', type: 'GLOSARIO', is_anchor: false }
            ],
            relations: [
              { from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' },
              { from: 'UC-042', type: 'CONSUME', to: 'T_OFICINAS_MAESTRO' }
            ],
            claims: [
              { kind: 'REGLA', subject: 'RN-01', statement: 'Excluir cuentas castigadas del saldo consolidado', evidence_quote: 'Toda obligación marcada como castigada debe excluirse del saldo consolidado', location: 'p.2' },
              { kind: 'GLOSARIO', subject: 'Cartera castigada', statement: 'Corresponde al estado de cuenta C', evidence_quote: 'Cartera castigada = EST_CTA igual a C', location: 'p.2' }
            ]
          }
        }
      ]
    },
    {
      id: 'txt-transcript', label: 'Caso 2: Transcript de Reunión (parents[] del Paso 3)',
      input: { file_id: 'doc-transcript', caso_uso: 'UC-042', version: 1, parent_unit: 'VENTANA_TXT', parents: [{ parent_id: 'par_txt_win1', title: 'Bloque continuo #1' }, { parent_id: 'par_txt_win2', title: 'Bloque continuo #2' }] },
      steps: [
        '1. Recibe los bloques continuos (VENTANA_TXT) ya creados en el Paso 3.',
        '2. [Sin IA · Regex + custom] Detecta ["COD_SUC", "ajustes_finmes.csv", "T_OFICINAS_MAESTRO"] y los inyecta en entities[] con is_anchor: true.',
        '3. [LLM · Ontología 6 tipos] Extrae DECISION, REGLA y RIESGO con minuto exacto → emite GraphKnowledgeUnit.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'doc-transcript',
            version: 1,
            caso_uso: 'UC-042',
            source_path: '/UC-042/03_Transcript_Discovery.txt',
            extractor_mode: 'ONTOLOGIA_LLM',
            entities: [
              { name: 'T_OFICINAS_MAESTRO', type: 'FUENTE', is_anchor: true },
              { name: 'ajustes_finmes.csv', type: 'FUENTE', is_anchor: true },
              { name: 'COD_SUC', type: 'REGLA', is_anchor: true },
              { name: 'Cartera castigada', type: 'GLOSARIO', is_anchor: false }
            ],
            relations: [
              { from: 'UC-042', type: 'BLOQUEADO_POR', to: 'ajustes_finmes.csv' }
            ],
            claims: [
              { kind: 'DECISION', subject: 'T_OFICINAS_MAESTRO', statement: 'Se pospone su integración para Sprint 2', evidence_quote: 'Acordamos dejar oficinas maestro para el Sprint 2', location: 'min 14:20' },
              { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'Ojo, las sucursales piloto 999 nunca deben salir en el consolidado', location: 'min 18:05' },
              { kind: 'RIESGO', subject: 'ajustes_finmes.csv', statement: 'Llega manual por correo el día 2 de cada mes', evidence_quote: 'Finanzas todavía manda los ajustes por correo cada día 2', location: 'min 22:10' }
            ]
          }
        }
      ]
    },
    {
      id: 'pdf-ctx', label: 'Caso 3: PDF de Arquitectura / Contexto (sin reglas)',
      input: { file_id: 'doc-pdf-contexto', caso_uso: 'UC-042', version: 1, parent_unit: 'SECCION_PDF', parents: [{ parent_id: 'par_ctx_sec1', title: 'Propósito y Glosario (p.1)' }] },
      steps: [
        '1. [Sin IA · Regex] 0 nombres técnicos de tablas (0 entidades is_anchor: true).',
        '2. [LLM · Ontología 6 tipos] Extrae PROCESO, DEPENDE_DE y GLOSARIO sin forzar reglas inexistentes.',
        '3. Emite GraphKnowledgeUnit con 0 falsas contradicciones.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'doc-pdf-contexto',
            version: 1,
            caso_uso: 'UC-042',
            source_path: '/UC-042/00_Contexto_Arquitectura.pdf',
            extractor_mode: 'ONTOLOGIA_LLM',
            entities: [
              { name: 'Core Cartera Comercial', type: 'PROCESO', is_anchor: false },
              { name: 'Reportería Regulatoria', type: 'PROCESO', is_anchor: false }
            ],
            relations: [
              { from: 'Reportería Regulatoria', type: 'DEPENDE_DE', to: 'Core Cartera Comercial' }
            ],
            claims: [
              { kind: 'GLOSARIO', subject: 'Mora ponderada', statement: 'Indicador exigido por cierre mensual regulatorio', evidence_quote: 'La mora ponderada consolida el riesgo mensual reportado al ente regulador', location: 'p.1' }
            ]
          }
        }
      ]
    },
    {
      id: 'pdf-err', label: 'Caso 4 (Corner): LLM devuelve JSON malformado',
      input: { file_id: 'doc-pdf-negocio', caso_uso: 'UC-042', version: 1, llm_raw_output: '{ "claims": [TRUNCATED...' },
      steps: [
        '1. Validador JSON Schema rechaza la salida malformada.',
        '2. Reintenta hasta 2 veces con bloque más corto.',
        '3. Si vuelve a fallar, aplica fallback seguro emitiendo las anclas deterministas dentro de entities[] (type: "ANCLA_TECNICA", is_anchor: true) + llm_warning.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Fallback Seguro (GraphKnowledgeUnit)',
          payload: {
            file_id: 'doc-pdf-negocio',
            version: 1,
            caso_uso: 'UC-042',
            source_path: '/UC-042/01_Negocio_UC042.pdf',
            extractor_mode: 'ONTOLOGIA_LLM',
            entities: [
              { name: 'T_CRED_SALDOS', type: 'ANCLA_TECNICA', is_anchor: true },
              { name: 'RN-01', type: 'ANCLA_TECNICA', is_anchor: true }
            ],
            relations: [],
            claims: [],
            llm_warning: 'SCHEMA_VALIDATION_FAILED_AFTER_2_RETRIES'
          }
        }
      ]
    }
  ],
  'f4-ext-excel': [
    {
      id: 'xls-graph', label: 'Excel Juan (parents[] del Paso 3 → GraphKnowledgeUnit)',
      input: { file_id: 'doc-excel-fuentes', caso_uso: 'UC-042', version: 2, parent_unit: 'HOJA_EXCEL', parents: [{ parent_id: 'par_xls_hoja1', title: 'Hoja: Fuentes_UC042' }] },
      steps: [
        '1. Lee las hojas ya estructuradas del Paso 3 (100% determinista, sin IA).',
        '2. Extrae tablas/archivos y usuarios técnicos directamente a entities[] (type: FUENTE, is_anchor: true), y la columna "Ojo" a claims[] (RIESGO).',
        '3. Emite el mismo contrato canónico GraphKnowledgeUnit hacia Acumular y Deduplicar Hechos.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'doc-excel-fuentes',
            version: 2,
            caso_uso: 'UC-042',
            source_path: '/UC-042/02_Fuentes_Juan.xlsx',
            extractor_mode: 'DETERMINISTA_EXCEL',
            entities: [
              { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
              { name: 'svc_cartera_ro', type: 'FUENTE', is_anchor: true },
              { name: 'ajustes_finmes.csv', type: 'FUENTE', is_anchor: true }
            ],
            relations: [
              { from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' },
              { from: 'UC-042', type: 'CONSUME', to: 'ajustes_finmes.csv' }
            ],
            claims: [
              { kind: 'RIESGO', subject: 'ajustes_finmes.csv', statement: 'Llega manual por correo el día 2 de cada mes', evidence_quote: 'correo_manual | manual_finanzas', location: 'Hoja Fuentes_UC042 fila 5' }
            ]
          }
        }
      ]
    }
  ],
  'f4-ext-dsx': [
    {
      id: 'dsx-graph', label: 'Job Legacy .dsx (Stages del Paso 3 → GraphKnowledgeUnit)',
      input: { file_id: 'doc-dsx-legacy', caso_uso: 'UC-042', version: 1, parent_unit: 'STAGE_DSX', parents: [{ parent_id: 'par_dsx_xfm_mora', title: 'Stage: XFM_Reglas_Mora' }] },
      steps: [
        '1. Parsea la gramática DSL de los Stages guardados en el Paso 3 (100% determinista, sin IA).',
        '2. Extrae tablas, filtros exactos (EST_CTA <> C, COD_SUC <> 999) y derivación MORA_PONDERADA.',
        '3. Proyecta el JobAST al mismo contrato canónico GraphKnowledgeUnit.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'doc-dsx-legacy',
            version: 1,
            caso_uso: 'UC-042',
            source_path: '/UC-042/02_Legacy/05_EXT_CARTERA.dsx',
            extractor_mode: 'AST_DSX',
            entities: [
              { name: 'EXT_CARTERA_MENSUAL', type: 'PROCESO', is_anchor: true },
              { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
              { name: 'COD_SUC', type: 'REGLA', is_anchor: true }
            ],
            relations: [
              { from: 'EXT_CARTERA_MENSUAL', type: 'CONSUME', to: 'T_CRED_SALDOS' },
              { from: 'EXT_CARTERA_MENSUAL', type: 'FILTRA', to: 'COD_SUC' }
            ],
            claims: [
              { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (COD_SUC <> 999)', evidence_quote: 'LinkSaldos.COD_SUC <> 999', location: 'Stage XFM_Reglas_Mora' }
            ]
          }
        }
      ]
    }
  ],
  'f4-funnel': [
    {
      id: 'funnel-union-all', label: 'UNION ALL de 4 ramas (2 activas + 2 vacías → List[GKU])',
      input: {
        rama_pdf_txt: [{ file_id: 'doc-transcript', version: 1, extractor_mode: 'ONTOLOGIA_LLM', entities: [{ name: 'COD_SUC', type: 'REGLA', is_anchor: true }, { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true }] }],
        rama_excel: [],
        rama_dsx: [],
        rama_codigo: [{ file_id: 'repo-01-infra', version: 1, extractor_mode: 'AST_CODIGO', entities: [{ name: 'module.uc042_data_zone', type: 'PROCESO', is_anchor: true }, { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true }] }]
      },
      steps: [
        '1. Recibe los resultados de las 4 ramas (NO hace Join: las ramas sin archivos en esta corrida simplemente aportan []).',
        '2. Aplica UNION ALL concatenando los registros en una sola List[GraphKnowledgeUnit] sin alterar ningún campo.',
        '3. Emite knowledge_units[] con 2 GraphKnowledgeUnit hacia el Deduplicador Intra-Archivo.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Deduplicador Intra-Archivo (List[GraphKnowledgeUnit])',
          payload: {
            knowledge_units: [
              {
                file_id: 'doc-transcript',
                version: 1,
                caso_uso: 'UC-042',
                source_path: '/UC-042/03_Transcript_Discovery.txt',
                extractor_mode: 'ONTOLOGIA_LLM',
                entities: [{ name: 'COD_SUC', type: 'REGLA', is_anchor: true }, { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true }, { name: 'COD_SUC', type: 'REGLA', is_anchor: true }],
                relations: [{ from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' }, { from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' }],
                claims: [
                  { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'las sucursales piloto 999 nunca deben salir', location: 'min 18:05 (win1)' },
                  { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'las sucursales piloto 999 nunca deben salir', location: 'min 18:05 (win2)' }
                ]
              },
              {
                file_id: 'repo-01-infra',
                version: 1,
                caso_uso: 'UC-042',
                source_path: 'repo-01-cloud-infra/envs/dev/uc042_cartera.tf',
                extractor_mode: 'AST_CODIGO',
                entities: [{ name: 'module.uc042_data_zone', type: 'PROCESO', is_anchor: true }, { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true }],
                relations: [{ from: 'module.uc042_data_zone', type: 'EXPORTA', to: 'dev_raw_cartera_uc042' }],
                claims: [
                  { kind: 'DEPENDENCIA', subject: 'dev_raw_cartera_uc042', statement: 'Provisiona bucket raw consumido por repo-02 via ${infra.*}', evidence_quote: 'raw_bucket_key = dev_raw_cartera_uc042', location: 'uc042_cartera.tf:L4' }
                ]
              }
            ]
          }
        }
      ]
    }
  ],
  'f4-dedup': [
    {
      id: 'dedup-transcript', label: 'for u in knowledge_units: dedup_intra_archivo(u) (N=2 → N=2)',
      input: {
        knowledge_units: [
          {
            file_id: 'doc-transcript',
            version: 1,
            caso_uso: 'UC-042',
            source_path: '/UC-042/03_Transcript_Discovery.txt',
            extractor_mode: 'ONTOLOGIA_LLM',
            entities: [{ name: 'COD_SUC', type: 'REGLA', is_anchor: true }, { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true }, { name: 'COD_SUC', type: 'REGLA', is_anchor: true }],
            relations: [{ from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' }, { from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' }],
            claims: [
              { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'las sucursales piloto 999 nunca deben salir', location: 'min 18:05 (win1)' },
              { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'las sucursales piloto 999 nunca deben salir', location: 'min 18:05 (win2)' }
            ]
          },
          {
            file_id: 'repo-01-infra',
            version: 1,
            caso_uso: 'UC-042',
            extractor_mode: 'AST_CODIGO',
            entities: [{ name: 'module.uc042_data_zone', type: 'PROCESO', is_anchor: true }, { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true }],
            relations: [{ from: 'module.uc042_data_zone', type: 'EXPORTA', to: 'dev_raw_cartera_uc042' }],
            claims: [
              { kind: 'DEPENDENCIA', subject: 'dev_raw_cartera_uc042', statement: 'Provisiona bucket raw consumido por repo-02 via ${infra.*}', evidence_quote: 'raw_bucket_key = dev_raw_cartera_uc042', location: 'uc042_cartera.tf:L4' }
            ]
          }
        ]
      },
      steps: [
        '1. Recibe List[GraphKnowledgeUnit] con 2 archivos desde el Funnel (UNION ALL).',
        '2. Ejecuta [dedup_intra_archivo(u) for u in knowledge_units] — procesa cada archivo por separado sin mezclarlos.',
        '3. Para u[0] (doc-transcript): aplica DISTINCT en entities[] (3→2), relations[] (2→1) y claims[] (2→1 conservando win1).',
        '4. Para u[1] (repo-01-infra): ya venía sin duplicados internos (pasa intacto).',
        '5. Emite List[GraphKnowledgeUnit] limpia (N=2 → N=2, datos puros sin campo "operation") hacia el Target DB Connector.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Escritor BD: graph_facts_staging (List[GraphKnowledgeUnit] limpia)',
          payload: {
            knowledge_units: [
              {
                file_id: 'doc-transcript',
                version: 1,
                caso_uso: 'UC-042',
                source_path: '/UC-042/03_Transcript_Discovery.txt',
                extractor_mode: 'ONTOLOGIA_LLM',
                entities: [{ name: 'COD_SUC', type: 'REGLA', is_anchor: true }, { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true }],
                relations: [{ from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' }],
                claims: [
                  { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'las sucursales piloto 999 nunca deben salir', location: 'min 18:05 (win1)' }
                ]
              },
              {
                file_id: 'repo-01-infra',
                version: 1,
                caso_uso: 'UC-042',
                source_path: 'repo-01-cloud-infra/envs/dev/uc042_cartera.tf',
                extractor_mode: 'AST_CODIGO',
                entities: [{ name: 'module.uc042_data_zone', type: 'PROCESO', is_anchor: true }, { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true }],
                relations: [{ from: 'module.uc042_data_zone', type: 'EXPORTA', to: 'dev_raw_cartera_uc042' }],
                claims: [
                  { kind: 'DEPENDENCIA', subject: 'dev_raw_cartera_uc042', statement: 'Provisiona bucket raw consumido por repo-02 via ${infra.*}', evidence_quote: 'raw_bucket_key = dev_raw_cartera_uc042', location: 'uc042_cartera.tf:L4' }
                ]
              }
            ]
          }
        }
      ]
    }
  ],
  'f6-purge-worker': [
    {
      id: 'purge-pdf', label: 'Purgar archivo eliminado (doc-borrador-v0)',
      input: { file_id: 'doc-borrador-v0', caso_uso: 'UC-042', tipo: 'PDF', status: 'DELETED', sql_tables_to_clean: [] },
      steps: [
        '1. Recibe el archivo marcado status="DELETED" con su caso_uso y sql_tables_to_clean[] (vacío para PDF).',
        '2. Ejecuta DELETE WHERE file_id="doc-borrador-v0" en parent_store, chunks_index y graph_facts_staging.',
        '3. Recalcula el subgrafo de UC-042 en graph_store (sin contradicciones ni nodos fantasma) y emite MultiStorePurgeCommand.'
      ],
      outputs: [
        { port: 'OUT-1 → Confirmar Borrado en Almacenes', payload: { file_id: 'doc-borrador-v0', caso_uso: 'UC-042', stores_cleaned: ['parent_store', 'chunks_index', 'graph_facts_staging', 'graph_store'], rows_removed: 6, graph_recomputed_for_uc: 'UC-042' } }
      ]
    }
  ]
};
