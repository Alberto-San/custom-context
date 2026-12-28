// Anatomía del Índice Dual (con parent_id) + Ejemplos Autocontenidos de Context Retrieval y Parent Document Retrieval
// + Cálculo Runtime BM25(TF×IDF) + HNSW + Subflujos Chunker y Matcher + Propiedades estilo DataStage

export const DUAL_INDEX_ANATOMY = {
  tableName: 'chunks_index',
  columns: [
    { name: 'chunk_id', type: 'VARCHAR (PK)', role: 'ID del fragmento pequeño optimizado para encontrar la coincidencia exacta' },
    { name: 'parent_id', type: 'VARCHAR (FK → A5)', role: 'Apunta a la unidad padre completa en Almacén 5 (Sección/Página en PDF vs Módulo/Archivo en Código)' },
    { name: 'parent_unit', type: 'VARCHAR', role: 'SECCION_PDF | HOJA_EXCEL | STAGE_DSX | ARCHIVO_MODULO_CODE' },
    { name: 'file_id', type: 'VARCHAR (FK → A1)', role: 'Referencia al archivo en catalog_files (BD Catálogo Metadatos)' },
    { name: 'caso_uso', type: 'VARCHAR', role: 'Filtro lógico de partición ingresado en sources_registry (ej. UC-042)' },
    { name: 'version', type: 'INT', role: 'Versión del archivo para reemplazo idempotente' },
    { name: 'text', type: 'TEXT', role: 'Cabecera Context Retrieval (Sobre + LLM 1-2L) + cuerpo íntegro del chunk' },
    { name: 'embedding', type: 'VECTOR(1024)', role: 'Vector numérico de 1024 floats calculado sobre text' }
  ],
  indexes: [
    { name: 'idx_chunks_meta (B-Tree)', column: '(caso_uso, file_id)', purpose: 'Filtrar por UC-042 y ejecutar DELETE WHERE file_id = X en reemplazos/purgas.' },
    { name: 'idx_chunks_bm25 (Invertido)', column: 'text', purpose: 'Guarda (término → chunk_id, tf, doc_len). En Consumo se combina con IDF global para BM25.' },
    { name: 'idx_chunks_hnsw (Vectorial HNSW)', column: 'embedding', purpose: 'Búsqueda por similitud coseno entre preguntas de negocio y contenido técnico.' }
  ],
  examples: {
    pdf: {
      label: 'Caso 1 · Lenguaje Natural (01_Negocio_UC042.pdf)',
      parentUnitExplain: 'En lenguaje natural (PDF/Reportes), el "padre" es la Sección o Página completa (ej. Sección 2, pág. 2), que conserva el título, las excepciones y notas al pie que rodean al párrafo.',
      chunkWithoutContext: 'Toda obligación marcada como "castigada" debe excluirse del saldo consolidado activo.',
      whyWithoutContextFails: 'Sin cabecera contextual, el fragmento no menciona UC-042, ni que es la regla RN-01, ni de qué documento proviene.',
      contextHeaderOrigin: 'Sobre ({caso_uso: UC-042, tipo: PDF, archivo: 01_Negocio.pdf}) + LLM local (1 línea ubicando la sección: "Regla RN-01 de exclusión de cartera castigada en Sección 2").',
      parentRetrievedRuntime: {
        parent_id: 'par_pdf_sec2',
        parent_unit: 'SECCION_PDF (Página 2 completa · Almacén 5)',
        whyNotChunkAlone: 'El chunk pequeño encontró rápido "cartera castigada", pero la nota de excepción y la relación con RN-02 (mora ponderada) viven 4 líneas abajo en la misma sección. Por eso en runtime se entrega el PADRE completo.',
        fullParentText: '## Sección 2: Reglas de Negocio UC-042 (p. 2)\n- RN-01 (Exclusión Cartera Castigada): Toda obligación marcada como "castigada" debe excluirse del saldo consolidado activo.\n- RN-02 (Mora Ponderada): (SALDO_CAP * DIAS_MORA * FACTOR_REG) / TOTAL_SALDO_SEG.\n- Nota al pie (alcance): Las 3 fuentes base deben cuadrar contra cierre contable día 2.'
      },
      record: {
        chunk_id: 'chk_pdf_rn01',
        parent_id: 'par_pdf_sec2',
        parent_unit: 'SECCION_PDF',
        file_id: 'doc-pdf-negocio',
        caso_uso: 'UC-042',
        version: 1,
        text: '[Contexto UC-042 | PDF 01_Negocio.pdf | Sec. 2: Regla RN-01 de exclusión de cartera castigada] Toda obligación marcada como "castigada" debe excluirse del saldo consolidado activo.',
        embedding: [0.0412, -0.1189, 0.2734, 0.0081, '...', -0.0942]
      },
      bm25Postings: [
        { term: 'rn-01', postings: '(chk_pdf_rn01, tf=1, len=29), (chk_repo03_01, tf=1, len=36)' },
        { term: 'castigada', postings: '(chk_pdf_rn01, tf=2, len=29), (chk_dsx_02, tf=1, len=41)' },
        { term: 'uc-042', postings: '(chk_pdf_rn01, tf=1, len=29), (chk_repo01_01, tf=1, len=34), ...' }
      ],
      vectorNeighbors: [
        { id: 'chk_dsx_02', file: '05_Job_Legacy.dsx (EST_CTA <> C)', sim: '0.91' },
        { id: 'chk_repo03_01', file: 'repo-03/trf_mora_ponderada.yaml (exclude_status:["C"])', sim: '0.87' },
        { id: 'chk_maria_01', file: '06_Analisis_Maria.xlsx (mapeo RN-01)', sim: '0.85' }
      ]
    },
    terraform: {
      label: 'Caso 2 · Código (repo-01/envs/dev/uc042_cartera.tf)',
      parentUnitExplain: 'En código fuente, el "padre" NO es una página: es el Módulo, Función o Archivo completo (con sus variables, outputs, imports y secretos autorizados) que da sentido ejecutable al bloque.',
      chunkWithoutContext: 'raw_bucket_key = "dev_raw_cartera_uc042"\ncurated_schema = "curated_cartera_dev"\nauthorized_secret_refs = ["svc_cartera_ro", "sftp_reg_read"]',
      whyWithoutContextFails: 'Sin cabecera contextual, el fragmento HCL puro no dice que pertenece a infraestructura cloud DEV ni qué tablas o pipelines lo consumen; una pregunta de negocio no lo encontraría.',
      contextHeaderOrigin: 'Sobre ({caso_uso: UC-042, tipo: TERRAFORM, repo: repo-01}) + LLM local (1-2 líneas traduciendo propósito técnico a negocio: "Provisiona bucket raw y esquema curated en DEV para la ingesta de cartera").',
      parentRetrievedRuntime: {
        parent_id: 'par_repo01_uc042_tf',
        parent_unit: 'ARCHIVO_MODULO_TF (Archivo completo · Almacén 5)',
        whyNotChunkAlone: 'El chunk encontró "dev_raw_cartera_uc042", pero para responder cómo se conecta con repo-02 y qué permisos tiene, el modelo necesita ver todo el archivo .tf (variables, provider, module y outputs). Por eso en runtime se entrega el archivo PADRE completo.',
        fullParentText: 'terraform { required_version = ">= 1.6" }\nmodule "uc042_data_zone" {\n  source = "../modules/data-zone"\n  raw_bucket_key = "dev_raw_cartera_uc042"\n  curated_schema = "curated_cartera_dev"\n  authorized_secret_refs = ["svc_cartera_ro", "sftp_reg_read"]\n}\noutput "infra_raw_ref" { value = module.uc042_data_zone.raw_bucket_key }'
      },
      record: {
        chunk_id: 'chk_repo01_01',
        parent_id: 'par_repo01_uc042_tf',
        parent_unit: 'ARCHIVO_MODULO_TF',
        file_id: 'repo-01-infra',
        caso_uso: 'UC-042',
        version: 1,
        text: '[Contexto UC-042 | Código repo-01/uc042_cartera.tf | Provisiona bucket raw y esquema curated en DEV para ingesta de cartera] module "uc042_data_zone" { raw_bucket_key = "dev_raw_cartera_uc042" curated_schema = "curated_cartera_dev" authorized_secret_refs = ["svc_cartera_ro", "sftp_reg_read"] }',
        embedding: [0.0681, -0.0914, 0.1945, -0.0422, '...', 0.1130]
      },
      bm25Postings: [
        { term: 'dev_raw_cartera_uc042', postings: '(chk_repo01_01, tf=1, len=34), (chk_repo02_01, tf=2, len=42)' },
        { term: 'svc_cartera_ro', postings: '(chk_repo01_01, tf=1, len=34), (chk_xls_01, tf=2, len=38)' },
        { term: 'curated_cartera_dev', postings: '(chk_repo01_01, tf=1, len=34), (chk_repo03_01, tf=1, len=36)' }
      ],
      vectorNeighbors: [
        { id: 'chk_tobe_01', file: '07_Arquitectura_ToBe_DEV.pdf (zona raw/curated)', sim: '0.89' },
        { id: 'chk_repo02_01', file: 'repo-02/ing_saldos_core.yaml (${infra.dev_raw...})', sim: '0.84' },
        { id: 'chk_repo03_01', file: 'repo-03/trf_mora_ponderada.yaml', sim: '0.78' }
      ]
    }
  }
};

