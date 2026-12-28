// =========================================================================
// VISTAS DE DATOS EN TABLA (FR38 · "View Data" estilo DataStage / NiFi)
// -------------------------------------------------------------------------
// Muestra exactamente cómo luce la información almacenada (tablas, columnas,
// llaves PK/FK y filas concretas de UC-042) en cada Base de Datos y conector
// BD a lo largo de todos los pasos de Producción, Consumo y subdiagramas.
// 100% lógico y agnóstico de motor (PostgreSQL / DuckDB / MongoDB / Neo4j).
// =========================================================================

const TABLES = {
  catalog_files: {
    id: 'catalog_files',
    name: 'catalog_files',
    engineHint: 'BD Operacional · Tabla 1 (Identidad del archivo + semáforo global)',
    caption: '1 fila por archivo físico (llave natural UNIQUE(origen, source_path)). NO guarda checks de Pasos 2..5 (esos viven aparte en flow_runs).',
    columns: [
      { key: '_id', label: '_id (file_id)', badge: 'PK', mono: true },
      { key: 'caso_uso', label: 'caso_uso', mono: true },
      { key: 'origen', label: 'origen' },
      { key: 'tipo', label: 'tipo', tag: 'blue' },
      { key: 'source_path', label: 'source_path', mono: true },
      { key: 'checksum', label: 'checksum', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'staging_uri', label: 'staging_uri', mono: true },
      { key: 'status', label: 'status', status: true },
      { key: 'last_seen_at', label: 'last_seen_at', mono: true }
    ],
    rows: [
      { _id: 'doc-pdf-negocio', caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'PDF', source_path: '/UC-042/01_Negocio_UC042.pdf', checksum: 'sha256:8a4f…c1', version: 1, staging_uri: 'NULL', status: 'INDEXED', last_seen_at: '2026-12-25 10:00Z' },
      { _id: 'doc-excel-fuentes', caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'EXCEL', source_path: '/UC-042/02_Fuentes_Juan.xlsx', checksum: 'sha256:9f2c…b3', version: 2, staging_uri: 'staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx', status: 'PENDING', last_seen_at: '2026-12-25 10:02Z' },
      { _id: 'doc-transcript', caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'TRANSCRIPT', source_path: '/UC-042/03_Transcript_Discovery.txt', checksum: 'sha256:4d11…90', version: 1, staging_uri: 'NULL', status: 'INDEXED', last_seen_at: '2026-12-25 10:00Z' },
      { _id: 'doc-dsx-legacy', caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'DSX', source_path: '/UC-042/02_Legacy/05_EXT_CARTERA.dsx', checksum: 'sha256:7c30…e2', version: 1, staging_uri: 'NULL', status: 'INDEXED', last_seen_at: '2026-12-25 10:00Z' },
      { _id: 'repo-01-infra', caso_uso: 'UC-042', origen: 'Carpeta Código', tipo: 'TERRAFORM', source_path: 'repo-01-cloud-infra/envs/dev/uc042_cartera.tf', checksum: 'sha256:e10b…7a', version: 1, staging_uri: 'NULL', status: 'INDEXED', last_seen_at: '2026-12-25 10:00Z' },
      { _id: 'repo-03-transform', caso_uso: 'UC-042', origen: 'Carpeta Código', tipo: 'YAML', source_path: 'repo-03-transform-config/configs/uc042/trf_mora_ponderada.yaml', checksum: 'sha256:b77e…09', version: 1, staging_uri: 'NULL', status: 'INDEXED', last_seen_at: '2026-12-25 10:00Z' },
      { _id: 'doc-borrador-v0', caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'PDF', source_path: '/UC-042/00_Borrador_Descartado.pdf', checksum: 'sha256:11aa…00', version: 1, staging_uri: 'NULL', status: 'DELETED', last_seen_at: '2026-12-20 08:15Z' }
    ]
  },

  flow_runs: {
    id: 'flow_runs',
    name: 'flow_runs',
    engineHint: 'BD Operacional · Tabla 2 (Avance por archivo × versión × paso)',
    caption: 'PK compuesta (file_id, version, step). Misma BD que catalog_files, tabla separada para que Pasos 2..5 escriban sin bloqueos. Paso 6 consulta esta tabla para cerrar a INDEXED.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'PK/FK', mono: true },
      { key: 'version', label: 'version', badge: 'PK', mono: true },
      { key: 'step', label: 'step', badge: 'PK', mono: true },
      { key: 'result', label: 'result', status: true },
      { key: 'tables_created', label: 'tables_created', mono: true },
      { key: 'error', label: 'error' },
      { key: 'updated_at', label: 'updated_at', mono: true }
    ],
    rows: [
      { file_id: 'doc-excel-fuentes', version: 2, step: 'step_2_sql', result: 'OK', tables_created: '["tbl_fuentes_proactivo_juan", "tbl_fuentes_juan_notas"]', error: 'NULL', updated_at: '2026-12-25 10:02:08Z' },
      { file_id: 'doc-excel-fuentes', version: 2, step: 'step_3_parent', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:02:11Z' },
      { file_id: 'doc-excel-fuentes', version: 2, step: 'step_4_dual', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:02:15Z' },
      { file_id: 'doc-excel-fuentes', version: 2, step: 'step_5_graph', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:02:19Z' },
      { file_id: 'doc-pdf-negocio', version: 1, step: 'step_3_parent', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:00:05Z' },
      { file_id: 'doc-pdf-negocio', version: 1, step: 'step_4_dual', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:00:14Z' },
      { file_id: 'doc-pdf-negocio', version: 1, step: 'step_5_graph', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:00:18Z' },
      { file_id: 'repo-01-infra', version: 1, step: 'step_3_parent', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:00:06Z' },
      { file_id: 'repo-01-infra', version: 1, step: 'step_4_dual', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:00:15Z' },
      { file_id: 'repo-01-infra', version: 1, step: 'step_5_graph', result: 'OK', tables_created: 'NULL', error: 'NULL', updated_at: '2026-12-25 10:00:19Z' }
    ]
  },

  tbl_fuentes_proactivo_juan: {
    id: 'tbl_fuentes_proactivo_juan',
    name: 'tbl_fuentes_proactivo_juan',
    engineHint: 'Almacén 2 · BD Relacional SQL (Hoja 1: Fuentes_UC042)',
    caption: 'Creada automáticamente al leer la hoja tabular "Fuentes_UC042" de 02_Fuentes_Juan.xlsx. La Base SQL inyecta file_id y version en cada fila para hacer DELETE WHERE file_id sin duplicados.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'fuente', label: 'fuente', mono: true },
      { key: 'ruta_host', label: 'ruta_host', mono: true },
      { key: 'usuario_tecnico', label: 'usuario_tecnico', mono: true },
      { key: 'ojo_alerta', label: 'ojo_alerta' }
    ],
    rows: [
      { file_id: 'doc-excel-fuentes', version: 2, fuente: 'T_CRED_SALDOS', ruta_host: 'jdbc:oracle://ora-prod:1521/CORE', usuario_tecnico: 'svc_cartera_ro', ojo_alerta: 'Corte mensual día 1 02:00 AM' },
      { file_id: 'doc-excel-fuentes', version: 2, fuente: 'T_OFICINAS_MAESTRO', ruta_host: 'jdbc:oracle://ora-prod:1521/CORE', usuario_tecnico: 'svc_cartera_ro', ojo_alerta: 'Pospuesto a Sprint 2 en reunión' },
      { file_id: 'doc-excel-fuentes', version: 2, fuente: 'tasas_ref.csv', ruta_host: 'sftp://finanzas/tasas/', usuario_tecnico: 'svc_sftp_uc042', ojo_alerta: 'Delimitador punto y coma (;)' },
      { file_id: 'doc-excel-fuentes', version: 2, fuente: 'ajustes_finmes.csv', ruta_host: 'correo_manual', usuario_tecnico: 'manual_finanzas', ojo_alerta: 'Llega manual por correo el día 2 de cada mes' }
    ]
  },

  tbl_fuentes_juan_notas: {
    id: 'tbl_fuentes_juan_notas',
    name: 'tbl_fuentes_juan_notas',
    engineHint: 'Almacén 2 · BD Relacional SQL (Hoja 2: Notas_Acceso)',
    caption: 'Segunda hoja tabular del mismo libro Excel cargada dentro de la MISMA transacción atómica (si hubiera una hoja de texto libre sin columnas, se omite en SQL y entra al Paso 3).',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'tema', label: 'tema' },
      { key: 'detalle', label: 'detalle' }
    ],
    rows: [
      { file_id: 'doc-excel-fuentes', version: 2, tema: 'Ventana VPN', detalle: 'Firewall de ora-prod solo abre hacia DEV entre 01:00 y 05:00' },
      { file_id: 'doc-excel-fuentes', version: 2, tema: 'Contacto Finanzas', detalle: 'Marta Gómez envía ajustes_finmes.csv cada día 2 hábil' }
    ]
  },

  parent_store: {
    id: 'parent_store',
    name: 'parent_store',
    engineHint: 'Almacén 3 · Fuente Única de Unidades Padre (leído por Paso 4, Paso 5A y Consumo)',
    caption: 'Cada archivo se lee y divide 1 sola vez aquí. Nótese la diferencia de parent_unit (SECCION_PDF, VENTANA_TXT, HOJA_EXCEL, STAGE_DSX, ARCHIVO_MODULO_TF) y el índice ordinal fn1/fn2 en código.',
    columns: [
      { key: 'parent_id', label: 'parent_id', badge: 'PK', mono: true },
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'parent_unit', label: 'parent_unit', tag: 'blue' },
      { key: 'title', label: 'title' },
      { key: 'tokens', label: 'tokens', mono: true },
      { key: 'full_text', label: 'full_text (extracto)' }
    ],
    rows: [
      { parent_id: 'par_pdf_sec1', file_id: 'doc-pdf-negocio', version: 1, parent_unit: 'SECCION_PDF', title: 'Sección 1: Alcance y Fuentes (p.1)', tokens: 420, full_text: 'El caso UC-042 consolida saldos comerciales desde T_CRED_SALDOS y tasas_ref.csv...' },
      { parent_id: 'par_pdf_sec2', file_id: 'doc-pdf-negocio', version: 1, parent_unit: 'SECCION_PDF', title: 'Sección 2: Reglas de Negocio (p.2)', tokens: 510, full_text: 'RN-01: Toda obligación marcada como castigada (EST_CTA = C) debe excluirse del saldo...' },
      { parent_id: 'par_txt_win1', file_id: 'doc-transcript', version: 1, parent_unit: 'VENTANA_TXT', title: 'Bloque continuo #1 (min 0-20)', tokens: 1450, full_text: 'Ojo: T_CRED_SALDOS y las sucursales piloto COD_SUC 999 nunca deben salir en el consolidado...' },
      { parent_id: 'par_txt_win2', file_id: 'doc-transcript', version: 1, parent_unit: 'VENTANA_TXT', title: 'Bloque continuo #2 (solapado min 18-35)', tokens: 1380, full_text: '...sucursales piloto COD_SUC 999 nunca deben salir. Finanzas manda ajustes_finmes.csv por correo...' },
      { parent_id: 'par_xls_hoja1', file_id: 'doc-excel-fuentes', version: 2, parent_unit: 'HOJA_EXCEL', title: 'Hoja: Fuentes_UC042', tokens: 290, full_text: 'T_CRED_SALDOS | svc_cartera_ro | ajustes_finmes.csv correo_manual día 2...' },
      { parent_id: 'par_dsx_xfm_mora', file_id: 'doc-dsx-legacy', version: 1, parent_unit: 'STAGE_DSX', title: 'Stage: XFM_Reglas_Mora', tokens: 380, full_text: 'Constraint: LinkSaldos.EST_CTA <> "C" AND LinkSaldos.COD_SUC <> 999 | Deriv: MORA_PONDERADA' },
      { parent_id: 'par_repo01_fn1_uc042_tf', file_id: 'repo-01-infra', version: 1, parent_unit: 'ARCHIVO_MODULO_TF', title: 'module.uc042_data_zone (L1-L28)', tokens: 260, full_text: 'module "uc042_data_zone" { raw_bucket_key = "dev_raw_cartera_uc042" ... }' },
      { parent_id: 'par_repo01_fn2_outputs', file_id: 'repo-01-infra', version: 1, parent_unit: 'ARCHIVO_MODULO_TF', title: 'output.curated_cartera_dev (L30-L38)', tokens: 110, full_text: 'output "curated_cartera_dev" { value = module.uc042_data_zone.curated_db }' }
    ]
  },

  code_store: {
    id: 'code_store',
    name: 'code_store/ (Copia Fiel Código)',
    engineHint: 'Almacén 3 · File Store de Código intacto (leído por AST en Paso 5A)',
    caption: 'Conserva los archivos de código tal cual en disco sin fragmentarlos para permitir parseo AST determinista en el Paso 5A.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'PK/FK', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'store_path', label: 'store_path', mono: true },
      { key: 'ext', label: 'ext', tag: 'blue' },
      { key: 'lines', label: 'lines', mono: true },
      { key: 'purpose', label: 'Rol en UC-042' }
    ],
    rows: [
      { file_id: 'repo-01-infra', version: 1, store_path: 'code_store/repo-01-cloud-infra/envs/dev/uc042_cartera.tf', ext: '.tf', lines: 38, purpose: 'Crea buckets raw/curated y exporta dev_raw_cartera_uc042' },
      { file_id: 'repo-02-ingest', version: 1, store_path: 'code_store/repo-02-ingest-config/pipelines/uc042/ing_saldos_core.yaml', ext: '.yaml', lines: 44, purpose: 'Ingesta T_CRED_SALDOS usando ${infra.dev_raw_cartera_uc042}' },
      { file_id: 'repo-03-transform', version: 1, store_path: 'code_store/repo-03-transform-config/configs/uc042/trf_mora_ponderada.yaml', ext: '.yaml', lines: 52, purpose: 'Calcula MORA_PONDERADA; filtra EST_CTA=C (omite COD_SUC)' },
      { file_id: 'repo-04-cicd', version: 1, store_path: 'code_store/repo-04-cicd/.github/workflows/register-ingestion.yml', ext: '.yml', lines: 61, purpose: 'Registra automáticamente cambios en pipelines/uc042/*.yaml' }
    ]
  },

  chunks_index: {
    id: 'chunks_index',
    name: 'chunks_index (Tabla Maestra)',
    engineHint: 'Almacén 4 · 1 sola tabla con 3 índices encima (B-Tree + BM25 + HNSW)',
    caption: 'Cada fila es 1 fragmento corto (chunk_id) apuntando a su bloque completo (parent_id en Almacén 3), enriquecido con Context Retrieval y su vector float[1024].',
    columns: [
      { key: 'chunk_id', label: 'chunk_id', badge: 'PK', mono: true },
      { key: 'parent_id', label: 'parent_id', badge: 'FK', mono: true },
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'caso_uso', label: 'caso_uso', mono: true },
      { key: 'context_header', label: 'context_header (Context Retrieval)' },
      { key: 'raw_text', label: 'raw_text' },
      { key: 'doc_len', label: 'doc_len', mono: true },
      { key: 'embedding', label: 'embedding[1024]', mono: true }
    ],
    rows: [
      { chunk_id: 'chk_pdf_sec2_1', parent_id: 'par_pdf_sec2', file_id: 'doc-pdf-negocio', caso_uso: 'UC-042', context_header: '[UC-042 | 01_Negocio.pdf p.2 | Regla RN-01 sobre exclusión de cartera castigada]', raw_text: 'RN-01: Toda obligación marcada como castigada (EST_CTA = C) debe excluirse...', doc_len: 31, embedding: '[0.041, -0.088, 0.129, …]' },
      { chunk_id: 'chk_txt_win1_3', parent_id: 'par_txt_win1', file_id: 'doc-transcript', caso_uso: 'UC-042', context_header: '[UC-042 | Transcript min 18:05 | Acuerdo de excluir sucursal piloto COD_SUC 999]', raw_text: 'Ojo, las sucursales piloto 999 nunca deben salir en el consolidado...', doc_len: 28, embedding: '[-0.022, 0.104, 0.067, …]' },
      { chunk_id: 'chk_repo01_fn1_1', parent_id: 'par_repo01_fn1_uc042_tf', file_id: 'repo-01-infra', caso_uso: 'UC-042', context_header: '[UC-042 | repo-01/uc042_cartera.tf | Provisiona bucket raw en DEV para saldos]', raw_text: 'module "uc042_data_zone" { raw_bucket_key = "dev_raw_cartera_uc042" ... }', doc_len: 34, embedding: '[0.068, -0.091, 0.033, …]' },
      { chunk_id: 'chk_repo03_fn1_2', parent_id: 'par_repo03_fn1_mora', file_id: 'repo-03-transform', caso_uso: 'UC-042', context_header: '[UC-042 | repo-03/trf_mora_ponderada.yaml | Filtra cuentas castigadas EST_CTA=C]', raw_text: 'filters: { exclude_status: ["C"] } # Calcula MORA_PONDERADA', doc_len: 26, embedding: '[0.039, -0.084, 0.121, …]' }
    ]
  },

  idx_btree: {
    id: 'idx_btree',
    name: '4a · idx_btree (caso_uso, file_id)',
    engineHint: 'Índice B-Tree sobre chunks_index (filtros exactos + DELETE instantáneo)',
    caption: 'Estructura ordenada por llave compuesta. Acelera WHERE caso_uso = "UC-042" en Consumo y DELETE WHERE file_id = X cuando llega v2 o una purga.',
    columns: [
      { key: 'key_caso_uso', label: 'caso_uso', badge: 'IDX', mono: true },
      { key: 'key_file_id', label: 'file_id', badge: 'IDX', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'chunk_ids', label: 'punteros → chunk_id[]', mono: true }
    ],
    rows: [
      { key_caso_uso: 'UC-042', key_file_id: 'doc-pdf-negocio', version: 1, chunk_ids: '["chk_pdf_sec1_1", "chk_pdf_sec2_1", "chk_pdf_sec2_2"]' },
      { key_caso_uso: 'UC-042', key_file_id: 'doc-transcript', version: 1, chunk_ids: '["chk_txt_win1_1", "chk_txt_win1_2", "chk_txt_win1_3"]' },
      { key_caso_uso: 'UC-042', key_file_id: 'repo-01-infra', version: 1, chunk_ids: '["chk_repo01_fn1_1", "chk_repo01_fn1_2"]' },
      { key_caso_uso: 'UC-042', key_file_id: 'repo-03-transform', version: 1, chunk_ids: '["chk_repo03_fn1_1", "chk_repo03_fn1_2"]' }
    ]
  },

  idx_bm25: {
    id: 'idx_bm25',
    name: '4b · idx_bm25 (Tabla Invertida Léxica)',
    engineHint: 'Índice Invertido sobre chunks_index (palabra exacta → postings)',
    caption: 'Mapea cada código técnico o palabra exacta a los chunks donde aparece con su frecuencia (tf) y longitud (doc_len). El IDF global se calcula al vuelo en Consumo.',
    columns: [
      { key: 'term', label: 'term (token)', badge: 'IDX', mono: true },
      { key: 'df', label: 'df (docs)', mono: true },
      { key: 'postings', label: 'postings: [(chunk_id, tf, doc_len)]', mono: true }
    ],
    rows: [
      { term: 'dev_raw_cartera_uc042', df: 2, postings: '[(chk_repo01_fn1_1, tf=1, dl=34), (chk_repo02_fn1_1, tf=1, dl=30)]' },
      { term: 'cod_suc', df: 2, postings: '[(chk_txt_win1_3, tf=1, dl=28), (chk_dsx_xfm_1, tf=2, dl=39)]' },
      { term: 'est_cta', df: 2, postings: '[(chk_pdf_sec2_1, tf=1, dl=31), (chk_dsx_xfm_1, tf=1, dl=39)]' },
      { term: 'mora_ponderada', df: 3, postings: '[(chk_pdf_sec2_2, tf=2, dl=35), (chk_dsx_xfm_1, tf=1, dl=39), (chk_repo03_fn1_2, tf=1, dl=26)]' }
    ]
  },

  idx_hnsw: {
    id: 'idx_hnsw',
    name: '4c · idx_hnsw (Grafo Vectorial Semántico)',
    engineHint: 'Índice HNSW sobre chunks_index (similitud coseno en float[1024])',
    caption: 'Conecta cada chunk con sus vecinos semánticos más cercanos. Nótese cómo chk_pdf_sec2_1 ("cartera castigada") queda vecino de chk_repo03_fn1_2 (exclude_status:["C"]) gracias a Context Retrieval.',
    columns: [
      { key: 'chunk_id', label: 'chunk_id', badge: 'IDX', mono: true },
      { key: 'vector_preview', label: 'float[1024] (preview)', mono: true },
      { key: 'neighbors', label: 'vecinos más cercanos (HNSW)', mono: true },
      { key: 'top_sim', label: 'coseno top-1', mono: true }
    ],
    rows: [
      { chunk_id: 'chk_pdf_sec2_1', vector_preview: '[0.041, -0.088, 0.129, …]', neighbors: '["chk_repo03_fn1_2", "chk_dsx_xfm_1"]', top_sim: '0.94' },
      { chunk_id: 'chk_repo03_fn1_2', vector_preview: '[0.039, -0.084, 0.121, …]', neighbors: '["chk_pdf_sec2_1", "chk_dsx_xfm_1"]', top_sim: '0.94' },
      { chunk_id: 'chk_txt_win1_3', vector_preview: '[-0.022, 0.104, 0.067, …]', neighbors: '["chk_dsx_xfm_1"]', top_sim: '0.89' },
      { chunk_id: 'chk_repo01_fn1_1', vector_preview: '[0.068, -0.091, 0.033, …]', neighbors: '["chk_repo02_fn1_1"]', top_sim: '0.91' }
    ]
  },

  // --- PASO 5A / 5B: BD INTERMEDIA graph_facts_staging (1 fila por archivo con JSON real + vista normalizada opcional) ---
  graph_facts_staging_doc: {
    id: 'graph_facts_staging_doc',
    name: 'graph_facts_staging (1 fila por archivo · JSON)',
    engineHint: 'BD Intermedia · Paso 5A escribe (Replace file_id) · Paso 5B lee (SELECT * WHERE caso_uso)',
    caption: 'Preview lógico (agnóstico de motor: columna JSON/TEXT en BD relacional o BD documental). Solo 3 listas limpias tras eliminar la columna redundante anchors[]: entities[] (incluye códigos técnicos con is_anchor: true y conceptos libres con is_anchor: false), relations[] y claims[].',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'PK', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'caso_uso', label: 'caso_uso', badge: 'IDX', mono: true },
      { key: 'source_path', label: 'source_path', mono: true },
      { key: 'extractor_mode', label: 'extractor_mode', tag: 'blue' },
      { key: 'entities', label: 'entities (JSON)', json: true },
      { key: 'relations', label: 'relations (JSON)', json: true },
      { key: 'claims', label: 'claims (JSON)', json: true },
      { key: 'updated_at', label: 'updated_at', mono: true }
    ],
    rows: [
      {
        file_id: 'doc-pdf-negocio',
        version: 1,
        caso_uso: 'UC-042',
        source_path: '/UC-042/01_Negocio_UC042.pdf',
        extractor_mode: 'ONTOLOGIA_LLM',
        entities: [
          { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
          { name: 'RN-01', type: 'REGLA', is_anchor: true },
          { name: 'Cartera castigada', type: 'GLOSARIO', is_anchor: false }
        ],
        relations: [
          { from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' }
        ],
        claims: [
          { kind: 'REGLA', subject: 'RN-01', statement: 'Excluir cuentas castigadas del saldo consolidado', location: 'p.2' }
        ],
        updated_at: '2026-12-25 10:00:16Z'
      },
      {
        file_id: 'doc-transcript',
        version: 1,
        caso_uso: 'UC-042',
        source_path: '/UC-042/03_Transcript_Discovery.txt',
        extractor_mode: 'ONTOLOGIA_LLM',
        entities: [
          { name: 'COD_SUC', type: 'REGLA', is_anchor: true },
          { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
          { name: 'Cartera castigada', type: 'GLOSARIO', is_anchor: false }
        ],
        relations: [
          { from: 'UC-042', type: 'CONSUME', to: 'T_CRED_SALDOS' },
          { from: 'UC-042', type: 'BLOQUEADO_POR', to: 'ajustes_finmes.csv' }
        ],
        claims: [
          { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', location: 'min 18:05 (win1)' }
        ],
        updated_at: '2026-12-25 10:00:17Z'
      },
      {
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
          { kind: 'RIESGO', subject: 'ajustes_finmes.csv', statement: 'Llega manual por correo el día 2 de cada mes', location: 'Hoja Fuentes_UC042 fila 5' }
        ],
        updated_at: '2026-12-25 10:02:17Z'
      },
      {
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
          { kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (COD_SUC <> 999)', location: 'Stage XFM_Reglas_Mora' }
        ],
        updated_at: '2026-12-25 10:00:17Z'
      },
      {
        file_id: 'repo-01-infra',
        version: 1,
        caso_uso: 'UC-042',
        source_path: 'repo-01-cloud-infra/envs/dev/uc042_cartera.tf',
        extractor_mode: 'AST_CODIGO',
        entities: [
          { name: 'module.uc042_data_zone', type: 'PROCESO', is_anchor: true },
          { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true }
        ],
        relations: [
          { from: 'module.uc042_data_zone', type: 'EXPORTA', to: 'dev_raw_cartera_uc042' }
        ],
        claims: [
          { kind: 'DEPENDENCIA', subject: 'dev_raw_cartera_uc042', statement: 'Provisiona bucket raw consumido por repo-02 via ${infra.*}', location: 'uc042_cartera.tf:L4' }
        ],
        updated_at: '2026-12-25 10:00:18Z'
      },
      {
        file_id: 'repo-03-transform',
        version: 1,
        caso_uso: 'UC-042',
        source_path: 'configs/uc042/trf_mora_ponderada.yaml',
        extractor_mode: 'AST_CODIGO',
        entities: [
          { name: 'trf_uc042_mora_ponderada', type: 'PROCESO', is_anchor: true },
          { name: 'RN-01', type: 'REGLA', is_anchor: true }
        ],
        relations: [
          { from: 'trf_uc042_mora_ponderada', type: 'REF_INFRA', to: '${infra.dev_raw_cartera_uc042}' },
          { from: 'trf_uc042_mora_ponderada', type: 'FILTRA', to: 'RN-01' }
        ],
        claims: [
          { kind: 'REGLA', subject: 'RN-01', statement: 'Excluye estado C; no implementa filtro COD_SUC', location: 'trf_mora_ponderada.yaml:L9' }
        ],
        updated_at: '2026-12-25 10:00:18Z'
      }
    ]
  },

  stg_entities: {
    id: 'stg_entities',
    name: 'stg_entities (Vista normalizada opcional)',
    engineHint: 'Alternativa relacional normalizada (1 fila por entidad extraída)',
    caption: 'Cada entidad extraída queda etiquetada con (file_id, version, caso_uso). Cuando llega v2 de un archivo: DELETE FROM stg_entities WHERE file_id = :id; INSERT nuevas filas.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'version', label: 'version', mono: true },
      { key: 'caso_uso', label: 'caso_uso', badge: 'IDX', mono: true },
      { key: 'name', label: 'name', mono: true },
      { key: 'type', label: 'type (Ontología)', tag: 'blue' },
      { key: 'extractor_mode', label: 'extractor_mode', mono: true }
    ],
    rows: [
      { file_id: 'doc-pdf-negocio', version: 1, caso_uso: 'UC-042', name: 'T_CRED_SALDOS', type: 'FUENTE', extractor_mode: 'ONTOLOGIA_LLM' },
      { file_id: 'doc-pdf-negocio', version: 1, caso_uso: 'UC-042', name: 'RN-01', type: 'REGLA', extractor_mode: 'ONTOLOGIA_LLM' },
      { file_id: 'doc-transcript', version: 1, caso_uso: 'UC-042', name: 'COD_SUC', type: 'REGLA', extractor_mode: 'ONTOLOGIA_LLM' },
      { file_id: 'doc-excel-fuentes', version: 2, caso_uso: 'UC-042', name: 'T_CRED_SALDOS', type: 'FUENTE', extractor_mode: 'DETERMINISTA_EXCEL' },
      { file_id: 'doc-excel-fuentes', version: 2, caso_uso: 'UC-042', name: 'ajustes_finmes.csv', type: 'FUENTE', extractor_mode: 'DETERMINISTA_EXCEL' },
      { file_id: 'doc-dsx-legacy', version: 1, caso_uso: 'UC-042', name: 'EXT_CARTERA_MENSUAL', type: 'PROCESO', extractor_mode: 'AST_DSX' },
      { file_id: 'doc-dsx-legacy', version: 1, caso_uso: 'UC-042', name: 'COD_SUC', type: 'REGLA', extractor_mode: 'AST_DSX' },
      { file_id: 'repo-01-infra', version: 1, caso_uso: 'UC-042', name: 'module.uc042_data_zone', type: 'PROCESO', extractor_mode: 'AST_CODIGO' },
      { file_id: 'repo-01-infra', version: 1, caso_uso: 'UC-042', name: 'dev_raw_cartera_uc042', type: 'FUENTE', extractor_mode: 'AST_CODIGO' },
      { file_id: 'repo-03-transform', version: 1, caso_uso: 'UC-042', name: 'trf_uc042_mora_ponderada', type: 'PROCESO', extractor_mode: 'AST_CODIGO' }
    ]
  },

  stg_relations: {
    id: 'stg_relations',
    name: 'stg_relations (Vista SQL normalizada)',
    engineHint: 'Relaciones por archivo antes del cruce global en Paso 5B',
    caption: 'Guarda los tripletes (from_node, rel_type, to_node) ya deduplicados dentro de cada archivo.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'caso_uso', label: 'caso_uso', badge: 'IDX', mono: true },
      { key: 'from_node', label: 'from_node', mono: true },
      { key: 'rel_type', label: 'rel_type', tag: 'blue' },
      { key: 'to_node', label: 'to_node', mono: true }
    ],
    rows: [
      { file_id: 'doc-pdf-negocio', caso_uso: 'UC-042', from_node: 'UC-042', rel_type: 'CONSUME', to_node: 'T_CRED_SALDOS' },
      { file_id: 'doc-transcript', caso_uso: 'UC-042', from_node: 'UC-042', rel_type: 'BLOQUEADO_POR', to_node: 'ajustes_finmes.csv' },
      { file_id: 'doc-excel-fuentes', caso_uso: 'UC-042', from_node: 'UC-042', rel_type: 'CONSUME', to_node: 'ajustes_finmes.csv' },
      { file_id: 'doc-dsx-legacy', caso_uso: 'UC-042', from_node: 'EXT_CARTERA_MENSUAL', rel_type: 'FILTRA', to_node: 'COD_SUC' },
      { file_id: 'repo-01-infra', caso_uso: 'UC-042', from_node: 'module.uc042_data_zone', rel_type: 'EXPORTA', to_node: 'dev_raw_cartera_uc042' },
      { file_id: 'repo-03-transform', caso_uso: 'UC-042', from_node: 'trf_uc042_mora_ponderada', rel_type: 'CONSUME', to_node: 'dev_raw_cartera_uc042' }
    ]
  },

  stg_claims: {
    id: 'stg_claims',
    name: 'stg_claims (Vista SQL normalizada)',
    engineHint: 'Afirmaciones verificables deduplicadas por archivo (insumo de contradicciones en 5B)',
    caption: 'Nótese que doc-transcript y doc-dsx-legacy conservan ambos su claim sobre COD_SUC (distinto file_id = corroboración independiente), pero 0 duplicados internos por archivo.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'FK', mono: true },
      { key: 'kind', label: 'kind', tag: 'blue' },
      { key: 'subject', label: 'subject', mono: true },
      { key: 'statement', label: 'statement' },
      { key: 'evidence_quote', label: 'evidence_quote' },
      { key: 'location', label: 'location', mono: true }
    ],
    rows: [
      { file_id: 'doc-pdf-negocio', kind: 'REGLA', subject: 'RN-01', statement: 'Excluir cuentas castigadas del saldo consolidado', evidence_quote: 'Toda obligación marcada como castigada debe excluirse...', location: 'p.2' },
      { file_id: 'doc-transcript', kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (999)', evidence_quote: 'las sucursales piloto 999 nunca deben salir', location: 'min 18:05 (win1)' },
      { file_id: 'doc-excel-fuentes', kind: 'RIESGO', subject: 'ajustes_finmes.csv', statement: 'Llega manual por correo el día 2 de cada mes', evidence_quote: 'correo_manual | manual_finanzas', location: 'Hoja Fuentes_UC042 fila 5' },
      { file_id: 'doc-dsx-legacy', kind: 'REGLA', subject: 'COD_SUC', statement: 'Excluir sucursales piloto (COD_SUC <> 999)', evidence_quote: 'LinkSaldos.COD_SUC <> 999', location: 'Stage XFM_Reglas_Mora' },
      { file_id: 'repo-01-infra', kind: 'DEPENDENCIA', subject: 'dev_raw_cartera_uc042', statement: 'Provisiona bucket raw consumido por repo-02 via ${infra.*}', evidence_quote: 'raw_bucket_key = "dev_raw_cartera_uc042"', location: 'uc042_cartera.tf:L4' },
      { file_id: 'repo-03-transform', kind: 'REGLA', subject: 'RN-01', statement: 'Excluye cuentas con estado C; no implementa filtro COD_SUC', evidence_quote: 'exclude_status: ["C"]', location: 'trf_mora_ponderada.yaml:L9' }
    ]
  },

  // --- PASO 5B / CONSUMO: ALMACÉN 5 GRAFO DE RELACIONES ---
  graph_nodes: {
    id: 'graph_nodes',
    name: 'graph_nodes (Nodos Unificados)',
    engineHint: 'Almacén 5 · BD de Grafo (resultado ya cruzado por Paso 5B)',
    caption: 'A diferencia de graph_facts_staging (1 fila por archivo), aquí las entidades repetidas entre archivos (ej. T_CRED_SALDOS) ya están fusionadas en 1 solo nodo conectado a todas sus fuentes.',
    columns: [
      { key: 'node_id', label: 'node_id', badge: 'PK', mono: true },
      { key: 'type', label: 'type', tag: 'blue' },
      { key: 'caso_uso', label: 'caso_uso', mono: true },
      { key: 'sources_count', label: '# fuentes', mono: true },
      { key: 'linked_files', label: 'evidencia (file_ids[])', mono: true }
    ],
    rows: [
      { node_id: 'T_CRED_SALDOS', type: 'FUENTE', caso_uso: 'UC-042', sources_count: 4, linked_files: '["doc-pdf-negocio", "doc-excel-fuentes", "doc-dsx-legacy", "repo-02-ingest"]' },
      { node_id: 'dev_raw_cartera_uc042', type: 'FUENTE', caso_uso: 'UC-042', sources_count: 3, linked_files: '["repo-01-infra", "repo-02-ingest", "repo-03-transform"]' },
      { node_id: 'COD_SUC', type: 'REGLA', caso_uso: 'UC-042', sources_count: 2, linked_files: '["doc-transcript", "doc-dsx-legacy"]' },
      { node_id: 'RN-01', type: 'REGLA', caso_uso: 'UC-042', sources_count: 2, linked_files: '["doc-pdf-negocio", "repo-03-transform"]' },
      { node_id: 'ajustes_finmes.csv', type: 'FUENTE', caso_uso: 'UC-042', sources_count: 2, linked_files: '["doc-excel-fuentes", "doc-transcript"]' },
      { node_id: 'module.uc042_data_zone', type: 'PROCESO', caso_uso: 'UC-042', sources_count: 1, linked_files: '["repo-01-infra"]' }
    ]
  },

  graph_edges: {
    id: 'graph_edges',
    name: 'graph_edges (Aristas Multi-Salto)',
    engineHint: 'Almacén 5 · Relaciones consolidadas (incluye bindings ${infra.*} y CI/CD)',
    caption: 'Conecta negocio, legacy y los 4 repositorios DEV para responder preguntas de impacto y trazabilidad en 2–4 saltos.',
    columns: [
      { key: 'from_node', label: 'from_node', badge: 'FK', mono: true },
      { key: 'rel_type', label: 'rel_type', tag: 'blue' },
      { key: 'to_node', label: 'to_node', badge: 'FK', mono: true },
      { key: 'match_origin', label: 'origen del vínculo' },
      { key: 'evidence_file', label: 'evidence_file', mono: true }
    ],
    rows: [
      { from_node: 'UC-042', rel_type: 'CONSUME', to_node: 'T_CRED_SALDOS', match_origin: 'Ancla exacta (4 archivos)', evidence_file: 'doc-pdf-negocio + repo-02-ingest' },
      { from_node: 'module.uc042_data_zone', rel_type: 'EXPORTA', to_node: 'dev_raw_cartera_uc042', match_origin: 'AST Terraform', evidence_file: 'repo-01-infra' },
      { from_node: 'ing_saldos_core.yaml', rel_type: 'CONSUME', to_node: 'dev_raw_cartera_uc042', match_origin: 'Resolución ${infra.*}', evidence_file: 'repo-02-ingest' },
      { from_node: 'trf_uc042_mora_ponderada', rel_type: 'CONSUME', to_node: 'dev_raw_cartera_uc042', match_origin: 'Resolución ${infra.*}', evidence_file: 'repo-03-transform' },
      { from_node: 'register-ingestion.yml', rel_type: 'DESPLIEGA', to_node: 'ing_saldos_core.yaml', match_origin: 'Glob CI/CD paths', evidence_file: 'repo-04-cicd' },
      { from_node: 'EXT_CARTERA_MENSUAL', rel_type: 'FILTRA', to_node: 'COD_SUC', match_origin: 'AST .dsx', evidence_file: 'doc-dsx-legacy' }
    ]
  },

  graph_contradictions: {
    id: 'graph_contradictions',
    name: 'graph_contradictions (Choques Abiertos)',
    engineHint: 'Almacén 5 · Política de Peso Igual (nunca silenciar fuentes)',
    caption: 'Cada choque entre negocio, legacy y código DEV se almacena citando explícitamente ambos lados para exponerlo en Consumo.',
    columns: [
      { key: 'contradiction_id', label: 'id', badge: 'PK', mono: true },
      { key: 'subject', label: 'subject', mono: true },
      { key: 'source_a', label: 'source_a' },
      { key: 'source_b', label: 'source_b' },
      { key: 'reason', label: 'reason' },
      { key: 'status', label: 'status', status: true }
    ],
    rows: [
      { contradiction_id: 'CONF-01', subject: 'COD_SUC', source_a: 'doc-dsx-legacy (XFM_Reglas_Mora) + doc-transcript (min 18:05): excluir COD_SUC = 999', source_b: 'repo-03-transform (trf_mora_ponderada.yaml): 0 menciones del filtro en DEV', reason: 'Regla obligatoria en legacy y acuerdo de reunión ausente en DEV', status: 'OPEN' },
      { contradiction_id: 'CONF-02', subject: 'ajustes_finmes.csv', source_a: 'doc-excel-fuentes (fila 5) + doc-transcript (min 22:10): llega manual por correo día 2', source_b: 'repo-02-ingest: sin pipeline ni conector registrado en DEV', reason: 'Fuente activa sin ingesta automatizada en DEV', status: 'OPEN' },
      { contradiction_id: 'CONF-03', subject: 'T_OFICINAS_MAESTRO', source_a: 'doc-pdf-negocio (p.1): declarada en alcance base', source_b: 'doc-transcript (min 14:20): pospuesta para Sprint 2', reason: 'Diferencia de alcance entre documento base y acuerdo posterior', status: 'OPEN' }
    ]
  },

  // --- VISTAS FILTRADAS DE POLLERS / SOURCES Y AUDITORÍA DE PURGA ---
  poll_step2_sql: {
    id: 'poll_step2_sql',
    name: 'Resultado Query Poller · Paso 2',
    engineHint: "SELECT * FROM catalog_files WHERE tipo IN ('EXCEL','CSV') AND status='PENDING' AND NOT EXISTS (flow_runs step_2_sql=OK)",
    caption: 'Filas exactas que este Source toma en la corrida actual (PDFs, .dsx y Código quedan excluidos automáticamente).',
    columns: [
      { key: '_id', label: '_id (file_id)', badge: 'PK', mono: true },
      { key: 'caso_uso', label: 'caso_uso', mono: true },
      { key: 'tipo', label: 'tipo', tag: 'blue' },
      { key: 'version', label: 'version', mono: true },
      { key: 'staging_uri', label: 'staging_uri', mono: true },
      { key: 'status', label: 'status', status: true }
    ],
    rows: [
      { _id: 'doc-excel-fuentes', caso_uso: 'UC-042', tipo: 'EXCEL', version: 2, staging_uri: 'staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx', status: 'PENDING' }
    ]
  },

  poll_step3_parent: {
    id: 'poll_step3_parent',
    name: 'Resultado Query Poller · Paso 3',
    engineHint: "SELECT * FROM catalog_files WHERE status='PENDING' AND NOT EXISTS (flow_runs step_3_parent=OK)",
    caption: 'Toma todos los formatos pendientes (PDF, Excel, TXT, .dsx y Código) para hacer 1 sola lectura y particionado.',
    columns: [
      { key: '_id', label: '_id (file_id)', badge: 'PK', mono: true },
      { key: 'origen', label: 'origen' },
      { key: 'tipo', label: 'tipo', tag: 'blue' },
      { key: 'version', label: 'version', mono: true },
      { key: 'staging_uri', label: 'staging_uri / file_uri', mono: true },
      { key: 'status', label: 'status', status: true }
    ],
    rows: [
      { _id: 'doc-excel-fuentes', origen: 'SharePoint', tipo: 'EXCEL', version: 2, staging_uri: 'staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx', status: 'PENDING' }
    ]
  },

  poll_pending_join_ack: {
    id: 'poll_pending_join_ack',
    name: 'Cola PENDING + Checkpoints (Carril A · Paso 6)',
    engineHint: "catalog_files (status='PENDING') LEFT JOIN flow_runs ON (file_id, version)",
    caption: 'Muestra los archivos pendientes junto con staging_uri y el estado de sus pasos en flow_runs antes de decidir INDEXED vs FAILED.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'PK', mono: true },
      { key: 'tipo', label: 'tipo', tag: 'blue' },
      { key: 'version', label: 'version', mono: true },
      { key: 'staging_uri', label: 'staging_uri', mono: true },
      { key: 'flow_runs_ok', label: 'flow_runs_ok[]', mono: true },
      { key: 'flow_runs_failed', label: 'flow_runs_failed[]', mono: true },
      { key: 'ready', label: '¿Listo para INDEXED?', status: true }
    ],
    rows: [
      { file_id: 'doc-excel-fuentes', tipo: 'EXCEL', version: 2, staging_uri: 'staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx', flow_runs_ok: '["step_2_sql", "step_3_parent", "step_4_dual", "step_5_graph"]', flow_runs_failed: '[]', ready: 'OK' }
    ]
  },

  poll_deleted_queue: {
    id: 'poll_deleted_queue',
    name: 'Cola DELETED + Tablas SQL (Carril B · Paso 6)',
    engineHint: "SELECT _id, caso_uso, tipo FROM catalog_files WHERE status='DELETED' (+ flow_runs.tables_created)",
    caption: 'Archivos detectados como borrados por el Anti-Join del Paso 1, listos para purgar en todos los almacenes.',
    columns: [
      { key: 'file_id', label: 'file_id', badge: 'PK', mono: true },
      { key: 'caso_uso', label: 'caso_uso', mono: true },
      { key: 'tipo', label: 'tipo', tag: 'blue' },
      { key: 'status', label: 'status', status: true },
      { key: 'sql_tables_to_clean', label: 'sql_tables_to_clean[]', mono: true }
    ],
    rows: [
      { file_id: 'doc-borrador-v0', caso_uso: 'UC-042', tipo: 'PDF', status: 'DELETED', sql_tables_to_clean: '[]' }
    ]
  },

  purge_verification_report: {
    id: 'purge_verification_report',
    name: 'Auditoría de Purga (file_id = doc-borrador-v0)',
    engineHint: 'Verificación 0 huérfanos en todos los almacenes + recálculo de subgrafo UC-042',
    caption: 'Antes vs. Después por cada almacén tras ejecutar DELETE WHERE file_id = "doc-borrador-v0".',
    columns: [
      { key: 'store', label: 'Almacén / Tabla', mono: true },
      { key: 'before_rows', label: 'Filas antes', mono: true },
      { key: 'after_rows', label: 'Filas después', mono: true },
      { key: 'action', label: 'Acción ejecutada' },
      { key: 'status', label: 'Verificado', status: true }
    ],
    rows: [
      { store: 'BD Tabular SQL', before_rows: 0, after_rows: 0, action: 'N/A (archivo PDF, sql_tables_to_clean = [])', status: 'OK' },
      { store: 'parent_store', before_rows: 2, after_rows: 0, action: "DELETE FROM parent_store WHERE file_id='doc-borrador-v0'", status: 'OK' },
      { store: 'chunks_index', before_rows: 4, after_rows: 0, action: "DELETE FROM chunks_index WHERE file_id='doc-borrador-v0'", status: 'OK' },
      { store: 'graph_facts_staging', before_rows: 1, after_rows: 0, action: "DELETE FROM graph_facts_staging WHERE file_id='doc-borrador-v0'", status: 'OK' },
      { store: 'graph_store (UC-042)', before_rows: 1, after_rows: 0, action: 'Subgrafo UC-042 recalculado sin nodos ni contradicciones fantasma', status: 'OK' }
    ]
  }
};

