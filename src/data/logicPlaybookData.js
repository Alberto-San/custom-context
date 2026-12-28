// =========================================================================
// PLAYBOOK LÓGICO (FR29) — Pestaña "🧠 Cómo funciona (Lógica)"
// -------------------------------------------------------------------------
// Para cada componente responde el "CÓMO" completo sin jerga opaca ni magia:
//   mentalImage : Analogía / imagen mental inmediata de lo que ocurre
//   steps[]     : Pasos lógicos en orden, cada uno con:
//                   - title, mode ('det' | 'llm' | 'store' | 'human')
//                   - detail (explicación completa, cómo se hace sin suposiciones ocultas)
//                   - params[] (parámetros de Propiedades que actúan EXACTAMENTE en este paso)
//                   - produces (qué entrega al siguiente paso)
//   edgeCase    : Qué pasa ante un caso real difícil o fallo
//   physicalFreedom : Ejemplos de con qué tecnologías distintas puedes implementarlo
// =========================================================================

export const LOGIC_PLAYBOOK = {
  // ======================= PASO 1 · INGESTA INCREMENTAL =======================
  'f1-config': {
    mentalImage: 'Piensa en la libreta de direcciones de un mensajero: antes de salir a recoger sobres, alguien escribe qué edificios visitar y a qué cliente pertenece cada edificio. El sistema nunca adivina a qué proyecto pertenece una carpeta.',
    steps: [
      {
        title: '1. Declarar el proyecto y sus carpetas raíz',
        mode: 'human',
        detail: 'Una persona del equipo registra una fila por iniciativa indicando explícitamente el código del proyecto (ej. UC-042), las rutas de SharePoint y las carpetas marcadas como repositorios de código.',
        params: ['caso_uso', 'sharepoint_root', 'code_root_paths[]'],
        produces: 'Configuración inmutable de origen (sources_registry).'
      },
      {
        title: '2. Asignar extensiones por lector (sin inferencias)',
        mode: 'human',
        detail: 'Se definen filtros explícitos de archivo por lector (*.pdf/*.svg, *.xlsx/*.csv, *.txt, *.dsx, *.tf/*.yaml/*.sql) y carpetas a ignorar (.git, node_modules, ~$*).',
        params: ['file_patterns_by_connector'],
        produces: 'Reglas de ruteo exactas para los 5 conectores.'
      },
      {
        title: '3. Fijar política ante renombrados o movimientos',
        mode: 'det',
        detail: 'La identidad de un archivo es su pareja (origen, source_path). Si alguien mueve o renombra un archivo, no se intenta "adivinar" que es el mismo: se registra la ruta nueva y el Anti-Join marca la ruta vieja como DELETED para purgarla limpiamente.',
        params: ['on_file_renamed_or_moved'],
        produces: 'Cero archivos fantasma ni duplicados.'
      }
    ],
    edgeCase: 'Si dos equipos suben archivos con el mismo nombre en carpetas de proyectos distintos (UC-042 vs UC-089), nunca chocan porque cada registro lleva su caso_uso y ruta completa.',
    physicalFreedom: 'Puedes guardar esta configuración en un archivo YAML/JSON en Git, una tabla de PostgreSQL/DuckDB, variables de Airflow o parámetros de un job DataStage/NiFi.'
  },

  'f1-gate': {
    mentalImage: 'Imagina un portero con una lupa y una lista en la mano: a cada archivo que llega le toma su "huella digital" (SHA-256) y la compara con la lista de ayer. Si la huella no cambió y ya estaba procesado, lo deja pasar de largo sin gastar un centavo.',
    steps: [
      {
        title: '1. Asignar identidad estable (file_id) — NO aleatoria',
        mode: 'det',
        detail: 'Con la pareja (origen, source_path) calcula un identificador determinista una sola vez (ej. hash corto + nombre limpio). Si el archivo ya existía, reutiliza exactamente el mismo file_id; si es nuevo, lo crea.',
        params: ['file_id_generation_rule'],
        produces: 'file_id estable que viajará por los Pasos 2..6.'
      },
      {
        title: '2. Calcular huella digital del contenido real',
        mode: 'det',
        detail: 'Lee los bytes del archivo y calcula su SHA-256. No confía en la "fecha de modificación" de SharePoint (que cambia cuando alguien abre/copia un archivo sin editarlo).',
        params: ['hash_algorithm'],
        produces: 'Huella sha256 actual del archivo.'
      },
      {
        title: '3. Decidir uno de 3 caminos por archivo',
        mode: 'det',
        detail: 'Consulta catalog_files por file_id: (a) Misma huella y status=INDEXED → corta en NO-OP y actualiza last_seen_at; (b) Archivo nuevo o huella distinta → incrementa version (v1 → v2) y lo manda a Copia Temporal (Staging); (c) Si había fallado antes (FAILED) → lo manda a reintento.',
        params: ['on_unchanged'],
        produces: 'Decisión binaria: Omitir (NO-OP) o Procesar (Staging + PENDING).'
      },
      {
        title: '4. Detectar eliminados al terminar el lote (Anti-Join)',
        mode: 'det',
        detail: 'Compara la lista completa de rutas encontradas hoy (batch_paths[]) contra los registros activos en catalog_files. Cualquier archivo que estaba INDEXED y hoy ya no aparece se marca status=DELETED.',
        params: ['batch_antijoin'],
        produces: 'Orden de limpieza para el Paso 6 (Worker de Purga).'
      }
    ],
    edgeCase: 'Si SharePoint falla a mitad del barrido y devuelve una lista incompleta, el Anti-Join solo debe ejecutarse si el conector confirmó listado completo del lote (evitando borrados falsos).',
    physicalFreedom: 'Implementable con un script Python + hashlib, procesador DetectDuplicate/RouteOnAttribute en NiFi, o un job incremental en Spark/Airflow sobre Postgres, DuckDB o MongoDB.'
  },

  'f1-stage': {
    mentalImage: 'Es como sacar una fotocopia sellada de un expediente antes de repartirlo a 4 analistas distintos: todos leen exactamente la misma foto, sin molestar 4 veces al archivo central y sin riesgo de que alguien edite el original a mitad del trabajo.',
    steps: [
      {
        title: '1. Descargar los bytes 1 sola vez a una zona temporal',
        mode: 'det',
        detail: 'Copia el archivo bajo una ruta versionada staging://{caso_uso}/{file_id}/v{version}/{nombre}. Así los Pasos 2, 3, 4 y 5 leen esa copia local rápida sin volver a pegarle a SharePoint.',
        params: ['why_staging'],
        produces: 'Copia inmutable congelada (staging_uri).'
      },
      {
        title: '2. Registrar SOLO la ficha limpia del archivo en catalog_files',
        mode: 'store',
        detail: 'Hace UPSERT en catalog_files escribiendo únicamente identidad, huella, versión, staging_uri y status="PENDING". Nunca escribe flags de pasos posteriores (esos viven aparte en flow_runs).',
        params: ['catalog_write_scope'],
        produces: 'Registro PENDING listo para que arranquen Pasos 2..5.'
      }
    ],
    edgeCase: 'Esta copia es temporal: una vez el Paso 6 confirma que los Pasos 2..5 terminaron OK (y que las unidades completas ya están a salvo en Almacén 5), el archivo de Staging se borra para no desperdiciar disco.',
    physicalFreedom: 'Puede ser una carpeta local, un bucket S3/GCS/Blob temporal con regla de expiración, o almacenamiento compartido NFS.'
  },

  'f1-db-meta': {
    mentalImage: 'Es el tablero de recepción de un taller: tiene una fila por cada archivo que existe (con su versión y semáforo global), separado de la hoja de tareas internas de cada mecánico (flow_runs).',
    steps: [
      {
        title: '1. Guardar 1 fila por archivo (esquema único para todos los formatos)',
        mode: 'store',
        detail: 'Tanto un PDF como un Excel o un Terraform tienen exactamente las mismas columnas: _id (file_id), caso_uso, origen, tipo, source_path, checksum, version, staging_uri, status y last_seen_at.',
        params: ['engine_type'],
        produces: 'Fuente única de verdad sobre qué archivos existen.'
      },
      {
        title: '2. Controlar el ciclo de vida con 5 estados simples',
        mode: 'det',
        detail: 'Paso 1 escribe PENDING (nuevo/editado) o DELETED (desapareció). Paso 6 cierra en INDEXED (todo OK → mañana se omite), FAILED (algún paso falló → reintentable) o PURGED (rastros borrados).',
        params: ['lifecycle_states'],
        produces: 'Semáforo global que coordina los 6 flujos sin acoplarlos.'
      }
    ],
    edgeCase: '¿Por qué no poner columnas paso2_ok, paso3_ok aquí? Porque si mañana agregas un Paso 7 tendrías que alterar la tabla del Paso 1 y varios flujos en paralelo bloquearían la misma fila. Por eso el avance por paso vive aparte en flow_runs.',
    physicalFreedom: 'Cualquier base transaccional ligera sirve: PostgreSQL, DuckDB, SQLite, MySQL o MongoDB.'
  },

  // ======================= PASO 2 · TABLAS EXCEL / CSV =======================
  'f2-clean': {
    mentalImage: 'Imagina abrir un cuaderno de Excel armado a mano por un compañero: pasas hoja por hoja; si la hoja tiene un título pegado arriba lo saltas hasta encontrar la fila de encabezados reales; si la hoja es puro texto suelto sin columnas, la anotas como "no tabular" y sigues con la siguiente.',
    steps: [
      {
        title: '1. Abrir el archivo congelado y recorrer hoja por hoja',
        mode: 'det',
        detail: 'Lee el Excel desde staging_uri e itera sobre cada pestaña (si es un CSV, lo trata como 1 única hoja llamada "default").',
        params: ['multi_sheet_strategy'],
        produces: 'Flujo de hojas individuales a analizar.'
      },
      {
        title: '2. Detectar la fila real de encabezados (o descartar hoja no tabular)',
        mode: 'det',
        detail: 'Recorre las filas desde arriba buscando la primera fila que tenga al menos 2 celdas con texto/valores reales (saltando filas vacías o notas combinadas como "OJO: archivo manual"). Si ninguna fila cumple (ej. una hoja de notas sueltas en una sola columna), la registra en skipped_non_tabular_sheets[] sin fallar el archivo.',
        params: ['header_detection', 'on_non_tabular_sheet'],
        produces: 'header_row exacto por hoja tabular, o lista de hojas omitidas.'
      },
      {
        title: '3. Normalizar nombres de tabla y columnas (sin IA)',
        mode: 'det',
        detail: 'Limpia tildes, espacios y símbolos de cada encabezado a snake_case (ej. "Ruta / Host" → ruta_host) y calcula el nombre destino fijo tbl_{archivo}_{hoja}. Empaqueta columnas + filas reales en NormalizedSheetTables[].',
        params: ['table_naming_rule'],
        produces: '1 definición limpia {table_name, header_row, columns[], rows[]} por cada hoja tabular.'
      }
    ],
    edgeCase: '¿Se pierde la hoja de notas libres que se omitió aquí? NO: el Paso 3 (Buscador Híbrido) y el Paso 5 (Archivo Completo) leen TODAS las hojas del Excel como texto, así que esas notas siguen siendo buscables.',
    physicalFreedom: 'Implementable con Python (openpyxl / pandas / polars), Apache Spark, DuckDB read_xlsx, o un procesador ConvertExcelToCSV en NiFi.'
  },

  'f2-db-sql': {
    mentalImage: 'Es una caja registradora con regla "todo o nada": mete las tablas de todas las hojas del Excel dentro de un mismo sobre cerrado (transacción). Si una hoja falla, devuelve todo como estaba antes para no dejar el archivo cargado a medias.',
    steps: [
      {
        title: '1. Abrir 1 sola transacción por archivo (BEGIN)',
        mode: 'store',
        detail: 'Garantiza atomicidad: un Excel de 3 hojas o queda cargado completo (3 tablas) o no queda ninguna hoja a medias.',
        params: ['multi_sheet_transaction'],
        produces: 'Contexto transaccional seguro.'
      },
      {
        title: '2. Por cada hoja: crear tabla, borrar versión vieja e insertar',
        mode: 'store',
        detail: 'Ejecuta CREATE TABLE IF NOT EXISTS (agregando las columnas técnicas file_id y version), luego DELETE FROM tabla WHERE file_id = :id (evitando duplicados cuando llega v2) y finalmente INSERT de todas las filas nuevas.',
        params: ['per_sheet_ddl_dml'],
        produces: 'Tablas SQL idempotentes listas para SELECT/WHERE/COUNT exactos.'
      },
      {
        title: '3. Confirmar (COMMIT) y emitir recibo limpio',
        mode: 'det',
        detail: 'Si todas las hojas pasaron hace COMMIT y emite SqlLoadReceipt con result="OK" y tables_created[] (los nombres reales de tablas creadas). Si algo falló hace ROLLBACK y emite result="FAILED" + error.',
        params: ['multi_sheet_transaction'],
        produces: 'Recibo SqlLoadReceipt hacia flow_runs.'
      }
    ],
    edgeCase: 'Si la versión 2 de un Excel trae una columna nueva que no existía en v1, el paso DDL ejecuta ALTER TABLE ADD COLUMN (o recrea la tabla para ese file_id) antes del INSERT.',
    physicalFreedom: 'DuckDB, PostgreSQL, SQLite, Snowflake, BigQuery o cualquier motor SQL relacional.'
  },

  'f2-flag': {
    mentalImage: 'Es la hoja de chequeo de tareas separada del expediente: cada paso firma su propia línea ("Paso 2: OK, creé estas 2 tablas") sin tocar la ficha principal del archivo.',
    steps: [
      {
        title: '1. Fijar la constante del paso (step) en esta caja',
        mode: 'det',
        detail: 'La Base SQL no necesita saber cómo se llama el flujo. Esta caja tiene configurada la constante fija step="step_2_sql" y recibe solo el recibo {file_id, version, result, error, tables_created[]}.',
        params: ['step_constant', 'where_it_lives'],
        produces: 'Llave compuesta (file_id, version, step).'
      },
      {
        title: '2. Guardar en Tabla 2 (flow_runs) dentro de la misma BD operacional',
        mode: 'store',
        detail: 'Hace UPSERT sobre PK(file_id, version, step). Como cada paso escribe su propia fila, los Pasos 2, 3, 4 y 5 pueden correr en paralelo sin bloquearse.',
        params: ['checkpoint_key'],
        produces: 'Checkpoint versionado e inventario de tablas SQL creadas.'
      },
      {
        title: '3. Servir a 3 consumidores distintos aguas abajo',
        mode: 'det',
        detail: '(1) Este mismo Paso 2 lo lee para saltar archivos ya en OK; (2) Paso 6 lo lee para cerrar a INDEXED y saber qué tablas SQL borrar si el archivo se elimina; (3) Consumo lee tables_created[] para saber qué tablas SQL existen antes de armar un SELECT.',
        params: ['who_reads_this'],
        produces: 'Coordinación desacoplada entre producción y consumo.'
      }
    ],
    edgeCase: 'Si un trabajo atrasado de v1 termina tarde, escribe en (file_id, v=1, step_2_sql) y jamás sobreescribe ni contamina el registro de v2.',
    physicalFreedom: 'Una segunda tabla en la misma PostgreSQL/DuckDB/MongoDB donde vive catalog_files.'
  },

  // ======================= PASO 3 (OPCIÓN A · FR30) · LECTURA ÚNICA DE UNIDADES PADRE =======================
  'f5-parent-doc': {
    mentalImage: 'Es el único lugar de todo el sistema que abre y lee un PDF, un transcript, un Excel de texto o un .dsx. Imagina un editor que toma un libro o una grabación transcrita, lo limpia y lo divide UNA sola vez en capítulos grandes con sentido completo, y los archiva numerados en la estantería. Luego tanto el Buscador (Paso 4) como el Grafo (Paso 5) leen de esa estantería sin volver a abrir jamás el archivo crudo.',
    steps: [
      {
        title: '1. Extraer el texto limpio de Staging una sola vez (sin IA)',
        mode: 'det',
        detail: 'Abre el archivo desde staging_uri usando el parser de su formato: en PDF usa un extractor layout-aware (preserva títulos, tablas y saltos de página; solo invoca OCR si el PDF es una imagen escaneada); en Excel recorre TODAS las hojas (incluidas las hojas de notas libres que el Paso 2 omitió en SQL) convirtiendo cada hoja en texto estructurado; en .dsx separa cada bloque DSRECORD (Stage); en .txt lee el texto plano.',
        params: ['formats_included'],
        produces: 'Texto limpio y estructurado (nunca más se vuelve a abrir Staging en Pasos 4 y 5).'
      },
      {
        title: '2. Dividir en Unidades Padre usando la regla explícita de 3 niveles',
        mode: 'det',
        detail: 'Para que no haya duda ante documentos desordenados sin formato fijo, el particionador aplica una cascada estándar en RAG (Hierarchical / Fallback Chunking): Nivel 1) Si detecta títulos/secciones (encabezados Markdown/reST o tamaños de fuente de título en PDF) → 1 unidad padre por sección (SECCION_PDF); Nivel 2) Si NO hay títulos pero sí páginas → 1 unidad padre por página; Nivel 3) Si es texto plano continuo sin títulos ni páginas (ej. transcript de reunión o notas sueltas) → divide por ventanas grandes de ~1.500 tokens con ~15% de solapamiento (VENTANA_TXT). En Excel siempre es 1 padre por hoja (HOJA_EXCEL) y en .dsx 1 padre por Stage (STAGE_DSX).',
        params: ['parent_fallback_3_levels'],
        produces: 'Lista parents[] donde cada bloque tiene tamaño ideal tanto para lectura en Consumo como para el LLM del Paso 5.'
      },
      {
        title: '3. Asignar parent_id estable y guardar en Almacén 3 (parent_store)',
        mode: 'store',
        detail: 'Genera parent_id determinista ("par_{file_id}_sec1", "par_{file_id}_win1", "par_{file_id}_hoja1"), borra los padres viejos de ese file_id (DELETE WHERE file_id) e inserta los nuevos en parent_store (Target DB / Sink puro: no emite flechas salientes). Al confirmar la escritura, el hook post-commit del escritor marca step_3_parent=OK en flow_runs, habilitando al Paso 4 y al Paso 5A.',
        params: ['formats_included', 'parent_fallback_3_levels'],
        produces: 'Unidades padre permanentes listas para Paso 4 (cortar en chunks), Paso 5 (extraer grafo) y Consumo (get_parent).'
      }
    ],
    edgeCase: '¿Por qué hacer esto en el Paso 3 y no después? Porque así eliminas el doble/triple parseo: el Paso 4 NO vuelve a abrir PDFs y el Paso 5 NO tiene que usar los chunks diminutos del Paso 4 (que rompen relaciones) ni volver a dividir el PDF.',
    physicalFreedom: 'Parsers como PyMuPDF / Docling / Unstructured / openpyxl; almacenamiento en tabla clave-valor de PostgreSQL/DuckDB, MongoDB, DynamoDB o JSONs en S3.'
  },

  'f5-parent-code': {
    mentalImage: 'Lee cada archivo de código UNA sola vez con un mapa de sintaxis (AST) para guardar cada función o módulo entero como unidad padre (con número ordinal para que funciones parecidas no choquen), y además deja una copia intacta de la carpeta de código para el parseo AST del Paso 5A.',
    steps: [
      {
        title: '1. Parsear fronteras sintácticas reales con AST (sin IA)',
        mode: 'det',
        detail: 'Usa el parser del lenguaje según extensión (.py → Python ast, .tf → HCL, .yaml → YAML, .sql → SQL) para detectar el inicio y fin exacto (L_inicio..L_fin) de cada función, clase o bloque recurso sin cortar nunca código a la mitad.',
        params: ['parent_unit_code'],
        produces: 'Lista de funciones/módulos completos con sus líneas exactas.'
      },
      {
        title: '2. Asignar parent_id con índice ordinal (evita colisiones reales)',
        mode: 'det',
        detail: 'Genera parent_id = "par_{file_id}_fn{ordinal}_{nombre}". Incluir el índice ordinal es obligatorio: en código real (como validamos en _stride_tricks_impl.py de NumPy) conviven def _broadcast_to y def broadcast_to (o funciones @overload con el mismo nombre); sin índice ordinal colisionan al normalizar el texto.',
        params: ['key_format'],
        produces: 'Lista parents[] 100% libre de colisiones.'
      },
      {
        title: '3. Guardar parents[] en parent_store y copia fiel en code_store/',
        mode: 'store',
        detail: 'Guarda los bloques padre en parent_store (consumidos por Paso 4 y por get_parent() en Consumo) y sobrescribe el archivo intacto en code_store/{repo}/{path} (consumido por Paso 5A para extracción AST determinista).',
        params: ['parent_unit_code', 'key_format'],
        produces: 'Fuente única de código para Paso 4, Paso 5A y Consumo.'
      }
    ],
    edgeCase: 'Si un archivo de código es un script plano sin funciones ni bloques (o un YAML corto), el fallback guarda el archivo entero como una sola unidad padre (par_{file_id}_module).',
    physicalFreedom: 'Tree-sitter (multi-lenguaje), Python ast, python-hcl2, PyYAML, sqlglot + disco local/EFS/S3 para code_store/.'
  },

  // ======================= PASO 4 (OPCIÓN A) · BUSCADOR HÍBRIDO (LEE DEL PASO 3) =======================
  'f3-read-meta': {
    mentalImage: 'En vez de volver a abrir el expediente crudo, va directo a la estantería del Paso 3 (parent_store) donde los capítulos, hojas y funciones ya están limpios y numerados, y los entrega al Cortador.',
    steps: [
      {
        title: '1. Consultar qué archivos ya tienen step_3_parent=OK y aún no tienen step_4_dual=OK',
        mode: 'det',
        detail: 'Cruza catalog_files (status=PENDING) con flow_runs: solo toma archivos cuyas unidades padre ya quedaron guardadas en el Paso 3. Si falla el servicio de embeddings, este paso se reintenta solo sin tocar ni el Paso 2 ni el Paso 3.',
        params: ['poll_query'],
        produces: 'Lista de file_id listos para indexar.'
      },
      {
        title: '2. Leer parents[] desde parent_store y separar por naturaleza (Prosa vs Código)',
        mode: 'store',
        detail: 'Ejecuta SELECT parent_id, parent_unit, title, full_text FROM parent_store WHERE file_id = :id y envía los bloques de prosa/Excel/.dsx al Cortador Prosa y los bloques de código al Cortador AST dentro de Cortador + Resumen + Índices.',
        params: ['poll_query'],
        produces: 'Paquetes ParentUnits[] listos para cortar en chunks[] (0 re-parseo de Staging).'
      }
    ],
    edgeCase: 'Gracias a esta separación, si mañana cambias de modelo de embeddings o ajustas el tamaño de chunk de 400 a 250 tokens, solo re-ejecutas el Paso 4 leyendo de parent_store sin volver a tocar SharePoint ni el Grafo.',
    physicalFreedom: 'Una consulta SQL a parent_store + cola de trabajos (Python worker, Celery, Airflow, NiFi o Spark).'
  },

  'f3-chunker': {
    mentalImage: 'Recibe los capítulos/funciones grandes ya listos del Paso 3, los corta en fichas cortas (chunks[]) para buscar rápido, le pega arriba a cada ficha una etiqueta de contexto (Context Retrieval) para que se entienda sola, y la archiva a la vez en 3 índices: B-Tree (llaves), BM25 (palabras exactas) y HNSW (mapa 2D de significado).',
    steps: [
      {
        title: '1. Cortar cada parent del Paso 3 en 1 o más chunks[] hijos (sin perder parent_id)',
        mode: 'det',
        detail: 'Recorre cada elemento de parents[] recibido del Paso 3 y lo divide en fragmentos cortos (~250–450 tokens) respetando párrafos en prosa o bloques sintácticos en código. Cada chunk hereda exactamente el file_id, version y parent_id del Paso 3.',
        params: ['parent_boundaries'],
        produces: 'Lista chunks[] (1 archivo → N parents[] → M chunks[]).'
      },
      {
        title: '2. Context Retrieval híbrido (Sobre determinista + 1–2 líneas del LLM)',
        mode: 'llm',
        detail: 'Un fragmento corto suelto (ej. "exclude_status: [C]") no dice de qué proyecto o regla habla. Por eso se construye una cabecera compuesta por: (a) datos fijos del sobre ({caso_uso, archivo, título del padre}) + (b) 1–2 líneas generadas por un LLM local que resumen el rol de ese fragmento dentro de su unidad padre (en código traduce la función técnica a propósito de negocio).',
        params: ['context_retrieval_mode'],
        produces: 'chunks[] enriquecidos listos para cerrar la brecha entre lenguaje de negocio y código.'
      },
      {
        title: '3. Alimentar en paralelo los 3 índices de chunks_index (B-Tree, BM25, HNSW)',
        mode: 'det',
        detail: 'Envía tres flujos simultáneos: (1) llaves (caso_uso, file_id, chunk_id, parent_id) → Índice B-Tree; (2) texto enriquecido → Tokenizador Léxico (preserva códigos con guion bajo como COD_SUC o dev_raw_cartera_uc042 y calcula tf + doc_len) → Tabla Invertida BM25; (3) texto enriquecido → Modelo de Embeddings (float[1024] L2-normalizado) → Grafo HNSW.',
        params: ['bm25_tokenizer', 'embedding_model', 'generated_payload'],
        produces: 'Lote completo ReplaceChunksByFileId listo para Almacén 4.'
      }
    ],
    edgeCase: 'El puntaje BM25 completo (multiplicado por IDF global) se calcula en Consumo, porque IDF depende de cuántos chunks totales existen en ese momento; aquí solo se guarda la tabla invertida con tf y doc_len.',
    physicalFreedom: 'PostgreSQL (pgvector + pg_search/tsvector), DuckDB (VSS + FTS), OpenSearch/Elasticsearch, Qdrant o Milvus, con embeddings locales (Ollama/vLLM) o API compatible OpenAI.'
  },

  'ck-idx-btree': {
    mentalImage: 'Es el índice numérico ordenado de un archivador metálico: te deja abrir el cajón "UC-042" en un segundo sin revisar los otros proyectos, y sacar de golpe todas las carpetas de un archivo viejo cuando llega su v2.',
    steps: [
      {
        title: '1. Ordenar las llaves de control (caso_uso, file_id, version)',
        mode: 'store',
        detail: 'Recibe las llaves de cada chunk del archivo y las inserta en un árbol balanceado (B-Tree) apuntando a las filas de chunks_index.',
        params: ['table_name'],
        produces: 'Acceso logarítmico O(log N) por proyecto y por archivo.'
      },
      {
        title: '2. Habilitar 2 operaciones críticas: pre-filtro y borrado limpio',
        mode: 'det',
        detail: 'En Consumo garantiza que solo busques dentro de caso_uso="UC-042". En Producción (v2 o purga DELETED) permite ejecutar DELETE WHERE file_id = :id al instante sin escanear toda la tabla.',
        params: ['table_name'],
        produces: 'Aislamiento entre proyectos e idempotencia sin duplicados.'
      }
    ],
    edgeCase: 'Sin este índice, borrar un archivo viejo de 500 chunks en una base de millones de fragmentos obligaría a un escaneo completo de disco.',
    physicalFreedom: 'Índice B-Tree estándar disponible en cualquier motor relacional o vectorial con filtrado por metadatos (Postgres, DuckDB, Qdrant payload index, OpenSearch keyword).'
  },

  'ck-idx-bm25': {
    mentalImage: 'Es exactamente el índice alfabético del final de un libro técnico: buscas el código exacto "COD_SUC" y te dice al instante en qué páginas (chunks) aparece y cuántas veces en cada una.',
    steps: [
      {
        title: '1. Recibir términos tokenizados con su frecuencia (tf) y largo (doc_len)',
        mode: 'det',
        detail: 'Desde el Tokenizador Léxico llegan pares (término → tf) cuidando NO destruir identificadores técnicos con guion bajo (dev_raw_cartera_uc042, RN-01, COD_SUC).',
        params: ['bm25_tokenizer'],
        produces: 'Postings por chunk listos para invertir.'
      },
      {
        title: '2. Actualizar la Tabla Invertida (Palabra → Lista de Chunks)',
        mode: 'store',
        detail: 'Para cada palabra agrega una entrada (chunk_id, tf, doc_len). Al consultar en Consumo, el motor multiplica por IDF (palabras raras como dev_raw_cartera_uc042 valen mucho más que palabras comunes como "tabla").',
        params: ['bm25_tokenizer'],
        produces: 'Búsqueda léxica exacta ultrarrápida para nombres técnicos.'
      }
    ],
    edgeCase: 'Los vectores solos suelen fallar con códigos exactos inventados por la empresa (como "UC-042" o "RN-01"). BM25 cierra exactamente ese hueco.',
    physicalFreedom: 'Lucene / OpenSearch / Elasticsearch, PostgreSQL ParadeDB (pg_search) o FTS, DuckDB FTS, Tantivy o BM25S en Python.'
  },

  'ck-idx-hnsw': {
    mentalImage: 'Imagina un mapa 2D donde cada fragmento es un punto: los textos que hablan de lo mismo caen en el mismo barrio aunque usen palabras distintas. HNSW dibuja autopistas entre barrios y calles entre vecinos cercanos para llegar al barrio correcto en pocos saltos.',
    steps: [
      {
        title: '1. Recibir el vector numérico (float[1024]) de cada chunk',
        mode: 'det',
        detail: 'Cada vector resume el significado del texto enriquecido (Context Retrieval + cuerpo). Como se normaliza (norma L2 = 1), la cercanía se mide directamente por similitud coseno.',
        params: ['embedding_model'],
        produces: 'Coordenadas numéricas en el espacio semántico.'
      },
      {
        title: '2. Conectar cada punto con sus vecinos más cercanos en un grafo multicapa',
        mode: 'store',
        detail: 'HNSW (Hierarchical Navigable Small World) coloca el punto en capas de "autopistas" arriba (saltos largos) y capas densas abajo (vecinos exactos). Así en Consumo encuentra el Top-K semántico en milisegundos sin comparar contra millones de vectores uno por uno.',
        params: ['embedding_model'],
        produces: 'Búsqueda por significado (ej. "cuentas incobrables" encuentra "cartera castigada").'
      }
    ],
    edgeCase: 'Si cambias de modelo de embeddings en el futuro, debes re-indexar chunks_index porque los espacios vectoriales de dos modelos distintos no son compatibles entre sí.',
    physicalFreedom: 'pgvector (HNSW), DuckDB VSS, Qdrant, Milvus, FAISS, Chroma o Weaviate.'
  },

  // ======================= PASO 5 (OPCIÓN A · FR30 + FR31) · GRAPHRAG =======================
  'f4-ext-pdf': {
    mentalImage: 'Imagina un analista que recibe las secciones ya limpias del Paso 3 (NO vuelve a abrir el PDF ni usa los recortes diminutos del Paso 4). Sobre cada sección pasa primero 4 filtros de forma + cualquier término custom que el equipo haya configurado (100% sin IA), y luego le pide al LLM llenar una plantilla fija de 6 tipos exigiendo copiar la frase textual exacta donde lo leyó.',
    steps: [
      {
        title: '1. Recibir las unidades parents[] ya divididas del Paso 3 (cero re-parseo)',
        mode: 'det',
        detail: '¿Por qué NO vuelve a dividir el PDF y por qué NO usa los chunks pequeños del Paso 4? Porque el Paso 3 ya dividió el documento en bloques grandes (~1.000–1.500 tokens: secciones, páginas o ventanas solapadas). Ese tamaño es ideal para el Paso 5 porque mantiene juntas las tablas, condiciones y excepciones sin cortarle contexto al modelo (cosa que sí ocurriría con los chunks de 300 tokens del Paso 4).',
        params: [],
        produces: 'Secuencia de unidades padre limpias listas para extraer conocimiento.'
      },
      {
        title: '2. Paso interno Regex/custom (100% sin IA) → pre-carga entities[] con is_anchor: true',
        mode: 'human',
        detail: 'Con total transparencia: un Regex no aparece solo; alguien del equipo configura explícitamente dos cosas al montar el pipeline: (A) 4 patrones Regex base de convenciones universales de TI (nadie escribe nombres de tablas uno por uno): 1) \\b[A-Z]{2,}_[A-Z0-9_]+\\b captura tablas/campos en MAYÚSCULAS_CON_GUION_BAJO (T_CRED_SALDOS, COD_SUC, DM_CARTERA_CONSOLIDADA); 2) \\b(?:RN|RF|UC|REQ)-\\d{2,4}\\b captura códigos de regla/caso (RN-01, UC-042); 3) \\b[\\w\\-]+\\.(?:csv|xlsx|txt|sql|yaml|yml|tf|py|dsx)\\b captura archivos con extensión (ajustes_finmes.csv); 4) (?:jdbc|sftp|https?)://\\S+ captura URLs/conexiones. (B) Términos o patrones custom de tu empresa: si tu organización usa convenciones propias (ej. un código interno tipo "prj_cartera" o nombres en minúsculas sin extensión que DEBEN marcarse como ancla), una persona del equipo los agrega explícitamente a step_1_custom_terms.',
        params: ['step_1_regex_base', 'step_1_custom_terms'],
        produces: 'Pre-lista determinista de entidades exactas (is_anchor: true) que se fusiona en entities[] (NO sale como columna separada).'
      },
      {
        title: '3. Extraer entities[], relations[] y claims[] con LLM bloque por bloque (cubre TODO lo que no cumple Regex)',
        mode: 'llm',
        detail: '¿Qué pasa con nombres en minúsculas no registrados como custom (ej. "broadcast_to"), conceptos de negocio ("cartera castigada"), acuerdos de reunión ("Sprint 2") o riesgos? Eso es exactamente lo que descubre el LLM leyendo cada unidad padre del Paso 3 bajo 3 reglas estrictas: (1) prompt_injection_guard envuelve el texto en <untrusted_document> para que el texto del PDF nunca altere las instrucciones; (2) ontology_light restringe la salida a un JSON cerrado de 6 tipos de entidad (FUENTE, PROCESO, REGLA, DECISION, RIESGO, GLOSARIO) y relaciones fijas (CONSUME, FILTRA, DEPENDE_DE, DECIDIO, BLOQUEADO_POR, DEFINE); (3) evidence_policy obliga a incluir la frase textual copiada del bloque (evidence_quote) + página/minuto (location). Si un bloque es solo una portada o índice, devuelve [].',
        params: ['prompt_injection_guard', 'ontology_light', 'evidence_policy'],
        produces: 'Entidades, relaciones y afirmaciones con cita textual por cada unidad padre.'
      },
      {
        title: '4. Validar JSON + verificar citas literales por código + consolidar en GraphKnowledgeUnit',
        mode: 'det',
        detail: 'Código determinista (sin IA) comprueba que la respuesta del LLM cumpla el JSON Schema y que cada evidence_quote exista realmente dentro del texto del bloque padre (descartando cualquier alucinación). Si el JSON llegó truncado o malformado, reintenta hasta 2 veces con el bloque recortado a la mitad; si vuelve a fallar, aplica fallback seguro emitiendo las anclas deterministas dentro de entities[] (type: "ANCLA_TECNICA", is_anchor: true) sin tumbar el lote. Al terminar todos los padres del archivo, une todo en 1 paquete GraphKnowledgeUnit con 3 listas limpias: entities[], relations[] y claims[].',
        params: ['on_malformed_json'],
        produces: '1 paquete GraphKnowledgeUnit (mismo contrato que Excel, .dsx y Código) listo para Acumular y Deduplicar.'
      }
    ],
    edgeCase: 'Cero redundancia: no se exporta una columna anchors[] separada. Regex es un paso interno que garantiza que los códigos técnicos queden dentro de entities[] con is_anchor: true, y el LLM agrega conceptos libres con is_anchor: false; el Motor de Cruce (Paso 5B) solo necesita agrupar entities[].',
    physicalFreedom: 'Paso 2 con re / FlashText / Aho-Corasick en Python o Spark; Paso 3 con Ollama, vLLM, OpenAI, Gemini o Claude con salida estructurada (JSON Schema); Paso 4 con Pydantic o Zod.'
  },

  'f4-ext-excel': {
    mentalImage: 'Es una plantilla de conversión directa (sin IA): lee cada fila de la hoja de fuentes y traduce cada columna conocida a una entidad (nodo FUENTE), una relación (arista CONSUME) o una afirmación de RIESGO con su número de fila.',
    steps: [
      {
        title: '1. Leer filas limpias y localizar columnas técnicas (sin IA)',
        mode: 'det',
        detail: 'Identifica columnas que describen fuentes/tablas, rutas/hosts, usuarios de servicio y columnas de alertas libres (como "Ojo" o "Comentarios").',
        params: ['component_type'],
        produces: 'Registros estructurados por fila de Excel.'
      },
      {
        title: '2. Proyectar al contrato único GraphKnowledgeUnit',
        mode: 'det',
        detail: 'Cada nombre de tabla/archivo y usuario pasa directamente a entities[] (type: FUENTE, is_anchor: true); la fila genera la relación (caso_uso —CONSUME→ fuente); y cualquier texto en la columna de alertas genera un claim de tipo RIESGO citando hoja y número de fila exactos.',
        params: ['component_type'],
        produces: 'GraphKnowledgeUnit idéntico en estructura al del PDF y al del Código.'
      }
    ],
    edgeCase: 'Al usar el mismo contrato GraphKnowledgeUnit que los demás extractores, el Motor de Cruce nunca necesita código especial para Excels.',
    physicalFreedom: 'Python (openpyxl/pandas), SQL directo sobre las tablas del Paso 2, o cualquier transformación ETL estándar.'
  },

  'f4-ext-dsx': {
    mentalImage: 'Es como un lector de planos arquitectónicos antiguos: en vez de adivinar leyendo texto plano, interpreta la gramática exacta del archivo .dsx para sacar cada etapa, tabla y condición matemática sin errores.',
    steps: [
      {
        title: '1. Parsear la gramática DSL del archivo .dsx a un árbol (AST)',
        mode: 'det',
        detail: 'Reconoce bloques BEGIN DSJOB / DSRECORD y separa conectores de lectura (tablas origen), stages Transformer (constraints y derivaciones) y destinos.',
        params: ['grammar'],
        produces: 'Árbol sintáctico exacto (JobAST).'
      },
      {
        title: '2. Traducir el AST al contrato único GraphKnowledgeUnit',
        mode: 'det',
        detail: 'Cada tabla origen/destino pasa directamente a entities[] (type: FUENTE, is_anchor: true); el job pasa a PROCESO; cada filtro del Transformer (ej. COD_SUC <> "999") se convierte en una entidad REGLA (is_anchor: true) y un claim con la expresión exacta y el nombre del Stage.',
        params: ['grammar'],
        produces: 'GraphKnowledgeUnit con precisión matemática (sin IA).'
      }
    ],
    edgeCase: 'Esta exactitud determinista es la que permite atrapar reglas ocultas en producción que nadie documentó en el PDF funcional.',
    physicalFreedom: 'Parser recursivo en Python, ANTLR, Lark, o parsers dedicados de metadatos ETL.'
  },

  'f4-ext-code': {
    mentalImage: 'Es como leer el etiquetado de cables de un tablero eléctrico: cada archivo de código declara qué recursos expone (rel.type = EXPORTA), cuáles referencia mediante variables por ambiente (rel.type = REF_INFRA, ej. ${cuenta}-${env}-${name_bucket_raw}) y qué rutas despliega (GLOB_TARGET), conservando source_path para el cruce determinista en Fase B.',
    steps: [
      {
        title: '1. Parsear 1 archivo aislado según su extensión (stateless, sin IA)',
        mode: 'det',
        detail: 'Usa el parser de su lenguaje (.tf → HCL, .yaml → YAML, .sql → SQL, workflows GitHub Actions → WorkflowAST) sin necesitar los otros repositorios cargados en memoria.',
        params: ['grammar_map'],
        produces: 'SingleFileAST con recursos, variables, filtros y comandos CI/CD.'
      },
      {
        title: '2. Proyectar al contrato único GraphKnowledgeUnit',
        mode: 'det',
        detail: 'Registra módulos, recursos y tablas directamente en entities[] (is_anchor: true), crea relaciones EXPORTA (PRODUCERS en Terraform), REF_INFRA (CONSUMERS con variables por ambiente tipo ${cuenta}-${env}-${name_bucket_raw}), GLOB_TARGET (workflows CI/CD) o FILTRA, adjunta source_path y emite claims citando archivo y línea exacta.',
        params: ['grammar_map'],
        produces: 'GraphKnowledgeUnit listo para cruzarse contra PDFs, Excels y otros repos.'
      }
    ],
    edgeCase: 'Porque cada archivo se parsea aislado, cuando alguien edita 1 YAML solo se re-parsea ese archivo y no los 4 repositorios enteros.',
    physicalFreedom: 'Tree-sitter, python-hcl2, PyYAML, sqlglot o Python ast (como validamos sobre NumPy en el laboratorio E2E).'
  },

  'f4-funnel': {
    mentalImage: 'Es el Stage Funnel clásico de DataStage (un UNION ALL de 4 entradas, NO un Join): junta en una sola lista List[GraphKnowledgeUnit] todos los archivos que salieron de las ramas activas en esta corrida, sin esperar ni exigir que las 4 ramas traigan datos a la vez.',
    steps: [
      {
        title: '1. Recibir los GraphKnowledgeUnit emitidos por las 4 ramas (UNION ALL)',
        mode: 'det',
        detail: 'Si en esta corrida entraron 1 transcript (rama PDF/TXT) y 1 Terraform (rama Código), las ramas Excel y .dsx simplemente aportan []. No hay Join por llave ni bloqueo esperando otras ramas.',
        params: ['funnel_mode'],
        produces: 'Colección unificada de los registros de las ramas activas.'
      },
      {
        title: '2. Emitir List[GraphKnowledgeUnit] sin modificar su contenido',
        mode: 'det',
        detail: 'Si hoy solo cambió 1 archivo, emite List[GraphKnowledgeUnit] de longitud 1; si cambiaron 4 archivos de distintos formatos, emite List[GraphKnowledgeUnit] de longitud 4 (en motores streaming como NiFi/DataStage, equivale a un Stream<GraphKnowledgeUnit> de N registros).',
        params: ['record_cardinality'],
        produces: 'List[GraphKnowledgeUnit] lista para el Deduplicador Intra-Archivo.'
      }
    ],
    edgeCase: 'Su única responsabilidad es convergencia de flujo (UNION ALL para evitar clonar Deduplicador + Target DB en 4 copias); la limpieza de repetidos vive en la caja siguiente.',
    physicalFreedom: 'Stage Funnel en IBM DataStage, múltiples conexiones convergentes en Apache NiFi, UNION ALL en Spark/SQL o concatenación de listas en Python.'
  },

  'f4-dedup': {
    mentalImage: 'Es un map de Remove Duplicates sobre la lista que salió del Funnel: recorre cada archivo u en knowledge_units[] por separado (sin mezclar archivos distintos) y limpia con DISTINCT sus 3 listas internas (entities[], relations[], claims[]), devolviendo List[GraphKnowledgeUnit] con la misma cantidad de archivos (N → N).',
    steps: [
      {
        title: '1. Recorrer List[GraphKnowledgeUnit] elemento por elemento: for u in knowledge_units',
        mode: 'det',
        detail: 'Opera estrictamente intra-archivo sobre cada u de la lista: [dedup_intra_archivo(u) for u in knowledge_units]. NUNCA fusiona dos file_id distintos aquí — el cruce entre archivos ocurre después en el Paso 5B.',
        params: ['granularity'],
        produces: 'Cada archivo u aislado con sus 4 listas crudas listas para limpiar.'
      },
      {
        title: '2. Aplicar DISTINCT sobre las 4 listas internas de cada u',
        mode: 'det',
        detail: 'Para cada u: 1) u.entities[]: DISTINCT por (normalize(name), type). 2) u.relations[]: DISTINCT por (from, type, to). 3) u.claims[]: DISTINCT por (subject, normalize(statement)) con KEEP_FIRST para conservar la primera cita verificada (quitando duplicados de ventanas solapadas win1/win2).',
        params: ['dedup_keys_4_lists', 'tie_breaker_claims'],
        produces: 'Cada u con sus 4 listas libres de duplicados.'
      },
      {
        title: '3. Emitir List[GraphKnowledgeUnit] limpia (solo DATOS, cero comandos)',
        mode: 'det',
        detail: 'Por el link de salida fluye exclusivamente List[GraphKnowledgeUnit] limpia (misma cardinalidad N → N). NO viaja ningún campo "operation" ni nombre de tabla: cómo escribirla en BD es propiedad del Target DB Connector siguiente.',
        params: ['granularity'],
        produces: 'List[GraphKnowledgeUnit] limpia hacia el Target DB Connector.'
      }
    ],
    edgeCase: '¿Y si dos elementos distintos de la lista (ej. u[0]=doc-transcript y u[1]=doc-dsx-legacy) traen el mismo claim? Ambos se conservan intactos porque pertenecen a file_id distintos y en Paso 5B confirman corroboración independiente.',
    physicalFreedom: 'Stage Remove Duplicates / Transformer en DataStage, ExecuteScript/Jolt en NiFi, o [dedup_intra_archivo(u) for u in units] en Python (como en e2e_lab/pipeline.py).'
  },

  'f4-stage-write': {
    mentalImage: 'Es un Target DB Connector puro (como DB Connector en DataStage o PutDatabaseRecord en NiFi): recibe List[GraphKnowledgeUnit] por su puerto de entrada y termina ahí el Paso 5A. Su propiedad Write Mode decide cómo reemplazar en disco cada file_id de la lista.',
    steps: [
      {
        title: '1. Recibir List[GraphKnowledgeUnit] limpia (solo datos)',
        mode: 'det',
        detail: 'Itera sobre cada elemento u de knowledge_units[] leyendo file_id, version, caso_uso, extractor_mode y sus 4 listas deduplicadas.',
        params: ['target_table'],
        produces: 'Lote de filas normalizadas listo para persistir en graph_facts_staging.'
      },
      {
        title: '2. Ejecutar transacción atómica según propiedad Write Mode (Replace WHERE file_id)',
        mode: 'store',
        detail: 'Para cada u en knowledge_units[] dentro de transacción: BEGIN → DELETE FROM graph_facts_staging WHERE file_id = u.file_id → INSERT u → COMMIT. Aquí termina el Paso 5A (sin flecha de salida hacia el Matcher).',
        params: ['target_table', 'write_mode'],
        produces: 'Hechos de todos los archivos de la corrida persistidos en disco con 0 residuos.'
      }
    ],
    edgeCase: 'Si entra v2 de un archivo con menos reglas que v1, el DELETE WHERE file_id previo borra las reglas viejas antes del INSERT.',
    physicalFreedom: 'Tablas SQL en PostgreSQL o DuckDB (graph_entities, graph_relations, graph_claims), o colección staging en MongoDB.'
  },

  'f4b-read-stage': {
    mentalImage: 'Es un Source DB Connector puro (SIN flecha de entrada de datos) que abre el Paso 5B: se despierta cuando Paso 5A terminó de actualizar uno o varios archivos del caso_uso, toma un candado sobre ese proyecto y lee TODOS los archivos acumulados de graph_facts_staging en una foto consistente.',
    steps: [
      {
        title: '1. Dispararse al cierre del lote de Paso 5A (o por evento) y tomar lock por caso_uso',
        mode: 'det',
        detail: 'En producción conviene dispararlo 1 sola vez al terminar el lote de archivos del caso_uso (en vez de recalcular 10 veces seguidas si llegaron 10 archivos). El lock exclusivo por caso_uso evita escrituras simultáneas en conflicto.',
        params: ['trigger_mode', 'concurrency_lock'],
        produces: 'Turno exclusivo para recalcular el subgrafo de UC-042.'
      },
      {
        title: '2. Ejecutar SELECT * FROM graph_facts_staging WHERE caso_uso = :uc',
        mode: 'store',
        detail: 'Aquí es donde el flujo pasa de 1 archivo (Paso 5A) al proyecto completo (Paso 5B): devuelve List[GraphKnowledgeUnit] reuniendo PDF + Excel + .dsx + los 4 repositorios acumulados en disco.',
        params: ['source_query'],
        produces: 'UseCaseKnowledgeSnapshot (List[GraphKnowledgeUnit]) listo para el Motor de Cruce.'
      }
    ],
    edgeCase: 'Separar 5A (Target DB por archivo) y 5B (Source DB por caso_uso) sigue el estándar de cualquier herramienta ETL y permite re-ejecutar el cruce global sin volver a llamar ningún LLM.',
    physicalFreedom: 'DB Source Connector en DataStage, QueryDatabaseTable / ExecuteSQL en NiFi, o consulta DuckDB/PostgreSQL en Python/Airflow.'
  },

  'f4-match': {
    mentalImage: 'Es un detective poniendo post-its en un corcho y trazando hilos: primero une con hilo azul los post-its que tienen exactamente el mismo nombre técnico; luego enlaza los cables entre repositorios; y por último marca con hilo rojo cuando dos fuentes dicen cosas opuestas sobre el mismo tema.',
    steps: [
      {
        title: '1. Fase A · Cruce determinista sobre entities[] (técnicas + conceptos libres)',
        mode: 'det',
        detail: 'Usa exclusivamente entities[] (sin columna anchors[] redundante), donde conviven anclas técnicas (is_anchor: true) y conceptos en lenguaje natural (is_anchor: false, ej. "Cartera castigada"). Agrupa por entity.name (GROUP BY), elige MODE(type) y consolida COUNT + ARRAY_AGG(file_id) para emitir graph_nodes.',
        params: ['weight_policy'],
        produces: 'Puente exacto entre documentos de negocio y código fuente en graph_nodes.'
      },
      {
        title: '2. Fase B · Ensamblaje multi-repo GitOps (100% determinista, cero inferencia)',
        mode: 'det',
        detail: 'Filtra extractor_mode = "AST_CODIGO" y separa relations[] por rol: PRODUCERS (rel.type = "EXPORTA"), CONSUMERS (rel.type = "REF_INFRA") y CICD_RULES (rel.type = "GLOB_TARGET"). Interpola variables compuestas (${cuenta}-${env}-${name_bucket_raw}) únicamente desde env/ o desde Options manuales del componente (extra_env_vars), ejecuta INNER JOIN (CONSUME) y GLOB sobre source_path (DESPLIEGA). Cualquier variable no definida (ej. ${alias_mora_bucket}) NO se infiere con LLM: se envía a la tabla unresolved_vars (UNDEFINED_VAR).',
        params: ['weight_policy'],
        produces: 'graph_edges (100% aristas deterministas) + tabla unresolved_vars para auditoría.'
      },
      {
        title: '3. Fase C · Comparación de claims (≠ AST_CODIGO vs == AST_CODIGO)',
        mode: 'det',
        detail: 'Agrupa todos los claims deduplicados por subject y separa explícitamente las fuentes de Negocio/Legacy (extractor_mode ≠ AST_CODIGO) contra el Código DEV (== AST_CODIGO). Con peso igual: si coinciden (ej. RN-01) se marca consistente; si una regla/fuente no tiene cobertura o contradice a DEV (ej. COD_SUC, ajustes_finmes.csv) crea una fila OPEN en graph_contradictions citando a ambos lados.',
        params: ['weight_policy'],
        produces: 'GraphUpsertPayload con graph_nodes, graph_edges y graph_contradictions.'
      }
    ],
    edgeCase: 'Si hay equivalencias semánticas entre una regla en español ("excluir cuentas castigadas") y un parámetro técnico (exclude_status: ["C"]), se puede añadir una fase opcional de validación asistida siempre exigiendo evidencia de ambos lados.',
    physicalFreedom: 'Un motor en Python/SQL (como en e2e_lab/pipeline.py con DuckDB) escribiendo luego a Neo4j, Memgraph, Amazon Neptune, o tablas nodos/aristas en PostgreSQL/DuckDB.'
  },

  // ======================= PASO 6 · CIERRE Y PURGA =======================
  'f6-join-ack': {
    mentalImage: 'Es el controlador de embarque antes de cerrar la puerta del avión: revisa en flow_runs la lista de pasos obligatorios según el tipo de archivo (4 para Excel, 3 para el resto) y solo marca "LISTO (INDEXED)" cuando todos firmaron OK para la MISMA versión.',
    steps: [
      {
        title: '1. Consultar qué pasos exige este tipo de archivo',
        mode: 'det',
        detail: 'Regla explícita por tipo: PDF/TXT/DSX/Código requieren [step_3_parent, step_4_dual, step_5_graph] en OK; EXCEL/CSV requieren además [step_2_sql] en OK.',
        params: ['steps_rule_by_type'],
        produces: 'Lista exacta de checkpoints requeridos.'
      },
      {
        title: '2. Verificar en flow_runs filtrando por (file_id, version)',
        mode: 'det',
        detail: 'Si todos los pasos requeridos están en OK para la versión vigente V, pasa a borrar el temporal de Staging (las unidades padre ya viven permanentes desde el Paso 3) y actualiza catalog_files con guarda WHERE _id=:id AND version=:v. Si alguno falló o venció el TTL (15 min), marca FAILED.',
        params: ['version_guard', 'join_key', 'stuck_ttl'],
        produces: 'Transición atómica PENDING → INDEXED (o FAILED).'
      }
    ],
    edgeCase: 'Si un worker muere a mitad de un archivo sin escribir en flow_runs, el control de TTL (15 min) detecta el bloqueo vencido y permite reintentar solo el paso faltante.',
    physicalFreedom: 'Un job programado (cron / Airflow sensor / Dagster / worker Python) ejecutando una consulta SQL sobre catalog_files + flow_runs.'
  },

  'f6-purge-worker': {
    mentalImage: 'Es el equipo de limpieza que recoge la orden "DELETED" y pasa por los 4 almacenes borrando cada rastro de ese file_id para que el buscador jamás responda usando un documento que el equipo eliminó ayer.',
    steps: [
      {
        title: '1. Tomar archivos marcados status = DELETED en catalog_files',
        mode: 'det',
        detail: 'Lee los registros que el Anti-Join del Paso 1 detectó como ausentes en la carpeta origen.',
        params: ['poll_query'],
        produces: 'Lista de file_id a purgar.'
      },
      {
        title: '2. Ejecutar DELETE WHERE file_id en todos los almacenes + recalcular subgrafo',
        mode: 'store',
        detail: 'Si era Excel, limpia las tablas listadas en sql_tables_to_clean[] (de flow_runs.tables_created[]); luego borra filas en parent_store/code_store, chunks_index y graph_facts_staging, y recalcula el subgrafo de caso_uso en graph_store para que no queden nodos ni contradicciones fantasma.',
        params: ['stores_purged'],
        produces: '0 registros huérfanos en todos los almacenes y subgrafo actualizado.'
      },
      {
        title: '3. Marcar status = PURGED con fecha de purga',
        mode: 'store',
        detail: 'Actualiza catalog_files conservando el historial de auditoría de cuándo se eliminó el archivo.',
        params: ['stores_purged'],
        produces: 'Ciclo de vida cerrado limpiamente.'
      }
    ],
    edgeCase: 'Todas las operaciones DELETE WHERE file_id son idempotentes: si el worker se reinicia a mitad de la purga, puede correr de nuevo sin error.',
    physicalFreedom: 'Worker asíncrono en Python/Node/Go ejecutando borrados por file_id contra las APIs o SQL de tus 4 almacenes.'
  },

  // ======================= CONSUMO (RUNTIME) =======================
  'c-planner': {
    mentalImage: 'Es el director de orquesta antes de tocar: primero le pregunta al catálogo qué archivos y qué tablas SQL existen hoy para UC-042, y según la pregunta decide qué músicos (SQL, Buscador Híbrido, Grafo) deben entrar a tocar en paralelo.',
    steps: [
      {
        title: '1. Lookup síncrono al Catálogo y flow_runs (sin adivinar tablas)',
        mode: 'det',
        detail: 'Antes de escribir una sola consulta SQL o filtro, pregunta a catalog_files + flow_runs.tables_created[] qué archivos están activos y qué tablas SQL reales existen para UC-042.',
        params: ['step_1_sync_lookup'],
        produces: 'Inventario real de tablas SQL y alcance de archivos.'
      },
      {
        title: '2. Planificar y lanzar consultas en paralelo según el tipo de pregunta',
        mode: 'llm',
        detail: 'Traduce la pregunta en consultas especializadas: (a) SQL exacto para conteos/listados de Excels; (b) búsqueda híbrida BM25 + HNSW en chunks_index filtrada por caso_uso; (c) recorrido de 2 saltos en el Grafo incluyendo contradicciones abiertas.',
        params: ['step_1_sync_lookup'],
        produces: 'Plan de consultas paralelas sobre los almacenes adecuados.'
      }
    ],
    edgeCase: 'Si el usuario pregunta solo sobre código, no necesita inventar un SELECT en SQL; el planificador activa solo los almacenes útiles.',
    physicalFreedom: 'Agente con tool-calling (LangGraph, PydanticAI, CrewAI, o un orquestador propio con OpenAI/Anthropic/Ollama API).'
  },

  'c-verifier': {
    mentalImage: 'Es un editor riguroso antes de publicar una noticia: no se queda con recortes ni descarta conexiones; lee el 100% de los Padres Principales (F3), agrega los Padres Vecinos conectados por el Grafo (F4), marca qué títulos coinciden con la pregunta (F5) y publica ambos lados de cualquier contradicción relevante.',
    steps: [
      {
        title: '1. Expandir Padres Principales (F3) + señalización genérica por title (F5)',
        mode: 'det',
        detail: 'Toma todos los distinct_parent_ids devueltos por el Buscador Híbrido (RRF) y recupera el 100% de content_text en parent_store. Evalúa cuántos expanded_terms aparecen en parent_store.title para etiquetar influencia (ALTA_INFLUENCIA / MEDIA_INFLUENCIA / CONTEXTO_BASE) sin descartar ninguno.',
        params: ['step_1b_parent_expand'],
        produces: 'Bloque A completo + índice genérico de títulos (Bloque C).'
      },
      {
        title: '2. Cruce real Padres × Grafo 1-hop + filtro de contradicciones relevantes',
        mode: 'det',
        detail: 'Usa neighbor_nodes, edges y linked_files de Fuente 4 para expandir Padres Vecinos (GRAPH_1HOP) en parent_store (Bloque B2), adjunta las tripletas relacionales literales (Bloque B1) y filtra graph_contradictions por relevancia (sujeto o file_id activo, Bloque D).',
        params: ['step_2_graph_title_merge'],
        produces: 'Bloques B1, B2 y D listos para el prompt sin recortes.'
      },
      {
        title: '3. Consolidar el 100% del contexto sin recortes con peso igual',
        mode: 'llm',
        detail: 'Concatena A + B1 + B2 + C + D sin recorte de caracteres y los envía al LLM sintetizador con regla estricta: dar mayor peso estructural a ALTA_INFLUENCIA sin ignorar el resto, aprovechar conexiones del grafo y exponer ambos lados de cada contradicción relevante con citas.',
        params: ['step_1b_parent_expand', 'step_2_graph_title_merge'],
        produces: 'Respuesta completa con citas primarias (PRIMARY_RRF) y vecinas (GRAPH_1HOP).'
      }
    ],
    edgeCase: 'Si no existen padres vecinos 1-hop o contradicciones relevantes para la consulta, esos bloques simplemente quedan vacíos sin romper el armado ni inventar datos.',
    physicalFreedom: 'Lógica determinista en Python/TypeScript (lookup SQL en parent_store + cruce de grafo + concatenación íntegra) combinada con cualquier LLM de ventana amplia.'
  }
};