// Subflujo Interno 3: CHUNKER DIFERENCIADO + CONTEXT RETRIEVAL HÍBRIDO + 3 ÍNDICES EXPLÍCITOS (B-Tree, BM25, HNSW)
export const SUBDIAGRAM_CHUNKER = {
  id: 'sub-chunker',
  title: 'Subflujo · Frontera Padre → Context Retrieval → [B-Tree · BM25 · HNSW] dentro de chunks_index',
  worldW: 1560,
  worldH: 550,
  lanes: [
    { x: 12, w: 310, label: '1. CORTADOR DIFERENCIADO', sub: 'PDF (3 Niveles) vs Código (AST)', bg: 'rgba(109, 40, 217, 0.035)' },
    { x: 350, w: 300, label: '2. ⚡ CONTEXT RETRIEVAL', sub: 'Sobre + Resumen LLM (1-2 líneas)', bg: 'rgba(190, 18, 60, 0.035)' },
    { x: 678, w: 360, label: '3. CÁLCULO DUAL (PARALELO)', sub: 'Tokens BM25 + Vectores float[1024]', bg: 'rgba(29, 78, 216, 0.035)' },
    { x: 1066, w: 482, label: '4. ALMACÉN 3 · chunks_index (3 ÍNDICES)', sub: 'B-Tree (llaves) · BM25 (léxico) · HNSW (vectores)', bg: 'rgba(4, 120, 87, 0.05)' }
  ],
  nodes: [
    { id: 'ck-split-doc', col: 1, x: 167, y: 175, w: 274, h: 92, kind: 'processor', badge: '1a · Prosa (3 Niveles)', title: 'Cortador Prosa (PDF/TXT/XLS)', subtitle: 'Sección → Pág → Ventana → chunks[]', plainRole: 'Recibe parents[] (armados con regla de 3 niveles: Sección → Página → Ventana solapada para textos sin títulos), corta hijos ≤512t y conserva el parent_id exacto que vive en Almacén 5.' },
    { id: 'ck-split-code', col: 1, x: 167, y: 375, w: 274, h: 92, kind: 'processor_ast', badge: '1b · Código Fuente (AST)', title: 'Cortador AST (TF/YAML/PY/SQL)', subtitle: 'Función/Módulo + ordinal → chunks[]', plainRole: 'Usa fronteras sintácticas (nunca corta a mitad de una función o recurso) y emite chunks[] conservando file_id, version y el parent_id con índice ordinal.' },
    { id: 'ck-enrich', col: 2, x: 500, y: 275, w: 264, h: 124, kind: 'runtime', badge: '2 · ⚡ Context Retrieval Híbrido', title: 'Generador Cabecera Contextual', subtitle: 'Sobre + LLM local (1-2 líneas)', plainRole: 'Combina metadatos del sobre + un resumen de 1–2 líneas del LLM local y envía 3 flujos en paralelo: (1) llaves/metadatos al Índice B-Tree, (2) texto enriquecido al Tokenizador BM25, y (3) texto enriquecido al Generador de Vectores.' },
    { id: 'ck-bm25', col: 3, x: 858, y: 275, w: 324, h: 92, kind: 'processor_fork', badge: '3a · Ruta Léxica (BM25)', title: 'Tokenizador Léxico (tf, doc_len)', subtitle: 'Texto → postings[{term, tf}] + doc_len', plainRole: 'Normaliza el texto preservando códigos técnicos exactos (dev_raw_cartera_uc042, COD_SUC, RN-01) y calcula para cada chunk sus términos, frecuencia (tf) y longitud (doc_len).' },
    { id: 'ck-embed', col: 3, x: 858, y: 440, w: 324, h: 92, kind: 'processor_ast', badge: '3b · Ruta Semántica (Vectores)', title: 'Generador de Vectores (Embeddings)', subtitle: 'Texto con contexto → float[1024]', plainRole: 'Codifica [Cabecera Context Retrieval + Cuerpo del chunk] en un vector numérico float[1024] L2-normalizado para que preguntas de negocio queden cerca del código equivalente.' },

    { id: 'ck-idx-btree', col: 4, x: 1307, y: 115, w: 434, h: 96, kind: 'store', badge: '4a · Índice B-Tree (Llaves y Filtros)', title: 'Índice B-Tree (caso_uso, file_id)', subtitle: 'Filtros exactos + DELETE WHERE file_id', plainRole: 'Árbol balanceado sobre (caso_uso, file_id, version, chunk_id, parent_id). Permite filtrar búsquedas por proyecto en milisegundos y borrar al instante todas las filas viejas de un file_id cuando llega v2 o una purga.' },
    { id: 'ck-idx-bm25', col: 4, x: 1307, y: 275, w: 434, h: 104, kind: 'store', badge: '4b · Índice Invertido BM25 (Léxico)', title: 'Tabla Invertida BM25 (Palabra → Chunks)', subtitle: 'term → [(chunk_id, tf, doc_len), ...]', plainRole: 'Estructura tipo diccionario invertido donde cada palabra/código apunta a la lista de chunks donde aparece junto con su frecuencia (tf) y longitud (doc_len). En Consumo, se combina con IDF global para encontrar códigos exactos.' },
    { id: 'ck-idx-hnsw', col: 4, x: 1307, y: 440, w: 434, h: 104, kind: 'store', badge: '4c · Índice Vectorial HNSW (Semántico)', title: 'Grafo Vectorial HNSW (Vecinos Cercanos)', subtitle: 'float[1024] → grafo de similitud coseno', plainRole: 'Grafo jerárquico (Hierarchical Navigable Small World) que conecta vectores parecidos entre sí. Al consultar, salta entre vecinos cercanos en milisegundos para encontrar textos con el mismo significado aunque usen palabras distintas.' }
  ],
  edges: [
    { id: 'cke-1a', from: 'ck-split-doc', to: 'ck-enrich', kind: 'process', label: 'chunks[] PDF + parent_id', contract: 'NaturalChunkDrafts[]', sample: '{ "file_id": "doc-pdf-negocio", "version": 1, "parent_unit": "SECCION_PDF", "chunks": [{ "chunk_id": "chk_pdf_sec2_1", "parent_id": "par_pdf_sec2", "raw_text": "RN-01: Toda obligación marcada como castigada debe excluirse..." }, { "chunk_id": "chk_pdf_sec2_2", "parent_id": "par_pdf_sec2", "raw_text": "RN-02: La mora ponderada divide saldo por total del segmento..." }] }' },
    { id: 'cke-1b', from: 'ck-split-code', to: 'ck-enrich', kind: 'ast', label: 'chunks[] Código + parent_id', contract: 'CodeChunkDrafts[]', sample: '{ "file_id": "repo-01-infra", "version": 1, "parent_unit": "ARCHIVO_MODULO_TF", "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf", "raw_text": "module \\"uc042_data_zone\\" { raw_bucket_key = \\"dev_raw_cartera_uc042\\" ... }" }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf", "raw_text": "output \\"curated_cartera_dev\\" { value = module.uc042_data_zone.curated_db }" }] }' },
    { id: 'cke-2m', from: 'ck-enrich', to: 'ck-idx-btree', kind: 'metadata', label: 'Llaves (caso_uso, file_id)', contract: 'BTreeKeysBatch[]', sample: '{ "caso_uso": "UC-042", "file_id": "repo-01-infra", "version": 1, "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf" }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf" }] }' },
    { id: 'cke-2a', from: 'ck-enrich', to: 'ck-bm25', kind: 'fork_sql', label: 'chunks[] + contexto → BM25', contract: 'ContextualChunksForBM25[]', sample: '{ "file_id": "repo-01-infra", "version": 1, "context_source": "sobre + llm_1_linea", "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf", "text": "[Contexto UC-042 | repo-01/uc042_cartera.tf | Provisiona bucket raw] module \\"uc042_data_zone\\" ..." }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf", "text": "[Contexto UC-042 | repo-01/uc042_cartera.tf | Exporta zona curated] output \\"curated_cartera_dev\\" ..." }] }' },
    { id: 'cke-2b', from: 'ck-enrich', to: 'ck-embed', kind: 'ast', label: 'chunks[] + contexto → Vec', contract: 'ContextualChunksForHNSW[]', sample: '{ "file_id": "repo-01-infra", "version": 1, "context_source": "sobre + llm_1_linea", "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf", "text": "[Contexto UC-042 | repo-01/uc042_cartera.tf | Provisiona bucket raw] module \\"uc042_data_zone\\" ..." }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf", "text": "[Contexto UC-042 | repo-01/uc042_cartera.tf | Exporta zona curated] output \\"curated_cartera_dev\\" ..." }] }' },
    { id: 'cke-3a', from: 'ck-bm25', to: 'ck-idx-bm25', kind: 'fork_sql', label: 'Postings[] (tf, doc_len)', contract: 'InvertedIndexBatch[]', sample: '{ "file_id": "repo-01-infra", "version": 1, "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf", "doc_len": 34, "postings": [{ "term": "dev_raw_cartera_uc042", "tf": 1 }] }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf", "doc_len": 29, "postings": [{ "term": "curated_cartera_dev", "tf": 1 }] }] }' },
    { id: 'cke-3b', from: 'ck-embed', to: 'ck-idx-hnsw', kind: 'store', label: 'Vectores[] float[1024]', contract: 'VectorEmbeddingBatch[]', sample: '{ "file_id": "repo-01-infra", "version": 1, "vector_dim": 1024, "index_target": "idx_chunks_hnsw", "chunks": [{ "chunk_id": "chk_repo01_fn1_1", "parent_id": "par_repo01_fn1_uc042_tf", "vector_preview": [0.068, -0.091, "..."] }, { "chunk_id": "chk_repo01_fn1_2", "parent_id": "par_repo01_fn1_uc042_tf", "vector_preview": [0.112, 0.044, "..."] }] }' }
  ],
  scenarios: [
    { id: 'ck-sc-tf', label: 'Caso Código: Terraform (.tf)', desc: '1b Cortador AST emite chunks[] → 2 Context Retrieval reparte a los 3 caminos: llaves → 4a B-Tree, texto → 3a Tokenizador → 4b Tabla Invertida BM25, y texto → 3b Embeddings → 4c Grafo Vectorial HNSW.', nodes: ['ck-split-code', 'ck-enrich', 'ck-bm25', 'ck-embed', 'ck-idx-btree', 'ck-idx-bm25', 'ck-idx-hnsw'] },
    { id: 'ck-sc-pdf', label: 'Caso Lenguaje Natural: PDF', desc: '1a Cortador Prosa emite chunks[] → 2 Context Retrieval añade contexto de sección → actualiza en paralelo 4a B-Tree (llaves), 4b BM25 (palabras exactas) y 4c HNSW (significado).', nodes: ['ck-split-doc', 'ck-enrich', 'ck-bm25', 'ck-embed', 'ck-idx-btree', 'ck-idx-bm25', 'ck-idx-hnsw'] }
  ]
};