// Mapeo de cada nodo BD / Almacén / Source DB a sus tablas previsualizables
export const NODE_TABLE_PREVIEWS = {
  // Paso 1 & Subflujos de Ingesta & Paso 6 & Consumo (Catálogo)
  'f1-db-meta': { title: 'BD Catálogo Metadatos (catalog_files)', defaultTable: 'catalog_files', tables: ['catalog_files', 'flow_runs'] },
  'f6-close-db': { title: 'BD Catálogo Metadatos — Cierre Final', defaultTable: 'catalog_files', tables: ['catalog_files', 'flow_runs'] },
  'c-db-metadata': { title: 'Almacén 1 · BD Catálogo Metadatos', defaultTable: 'catalog_files', tables: ['catalog_files', 'flow_runs'] },
  'c-out-gate': { title: 'BD Catálogo Metadatos (commit síncrono Gatekeeper)', defaultTable: 'catalog_files', tables: ['catalog_files'] },
  'cc-out-gate': { title: 'BD Catálogo Metadatos (commit síncrono Código)', defaultTable: 'catalog_files', tables: ['catalog_files'] },

  // Paso 2 (Tabular)
  'f2-read-meta': { title: 'Vista Filtrada que lee el Poller del Paso 2', defaultTable: 'poll_step2_sql', tables: ['poll_step2_sql', 'catalog_files'] },
  'f2-db-sql': { title: 'Almacén 2 · Base de Tablas (SQL)', defaultTable: 'tbl_fuentes_proactivo_juan', tables: ['tbl_fuentes_proactivo_juan', 'tbl_fuentes_juan_notas'] },
  'c-db-tabular': { title: 'Almacén 2 · BD Tabular (SQL)', defaultTable: 'tbl_fuentes_proactivo_juan', tables: ['tbl_fuentes_proactivo_juan', 'tbl_fuentes_juan_notas'] },
  'f2-flag': { title: 'Tabla 2 · flow_runs (Paso 2: step_2_sql)', defaultTable: 'flow_runs', highlightStep: 'step_2_sql', tables: ['flow_runs'] },

  // Paso 3 (Unidades Padre y Código)
  'f5-read-meta': { title: 'Vista Filtrada que lee el Poller del Paso 3', defaultTable: 'poll_step3_parent', tables: ['poll_step3_parent', 'catalog_files'] },
  'f5-db-parent': { title: 'Almacén 3 · Documentos Padre y Código', defaultTable: 'parent_store', tables: ['parent_store', 'code_store'] },
  'c-db-mirror': { title: 'Almacén 3 · Documentos Padre y Código', defaultTable: 'parent_store', tables: ['parent_store', 'code_store'] },
  'f5-flag': { title: 'Tabla 2 · flow_runs (Paso 3: step_3_parent)', defaultTable: 'flow_runs', highlightStep: 'step_3_parent', tables: ['flow_runs'] },

  // Paso 4 (Índice Dual) & Subdiagrama sub-chunker
  'f3-read-meta': { title: 'Unidades Padre que lee el Paso 4 (desde Paso 3)', defaultTable: 'parent_store', tables: ['parent_store'] },
  'f3-db-dual': { title: 'Almacén 4 · Índice Dual (chunks_index + 3 índices)', defaultTable: 'chunks_index', tables: ['chunks_index', 'idx_btree', 'idx_bm25', 'idx_hnsw'] },
  'c-db-dual': { title: 'Almacén 4 · Índice Dual (BM25 + Vectores)', defaultTable: 'chunks_index', tables: ['chunks_index', 'idx_btree', 'idx_bm25', 'idx_hnsw'] },
  'f3-flag': { title: 'Tabla 2 · flow_runs (Paso 4: step_4_dual)', defaultTable: 'flow_runs', highlightStep: 'step_4_dual', tables: ['flow_runs'] },
  'ck-idx-btree': { title: '4a · Índice B-Tree (Llaves y Filtros)', defaultTable: 'idx_btree', tables: ['idx_btree', 'chunks_index'] },
  'ck-idx-bm25': { title: '4b · Tabla Invertida BM25 (Léxico)', defaultTable: 'idx_bm25', tables: ['idx_bm25', 'chunks_index'] },
  'ck-idx-hnsw': { title: '4c · Grafo Vectorial HNSW (Semántico)', defaultTable: 'idx_hnsw', tables: ['idx_hnsw', 'chunks_index'] },

  // Paso 5A (Staging Intermedio) y Paso 5B (Cruce y Grafo)
  'f4-read-meta': { title: 'Entradas del Paso 5A (desde Almacén 3 · Paso 3)', defaultTable: 'parent_store', tables: ['parent_store', 'code_store'] },
  'f4-stage-write': { title: 'Tabla Intermedia: graph_facts_staging (escrita por Paso 5A)', defaultTable: 'graph_facts_staging_doc', tables: ['graph_facts_staging_doc', 'stg_entities', 'stg_relations', 'stg_claims'] },
  'f4b-read-stage': { title: 'Tabla Intermedia: graph_facts_staging (leída por Paso 5B)', defaultTable: 'graph_facts_staging_doc', tables: ['graph_facts_staging_doc', 'stg_entities', 'stg_relations', 'stg_claims'] },
  'f4-db-graph': { title: 'Almacén 5 · Grafo de Relaciones (UC-042)', defaultTable: 'graph_nodes', tables: ['graph_nodes', 'graph_edges', 'graph_contradictions'] },
  'c-db-graph': { title: 'Almacén 5 · Grafo de Relaciones (UC-042)', defaultTable: 'graph_nodes', tables: ['graph_nodes', 'graph_edges', 'graph_contradictions'] },
  'f4-flag': { title: 'Tabla 2 · flow_runs (Paso 5B: step_5_graph)', defaultTable: 'flow_runs', highlightStep: 'step_5_graph', tables: ['flow_runs'] },

  // Paso 6 (Cierre y Purga)
  'f6-poll-pending': { title: 'Cola PENDING leída por Carril A (Paso 6)', defaultTable: 'poll_pending_join_ack', tables: ['poll_pending_join_ack', 'flow_runs'] },
  'f6-poll-deleted': { title: 'Cola DELETED leída por Carril B (Paso 6)', defaultTable: 'poll_deleted_queue', tables: ['poll_deleted_queue', 'catalog_files'] },
  'f6-stores-del': { title: 'Auditoría de Almacenes Limpios tras Purga', defaultTable: 'purge_verification_report', tables: ['purge_verification_report'] }
};

export function getTablePreviewConfig(nodeId) {
  const cfg = NODE_TABLE_PREVIEWS[nodeId];
  if (!cfg) return null;
  return {
    ...cfg,
    resolvedTables: cfg.tables.map((tid) => TABLES[tid]).filter(Boolean)
  };
}

export function getTableDefinition(tableId) {
  return TABLES[tableId] || null;
}
