// =========================================================================
// DICCIONARIO DE CAMPOS DE LOS CONTRATOS (AI-DLC · Definition of Done de un campo)
// -------------------------------------------------------------------------
// Regla de calidad: ningún campo que viaja por un link puede quedar con una
// descripción genérica. Cada campo responde 4 preguntas en palabras simples:
//   que     → ¿Qué es? (significado de negocio / técnico simple)
//   origen  → ¿De dónde sale? (lo escribe una persona, lo hereda de otro paso o lo calcula esta caja)
//   valores → ¿Qué valores puede tomar? (dominio) y cuándo cambia
//   uso     → ¿Para qué se usa? ¿Quién lo lee después y qué pasaría sin él?
// Campos anidados se documentan como "padre[].hijo".
// =========================================================================

const F = (que, origen, valores, uso) => ({ que, origen, valores, uso });

export const FIELD_DOCS = {
  // ---------------- IDENTIDAD DEL ARCHIVO (nace en Paso 1) ----------------
  file_id: F(
    'Identificador estable del archivo dentro del sistema (la "cédula" del archivo).',
    'NO es aleatorio ni lo genera este paso. Lo crea el Paso 1 (Detector de Cambios) UNA sola vez, la primera vez que ve la pareja (origen, source_path), y lo guarda como _id en catalog_files. Todos los pasos siguientes solo lo copian.',
    'Texto único y estable. Se mantiene igual entre versiones del mismo archivo (v1, v2…). Si el archivo se renombra o mueve, se considera otro archivo: nuevo file_id (y el viejo pasa a DELETED).',
    'Es la llave que une todo: con ella se reemplazan filas sin duplicar (DELETE WHERE file_id), se registra el avance en flow_runs y se purgan los rastros si el archivo se borra.'
  ),
  _id: F(
    'Llave primaria del registro en catalog_files; es el mismo valor que file_id.',
    'Generado por el Paso 1 la primera vez que detecta el archivo (regla determinista sobre origen + source_path).',
    'Único por archivo; no cambia entre versiones.',
    'En el resto de contratos aparece como file_id; aquí se llama _id porque es la llave de la tabla.'
  ),
  version: F(
    'Número de versión del contenido del archivo.',
    'Lo calcula el Paso 1: empieza en 1 y suma +1 cada vez que la huella (checksum) cambia. Los demás pasos solo lo copian.',
    'Entero ≥ 1. No cambia si el archivo no se edita.',
    'Evita mezclar versiones: cada paso registra su avance para una versión concreta, y el Paso 6 solo cierra si todo corresponde a la versión vigente (un trabajo lento de v1 nunca pisa a v2).'
  ),
  caso_uso: F(
    'Proyecto o iniciativa a la que pertenece el archivo (ej. UC-042).',
    'Lo escribe una PERSONA en el Registro de Fuentes (sources_registry) al configurar las carpetas. No lo deduce ningún LLM. Se hereda a cada archivo encontrado en esas carpetas.',
    'Código del caso de uso configurado (ej. "UC-042"). Solo cambia si el equipo reconfigura la carpeta.',
    'Separa la información de proyectos distintos: búsquedas, grafo y respuestas filtran por caso_uso para no mezclar iniciativas.'
  ),
  use_case: F(
    'Mismo concepto que caso_uso (nombre en inglés usado por el grafo y el consumo).',
    'Heredado de caso_uso del catálogo.',
    'Código del caso de uso (ej. "UC-042").',
    'Filtra el subgrafo o la consulta al proyecto correcto.'
  ),
  origen: F(
    'Sistema de donde viene el archivo.',
    'Lo define la persona en el Registro de Fuentes al configurar cada carpeta.',
    '"SharePoint" | "Carpeta Código".',
    'Junto con source_path forma la identidad del archivo y permite saber a qué conector volver a leer.'
  ),
  tipo: F(
    'Formato del archivo, que decide qué procesos le aplican.',
    'Lo asigna el lector de carpeta según la extensión configurada (regla fija, sin IA).',
    '"PDF" | "EXCEL" | "CSV" | "TRANSCRIPT" | "DSX" | "TERRAFORM" | "YAML" | "SQL". No cambia entre versiones.',
    'Cada paso filtra por tipo (ej. el Paso 2 solo toma EXCEL/CSV) y el Paso 6 sabe qué pasos exigir antes de cerrar.'
  ),
  source_path: F(
    'Ruta original del archivo en SharePoint o en la carpeta de código.',
    'La lee el conector al listar la carpeta.',
    'Ruta de texto. Si cambia (renombre/movimiento) se trata como archivo nuevo.',
    'Permite citar la fuente exacta en las respuestas y abrir el documento original.'
  ),
  checksum: F(
    'Huella digital del contenido (SHA-256).',
    'La calcula el Paso 1 leyendo los bytes del archivo.',
    'Texto "sha256:…". Cambia solo si cambia el contenido (no la fecha).',
    'Decide si el archivo cambió: igual → no se reprocesa; distinto → nueva versión.'
  ),
  checksum_match: F(
    'Indica si la huella actual es idéntica a la guardada.',
    'Calculado por el Detector de Cambios del Paso 1.',
    'true | false.',
    'Si es true y el archivo ya estaba INDEXED, el flujo termina (no se ejecuta nada más).'
  ),
  staging_uri: F(
    'Ruta de la copia temporal congelada del archivo (zona Staging).',
    'La crea el Paso 1 al descargar el archivo una sola vez; se guarda en catalog_files y los Pasos 2..5 la reciben de ahí.',
    'Ruta "staging://{caso}/{file_id}/v{version}/{nombre}". Se vuelve NULL cuando el Paso 6 cierra y borra la copia.',
    'Todos los pasos leen exactamente los mismos bytes de la misma versión, sin volver a conectarse a SharePoint.'
  ),
  file_uri: F(
    'Ruta al archivo de código dentro de la carpeta de repositorios.',
    'La obtiene el Lector de Carpetas de Código al recorrer las rutas configuradas.',
    'Ruta "file://repos/…".',
    'Permite al parser abrir el archivo de código exacto.'
  ),
  status: F(
    'Semáforo global del archivo en catalog_files.',
    'Lo escriben solo dos pasos: el Paso 1 (PENDING o DELETED) y el Paso 6 (INDEXED, FAILED o PURGED).',
    'PENDING (falta procesar) → INDEXED (todo OK) | FAILED (algún paso falló) · DELETED (ya no existe) → PURGED (rastros borrados).',
    'Le dice a cada paso qué trabajo hay pendiente y al Paso 1 qué puede omitir mañana.'
  ),
  action: F(
    'Acción decidida por el Detector de Cambios.',
    'Calculada por el Paso 1.',
    '"STOP_NOOP" (no hacer nada).',
    'Deja explícito que el archivo termina aquí y no dispara pasos siguientes.'
  ),
  reason: F(
    'Motivo por el que el archivo se marca como borrado.',
    'Calculado por el Paso 1 al comparar el inventario del lote con el catálogo.',
    '"MISSING_IN_BATCH" (estaba antes y hoy no aparece en la carpeta).',
    'Trazabilidad: explica por qué se ordenó la limpieza.'
  ),
  note: F(
    'Comentario explicativo para la persona que lee el contrato.',
    'Texto fijo del ejemplo.',
    'Texto libre.',
    'Solo didáctico; no lo usa ningún proceso.'
  ),

  // ---------------- CONFIGURACIÓN (Registro de Fuentes) ----------------
  root_path: F(
    'Carpeta raíz de SharePoint que el conector debe recorrer.',
    'La escribe una persona en el Registro de Fuentes.',
    'Ruta de carpeta.',
    'Delimita qué archivos pertenecen al proyecto.'
  ),
  root_paths: F(
    'Carpetas que el equipo marcó explícitamente como "repositorio de código".',
    'Las escribe una persona en el Registro de Fuentes.',
    'Lista de rutas.',
    'El lector las recorre como carpetas normales (sin ramas ni commits).'
  ),
  file_pattern: F(
    'Extensiones que acepta este conector.',
    'Las configura la persona por conector.',
    'Ej. "*.pdf, *.svg" o "*.xlsx, *.csv".',
    'Garantiza que cada conector solo deje pasar su tipo de archivo.'
  ),
  ignore_dirs: F(
    'Subcarpetas que el lector de código debe saltar.',
    'Configuradas por la persona.',
    'Ej. [".git", "node_modules"].',
    'Evita indexar archivos internos o librerías de terceros.'
  ),
  ignore: F(
    'Patrones de archivos a ignorar (temporales).',
    'Configurado por la persona.',
    'Ej. ["~$*", "*.tmp"].',
    'Evita procesar archivos de bloqueo o temporales de Office.'
  ),
  batch_paths: F(
    'Inventario completo de rutas encontradas en esta corrida.',
    'Lo arma el conector al listar la carpeta.',
    'Lista de rutas; cambia en cada corrida.',
    'Se compara contra el catálogo para detectar archivos borrados.'
  ),
  candidate: F(
    'Ficha de un archivo encontrado al listar la carpeta.',
    'La arma el listador del subflujo.',
    'Objeto con ruta y fecha de modificación.',
    'Es la unidad que el iterador procesa archivo por archivo.'
  ),
  source_type: F(
    'Tipo de raíz configurada.',
    'Definido por la persona en el registro.',
    '"CARPETA_CODIGO".',
    'Indica que la carpeta se trata como repositorio de código.'
  ),
  total_files: F(
    'Cantidad de archivos encontrados en el recorrido.',
    'Calculado por el listador.',
    'Entero ≥ 0.',
    'Control de completitud del inventario.'
  ),
  relative_path: F(
    'Ruta del archivo relativa a la raíz del repositorio.',
    'Calculada por el listador de código.',
    'Ruta de texto.',
    'Permite citar el archivo exacto y armar file_uri.'
  ),

  // ---------------- PASO 2 · TABLAS ----------------
  sheets_count: F(
    'Total de hojas (pestañas) que tenía el archivo (tabulares + omitidas).',
    'Lo calcula el Lector de Hojas al abrir el libro. En CSV siempre es 1.',
    'Entero ≥ 1. Puede cambiar si la nueva versión agrega o quita hojas.',
    'Control de completitud: tables.length + skipped_non_tabular_sheets.length = sheets_count.'
  ),
  skipped_non_tabular_sheets: F(
    'Nombres de las hojas del Excel que eran texto libre sin estructura de tabla.',
    'Detectado por el Lector de Hojas cuando ninguna fila tiene al menos 2 columnas de datos.',
    'Lista de nombres de hoja (puede ser vacía [] si todas las hojas eran tablas).',
    'Evita que una hoja de notas sueltas rompa la carga SQL; esas hojas igual se indexan como texto en el Paso 3 y Paso 5.'
  ),
  tables: F(
    'Lista de tablas listas para cargar: una por cada hoja.',
    'La arma el Lector de Hojas recorriendo hoja por hoja.',
    'Lista con sheets_count elementos.',
    'Es el contenido real que se insertará en la Base de Tablas SQL.'
  ),
  'tables[].sheet_name': F(
    'Nombre original de la hoja en el Excel.',
    'Leído del archivo.',
    'Texto (en CSV: "default").',
    'Trazabilidad: permite decir "este dato vino de la hoja X".'
  ),
  'tables[].table_name': F(
    'Nombre de la tabla SQL donde se guardará la hoja.',
    'Calculado con una regla fija configurada: tbl_{archivo}_{hoja} (sin IA).',
    'Texto en snake_case. Es estable entre versiones si la hoja no cambia de nombre.',
    'Indica a la Base SQL qué tabla crear/reemplazar y luego queda registrado para que Consumo la encuentre.'
  ),
  'tables[].header_row': F(
    'Fila donde el lector encontró los títulos reales de las columnas.',
    'Detectada por el lector saltando filas vacías o notas combinadas.',
    'Entero ≥ 1.',
    'Hace visible por qué se ignoraron las primeras filas (ej. una nota de Juan arriba de la tabla).'
  ),
  'tables[].columns': F(
    'Nombres limpios de las columnas de negocio de la hoja.',
    'Calculados por el lector: toma los títulos y los normaliza (minúsculas, sin tildes ni espacios).',
    'Lista de textos.',
    'Definen el esquema de la tabla SQL (CREATE TABLE).'
  ),
  'tables[].rows': F(
    'Las filas reales de datos de la hoja.',
    'Leídas del archivo por el lector.',
    'Lista de objetos {columna: valor}.',
    'Es lo que efectivamente se inserta en SQL. Las columnas técnicas file_id y version las agrega la Base SQL al insertar.'
  ),
  result: F(
    'Resultado final del trabajo de este paso para esta versión del archivo.',
    'Lo decide la caja que hizo el trabajo (aquí, la Base SQL al terminar la transacción).',
    '"OK" (todo se guardó) | "FAILED" (no se guardó nada; se deshizo la transacción). Se reescribe si el paso se reintenta.',
    'El Registro de Pasos lo guarda en flow_runs; el Paso 6 solo cierra el archivo como INDEXED si todos los pasos requeridos están en OK.'
  ),
  error: F(
    'Explicación del fallo cuando result = FAILED.',
    'La genera la caja que falló (mensaje técnico resumido).',
    'null si result = OK; texto si result = FAILED.',
    'Permite a quien opera saber qué corregir sin revisar logs, y al Paso 6 marcar FAILED con motivo.'
  ),
  finished_at: F(
    'Fecha y hora en que terminó el trabajo.',
    'La pone la caja al terminar.',
    'Fecha-hora ISO.',
    'Seguimiento del avance y de cuánto tardó cada paso.'
  ),
  tables_created: F(
    'Lista de tablas SQL que quedaron guardadas para este archivo.',
    'La arma la Base SQL al confirmar la transacción (vacía si falló).',
    'Lista; se reescribe completa en cada nueva versión.',
    'Se guarda en flow_runs para que Consumo sepa qué tablas consultar y el Paso 6 sepa qué tablas limpiar si el archivo se borra.'
  ),
  'tables_created[].sheet': F('Hoja del Excel de donde salió la tabla.', 'Copiado de tables[].sheet_name.', 'Texto.', 'Trazabilidad hoja → tabla.'),
  'tables_created[].sql_table': F('Nombre real de la tabla SQL creada.', 'Copiado de tables[].table_name tras el COMMIT.', 'Texto.', 'Consumo la usa para armar el SELECT; la purga para borrar filas.'),
  'tables_created[].rows_inserted': F('Filas insertadas en esa tabla.', 'Contado por la Base SQL.', 'Entero ≥ 0.', 'Control de calidad: permite comparar contra las filas leídas.'),
  step: F(
    'Nombre del paso que reporta su avance.',
    'NO viaja desde otra caja: es una constante que se configura en el Registro de Pasos de cada flujo.',
    '"step_2_sql" | "step_3_parent" | "step_4_dual" | "step_5_graph". Fijo por flujo.',
    'Junto con file_id y version forma la llave de flow_runs; el Paso 6 busca estos nombres para saber si ya están todos.'
  ),
  table: F(
    'Tabla de destino donde se escribe el registro.',
    'Configurado en la caja que escribe.',
    'Ej. "chunks_index" o "flow_runs".',
    'Deja explícito en qué tabla queda el dato.'
  ),

  // ---------------- PASO 3 · ÍNDICE DUAL ----------------
  parents: F(
    'Lista de todas las unidades "padre" encontradas dentro de este archivo (1 archivo → N unidades padre).',
    'La arma el parser del Paso 3 recorriendo todas las secciones (PDF), hojas (Excel), stages (.dsx) o módulos (Código) del archivo.',
    'Lista con 1 o más objetos {parent_id, title, text}. Cambia si la nueva versión agrega o edita secciones.',
    'El Chunker recorre esta lista para cortar cada padre en fragmentos hijos (chunk_id) conservando su parent_id.'
  ),
  'parents[].parent_id': F(
    'Identificador único de esta unidad padre dentro del archivo.',
    'Generado por la función determinista compartida build_parents() (Paso 3 y Paso 5). En código incluye índice ordinal (ej. fn1) para evitar colisiones entre funciones como _foo y foo.',
    'Texto estable (ej. "par_pdf_sec1", "par_xls_hoja1", "par_repo01_fn1_uc042_tf").',
    'Queda guardado en cada fragmento del buscador para poder traer esta unidad entera desde el Paso 5 al responder (0 parent_id huérfanos).'
  ),
  'parents[].title': F(
    'Encabezado o nombre legible de esta unidad padre.',
    'Leído directamente del título de sección, nombre de hoja, stage o módulo.',
    'Texto (ej. "Sección 2: Reglas de Negocio (p.2)").',
    'Sirve para el Context Retrieval (sobre del fragmento) y para citar la ubicación exacta en la respuesta.'
  ),
  'parents[].text': F(
    'Texto completo de esta unidad padre antes de cortarlo en fragmentos.',
    'Extraído de forma determinista por el parser del archivo.',
    'Texto estructurado (Markdown o código fuente).',
    'Es la materia prima que el Chunker divide en pedacitos cortos.'
  ),
  parent_id: F(
    'Identificador de la unidad "padre" completa a la que pertenece un fragmento.',
    'Lo asigna el parser: en documentos = sección/página; en código = módulo/archivo.',
    'Texto "par_{archivo}_{unidad}".',
    'Al responder, se usa para traer la sección o archivo completo y no responder con un fragmento cortado.'
  ),
  parent_unit: F(
    'Tipo de unidad padre.',
    'Asignado por el parser según el tipo de archivo.',
    'SECCION_PDF | HOJA_EXCEL | STAGE_DSX | ARCHIVO_MODULO_TF.',
    'Hace explícito que el "padre" no es igual en documentos que en código.'
  ),
  chunk_id: F(
    'Identificador de un fragmento corto indexado.',
    'Generado por el Chunker al cortar cada padre.',
    'Texto único.',
    'Es la fila que devuelve el buscador.'
  ),
  chunks: F(
    'Lista de todos los fragmentos cortos (hijos) generados a partir de los parents[] del archivo (1 o más por cada padre).',
    'La arma el Cortador (Prosa o AST) dividiendo cada unidad padre y conservando siempre su parent_id.',
    'Lista con 1 o más objetos {chunk_id, parent_id, ...}.',
    'Garantiza coherencia de cardinalidad: 1 archivo → N parents[] → M chunks[] que se enriquecen, tokenizan, vectorizan y guardan en lote.'
  ),
  'chunks[].chunk_id': F('Identificador único del fragmento hijo.', 'Generado por el Cortador (chk_{parent_id}_{n}).', 'Texto único dentro del archivo.', 'Llave primaria de cada fila en chunks_index.'),
  'chunks[].parent_id': F('Unidad padre a la que pertenece este fragmento.', 'Copiado de parents[].parent_id.', 'Texto estable con índice ordinal en código.', 'Permite expandir el fragmento a su sección/función completa en Consumo (Almacén 5).'),
  'chunks[].raw_text': F('Texto original del fragmento antes de agregar la cabecera de contexto.', 'Cortado por el Cortador respetando fronteras sintácticas o párrafos.', 'Texto.', 'Se conserva intacto para mostrar citas fieles.'),
  'chunks[].text': F('Texto enriquecido del fragmento (cabecera Context Retrieval + cuerpo).', 'Generado por el paso 2 (Sobre + resumen LLM 1–2 líneas).', 'Texto.', 'Es lo que entra al Tokenizador BM25 y al Modelo de Embeddings.'),
  'chunks[].doc_len': F('Cantidad de palabras del fragmento enriquecido.', 'Contado por el Tokenizador BM25.', 'Entero ≥ 1.', 'BM25 lo usa en Consumo para normalizar puntajes por longitud.'),
  'chunks[].postings': F('Términos del fragmento y su frecuencia (tf).', 'Calculado por el Tokenizador BM25.', 'Lista {term, tf}.', 'Alimenta el índice invertido para búsquedas por palabra exacta.'),
  'chunks[].vector_preview': F('Vista previa del vector numérico generado para este fragmento.', 'Calculado por el modelo de embeddings (dim = 1024).', 'Lista de floats L2-normalizados.', 'Se indexa en HNSW para búsqueda semántica.'),
  title: F('Título de la sección extraída.', 'Leído del documento.', 'Texto.', 'Da contexto al fragmento y a la cita.'),
  alert: F('Nota de advertencia escrita en una celda del Excel.', 'Leída de la columna de notas.', 'Texto libre.', 'Se indexa para que preguntas sobre riesgos la encuentren.'),
  stage: F('Nombre del Stage del job .dsx.', 'Leído del .dsx.', 'Texto.', 'Unidad padre en jobs legacy.'),
  symbol: F('Símbolo de código (módulo, recurso).', 'Leído por el parser de código.', 'Texto.', 'Permite buscar y enlazar por nombre técnico.'),
  operation: F('Forma de escribir en la tabla.', 'Configurado.', '"DELETE_WHERE_FILE_ID_THEN_INSERT".', 'Reemplazo sin duplicados al llegar una nueva versión.'),
  vector_dim: F('Tamaño del vector de significado.', 'Definido por el modelo de embeddings configurado.', 'Entero (ej. 1024).', 'Debe coincidir con el índice vectorial.'),
  indexes_updated: F(
    'Los 3 índices internos que la tabla chunks_index actualiza al guardar los fragmentos: B-Tree (llaves exactas), BM25 (tabla invertida léxica) y HNSW (grafo vectorial semántico).',
    'Calculado automáticamente por el motor de la base al insertar cada fila (abre Pasos internos de Cortador+Resumen+Índices para ver los 3 por separado).',
    '["B-Tree", "BM25", "HNSW"]. B-Tree ordena (caso_uso, file_id) para filtrar y borrar rápido; BM25 mapea palabra → (chunk_id, tf, doc_len); HNSW enlaza vectores float[1024] por vecinos cercanos.',
    'Confirma que cada fragmento ya es consultable en Consumo por filtro exacto (B-Tree), código/palabra literal (BM25) y significado (HNSW).'
  ),
  raw_text: F('Texto original del fragmento.', 'Cortado por el Chunker.', 'Texto.', 'Es lo que se indexa y se cita.'),
  text: F('Texto del fragmento o de la pregunta.', 'Según el link: del Chunker o del usuario.', 'Texto.', 'Base de la búsqueda.'),
  context_source: F('De dónde salió la cabecera de contexto.', 'Calculado por Context Retrieval.', '"sobre" | "sobre + llm_1_linea".', 'Transparencia: indica si intervino un LLM.'),
  doc_len: F('Cantidad de palabras del fragmento.', 'Contado por el tokenizador BM25.', 'Entero.', 'BM25 lo usa para no favorecer textos largos.'),
  postings: F('Palabras del fragmento y cuántas veces aparece cada una.', 'Calculado por el tokenizador BM25.', 'Lista {term, tf}.', 'Es lo que permite la búsqueda por palabra exacta.'),
  index_target: F('Índice donde se guarda el vector.', 'Configurado.', 'Nombre del índice.', 'Ubica la escritura vectorial.'),

  // ---------------- PASO 4 · GRAFO ----------------
  ext: F('Extensión del archivo de código.', 'Leída del nombre.', '.tf | .yaml | .sql | .yml.', 'Elige el parser correcto.'),
  doc_kind: F('Clase de documento detectada.', 'Regex + LLM del extractor.', 'ESPECIFICACION_NEGOCIO | CONTEXTO_BASE | …', 'Si es solo contexto, no se esperan reglas (listas vacías válidas).'),
  regex_anchors: F(
    'Nombres técnicos exactos encontrados por patrón fijo (sin IA).',
    'Capa 1 determinista (Regex/NER) del extractor sobre el texto del documento.',
    'Lista de códigos/tablas/archivos (puede ser vacía [] si el texto no nombra artefactos técnicos).',
    'Anclas seguras para cruzar documentos con el código fuente sin ambigüedad.'
  ),
  entities: F(
    'Entidades de conocimiento mencionadas explícitamente en el documento.',
    'Capa 2 (LLM con ontología ligera) del Extractor de Conocimiento.',
    'Lista de objetos {name, type} (vacía [] en secciones sin contenido relevante).',
    'Se convierten en nodos del Grafo de Relaciones para conectar documentos, actas y código.'
  ),
  'entities[].name': F('Nombre de la entidad detectada.', 'Extraído del texto del documento.', 'Texto (ej. T_CRED_SALDOS, RN-01, Core Cartera).', 'Identifica el nodo en el grafo y permite cruzarlo con otras fuentes.'),
  'entities[].type': F('Categoría dentro de la ontología ligera.', 'Clasificado por el extractor según el catálogo fijo.', 'FUENTE | PROCESO | REGLA | DECISION | RIESGO | GLOSARIO | ANCLA_TECNICA.', 'Evita el "todo o nada": permite modelar reglas, acuerdos, riesgos y contexto en el mismo grafo.'),
  'entities[].is_anchor': F('Indica si la entidad es un ancla técnica exacta (detectada sin IA por Regex/custom o AST) o un concepto en lenguaje natural (LLM).', 'Asignado por el extractor del Paso 5A al unificar el barrido determinista dentro de entities[].', 'true (código exacto, tabla, archivo) | false (concepto en lenguaje natural).', 'Elimina la columna redundante anchors[]: un solo arreglo entities[] contiene TODOS los nodos del archivo distinguiendo su origen exacto.'),
  relations: F(
    'Conexiones explícitas entre dos entidades (tripletes sujeto → relación → objeto).',
    'Capa 2 (LLM con ontología ligera) a partir de lo que afirma el documento.',
    'Lista de objetos {from, type, to} (puede ser vacía []).',
    'Forman las aristas del Grafo para responder preguntas encadenadas (dependencias e impactos).'
  ),
  'relations[].from': F('Entidad origen de la relación.', 'Extraída del documento.', 'Nombre de entidad.', 'Punto de partida de la arista en el grafo.'),
  'relations[].type': F('Tipo de relación entre ambas entidades.', 'Catálogo cerrado configurado en la ontología.', 'CONSUME | FILTRA | DEPENDE_DE | DECIDIO | BLOQUEADO_POR | DEFINE.', 'Da significado preciso al vínculo en el grafo.'),
  'relations[].to': F('Entidad destino de la relación.', 'Extraída del documento.', 'Nombre de entidad.', 'Punto de llegada de la arista en el grafo.'),
  claims: F(
    'Afirmaciones verificables extraídas del documento, siempre con cita literal.',
    'Capa 2 (LLM con ontología ligera); nunca inventa si el texto no lo dice.',
    'Lista de objetos {kind, subject, statement, evidence_quote, location} (vacía [] en portadas o relleno).',
    'El Motor de Cruce compara afirmaciones sobre la misma entidad para detectar contradicciones entre fuentes.'
  ),
  'claims[].file_id': F('Archivo que emitió esta afirmación.', 'Propagado desde knowledge_units[].file_id al aplanar los claims hacia el Comparador de Contradicciones (mte-1).', 'file_id estable del catálogo.', 'Indispensable para comparar file_a != file_b y citar qué archivo afirma cada postura.'),
  'claims[].extractor_mode': F('Modo del extractor que produjo esta afirmación.', 'Propagado desde knowledge_units[].extractor_mode al aplanar claims en mte-1.', '"ONTOLOGIA_LLM" | "DETERMINISTA_EXCEL" | "AST_DSX" | "AST_CODIGO".', 'Permite al Comparador cruzar afirmaciones de documentos/legacy contra afirmaciones del código DEV.'),
  'claims[].kind': F('Naturaleza de la afirmación.', 'Catálogo de la ontología ligera.', 'REGLA | DECISION | RIESGO | GLOSARIO | DEPENDENCIA.', 'Permite distinguir un acuerdo de reunión de una regla o un riesgo operativo.'),
  'claims[].subject': F('Entidad sobre la cual habla la afirmación.', 'Extraída del documento.', 'Nombre de entidad (ej. RN-01, COD_SUC, ajustes_finmes.csv).', 'Llave para agrupar y comparar lo que dicen distintas fuentes sobre el mismo tema.'),
  'claims[].statement': F('Resumen corto y claro de lo que afirma el documento.', 'Redactado por el extractor fiel al texto.', 'Frase corta.', 'Se muestra en el Grafo y en las tablas de contradicciones.'),
  'claims[].evidence_quote': F('Cita textual exacta copiada del documento.', 'Copiada literalmente del texto original.', 'Frase literal.', 'Garantiza trazabilidad y frena alucinaciones: si no hay cita literal, se descarta.'),
  'claims[].location': F('Dónde aparece esa cita dentro del archivo.', 'Página (PDF) o marca de tiempo (transcript).', 'Ej. "p.2" o "min 18:05".', 'Permite al usuario verificar la fuente en segundos.'),
  sources_declared: F('Fuentes de datos que el documento dice usar.', 'Extractor híbrido (con cita).', 'Lista (puede ser vacía).', 'Se cruzan con Excel y código para hallar faltantes.'),
  rules_declared: F('Reglas de negocio citadas literalmente.', 'Extractor híbrido con cita y página.', 'Lista (puede ser vacía).', 'Se comparan con el código para detectar contradicciones.'),
  extractor_mode: F(
    'Indica qué tecnología tradujo este archivo al contrato canónico GraphKnowledgeUnit.',
    'Constante fija emitida por cada uno de los 4 extractores del Paso 4.',
    '"ONTOLOGIA_LLM" (PDF/TXT) | "DETERMINISTA_EXCEL" | "AST_DSX" | "AST_CODIGO".',
    'Justificación del esquema: permite que los 4 extractores compartan EXACTAMENTE el mismo contrato de salida, pero conservando trazabilidad de si un hecho salió de un parser determinista o de un LLM.'
  ),
  anchors: F(
    'Lista plana de nombres técnicos exactos (anclas) encontrados de forma 100% determinista en el archivo.',
    'En PDF/TXT sale de los 4 patrones Regex base + cualquier patrón/término custom que el equipo ingrese explícitamente en la configuración (sin IA). En Excel/.dsx/Código sale de columnas físicas y nodos AST.',
    'Lista de códigos exactos (ej. ["T_CRED_SALDOS", "COD_SUC", "dev_raw_cartera_uc042"]). Puede ser [] si ningún patrón coincide (en cuyo caso el LLM extrae entidades libres en entities[]).',
    'Justificación del esquema: es la llave exacta de empate (join) para unir PDFs, Excels y código sin ambigüedad.'
  ),
  files_in_snapshot: F(
    'Cantidad total de archivos del caso_uso reunidos en el snapshot antes de cruzar.',
    'Contado por Acumular y Deduplicar Hechos (Carril 3) al tomar el lock del caso_uso.',
    'Entero ≥ 1.',
    'Confirma que el cruce evalúa el proyecto completo (no solo el último archivo que llegó).'
  ),
  dedup_claims_removed: F(
    'Cantidad de afirmaciones (claims) duplicadas eliminadas antes de cruzar.',
    'Calculado al deduplicar por (file_id, subject, statement) en el Carril 3.',
    'Entero ≥ 0.',
    'Hallazgo validado en el E2E: evita que ventanas solapadas de un transcript generen pares de contradicciones repetidos.'
  ),
  job: F('Nombre del job legacy.', 'Parser .dsx.', 'Texto.', 'Nodo del grafo.'),
  filters: F('Filtros exactos del job legacy.', 'Parser .dsx.', 'Lista de condiciones.', 'Se comparan con el código nuevo.'),
  ast_type: F('Tipo de árbol sintáctico generado.', 'Parser de código.', 'HclModuleAST | YamlAST | WorkflowAST.', 'Indica cómo interpretar el árbol.'),
  exports: F('Valores que el archivo publica para otros repos.', 'Parser de código.', 'Lista de nombres.', 'Permite seguir la cadena entre repositorios.'),
  nodes_upserted: F('Nodos guardados en el grafo.', 'Contado al escribir.', 'Entero.', 'Control de carga.'),
  edges_upserted: F('Relaciones guardadas en el grafo.', 'Contado al escribir.', 'Entero.', 'Control de carga.'),
  contradictions_open: F('Contradicciones detectadas sin resolver.', 'Motor de cruce.', 'Entero.', 'Se muestran en la respuesta con sus fuentes.'),
  updated_file_id: F(
    'Identificador del archivo recién actualizado que disparó el recálculo del subgrafo.',
    'Propagado desde knowledge_units[] en graph_facts_staging a través del Motor de Cruce hasta el Grafo.',
    'file_id válido (ej. "repo-01-infra").',
    'Permite que el Almacén 5 (Grafo) sepa para qué archivo emitir el recibo step_5_graph=OK hacia flow_runs.'
  ),
  updated_version: F(
    'Número de versión del archivo recién actualizado que disparó el recálculo del subgrafo.',
    'Propagado junto con updated_file_id desde graph_facts_staging → Motor de Cruce → Grafo.',
    'Entero ≥ 1.',
    'Indispensable para que el recibo GraphLoadReceipt hacia flow_runs quede asociado exactamente a (file_id, version) sin mezclar v1 con v2.'
  ),
  knowledge_units: F(
    'Lista de paquetes canónicos GraphKnowledgeUnit (List[GraphKnowledgeUnit]): en Paso 5A reúne los archivos procesados en la corrida tras el Funnel (UNION ALL) y tras el Deduplicador; en Paso 5B reúne TODOS los archivos acumulados del caso_uso.',
    'En Paso 5A la produce el Funnel (UNION ALL de las 4 ramas) y la limpia el Deduplicador (for u in knowledge_units); en Paso 5B la devuelve el Source DB Connector (SELECT * FROM graph_facts_staging WHERE caso_uso).',
    'Lista no vacía de objetos GraphKnowledgeUnit ({file_id, version, caso_uso, source_path, extractor_mode, entities[], relations[], claims[]}).',
    'Mantiene cardinalidad explícita (N registros) y transporta datos reales puros sin comandos: permite escribir por file_id en Paso 5A y cruzar todo el proyecto en Paso 5B.'
  ),
  'knowledge_units[].file_id': F('Archivo al que pertenece este paquete de hechos.', 'Copiado de cada GraphKnowledgeUnit deduplicado.', 'file_id estable del catálogo.', 'Clave de reemplazo (DELETE/INSERT WHERE file_id) y origen en citas del grafo.'),
  'knowledge_units[].version': F('Versión del archivo de este paquete de hechos.', 'Copiado del catálogo vía Paso 3 y extractores.', 'Entero ≥ 1.', 'Trazabilidad de versión por archivo dentro del snapshot.'),
  'knowledge_units[].caso_uso': F('Proyecto al que pertenece este paquete de hechos.', 'Heredado de sources_registry.', 'Ej. "UC-042".', 'Partición de aislamiento por proyecto en graph_facts_staging.'),
  'knowledge_units[].source_path': F('Ruta relativa del archivo origen (SharePoint o repositorio de código).', 'Propagada desde catalog_files/Paso 3 en cada GraphKnowledgeUnit.', 'Ej. "pipelines/uc042/ing_saldos_core.yaml" o "/UC-042/01_Negocio_UC042.pdf".', 'Indispensable en Fase B para que GLOB MATCH de CI/CD (on.push.paths) empareje workflows contra archivos reales sin campos inventados.'),
  'knowledge_units[].extractor_mode': F('Extractor que produjo este paquete.', 'Constante del extractor que leyó el archivo.', '"ONTOLOGIA_LLM" | "DETERMINISTA_EXCEL" | "AST_DSX" | "AST_CODIGO".', 'Permite distinguir en el cruce hechos deterministas de hechos extraídos por LLM.'),
  'knowledge_units[].anchors': F('Anclas técnicas exactas extraídas del archivo.', '4 Regex base + términos custom (PDF/TXT) o parser determinista (Excel/.dsx/Código).', 'Lista de nombres técnicos exactos (puede ser []).', 'Llave de empate exacto entre archivos en la Fase A del Motor de Cruce.'),
  'knowledge_units[].entities': F('Entidades (nodos candidatos) extraídas del archivo.', 'Extractor del Paso 5.', 'Lista de {name, type} dentro de la ontología de 6 tipos.', 'Se fusionan en los nodos finales del subgrafo.'),
  'knowledge_units[].relations': F('Relaciones dirigidas extraídas del archivo.', 'Extractor del Paso 5.', 'Lista de {from, type, to}.', 'Forman las aristas del subgrafo de dependencias.'),
  'knowledge_units[].claims': F('Afirmaciones deduplicadas y verificables extraídas del archivo.', 'Extractor del Paso 5 tras deduplicación por (file_id, subject, statement).', 'Lista de {kind, subject, statement, evidence_quote, location}.', 'Materia prima de la Fase C para detectar contradicciones entre fuentes con igual peso.'),
  matched_entities: F(
    'Nombres técnicos y entidades unificadas que aparecieron en dos o más archivos del caso_uso.',
    'Calculado por la Fase A (Match Exacto) del Motor de Cruce al agrupar entities[].name.',
    'Lista de nombres canónicos unificados (ej. ["T_CRED_SALDOS", "svc_cartera_ro", "dev_raw_cartera_uc042"]).',
    'Evidencia explícita de qué nodos puentean documentos de negocio, legacy y repositorios DEV.'
  ),
  nodes: F(
    'Lista real de nodos (entidades unificadas) listos para hacer upsert en la BD de Grafo.',
    'Construida por el Motor de Cruce al unificar entidades de todos los archivos del snapshot.',
    'Lista de objetos {id, type} con los 6 tipos de la ontología.',
    'Datos reales que la BD de Grafo (Almacén 5) persiste en el subgrafo del caso_uso.'
  ),
  'nodes[].id': F('Identificador canónico del nodo en el grafo.', 'Clave de GROUP BY producida en Fase A sobre entities[].name.', 'Texto único dentro del caso_uso (ej. "T_CRED_SALDOS", "Cartera castigada").', 'Llave primaria del vértice en el Almacén 5.'),
  'nodes[].type': F('Categoría ontológica del nodo.', 'Calculado con MODE(type) sobre las menciones de esa entidad en entities[].', 'FUENTE | PROCESO | REGLA | DECISION | RIESGO | GLOSARIO | ANCLA_TECNICA.', 'Permite filtrar recorridos por tipo de entidad en Consumo.'),
  'nodes[].sources_count': F('Cantidad de archivos distintos que mencionan este nodo.', 'Calculado con COUNT(DISTINCT file_id) durante el GROUP BY de Fase A.', 'Entero ≥ 1.', 'Mide el nivel de corroboración entre documentos y repositorios y se persiste 1:1 en graph_nodes.'),
  'nodes[].linked_file_ids': F('Lista de archivos que aportaron evidencia sobre este nodo.', 'Calculado con ARRAY_AGG(DISTINCT file_id) durante el GROUP BY de Fase A.', 'Lista no vacía de file_id.', 'Permite auditar exactamente qué archivos mencionan cada nodo en graph_nodes.'),
  edges: F(
    'Lista real de relaciones dirigidas (aristas) del subgrafo del caso_uso.',
    'Consolidada por el Motor de Cruce (relaciones directas + bindings ${infra.*} y CI/CD).',
    'Lista de objetos {from, type, to}.',
    'Datos reales de aristas que la BD de Grafo persiste para recorridos multi-salto.'
  ),
  'edges[].from': F('Nodo origen de la arista en el grafo.', 'Consolidado por el Motor de Cruce.', 'Id de nodo existente en nodes[].', 'Punto de partida del salto en consultas GraphRAG.'),
  'edges[].type': F('Etiqueta semántica de la arista.', 'Catálogo cerrado de relaciones.', 'CONSUME | EXPORTA | FILTRA | DEPENDE_DE | BLOQUEADO_POR | DESPLIEGA | DECIDIO | DEFINE.', 'Define qué significa la dependencia entre ambos nodos.'),
  'edges[].to': F('Nodo destino de la arista en el grafo.', 'Consolidado por el Motor de Cruce.', 'Id de nodo existente en nodes[].', 'Punto de llegada del salto en consultas GraphRAG.'),
  contradictions: F(
    'Lista real de contradicciones abiertas detectadas entre fuentes del caso_uso (peso igual).',
    'Calculada por la Fase C del Motor de Cruce al comparar claims[] por subject.',
    'Lista de objetos {subject, source_a, source_b, reason} (vacía [] si todas las fuentes coinciden).',
    'Se persiste en el Grafo para que Consumo exponga siempre ambos lados citados sin silenciar ninguna fuente.'
  ),
  'contradictions[].subject': F('Entidad o regla en disputa.', 'Llave subject común a los claims en conflicto.', 'Texto (ej. "COD_SUC", "broadcast_to").', 'Agrupa las posturas opuestas sobre un mismo tema.'),
  'contradictions[].source_a': F('Postura y ubicación exacta de la primera fuente.', 'Tomada de claims[] del primer archivo.', 'Texto con file_id, ubicación y afirmación.', 'Permite auditar el lado A de la contradicción en segundos.'),
  'contradictions[].source_b': F('Postura y ubicación exacta de la segunda fuente (u omisión detectada).', 'Tomada de claims[] del segundo archivo o verificación AST.', 'Texto con file_id, ubicación y postura.', 'Permite auditar el lado B de la contradicción en segundos.'),
  'contradictions[].reason': F('Explicación concreta del conflicto detectado.', 'Generada por la regla de comparación del Motor de Cruce.', 'Texto descriptivo breve.', 'Resume al usuario humano por qué ambas fuentes chocan.'),
  lock_acquired: F('Si se tomó el candado del caso de uso.', 'Motor de cruce.', 'true | false.', 'Evita cruces simultáneos inconsistentes.'),
  asts_loaded: F('Árboles cargados para cruzar.', 'Motor de cruce.', 'Lista.', 'Muestra qué piezas entran al cruce.'),
  exact_matches: F('Nombres que coinciden exactamente entre fuentes.', 'Motor de cruce.', 'Lista.', 'Evidencia de vínculo documento ↔ código.'),
  cicd_bindings: F('Vínculos entre pipelines CI/CD y configuraciones.', 'Motor de cruce.', 'Lista.', 'Explica qué workflow despliega qué config.'),

  // ---------------- PASO 5 · ARCHIVO COMPLETO ----------------
  page: F('Página del documento.', 'Parser.', 'Entero.', 'Cita exacta.'),
  full_text: F('Texto completo de la unidad padre.', 'Parser.', 'Texto.', 'Se entrega completo al responder.'),
  store_path: F('Ruta donde se guardó la copia permanente del archivo.', 'Almacén 3 (code_store/).', 'Ruta.', 'Parseo AST en Paso 5A y lectura completa de módulos.'),

  // ---------------- PASO 6 · CIERRE Y PURGA ----------------
  flow_runs_ok: F('Pasos que ya están en OK en flow_runs para esta versión.', 'Consulta del Verificador de Cierre sobre flow_runs.', 'Lista de nombres de paso (ej. ["step_3_parent", "step_4_dual", "step_5_graph"]).', 'Si contiene todos los pasos requeridos por tipo y flow_runs_failed está vacío, el archivo pasa a INDEXED.'),
  flow_runs_failed: F(
    'Pasos que registraron result="FAILED" en flow_runs para esta versión (o que excedieron el TTL de 15 min).',
    'Consulta de la lectura PENDING sobre flow_runs.',
    'Lista de nombres de paso (vacía [] cuando todo salió bien).',
    'Indispensable para que la Barrera de Cierre decida entre marcar INDEXED o marcar FAILED para reintento selectivo.'
  ),
  new_status: F(
    'Nuevo estado global definitivo a escribir en catalog_files.',
    'Decidido por la Barrera de Cierre (Carril A) o confirmado tras la purga de almacenes (Carril B).',
    '"INDEXED" | "FAILED" | "PURGED".',
    'Permite que la BD Catálogo Metadatos reciba un contrato estructurado (sin SQL embebido en el cable) y actualice catalog_files con guarda WHERE version=V.'
  ),
  delete_staging_uri: F('Ruta exacta de la copia temporal a borrar en Staging.', 'Propagada desde staging_uri por la Barrera de Cierre cuando todos los pasos están OK.', 'Ruta staging://{caso}/{file_id}/v{version}/{nombre}.', 'Indica a Purgar Staging Temporal exactamente qué archivo temporal eliminar.'),
  staging_deleted: F(
    'Confirmación de que el archivo temporal en Staging fue eliminado físicamente (o no existía).',
    'Calculado por Purgar Staging Temporal tras ejecutar el borrado.',
    'true | false.',
    'Autoriza al Cierre en BD Catálogo Metadatos a poner staging_uri=NULL y status="INDEXED".'
  ),
  sql_tables_to_clean: F(
    'Lista de tablas SQL creadas previamente por este archivo que deben limpiarse por file_id.',
    'Leída desde flow_runs.tables_created[] (step_2_sql) por Leer Cola DELETED cuando el archivo era EXCEL o CSV.',
    'Lista de nombres de tabla SQL (vacía [] para PDF, TXT, DSX o Código).',
    'Permite que el Ejecutor de Purga sepa exactamente de qué tablas SQL borrar filas sin adivinar nombres.'
  ),
  graph_recomputed_for_uc: F(
    'Código del caso_uso cuyo subgrafo y contradicciones fueron recalculados tras borrar el archivo de graph_facts_staging.',
    'Emitido por el Ejecutor de Purga después de ejecutar DELETE WHERE file_id en graph_facts_staging y refrescar graph_store.',
    'Código del caso_uso (ej. "UC-042").',
    'Garantiza que ninguna contradicción ni nodo huérfano del archivo eliminado sobreviva en el Grafo.'
  ),
  purged_at: F(
    'Fecha y hora exacta en que se confirmó el borrado en todos los almacenes.',
    'Generada por Confirmar Borrado en Almacenes al verificar 0 huérfanos.',
    'Timestamp ISO-8601 (ej. "2026-12-25T10:05:12Z").',
    'Queda guardada en catalog_files como registro de auditoría del cierre DELETED → PURGED.'
  ),
  parent_safe_in: F('Dónde queda la copia permanente.', 'Verificador de Cierre.', 'Texto.', 'Confirma que borrar staging no pierde información.'),
  sql: F('Sentencia SQL ejecutada.', 'La caja que escribe o consulta.', 'Texto SQL.', 'Hace visible la operación exacta.'),
  stores_cleaned: F('Almacenes y tablas intermedias efectivamente limpiados para el archivo borrado.', 'Ejecutor de Purga.', 'Lista de almacenes reales (ej. ["parent_store", "chunks_index", "graph_facts_staging", "graph_store"], más tablas SQL si era Excel).', 'Asegura que no queden rastros fantasma ni en los almacenes finales ni en graph_facts_staging.'),
  rows_removed: F('Total de filas/registros eliminados durante la purga.', 'Contado por el Ejecutor de Purga.', 'Entero ≥ 0.', 'Control cuantitativo de limpieza.'),

  // ---------------- CONSUMO ----------------
  front: F('Tipo de usuario que pregunta.', 'La interfaz.', 'onboarding | track | hybrid.', 'El planificador elige qué almacenes consultar.'),
  request: F('Datos que el planificador pide al catálogo.', 'Planificador.', 'Lista.', 'Saber qué existe antes de buscar.'),
  available_sql_tables: F('Tablas SQL disponibles para el caso de uso.', 'Leídas de flow_runs.tables_created.', 'Lista.', 'El planificador solo consulta tablas que existen.'),
  active_files: F('Archivos vigentes del caso.', 'catalog_files.', 'Entero.', 'Alcance de la búsqueda.'),
  query: F('Texto a buscar.', 'Derivado de la pregunta.', 'Texto.', 'Entrada del buscador.'),
  alpha: F('Peso de la búsqueda por significado frente a palabra exacta.', 'Configurado.', '0 a 1.', 'Ajusta el balance BM25 vs vectores.'),
  filter: F('Filtro aplicado.', 'Planificador.', 'Objeto.', 'Restringe al caso de uso.'),
  expand_parents: F('Si se deben traer los padres completos.', 'Planificador.', 'true | false.', 'Evita responder con fragmentos.'),
  seed: F('Nodo inicial del recorrido del grafo.', 'Planificador.', 'Texto.', 'Punto de partida.'),
  hops: F('Saltos a recorrer en el grafo.', 'Configurado.', 'Entero.', 'Profundidad de relaciones.'),
  include_contradictions: F('Si se incluyen contradicciones.', 'Planificador.', 'true | false.', 'Exponer choques entre fuentes.'),
  row_count: F('Filas devueltas.', 'Base SQL.', 'Entero.', 'Tamaño del resultado.'),
  highlight: F('Dato destacado.', 'Base SQL.', 'Texto.', 'Señala lo relevante.'),
  scoring: F('Fórmula de puntaje.', 'Buscador.', 'Texto.', 'Transparencia del ranking.'),
  top_hits: F('Mejores fragmentos encontrados.', 'Buscador.', 'Lista.', 'Insumo de la respuesta.'),
  coverage: F('Avance estimado en DEV.', 'Grafo.', 'Porcentaje.', 'Responde "qué tan avanzado está".'),
  conflict_context: F('Descripción del conflicto.', 'Grafo.', 'Texto.', 'Explica la contradicción.'),
  symbols_to_verify: F('Nombres técnicos a confirmar en código.', 'Grafo.', 'Lista.', 'Se verifican con grep.'),
  parent_ids_to_expand: F('Padres a recuperar completos.', 'Verificador.', 'Lista.', 'Contexto completo para responder.'),
  why_expand: F('Por qué no basta con el fragmento.', 'Verificador.', 'Texto.', 'Didáctico.'),
  ondemand_grep: F('Búsqueda literal pedida al almacén de código.', 'Verificador.', 'Objeto.', 'Confirma presencia/ausencia en DEV.'),
  parents_returned: F('Padres entregados.', 'Almacén 5.', 'Lista.', 'Contexto completo.'),
  grep_result: F('Resultado del grep.', 'Almacén 5.', 'Objeto.', 'Evidencia verificable.'),
  context_level: F('Nivel de contexto entregado al LLM.', 'Verificador.', 'Texto.', 'Garantiza documentos completos.'),
  policy: F('Política de respuesta.', 'Configurado.', 'Texto.', 'Igual peso y exponer contradicciones.'),
  conflicts_exposed: F('Contradicciones mostradas.', 'Verificador.', 'Entero.', 'Transparencia.'),
  verified_citations: F('Citas verificadas.', 'Verificador.', 'Entero.', 'Confiabilidad de la respuesta.'),
  distinct_parent_ids: F('IDs únicos de documentos padre preservando el orden del ranking RRF.', 'Buscador Híbrido (SELECT DISTINCT parent_id).', 'Lista de cadenas.', 'Se envían al Almacén 5 para recuperar las unidades padre completas.'),
  seed_nodes: F('Nodos semilla que coincidieron con los términos de la consulta.', 'Grafo de Relaciones (graph_nodes).', 'Lista de nombres de nodo.', 'Punto de partida para descubrir vecinos 1-hop y filtrar contradicciones relevantes.'),
  neighbor_nodes: F('Nodos vecinos a 1 salto conectados a los nodos semilla.', 'Grafo de Relaciones (graph_edges).', 'Lista de nombres de nodo.', 'Alimenta al Almacén 5 para expandir Padres Vecinos (GRAPH_1HOP).'),
  relevant_contradictions: F('Contradicciones abiertas cuyo sujeto o file_id toca la consulta.', 'Verificador tras filtrar graph_contradictions.', 'Lista de IDs CONF-*.', 'Se envían en el Bloque D del prompt para reportar choques con neutralidad.'),
  primary_parent_ids: F('IDs de padres principales obtenidos del Buscador Híbrido (RRF).', 'Verificador desde Fuente 3.', 'Lista de cadenas parent_id.', 'Consulta WHERE parent_id IN (...) sobre parent_store.'),
  expanded_terms: F('Términos informativos limpios más sinónimos puente ES→EN de la pregunta.', 'Organizador de Consulta.', 'Lista de cadenas.', 'Evalúan coincidencia sobre parent_store.title para señalizar influencia y armar el índice de títulos.'),
  primary_parents: F('Unidades padre principales completas con su etiqueta de influencia por título.', 'Almacén 5 (parent_store).', 'Lista de objetos { parent_id, influence_level }.', 'Conforman el Bloque A del prompt sin recortes.'),
  'primary_parents[].influence_level': F('Nivel de influencia calculado según cuántos expanded_terms aparecen en title.', 'Almacén 5 (regla determinista).', 'ALTA_INFLUENCIA | MEDIA_INFLUENCIA | CONTEXTO_BASE.', 'Prioriza contexto estructural para el LLM sin descartar ningún padre.'),
  graph_expanded_parents: F('Unidades padre vecinas encontradas a 1 salto desde neighbor_nodes y edges.', 'Almacén 5 cruzando con Fuente 4.', 'Lista de objetos { parent_id, via_edge }.', 'Conforman el Bloque B2 del prompt para razonar sobre interacciones entre padres.'),
  'graph_expanded_parents[].via_edge': F('Arista exacta del grafo que justificó incluir el padre vecino.', 'Grafo de Relaciones (graph_edges).', 'Texto origen ─[RELACIÓN]→ destino.', 'Explica al LLM y al usuario por qué entró ese padre adicional.'),
  title_index_count: F('Cantidad de títulos coincidentes encontrados en parent_store.title.', 'Almacén 5 (índice genérico por título).', 'Entero.', 'Informa cuántos encabezados del índice genérico alimentan el Bloque C.'),
  truncated_chars: F('Cantidad de caracteres recortados antes de enviar al LLM.', 'Verificador / Merge.', 'Entero (0 = sin recorte).', 'Confirma transparencia de que se envió el 100% del contenido recuperado.'),
  edges_sent: F('Cantidad de tripletas relacionales del grafo enviadas literalmente al prompt.', 'Verificador (Bloque B1).', 'Entero.', 'Permite auditar cuántas conexiones reales recibió el LLM.')
};

const GENERIC = 'Sin documentar';

export function describeField(path, key) {
  return FIELD_DOCS[path] || FIELD_DOCS[key] || null;
}

export function isGenericFieldDoc(doc) {
  return !doc || doc.que === GENERIC;
}