// Subflujo Interno 4: MOTOR DE CRUCE (Interior exacto de f4-match · recibe f4e-snap y emite f4e-g)
export const SUBDIAGRAM_MATCHER = {
  id: 'sub-matcher',
  title: 'Subflujo · Motor de Cruce (Snapshot knowledge_units[] → Match Anclas/CI-CD → Claims & Conflictos → GraphUpsertPayload)',
  worldW: 1320,
  worldH: 380,
  lanes: [
    { x: 12, w: 398, label: '1. FASES A & B · MATCH DETERMINISTA', sub: 'Anclas exactas + ${infra.*} + CI/CD', bg: 'rgba(29, 78, 216, 0.035)' },
    { x: 454, w: 406, label: '2. FASE C · COMPARADOR DE CLAIMS', sub: 'Peso igual · 0 pares duplicados', bg: 'rgba(180, 83, 9, 0.04)' },
    { x: 904, w: 404, label: '3. ENSAMBLADOR DE SUBGRAFO', sub: 'Propaga updated_file_id + version → f4e-g', bg: 'rgba(4, 120, 87, 0.045)' }
  ],
  nodes: [
    { id: 'mt-det', col: 1, x: 211, y: 196, w: 344, h: 102, kind: 'processor_ast', badge: '1 · Fases A & B (Sin IA)', title: 'Match Exacto + Cadena CI/CD', subtitle: 'entities[] · ${infra.*} · globs YAML', plainRole: 'Recibe UseCaseKnowledgeSnapshot (knowledge_units[] de todos los archivos desde graph_facts_staging): (A) unifica todas las entidades de entities[] (técnicas is_anchor=true y conceptos libres is_anchor=false) por entity.name; (B) enlaza relations[EXPORTA] de Terraform con relations[REF_INFRA] (${infra.*}) y GLOB_TARGET de CI/CD.' },
    { id: 'mt-conf', col: 2, x: 657, y: 196, w: 350, h: 102, kind: 'processor_fork', badge: '2 · Fase C (Peso Igual)', title: 'Comparador de Claims & Conflictos', subtitle: 'Agrupa por subject · cita ambos lados', plainRole: 'Agrupa todos los claims[] ya deduplicados por subject entre PDF, Excel, .dsx y código DEV. Nunca silencia una fuente: ante afirmaciones opuestas u omisiones en DEV emite un registro explícito en contradictions[] citando ambos lados.' },
    { id: 'mt-pack', col: 3, x: 1106, y: 196, w: 348, h: 102, kind: 'processor', badge: '3 · Salida hacia Almacén 5', title: 'Ensamblador GraphUpsertPayload', subtitle: 'Empaca nodes[], edges[], contradictions[]', plainRole: 'Construye el payload completo (nodes[], edges[], contradictions[]) propagando caso_uso, updated_file_id y updated_version hacia la BD de Grafo (Almacén 5) para que tras persistir emita el recibo hacia flow_runs.' }
  ],
  edges: [
    { id: 'mte-1', from: 'mt-det', to: 'mt-conf', kind: 'ingest_code', label: 'Nodos + Aristas + Claims', contract: 'MatchedEntitiesAndClaims', sample: '{ "caso_uso": "UC-042", "updated_file_id": "repo-01-infra", "updated_version": 1, "nodes": [{ "id": "T_CRED_SALDOS", "type": "FUENTE", "sources_count": 3, "linked_file_ids": ["doc-dsx-legacy", "doc-pdf-negocio", "repo-02-ingest"] }, { "id": "dev_raw_cartera_uc042", "type": "FUENTE", "sources_count": 2, "linked_file_ids": ["repo-01-infra", "repo-02-ingest"] }, { "id": "module.uc042_data_zone", "type": "PROCESO", "sources_count": 1, "linked_file_ids": ["repo-01-infra"] }], "edges": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }, { "from": "ing_saldos_core.yaml", "type": "CONSUME", "to": "dev_raw_cartera_uc042" }, { "from": "register-ingestion.yml", "type": "DESPLIEGA", "to": "ing_saldos_core.yaml" }, { "from": "EXT_CARTERA_MENSUAL", "type": "FILTRA", "to": "COD_SUC" }], "claims": [{ "file_id": "doc-dsx-legacy", "extractor_mode": "AST_DSX", "kind": "REGLA", "subject": "COD_SUC", "statement": "Excluir sucursales piloto (COD_SUC <> 999)", "evidence_quote": "LinkSaldos.COD_SUC <> 999", "location": "Stage XFM_Reglas_Mora" }, { "file_id": "repo-03-transform", "extractor_mode": "AST_CODIGO", "kind": "REGLA", "subject": "RN-01", "statement": "Excluye estado C; no implementa filtro COD_SUC", "evidence_quote": "exclude_status: [\\"C\\"]", "location": "trf_mora_ponderada.yaml:L9" }] }' },
    { id: 'mte-2', from: 'mt-conf', to: 'mt-pack', kind: 'store', label: 'Nodos + Conflictos', contract: 'EvaluatedContradictions', sample: '{ "caso_uso": "UC-042", "updated_file_id": "repo-01-infra", "updated_version": 1, "nodes": [{ "id": "T_CRED_SALDOS", "type": "FUENTE", "sources_count": 3, "linked_file_ids": ["doc-dsx-legacy", "doc-pdf-negocio", "repo-02-ingest"] }, { "id": "dev_raw_cartera_uc042", "type": "FUENTE", "sources_count": 2, "linked_file_ids": ["repo-01-infra", "repo-02-ingest"] }, { "id": "module.uc042_data_zone", "type": "PROCESO", "sources_count": 1, "linked_file_ids": ["repo-01-infra"] }], "edges": [{ "from": "module.uc042_data_zone", "type": "EXPORTA", "to": "dev_raw_cartera_uc042" }, { "from": "ing_saldos_core.yaml", "type": "CONSUME", "to": "dev_raw_cartera_uc042" }, { "from": "register-ingestion.yml", "type": "DESPLIEGA", "to": "ing_saldos_core.yaml" }, { "from": "EXT_CARTERA_MENSUAL", "type": "FILTRA", "to": "COD_SUC" }], "contradictions": [{ "subject": "COD_SUC", "source_a": "doc-dsx-legacy (Stage XFM_Reglas_Mora): COD_SUC <> 999", "source_b": "repo-03-transform (trf_mora_ponderada.yaml): filtro ausente en DEV", "reason": "Regla presente en legacy y transcript pero omitida en DEV" }] }' }
  ],
  scenarios: [
    { id: 'mt-sc-tf', label: 'Caso 1: Llega snapshot tras actualizar Terraform (repo-01-infra)', desc: 'Entra f4e-snap (knowledge_units[] de UC-042) → 1 Match Exacto cruza dev_raw_cartera_uc042 contra repo-02/03 → 2 Comparador evalúa claims[] con igual peso → 3 Ensamblador emite f4e-g con nodes[], edges[], contradictions[] + updated_file_id/version hacia el Grafo.', nodes: ['mt-det', 'mt-conf', 'mt-pack'] },
    { id: 'mt-sc-pdf', label: 'Caso 2: Llega snapshot tras actualizar PDF / Transcript', desc: 'Entra f4e-snap (knowledge_units[] con entities[] y claims[] deduplicados) → 1 Match agrupa entity.name + MODE(type) → 2 Comparador detecta contradicciones contra .dsx y código DEV → 3 Ensamblador emite f4e-g hacia el Grafo.', nodes: ['mt-det', 'mt-conf', 'mt-pack'] }
  ]
};