export function getLogicPlaybookForNode(node, canon, flowId, props) {
  const direct = LOGIC_PLAYBOOK[node.id] || LOGIC_PLAYBOOK[canon];
  if (direct) return direct;

  // Fallback limpio y estructurado (nunca vacío) para nodos auxiliares o etapas internas sin entrada dedicada
  const paramNames = (props || []).map((p) => p.param);
  return {
    mentalImage: `Piensa en "${node.title}" como una estación de responsabilidad única dentro de este flujo: toma un paquete validado de la etapa anterior, aplica una transformación específica y entrega un resultado predecible al siguiente paso.`,
    steps: [
      {
        title: '1. Recibir el paquete de entrada validado',
        mode: 'det',
        detail: 'Lee únicamente los campos del contrato de entrada (ver pestaña Contratos E/S) sin acoplarse al formato interno de otros pasos.',
        params: paramNames.slice(0, 2),
        produces: 'Datos de entrada listos para operar.'
      },
      {
        title: '2. Ejecutar la responsabilidad de esta etapa',
        mode: node.kind === 'runtime' ? 'llm' : node.kind?.startsWith('store') ? 'store' : 'det',
        detail: node.plainRole,
        params: paramNames,
        produces: 'Resultado procesado o persistido según el rol del bloque.'
      },
      {
        title: '3. Emitir salida trazable hacia la siguiente estación',
        mode: 'det',
        detail: 'Propaga la identidad del archivo (file_id, version) junto con los campos producidos aquí para mantener trazabilidad de punta a punta.',
        params: [],
        produces: 'Contrato de salida listo para la siguiente etapa.'
      }
    ],
    edgeCase: 'Si ocurre un fallo en un archivo puntual, el error queda aislado a ese file_id (registrado en flow_runs) sin detener el resto del lote.',
    physicalFreedom: 'Esta lógica puede implementarse como una función Python/TypeScript, un procesador de Apache NiFi, un stage de DataStage o una tarea de Airflow/Spark.'
  };
}