export const STAGE_PROPERTIES = {
  'conn-sp-pdf': [
    { param: 'root_path', owner: 'manual', value: 'SharePoint:/Migracion_Cartera/UC-042/', desc: 'Carpeta SharePoint configurada en sources_registry' },
    { param: 'file_pattern', owner: 'manual', value: '*.pdf, *.svg', desc: 'Filtro explícito de archivos' },
    { param: 'ignore_patterns', owner: 'manual', value: '["~$*", "*.tmp"]', desc: 'Archivos temporales excluidos' }
  ],
  'conn-sp-excel': [
    { param: 'root_path', owner: 'manual', value: 'SharePoint:/Migracion_Cartera/UC-042/', desc: 'Carpeta SharePoint de Excels/CSV' },
    { param: 'file_pattern', owner: 'manual', value: '*.xlsx, *.csv', desc: 'Filtro explícito de hojas de cálculo y CSV' }
  ],
  'conn-sp-txt': [
    { param: 'root_path', owner: 'manual', value: 'SharePoint:/Migracion_Cartera/UC-042/', desc: 'Carpeta SharePoint de transcripts' },
    { param: 'file_pattern', owner: 'manual', value: '*.txt', desc: 'Filtro explícito de texto plano' }
  ],
  'conn-sp-dsx': [
    { param: 'root_path', owner: 'manual', value: 'SharePoint:/Migracion_Cartera/UC-042/02_Legacy/', desc: 'Carpeta de jobs DataStage' },
    { param: 'file_pattern', owner: 'manual', value: '*.dsx', desc: 'Filtro explícito DSL legacy' }
  ],
  'conn-code': [
    { param: 'source_type', owner: 'manual', value: 'CARPETA_CODIGO', desc: 'Árbol de carpetas sin depender de ramas ni commits' },
    { param: 'root_paths[]', owner: 'manual', value: 'repos/repo-01..04/', desc: '4 carpetas de repositorios registradas' },
    { param: 'file_pattern', owner: 'manual', value: '*.tf, *.yaml, *.yml, *.sql', desc: 'Extensiones de código explícitas' },
    { param: 'ignore_dirs', owner: 'manual', value: '[".git", "node_modules", "__pycache__"]', desc: 'Directorios excluidos' }
  ],
  'proc-excel': [
    { param: 'header_detection', owner: 'manual', value: 'Heurística automática (salta celdas combinadas)', desc: 'Detecta fila real de encabezados' },
    { param: 'sql_write_mode', owner: 'manual', value: 'DELETE_BY_FILE_ID_THEN_INSERT', desc: 'Reemplazo atómico sin duplicados' }
  ],
  'proc-dsx': [
    { param: 'grammar', owner: 'manual', value: 'DataStage DSX (BEGIN DSJOB / DSRECORD)', desc: 'Parser DSL determinista (sin LLM)' }
  ],
  'proc-repos': [
    { param: 'grammar_map', owner: 'manual', value: '{".tf":"HCL", ".yaml":"YAML", ".sql":"SQL", ".github/workflows/*.yml":"GHA"}', desc: 'Parser AST stateless por extensión (sin LLM)' }
  ],
  'prep-chunker': [
    { param: 'parent_boundaries', owner: 'manual', value: 'PDF/TXT → Sección/Página | Código → Módulo/Función/Archivo', desc: 'Cada chunk hijo guarda parent_id apuntando al Almacén 5' },
    { param: 'context_retrieval_mode', owner: 'manual', value: 'Híbrido explícito: Sobre + LLM local (resumen 1-2 líneas)', desc: 'En PDF ubica la sección; en Código traduce propósito técnico a negocio' },
    { param: 'bm25_tokenizer', owner: 'manual', value: 'Preservar códigos técnicos (dev_raw_*, COD_SUC, RN-01)', desc: 'Alimenta Tabla Invertida (tf, doc_len); IDF se calcula en Consumo' },
    { param: 'embedding_model', owner: 'manual', value: 'Modelo local (dim = 1024 floats, L2 norm)', desc: 'Alimenta Índice Vectorial HNSW' },
    { param: 'generated_payload', owner: 'auto', value: '{ chunk_id, parent_id, text_con_contexto, postings(tf,doc_len), float[1024] }', desc: 'Calculado automáticamente y guardado en chunks_index' }
  ],
  'prep-matcher': [
    { param: 'facts_staging_mode', owner: 'manual', value: 'REPLACE_BY_FILE_ID + Lock por caso_uso', desc: 'Serializa actualizaciones del subgrafo' },
    { param: 'weight_policy', owner: 'manual', value: 'EQUAL_WEIGHT (nunca silenciar fuentes)', desc: 'Todo conflicto genera registro en Contradictions[]' }
  ],
  'node-join-ack': [
    { param: 'join_key', owner: 'manual', value: '(file_id, version)', desc: 'Agrupa checkpoints en flow_runs de la misma versión (evita race v1/v2)' },
    { param: 'steps_rule_by_type', owner: 'manual', value: 'PDF/TXT/DSX/CODIGO→[step_3_parent, step_4_dual, step_5_graph] · EXCEL→+step_2_sql', desc: 'Aplica a TODOS los tipos de archivo en Flujo 6' },
    { param: 'stuck_ttl', owner: 'manual', value: '15 min sobre locked_at', desc: 'Libera o marca FAILED trabajos colgados' }
  ],
  'node-noop': [
    { param: 'trigger_condition', owner: 'manual', value: 'checksum_actual == checksum_BD AND status == INDEXED', desc: 'Corta el flujo sin reprocesar' }
  ],
  'db-metadata': [
    { param: 'engine_type', owner: 'manual', value: 'BD Operacional (PostgreSQL o MongoDB) — tabla fija catalog_files', desc: 'Mismo esquema para todos los tipos de archivo' },
    { param: 'lifecycle_states', owner: 'auto', value: 'PENDING → INDEXED | FAILED · DELETED → PURGED', desc: 'Controlado por Flujos 1 y 6' }
  ],
  'db-tabular': [
    { param: 'engine_type', owner: 'manual', value: 'BD Relacional (SQL)', desc: 'Consultas SELECT/WHERE/COUNT exactas sobre Excels' }
  ],
  'db-dual': [
    { param: 'table_name', owner: 'manual', value: 'chunks_index (con parent_id + 3 índices: B-Tree, BM25, HNSW)', desc: 'Encuentra chunks precisos y entrega parent_ids para expansión en Almacén 5' }
  ],
  'db-graph': [
    { param: 'schema_nodes', owner: 'manual', value: 'CasoDeUso, Fuente, Regla, JobLegacy, ConfigRepo, Tabla, Contradiccion', desc: 'Relaciones multi-salto y contradicciones con igual peso' }
  ],
  'db-mirror': [
    { param: 'storage_type', owner: 'manual', value: 'Almacén 5: parent_store (secciones/módulos completos) + code_store/ (copia fiel AST)', desc: 'Soporta Padres Principales (PRIMARY_RRF), Vecinos 1-hop (GRAPH_1HOP), señalización title e índice genérico' }
  ],
  'c-planner': [
    { param: 'step_1_sync_lookup', owner: 'manual', value: 'CatalogSchemaLookup ↔ BD Metadatos', desc: 'Recibe available_sql_tables[] antes de armar el SQL' }
  ],
  'c-verifier': [
    { param: 'step_1b_parent_expand', owner: 'manual', value: 'get_parent(distinct_parent_ids[]) → 100% content_text + señal title', desc: 'Trae todos los Padres Principales completos sin recortes y etiqueta ALTA/MEDIA/CONTEXTO según expanded_terms en title' },
    { param: 'step_2_graph_title_merge', owner: 'manual', value: 'Cruce F3×F4 (edges + Padres Vecinos 1-hop + contradicciones relevantes)', desc: 'Envía el 100% del contexto ensamblado (Bloques A+B1+B2+C+D) sin recortes al LLM' }
  ],
  'c-response': [
    { param: 'output_contract', owner: 'auto', value: '{ answer_markdown_from_parents, contradictions_table[], clickable_citations[] }', desc: 'Respuesta generada desde unidades padre completas con citas de ambos lados' }
  ]
};

export const STAGE_EMULATOR_PRESETS = {
  'conn-sp-pdf': [
    {
      id: 'new', label: 'Barrido PDF (01_Negocio.pdf)',
      input: { caso_uso: 'UC-042', root_path: 'SharePoint:/UC-042/', file_pattern: '*.pdf, *.svg', ignore: ['~$*'] },
      steps: [
        '1. Recibe caso_uso="UC-042" y patrón "*.pdf, *.svg" desde Registro de Fuentes (config manual).',
        '2. Lista únicamente los PDF/SVG válidos (ignora Excels, .dsx y temporales ~$*).',
        '3. Entrega batch_paths[] (para Anti-Join) y el candidato al Gatekeeper SHA-256 del Flujo 1.'
      ],
      outputs: [
        { port: 'OUT-1 → Gatekeeper SHA-256 (Flujo 1)', payload: { caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'PDF', batch_paths: ['/UC-042/01_Negocio_UC042.pdf'], candidate: { source_path: '/UC-042/01_Negocio_UC042.pdf', mtime: '2026-02-18' } } }
      ]
    }
  ],
  'conn-sp-excel': [
    {
      id: 'v2', label: 'Barrido Excel (02_Fuentes_Juan.xlsx)',
      input: { caso_uso: 'UC-042', root_path: 'SharePoint:/UC-042/', file_pattern: '*.xlsx, *.csv' },
      steps: ['1. Lista únicamente archivos *.xlsx/*.csv en la ruta configurada.', '2. Envía inventario de lote y candidatos al Gatekeeper SHA-256 del Flujo 1.'],
      outputs: [{ port: 'OUT-1 → Gatekeeper SHA-256 (Flujo 1)', payload: { caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'EXCEL', batch_paths: ['/UC-042/02_Fuentes_Juan.xlsx', '/UC-042/06_Matriz_Maria.xlsx'] } }]
    }
  ],
  'conn-sp-txt': [
    {
      id: 'new', label: 'Barrido Transcripts (*.txt)',
      input: { caso_uso: 'UC-042', root_path: 'SharePoint:/UC-042/', file_pattern: '*.txt' },
      steps: ['1. Lista únicamente *.txt y envía lote + candidatos al Gatekeeper del Flujo 1.'],
      outputs: [{ port: 'OUT-1 → Gatekeeper SHA-256 (Flujo 1)', payload: { caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'TRANSCRIPT', batch_paths: ['/UC-042/03_Transcript.txt'] } }]
    }
  ],
  'conn-sp-dsx': [
    {
      id: 'new', label: 'Barrido Legacy (.dsx)',
      input: { caso_uso: 'UC-042', root_path: 'SharePoint:/UC-042/02_Legacy/', file_pattern: '*.dsx' },
      steps: ['1. Lista únicamente *.dsx y envía lote + candidatos al Gatekeeper del Flujo 1.'],
      outputs: [{ port: 'OUT-1 → Gatekeeper SHA-256 (Flujo 1)', payload: { caso_uso: 'UC-042', origen: 'SharePoint', tipo: 'DSX', batch_paths: ['/UC-042/02_Legacy/05_EXT_CARTERA.dsx'] } }]
    }
  ],
  'conn-code': [
    {
      id: 'tf', label: 'Barrido 4 Carpetas Código',
      input: { caso_uso: 'UC-042', source_type: 'CARPETA_CODIGO', root_paths: ['repos/repo-01..04/'], ignore_dirs: ['.git', 'node_modules'] },
      steps: ['1. Recorre recursivamente subcarpetas ignorando .git/ y node_modules/.', '2. Entrega inventario completo + candidatos con file_uri al Gatekeeper del Flujo 1.'],
      outputs: [{ port: 'OUT-1 → Gatekeeper SHA-256 (Flujo 1)', payload: { caso_uso: 'UC-042', origen: 'Carpeta Código', total_files: 12, sample_file_uri: 'file://repos/repo-01-cloud-infra/envs/dev/uc042_cartera.tf' } }]
    }
  ],
  'proc-repos': [
    {
      id: 'tf', label: 'Emular: Terraform uc042_cartera.tf',
      input: { file_id: 'repo-01-infra', caso_uso: 'UC-042', version: 1, ext: '.tf', store_path: 'code_store/repo-01-cloud-infra/envs/dev/uc042_cartera.tf' },
      steps: [
        '1. Lee el archivo intacto desde code_store/ (Paso 3) y selecciona gramática HCL por extensión .tf (100% determinista, sin LLM).',
        '2. Construye el AST (HclModuleAST) extrayendo module.uc042_data_zone, raw_bucket_key="dev_raw_cartera_uc042" y curated_cartera_dev.',
        '3. Proyecta el AST al contrato canónico único GraphKnowledgeUnit hacia Acumular y Deduplicar Hechos.'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'repo-01-infra',
            version: 1,
            caso_uso: 'UC-042',
            source_path: 'repo-01-cloud-infra/envs/dev/uc042_cartera.tf',
            extractor_mode: 'AST_CODIGO',
            entities: [
              { name: 'module.uc042_data_zone', type: 'PROCESO', is_anchor: true },
              { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true },
              { name: 'curated_cartera_dev', type: 'FUENTE', is_anchor: true }
            ],
            relations: [
              { from: 'module.uc042_data_zone', type: 'EXPORTA', to: 'dev_raw_cartera_uc042' },
              { from: 'module.uc042_data_zone', type: 'EXPORTA', to: 'curated_cartera_dev' }
            ],
            claims: [
              { kind: 'DEPENDENCIA', subject: 'dev_raw_cartera_uc042', statement: 'Provisiona bucket raw consumido por repo-02 via ${infra.*}', evidence_quote: 'raw_bucket_key = "dev_raw_cartera_uc042"', location: 'uc042_cartera.tf:L4' }
            ]
          }
        }
      ]
    },
    {
      id: 'yaml', label: 'Emular: YAML trf_mora_ponderada.yaml',
      input: { file_id: 'repo-03-transform', caso_uso: 'UC-042', version: 1, ext: '.yaml', store_path: 'code_store/repo-03-transform-config/configs/uc042/trf_mora_ponderada.yaml' },
      steps: [
        '1. Lee desde code_store/ (Paso 3) y parsea YAML+SQL de forma 100% determinista (sin LLM).',
        '2. Extrae referencia ${infra.dev_raw_cartera_uc042}, regla exclude_status:["C"] y métrica MORA_PONDERADA (sin mención de COD_SUC).',
        '3. Proyecta al contrato canónico único GraphKnowledgeUnit (al cruzar contra .dsx/Transcript disparará el choque de COD_SUC != 999).'
      ],
      outputs: [
        {
          port: 'OUT-1 → Acumular y Deduplicar Hechos (GraphKnowledgeUnit)',
          payload: {
            file_id: 'repo-03-transform',
            version: 1,
            caso_uso: 'UC-042',
            source_path: 'configs/uc042/trf_mora_ponderada.yaml',
            extractor_mode: 'AST_CODIGO',
            entities: [
              { name: 'trf_uc042_mora_ponderada', type: 'PROCESO', is_anchor: true },
              { name: 'dev_raw_cartera_uc042', type: 'FUENTE', is_anchor: true },
              { name: 'RN-01', type: 'REGLA', is_anchor: true }
            ],
            relations: [
              { from: 'trf_uc042_mora_ponderada', type: 'REF_INFRA', to: '${infra.dev_raw_cartera_uc042}' },
              { from: 'trf_uc042_mora_ponderada', type: 'FILTRA', to: 'RN-01' }
            ],
            claims: [
              { kind: 'REGLA', subject: 'RN-01', statement: 'Excluye cuentas con estado C (cartera castigada); no implementa filtro COD_SUC', evidence_quote: 'exclude_status: ["C"]', location: 'trf_mora_ponderada.yaml:L9' }
            ]
          }
        }
      ]
    }
  ]
};
