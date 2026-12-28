// Capa de Revelación Progresiva (Lenguaje Simple e Intuitivo)
// Permite operar la web con el mínimo de información necesaria al inicio:
// - Vista Simple (por defecto): nombres claros sin jerga + 1 frase de objetivo por flujo + ficha "Qué hace" en cada caja.
// - Vista Técnica: expone los nombres exactos de ingeniería (Gatekeeper SHA-256, AST, BM25/HNSW, catalog_files, etc.).

export const PLAIN_FLOW_COPY = {
  'flow-metadata': {
    shortLabel: '1. Detectar archivos',
    title: 'Paso 1 · Revisar qué archivos son nuevos o cambiaron',
    subtitle: 'Mira las carpetas de documentos y código, ignora lo que no cambió y anota solo lo pendiente en una Lista de Control.',
    targetStore: 'Guarda en: Lista de Control'
  },
  'flow-tabular': {
    shortLabel: '2. Tablas Excel',
    title: 'Paso 2 · Convertir cada hoja de Excel/CSV en una tabla SQL',
    subtitle: 'Abre los Excels/CSV pendientes, lee hoja por hoja (1 tabla SQL por hoja), reemplaza filas en 1 transacción y registra las tablas creadas en flow_runs.',
    targetStore: 'Guarda en: Base de Tablas + flow_runs'
  },
  'flow-parent-store': {
    shortLabel: '3. Textos completos (Padres)',
    title: 'Paso 3 · Leer y dividir 1 sola vez en secciones y archivos completos',
    subtitle: 'Abre cada archivo una única vez, lo divide en bloques grandes (secciones, hojas o funciones) y los guarda en Archivo Completo. Luego Paso 4 y Paso 5 leen directo de aquí sin re-parsear nada.',
    targetStore: 'Guarda en: Archivo Completo (Padres + Código)'
  },
  'flow-dual': {
    shortLabel: '4. Buscador híbrido',
    title: 'Paso 4 · Preparar textos y código para buscarlos (lee del Paso 3)',
    subtitle: 'Toma los bloques ya listos del Paso 3 (sin volver a abrir PDFs), los corta en fragmentos cortos, agrega un resumen de 1–2 líneas y actualiza B-Tree, BM25 y vectores.',
    targetStore: 'Guarda en: Buscador Híbrido'
  },
  'flow-graph-stage': {
    shortLabel: '5A. Extraer Hechos',
    title: 'Paso 5A (Ingesta de Hechos) · Extraer, unir (UNION ALL), deduplicar y guardar en tabla intermedia',
    subtitle: 'Cada archivo pasa por su extractor (GraphKnowledgeUnit), el Funnel (UNION ALL) reúne las ramas de la corrida en List[GraphKnowledgeUnit], el Deduplicador limpia las 4 listas internas de cada archivo y el Escritor BD guarda esos datos puros en graph_facts_staging.',
    targetStore: 'Escribe en: Tabla graph_facts_staging (Target DB)'
  },
  'flow-graph-match': {
    shortLabel: '5B. Cruce y Grafo',
    title: 'Paso 5B (Por Proyecto) · Leer todos los archivos de graph_facts_staging, cruzar y actualizar Grafo',
    subtitle: 'Arranca leyendo desde la tabla graph_facts_staging (sin entrada de datos) todos los archivos del proyecto, une entidades compartidas, detecta contradicciones y actualiza el Grafo + flow_runs.',
    targetStore: 'Guarda en: Grafo de Relaciones (Almacén 5)'
  },
  'flow-close-purge': {
    shortLabel: '6. Cerrar y limpiar',
    title: 'Paso 6 · Confirmar que todo terminó bien y borrar lo eliminado',
    subtitle: 'Marca un archivo como "Listo" solo cuando todos sus pasos terminaron sin error, y borra de todas partes los archivos que ya no existen.',
    targetStore: 'Actualiza: Lista de Control'
  }
};

// Etiquetas cortas intuitivas para los carriles del canvas en Vista Simple
export const PLAIN_LANE_LABELS = {
  'flow-metadata': [
    { label: '0. QUÉ CARPETAS LEER', sub: 'Lo define el equipo' },
    { label: '1. LECTORES POR TIPO', sub: 'Uno por formato' },
    { label: '2. DETECTOR DE CAMBIOS', sub: '¿Nuevo, cambió o igual?' },
    { label: '3. QUÉ HACER', sub: 'Saltar · Copiar · Borrar' },
    { label: '4. LISTA DE CONTROL', sub: 'Qué falta procesar' }
  ],
  'flow-tabular': [
    { label: '1. LEER PENDIENTES', sub: 'Solo Excels y CSV' },
    { label: '2. LEER HOJA POR HOJA', sub: '1 tabla por cada hoja' },
    { label: '3. GUARDAR EN SQL', sub: 'Crea/reemplaza tablas' },
    { label: '4. REGISTRO DE PASOS', sub: 'Guarda step_2_sql=OK' }
  ],
  'flow-parent-store': [
    { label: '1. LEER PENDIENTES', sub: 'Docs, Excel y Código' },
    { label: '2. LEER Y DIVIDIR 1 VEZ', sub: 'Secciones, hojas y funciones' },
    { label: '3. ARCHIVO COMPLETO', sub: 'Base para Paso 4, Paso 5 y Consumo' },
    { label: '4. REGISTRO DE PASOS', sub: 'Guarda step_3_parent=OK' }
  ],
  'flow-dual': [
    { label: '1. LEER PADRES (PASO 3)', sub: 'Sin volver a abrir PDFs' },
    { label: '2. CORTAR, RESUMIR E INDEXAR', sub: 'B-Tree · BM25 · HNSW' },
    { label: '3. BUSCADOR + AVANCE', sub: 'chunks_index + step_4_dual=OK' }
  ],
  'flow-graph-stage': [
    { label: '1. LEER DEL PASO 3', sub: 'Enruta pendientes por tipo' },
    { label: '2. EXTRACTOR (1 RAMA)', sub: 'Cada archivo → 1× GKU' },
    { label: '3. FUNNEL (UNION ALL)', sub: 'NO Join → List[GKU]' },
    { label: '4. DEDUPLICADOR', sub: 'for u in units → List[GKU]' },
    { label: '5. ESCRITOR BD STAGING', sub: 'Target puro (sin salida)' }
  ],
  'flow-graph-match': [
    { label: '1. LECTOR BD STAGING', sub: 'Source sin entrada (todo UC)' },
    { label: '2. CRUZAR Y CONFLICTOS', sub: 'Une anclas y compara claims' },
    { label: '3. GUARDAR GRAFO', sub: 'Almacén 5 · Subgrafo UC' },
    { label: '4. REGISTRO DE PASOS', sub: 'Guarda step_5_graph=OK' }
  ],
  'flow-close-purge': [
    { label: '1. REVISAR ESTADO', sub: 'Pendientes y borrados' },
    { label: '2. VERIFICAR / LIMPIAR', sub: 'Cierre o borrado' },
    { label: '3. EJECUTAR LIMPIEZA', sub: 'Quitar basura o restos' },
    { label: '4. ESTADO FINAL', sub: 'Listo o Eliminado' }
  ],
  consumption: [
    { label: '1. QUIÉN PREGUNTA', sub: '3 tipos de usuario' },
    { label: '2. ORGANIZAR CONSULTA', sub: 'Decide dónde buscar' },
    { label: '3. LAS 5 FUENTES', sub: 'Todas valen lo mismo' },
    { label: '4. ARMAR Y VERIFICAR', sub: 'Lee completo + cruza' },
    { label: '5. RESPUESTA CLARA', sub: 'Con citas y choques' }
  ]
};

// Traducción intuitiva de cada caja (título simple, subtítulo simple y ficha de 4 preguntas para la pestaña "Qué hace")
export const PLAIN_NODE_GUIDE = {
  // --- FLUJO 1 ---
  'f1-config': {
    simpleBadge: 'Configura el equipo',
    simpleTitle: 'Lista de Carpetas',
    simpleSubtitle: 'Proyecto + rutas a leer',
    what: 'Es la lista manual donde el equipo escribe qué carpetas de SharePoint y qué carpetas de código pertenecen al proyecto (por ejemplo UC-042).',
    why: 'Sin esta lista el sistema tendría que adivinar a qué proyecto pertenece cada archivo y podría mezclar información de iniciativas distintas.',
    ioSimple: 'Recibe: rutas y nombre del proyecto que ingresa el equipo · Entrega: esa configuración a cada lector de carpeta.',
    who: 'Lo ingresa el equipo una sola vez por proyecto.'
  },
  'f1-sp-pdf': {
    simpleBadge: 'Lector · PDF y diagramas',
    simpleTitle: 'Lector SharePoint (PDF)',
    simpleSubtitle: 'Solo busca archivos .pdf / .svg',
    what: 'Entra a la carpeta de SharePoint y lista únicamente los PDFs y diagramas (ignora Excels, notas o archivos temporales).',
    why: 'Separar un lector por cada tipo evita confusiones y hace claro exactamente qué archivos entran a cada proceso.',
    ioSimple: 'Recibe: carpeta de SharePoint · Entrega: la lista de PDFs/diagramas encontrados al Detector de Cambios.',
    who: 'El equipo solo configura la ruta y la extensión (*.pdf, *.svg).'
  },
  'f1-sp-excel': {
    simpleBadge: 'Lector · Excels y CSV',
    simpleTitle: 'Lector SharePoint (Excel)',
    simpleSubtitle: 'Solo busca .xlsx / .csv',
    what: 'Entra a SharePoint y lista únicamente las hojas de cálculo (Excels y CSV) del proyecto.',
    why: 'Permite tratar las hojas de cálculo de forma independiente sin mezclarlas con documentos de texto.',
    ioSimple: 'Recibe: carpeta de SharePoint · Entrega: la lista de Excels/CSV al Detector de Cambios.',
    who: 'El equipo configura la ruta y el patrón (*.xlsx, *.csv).'
  },
  'f1-sp-txt': {
    simpleBadge: 'Lector · Actas y notas',
    simpleTitle: 'Lector SharePoint (Texto)',
    simpleSubtitle: 'Solo busca archivos .txt',
    what: 'Busca únicamente transcripciones de reuniones y notas en texto plano dentro de SharePoint.',
    why: 'Las reuniones suelen esconder reglas que nadie escribió en el PDF oficial.',
    ioSimple: 'Recibe: carpeta de SharePoint · Entrega: la lista de archivos .txt al Detector de Cambios.',
    who: 'El equipo configura la ruta y el patrón (*.txt).'
  },
  'f1-sp-dsx': {
    simpleBadge: 'Lector · Jobs antiguos',
    simpleTitle: 'Lector SharePoint (.dsx)',
    simpleSubtitle: 'Solo busca exportaciones .dsx',
    what: 'Busca únicamente los archivos exportados del software anterior (.dsx) dentro de la carpeta Legacy.',
    why: 'Esos archivos contienen las reglas exactas que hoy corren en producción.',
    ioSimple: 'Recibe: carpeta Legacy · Entrega: la lista de archivos .dsx al Detector de Cambios.',
    who: 'El equipo configura la ruta y el patrón (*.dsx).'
  },
  'f1-code': {
    simpleBadge: 'Lector · Código',
    simpleTitle: 'Lector Carpetas de Código',
    simpleSubtitle: 'Recorre los 4 repositorios',
    what: 'Recorre las carpetas de código marcadas por el equipo (ignorando carpetas internas como .git) y lista todos los archivos técnicos (.tf, .yaml, .sql).',
    why: 'Trata los repositorios como carpetas simples para no depender de nombres de ramas ni de mensajes de commit desordenados.',
    ioSimple: 'Recibe: carpetas de código configuradas · Entrega: la lista de archivos de código al Detector de Cambios.',
    who: 'El equipo indica qué carpetas son de código y qué subcarpetas ignorar.'
  },
  'f1-gate': {
    simpleBadge: 'Filtro inteligente',
    simpleTitle: 'Detector de Cambios',
    simpleSubtitle: '¿Es nuevo, cambió o sigue igual?',
    what: 'Es el portero del sistema (en inglés "Gatekeeper"): calcula una huella única del contenido de cada archivo y la compara con la Lista de Control para saber si el archivo es nuevo, si fue editado, si sigue idéntico o si desapareció de la carpeta.',
    why: 'Evita perder tiempo y dinero reprocesando todos los días cientos de archivos que nadie tocó, y detecta cuándo alguien borró un archivo viejo.',
    ioSimple: 'Recibe: archivos encontrados · Entrega: 3 caminos posibles → Omitir (si igual), Copia temporal (si cambió) o Marcar borrado (si falta).',
    who: 'Funciona solo automáticamente; el equipo no tiene que marcar cambios a mano.'
  },
  'f1-noop': {
    simpleBadge: 'Fin rápido',
    simpleTitle: 'No procesar (Sin cambios)',
    simpleSubtitle: 'Ya está al día → termina aquí',
    what: 'Es un punto final: cuando el Detector de Cambios comprueba que el archivo no cambió y ya estaba listo, el proceso se detiene aquí.',
    why: 'Garantiza que no se ejecute ninguno de los pasos siguientes (ni tablas, ni IA, ni buscador) cuando el archivo sigue igual.',
    ioSimple: 'Recibe: aviso de "sin cambios" · Entrega: nada más (solo actualiza la fecha en que se vio por última vez).',
    who: 'Automático.'
  },
  'f1-stage': {
    simpleBadge: 'Copia temporal',
    simpleTitle: 'Copia Temporal de Trabajo',
    simpleSubtitle: 'Descarga 1 vez para todos',
    what: 'Descarga una sola copia congelada del archivo nuevo o editado en una carpeta temporal compartida (llamada Staging).',
    why: 'Así los Pasos 2, 3, 4 y 5 leen exactamente la misma versión sin tener que conectarse 4 veces a SharePoint (y sin riesgo de que alguien edite el archivo a mitad del proceso). Se borra automáticamente al final en el Paso 6.',
    ioSimple: 'Recibe: archivo nuevo/modificado · Entrega: ruta temporal lista para los pasos siguientes.',
    who: 'El equipo solo define qué carpeta temporal usar.'
  },
  'f1-del': {
    simpleBadge: 'Archivo borrado',
    simpleTitle: 'Marcar como Borrado',
    simpleSubtitle: 'Avisa al Paso 6 para limpiar',
    what: 'Cuando un archivo que antes existía desaparece de la carpeta original, lo marca como "Eliminado" en la Lista de Control.',
    why: 'Sirve como orden de limpieza para que el Paso 6 borre sus rastros del buscador, las tablas y el mapa sin dejar información fantasma.',
    ioSimple: 'Recibe: archivo ausente en la carpeta · Entrega: marca "DELETED" en la Lista de Control.',
    who: 'Automático.'
  },
  'f1-db-meta': {
    simpleBadge: 'Base de control',
    simpleTitle: 'Lista de Control (Metadatos)',
    simpleSubtitle: 'Solo datos del archivo + status',
    what: 'Guarda únicamente los datos propios de cada archivo (nombre, ruta, proyecto, tipo, huella, versión, ruta temporal y estado global: PENDING = en proceso, INDEXED = listo para omitir mañana, FAILED = falló, DELETED = borrado). NO mezcla checks de pasos posteriores: el avance de los Pasos 2, 3, 4 y 5 se guarda aparte en un registro de pasos (flow_runs).',
    why: 'Desacopla el Paso 1 del resto: el Paso 1 solo registra archivos y su estado global sin saber cuántos pasos existen después; el Paso 6 es el único que revisa el registro de pasos para cambiar status de PENDING a INDEXED.',
    ioSimple: 'Recibe: ficha limpia del archivo (status=PENDING o DELETED) del Paso 1, y cierre final (INDEXED o PURGED) del Paso 6 · Entrega: lista de archivos pendientes a los Pasos 2..5.',
    who: 'El sistema la llena y actualiza solo.'
  },

  // --- FLUJO 2 ---
  'f2-read-meta': {
    simpleBadge: 'Inicio Paso 2',
    simpleTitle: 'Tomar Excels Pendientes',
    simpleSubtitle: 'Solo lee hojas sin cargar',
    what: 'Consulta la Lista de Control (catalog_files) y toma únicamente los archivos Excel o CSV en estado PENDING que aún no tengan registro step_2_sql=OK en la tabla de pasos (flow_runs).',
    why: 'Aísla este paso para que los PDFs o archivos de código nunca entren aquí.',
    ioSimple: 'Recibe: lista de Excels/CSV pendientes · Entrega: ruta temporal (staging_uri) de cada archivo al Lector de Hojas.',
    who: 'Automático.'
  },
  'f2-clean': {
    simpleBadge: 'Hoja por hoja (sin IA)',
    simpleTitle: 'Lector de Hojas y Tablas',
    simpleSubtitle: 'Tabulares → SQL · Notas → omite',
    what: 'Abre el archivo Excel (o CSV) desde la copia temporal y recorre una por una todas sus hojas. En cada hoja tabular salta notas combinadas arriba, detecta la fila real de títulos (>=2 columnas) y arma 1 tabla con columnas limpias y filas reales. Si una hoja es puro texto libre sin tabla, la omite en SQL sin fallar el archivo.',
    why: 'Los Excels armados a mano suelen mezclar hojas de tablas con hojas de notas sueltas. Así se cargan las tablas reales a SQL sin caerse, mientras las hojas de notas igual quedan buscables en el Paso 3 y Paso 5.',
    ioSimple: 'Recibe: 1 archivo Excel/CSV (staging_uri) · Entrega: arreglo tables[] (hojas tabulares) + skipped_non_tabular_sheets[] hacia Base de Tablas (SQL).',
    who: 'Regla fija de nombrado (tbl_{archivo}_{hoja}) y detección de encabezados configuradas una vez.'
  },
  'f2-db-sql': {
    simpleBadge: 'Almacén 2 · Tablas',
    simpleTitle: 'Base de Tablas (SQL)',
    simpleSubtitle: '1 tabla por hoja (1 transacción)',
    what: 'Recibe las hojas con sus columnas y filas, y dentro de una sola transacción por archivo crea o actualiza 1 tabla SQL por cada hoja (borrando las filas viejas de ese file_id antes de insertar las nuevas). Si un Excel tiene 3 hojas, crea 3 tablas; si falla la hoja 2, deshace todo (ROLLBACK).',
    why: 'Evita duplicar filas cuando sube una v2 y garantiza que un Excel multi-hoja nunca quede cargado a medias.',
    ioSimple: 'Recibe: hojas[] con esquema + filas · Entrega: un recibo (SqlLoadReceipt) con el nombre exacto de cada tabla SQL creada y cuántas filas insertó.',
    who: 'El sistema crea/reemplaza las tablas automáticamente.'
  },
  'f2-flag': {
    simpleBadge: 'Tabla 2 · flow_runs',
    simpleTitle: 'Registro de Pasos (flow_runs)',
    simpleSubtitle: 'Avance del Paso 2 + tablas[]',
    what: 'Guarda en la tabla flow_runs (otra tabla dentro de la MISMA base operacional que catalog_files, NO una base distinta) una fila diciendo: "para este file_id y versión, el paso step_2_sql terminó en OK (o FAILED) y creó estas tablas SQL".',
    why: 'Separar "qué archivos existen" (catalog_files) de "qué paso ya terminó" (flow_runs) permite que los Pasos 2, 3, 4 y 5 corran en paralelo sin pisarse ni bloquear la misma fila, y si mañana agregas un Paso 7 no tienes que cambiar el Paso 1. Además, otros 3 flujos leen esta tabla: (1) el Paso 6 para cerrar el archivo a INDEXED o saber qué tablas borrar en una purga, (2) Consumo para descubrir qué tablas SQL existen, y (3) el propio Paso 2 para no repetir archivos ya en OK.',
    ioSimple: 'Recibe: recibo de la Base SQL (file_id, version, result, error, tables_created[]) · Entrega: fila guardada en flow_runs (con la constante step="step_2_sql").',
    who: 'Solo se configura el nombre fijo del paso ("step_2_sql") y la conexión a la BD operacional.'
  },

  // --- FLUJO 4 (Buscador Híbrido — lee del Paso 3) ---
  'f3-read-meta': {
    simpleBadge: 'Inicio Paso 4',
    simpleTitle: 'Leer Bloques del Paso 3',
    simpleSubtitle: 'Ya divididos (cero re-parseo)',
    what: 'En vez de volver a abrir los PDFs o Staging, lee directamente de Archivo Completo (Paso 3) las secciones, hojas y funciones ya limpias y divididas para cada archivo que tiene step_3_parent=OK y aún no tiene step_4_dual=OK.',
    why: 'Garantiza cero doble trabajo y que cada fragmento apunte exactamente a un parent_id que ya existe en el Paso 3.',
    ioSimple: 'Recibe: registros con step_3_parent=OK · Entrega: listas parents[] (prosa y código) directo al Cortador.',
    who: 'Automático.'
  },
  'f3-txt-pdf': {
    simpleBadge: 'Lenguaje natural',
    simpleTitle: 'Lector de PDF y Diagramas',
    simpleSubtitle: 'Separa por sección y página',
    what: 'Extrae el texto ordenado del PDF respetando títulos y tablas (sin usar IA), y marca cada sección/página como su bloque "padre".',
    why: 'En documentos escritos, una sección o página completa es la unidad natural que da contexto completo a un párrafo.',
    ioSimple: 'Recibe: 1 PDF/diagrama · Entrega: texto limpio por secciones etiquetadas con su ID de sección padre.',
    who: 'Automático (parser de PDF).'
  },
  'f3-txt-excel': {
    simpleBadge: 'Resumen Excel',
    simpleTitle: 'Resumidor de Excels',
    simpleSubtitle: 'Rescata columnas y alertas',
    what: 'Convierte la estructura del Excel y sus comentarios de texto libre (como la columna "Ojo") en texto buscable.',
    why: 'Las notas que alguien escribió al margen de un Excel suelen tener pistas clave que no se ven solo con nombres de columnas.',
    ioSimple: 'Recibe: 1 Excel · Entrega: descripción de columnas y notas con su ID de hoja padre.',
    who: 'Automático.'
  },
  'f3-txt-notes': {
    simpleBadge: 'Reuniones y Legacy',
    simpleTitle: 'Lector de Actas y .dsx',
    simpleSubtitle: 'Agrupa por tema y por bloque',
    what: 'Organiza las transcripciones por persona/minuto y separa los jobs .dsx en bloques completos sin partir fórmulas por la mitad.',
    why: 'Mantener intacta cada intervención o fórmula evita perder sentido al buscar.',
    ioSimple: 'Recibe: 1 archivo .txt o .dsx · Entrega: bloques completos con su ID de bloque padre.',
    who: 'Automático.'
  },
  'f3-txt-code': {
    simpleBadge: 'Código fuente',
    simpleTitle: 'Lector de Bloques de Código',
    simpleSubtitle: 'Respeta módulos y archivos',
    what: 'Lee archivos de código (.tf, .yaml, .sql) respetando bloques completos y asigna como "padre" el módulo o archivo entero.',
    why: 'En código, cortar a la fuerza por cantidad de caracteres rompe variables y llaves; el padre debe ser el módulo o archivo completo.',
    ioSimple: 'Recibe: 1 archivo de código · Entrega: bloques sintácticos completos con su ID de archivo padre.',
    who: 'Automático.'
  },
  'f3-chunker': {
    simpleBadge: 'Pasos internos · Clic',
    simpleTitle: 'Cortador + Resumen + Índices',
    simpleSubtitle: 'Divide, resume (IA) y vectoriza',
    what: 'Prepara cada archivo para el buscador en 3 pasos: (1) lo corta en fragmentos pequeños guardando a qué "padre" pertenecen, (2) agrega una cabecera corta de contexto (metadatos + resumen de 1–2 líneas con IA local) y (3) prepara tanto el índice por palabras exactas como el índice por significado.',
    why: 'Un fragmento aislado de código (como exclude_status: ["C"]) no dice "cuentas castigadas". La cabecera de contexto (Context Retrieval) hace el puente entre el lenguaje de negocio y el técnico.',
    ioSimple: 'Recibe: bloques de texto/código con su ID padre · Entrega: fragmentos listos con palabras clave + vector numérico hacia el Buscador Híbrido.',
    who: 'El equipo configura el tamaño máximo de corte y los modelos locales (resumen y embeddings).'
  },
  'f3-db-dual': {
    simpleBadge: 'Almacén 3 · Buscador',
    simpleTitle: 'Buscador Híbrido (Exacto + Idea)',
    simpleSubtitle: '1 tabla · Palabras + Vectores',
    what: 'Es una sola tabla donde cada fila guarda un fragmento corto, el ID de su documento padre, su texto con cabecera de contexto y su vector numérico, con 2 buscadores encima: uno por palabra exacta (BM25) y otro por significado (vectores HNSW).',
    why: 'Así funciona igual de bien si buscas un código exacto (dev_raw_cartera_uc042) o si preguntas con tus propias palabras ("excluir cuentas castigadas").',
    ioSimple: 'Recibe: fragmentos con contexto y vector · Entrega: confirmación de guardado y resultados híbridos en Consumo.',
    who: 'La base de datos mantiene los índices automáticamente al guardar.'
  },
  'f3-flag': {
    simpleBadge: 'Tabla 2 · flow_runs',
    simpleTitle: 'Registro de Pasos (flow_runs)',
    simpleSubtitle: 'Guarda step_4_dual=OK',
    what: 'Registra step_4_dual=OK para esa versión en la tabla separada flow_runs (sin tocar catalog_files).',
    why: 'Si falla el Paso 5 (Mapa), no hace falta volver a calcular embeddings.',
    ioSimple: 'Recibe: confirmación del Buscador · Entrega: fila guardada en flow_runs.',
    who: 'Automático.'
  },

  // --- FLUJO 5 (GraphRAG) ---
  'f4-read-meta': {
    simpleBadge: 'Inicio Paso 5 (GraphRAG)',
    simpleTitle: 'Tomar Pendientes del Paso 3',
    simpleSubtitle: 'Enruta 1 archivo a su extractor',
    what: 'Toma cada archivo que ya terminó el Paso 3 (step_3_parent=OK) y aún no tiene step_5_graph=OK, y lo manda por UNA sola de las 4 ramas según su tipo (PDF/TXT o Excel o .dsx o Código).',
    why: 'No procesa los 4 tipos a la vez ni hace Join: cada archivo sigue solo el camino de su formato, y al salir todos hablan el mismo contrato.',
    ioSimple: 'Recibe: archivos del Paso 3 · Entrega: parents[] o ruta code_store/ al extractor correspondiente.',
    who: 'Automático.'
  },
  'f4-ext-pdf': {
    simpleBadge: 'Texto libre → Nodos + Aristas',
    simpleTitle: 'Extractor PDF / Transcript',
    simpleSubtitle: 'Párrafos → entidades, relaciones y citas',
    what: 'Lee las unidades padre de PDFs, actas y transcripts en dos capas: (1) extrae anclas técnicas exactas sin IA usando los 4 patrones Regex base + términos custom del equipo; (2) envía cada bloque a un LLM local para extraer entidades (nodos), relaciones dirigidas (ej. UC-042 —CONSUME→ T_CRED_SALDOS) y afirmaciones (claims) con cita textual y página/minuto.',
    why: 'Un documento redactado en prosa no tiene columnas ni sintaxis fija; combinar Regex determinista + extracción estructurada con cita literal permite cruzarlo con el código sin inventar datos.',
    ioSimple: 'Recibe: parents[] del Paso 3 · Entrega: el contrato único (GraphKnowledgeUnit) con anclas, entidades, relaciones y claims verificables. Abre 🧠 Cómo funciona o ▶ Emular para verlo paso a paso.',
    who: 'El equipo define los 4 patrones Regex base, términos custom opcionales y el catálogo de 6 tipos de entidad (FUENTE, PROCESO, REGLA, DECISION, RIESGO, GLOSARIO).'
  },
  'f4-ext-excel': {
    simpleBadge: 'Excel → Nodos + Aristas (Sin IA)',
    simpleTitle: 'Extractor Excel (Anclas)',
    simpleSubtitle: 'Filas y "Ojo" → entidades y riesgos',
    what: 'Lee cada fila del Excel SIN IA: cada tabla o archivo origen (ej. T_CRED_SALDOS, ajustes_finmes.csv) se traduce en un nodo FUENTE, la fila crea la relación CONSUME, y cualquier texto de la columna "Ojo" se registra como un claim de tipo RIESGO citando hoja y número de fila.',
    why: 'Traduce el Excel al MISMO esquema de entidades y relaciones que el PDF y el código, para que el Motor de Cruce los una por nombre exacto sin lógica especial por formato.',
    ioSimple: 'Recibe: hojas (parents[]) del Paso 3 · Entrega: el mismo contrato único (GraphKnowledgeUnit). Abre ▶ Emular para ver el paso de tabla a grafo.',
    who: 'Automático (reglas deterministas sobre columnas).'
  },
  'f4-ext-dsx': {
    simpleBadge: 'Job .dsx → Nodos + Aristas (Sin IA)',
    simpleTitle: 'Parser Job Antiguo (.dsx)',
    simpleSubtitle: 'Filtros legacy → nodos REGLA',
    what: 'Lee la estructura exacta del archivo .dsx SIN IA (parser AST) y traduce el job a un nodo PROCESO, cada tabla leída a una relación CONSUME y cada filtro (como COD_SUC <> 999) a un nodo REGLA + claim con su fórmula textual exacta.',
    why: 'Así podemos comparar con precisión matemática lo que hoy corre en el sistema legacy contra lo que dice el PDF y lo que está implementado en la nube.',
    ioSimple: 'Recibe: Stages (parents[]) del Paso 3 · Entrega: el mismo contrato único (GraphKnowledgeUnit). Abre ▶ Emular para ver el AST y su salida.',
    who: 'Automático (parser de sintaxis).'
  },
  'f4-ext-code': {
    simpleBadge: 'Código → Nodos + Aristas (Sin IA)',
    simpleTitle: 'Parser de Código (Terraform/YAML)',
    simpleSubtitle: 'Recursos y ${infra.*} → relaciones',
    what: 'Lee 1 archivo de código a la vez desde code_store/ SIN IA (parser AST): en Terraform extrae qué buckets/tablas EXPORTA; en YAML de ingesta o transformación extrae qué variables ${infra.*} CONSUME y qué reglas aplica; todo proyectado al mismo esquema de entidades y relaciones.',
    why: 'Es lo que permite encadenar 4 repositorios separados y verificar de forma objetiva qué reglas existen o faltan en DEV.',
    ioSimple: 'Recibe: ruta en code_store/ (Paso 3) · Entrega: el mismo contrato único (GraphKnowledgeUnit). Abre ▶ Emular para ver Terraform y YAML.',
    who: 'Automático (parser de sintaxis por extensión).'
  },
  'f4-funnel': {
    simpleBadge: '3 · Funnel (UNION ALL · NO Join)',
    simpleTitle: 'Funnel (Unión de Ramas)',
    simpleSubtitle: 'UNION ALL → List[GKU] de la corrida',
    what: 'Es un UNION ALL clásico de ETL (Stage Funnel en DataStage / Merge en NiFi), NO un Join: concatena los GraphKnowledgeUnit que salieron de las ramas con archivos en esta corrida (si hoy no hubo Excels ni .dsx, esas ramas simplemente aportan []) y entrega una sola List[GraphKnowledgeUnit] sin tocar ningún dato. Abre ▶ Emular para verlo.',
    why: 'Unifica las 4 ramas en una única colección homogénea (List[GraphKnowledgeUnit]) sin duplicar el Deduplicador ni el Escritor de BD 4 veces.',
    ioSimple: 'Recibe: 0..M GraphKnowledgeUnit de cada rama · Entrega: List[GraphKnowledgeUnit] con todos los archivos procesados en la corrida.',
    who: 'Automático.'
  },
  'f4-dedup': {
    simpleBadge: '4 · Deduplicación Intra-Archivo',
    simpleTitle: 'Deduplicador Intra-Archivo',
    simpleSubtitle: 'for u in units → List[GKU] limpia',
    what: 'Recibe List[GraphKnowledgeUnit] y recorre cada archivo u por separado ([dedup_intra_archivo(u) for u in knowledge_units]), quitando repetidos DENTRO de sus 3 listas limpias: (1) entities[] por (nombre normalizado, tipo), (2) relations[] por (from, type, to) y (3) claims[] por (subject, statement normalizado). Abre ▶ Emular para verlo paso a paso.',
    why: 'Un PDF o transcript dividido en secciones o ventanas solapadas produce repetidos dentro del mismo archivo; quitarlos aquí evita filas y contradicciones duplicadas sin mezclar archivos distintos (N → N).',
    ioSimple: 'Recibe: List[GraphKnowledgeUnit] con posibles repetidos internos · Entrega: List[GraphKnowledgeUnit] limpia (datos puros, sin comandos) hacia el Escritor BD.',
    who: 'Automático (llaves de deduplicación configuradas una vez).'
  },
  'f4-stage-write': {
    simpleBadge: '5 · Target DB Connector (Fin 5A)',
    simpleTitle: 'Escritor BD: graph_facts_staging',
    simpleSubtitle: 'Recibe List[GKU] · Replace WHERE file_id',
    what: 'Es un conector destino de base de datos (como DB Connector en DataStage o PutDatabaseRecord en NiFi): recibe List[GraphKnowledgeUnit] limpia y, para cada archivo u de la lista, aplica su propiedad Write Mode = DELETE WHERE file_id = u.file_id THEN INSERT en la tabla intermedia graph_facts_staging.',
    why: 'Por el link viajan únicamente DATOS (List[GraphKnowledgeUnit]), nunca comandos SQL. El modo Replace por file_id vive en la configuración del conector destino y garantiza 0 residuos cuando llega v2. Aquí termina el Paso 5A (sin flecha de salida).',
    ioSimple: 'Recibe: List[GraphKnowledgeUnit] limpia · Entrega: fin del Paso 5A (filas persistidas en disco dentro de graph_facts_staging).',
    who: 'El equipo configura la conexión y Write Mode = Replace WHERE file_id.'
  },
  'f4b-read-stage': {
    simpleBadge: '1 · Source DB Connector (Inicio 5B)',
    simpleTitle: 'Lector BD: graph_facts_staging',
    simpleSubtitle: 'Sin entrada · lee TODO el caso_uso',
    what: 'Es un conector de lectura de base de datos SIN flecha de entrada de datos: cuando arranca el Paso 5B (al terminar el lote de 5A o tras actualizar 1 archivo), toma lock por caso_uso y ejecuta SELECT * FROM graph_facts_staging WHERE caso_uso = :uc trayendo TODOS los archivos acumulados del proyecto (PDF, Excel, .dsx y 4 repos).',
    why: 'Desacopla la ingesta por archivo (Paso 5A) del cruce global por proyecto (Paso 5B): aquí es donde pasamos de 1 GraphKnowledgeUnit a List[GraphKnowledgeUnit] con toda la foto del caso_uso.',
    ioSimple: 'Sin entrada de datos (lee directo de la tabla) · Entrega: UseCaseKnowledgeSnapshot con List[GraphKnowledgeUnit] al Motor de Cruce.',
    who: 'El equipo configura el modo de disparo (al cerrar lote de 5A o por evento) y el lock por caso_uso.'
  },
  'f4-match': {
    simpleBadge: '4 · Cruce y conflictos',
    simpleTitle: 'Motor de Cruce y Conflictos',
    simpleSubtitle: 'Une entidades y detecta contradicciones',
    what: 'Toma todas las entidades (nodos) y afirmaciones (claims) acumuladas del proyecto y hace tres operaciones concretas: (1) si dos archivos referencian la misma entidad o ancla (ej. T_CRED_SALDOS o dev_raw_cartera_uc042), los unifica en un solo nodo conectado a ambos; (2) resuelve dependencias ${infra.*} y CI/CD entre repositorios; (3) si dos archivos afirman cosas opuestas sobre la misma entidad (ej. el .dsx exige filtrar COD_SUC != 999 y el código DEV no lo tiene), crea un registro explícito de CONTRADICCIÓN citando a ambos lados con igual peso.',
    why: 'Es el núcleo de GraphRAG: convierte hechos aislados por archivo en un grafo trazable donde los huecos y choques entre negocio y código saltan a la vista.',
    ioSimple: 'Recibe: snapshot completo de graph_facts_staging · Entrega: nodos, aristas y contradicciones listas para persistir en el Grafo.',
    who: 'Automático con reglas deterministas de cruce.'
  },
  'f4-db-graph': {
    simpleBadge: 'Almacén 5 · Grafo (GraphRAG)',
    simpleTitle: 'Grafo de Relaciones',
    simpleSubtitle: 'Abre ▶ Emular para construirlo por capas',
    what: 'Es la base de datos de grafos donde viven los nodos (entidades), las aristas (relaciones dirigidas) y las contradicciones abiertas del proyecto. Abre ▶ Emular para activar una por una las 4 fuentes (PDF → + Excel → + .dsx → + Código DEV) y ver en vivo cómo se conectan los nodos y aparecen las contradicciones.',
    why: 'Permite responder preguntas de trazabilidad e impacto ("si cambia esta tabla, qué repositorios y qué reglas se ven afectados") recorriendo relaciones en milisegundos.',
    ioSimple: 'Recibe: subgrafo actualizado del Motor de Cruce · Entrega: subgrafos y contradicciones en Consumo.',
    who: 'Automático.'
  },
  'f4-flag': {
    simpleBadge: 'Tabla 2 · flow_runs',
    simpleTitle: 'Registro de Pasos (flow_runs)',
    simpleSubtitle: 'Guarda step_5_graph=OK',
    what: 'Registra step_5_graph=OK para esa versión en la tabla separada flow_runs (sin tocar catalog_files).',
    why: 'Confirma al Paso 6 que el Paso 5 (Grafo) terminó sin errores.',
    ioSimple: 'Recibe: confirmación del Mapa · Entrega: fila guardada en flow_runs.',
    who: 'Automático.'
  },

  // --- FLUJO 3 (Unidades Padre y Código — 1 sola lectura) ---
  'f5-read-meta': {
    simpleBadge: 'Inicio Paso 3',
    simpleTitle: 'Tomar Pendientes de Lectura Única',
    simpleSubtitle: 'Docs, Excel y código por dividir 1 vez',
    what: 'Toma de la Lista de Control todos los archivos pendientes que aún no han pasado por el Paso 3 (step_3_parent=OK) para leerlos y dividirlos una única vez.',
    why: 'Así ni el Paso 4 (Buscador) ni el Paso 5 (Grafo) tienen que volver a abrir ni re-dividir PDFs o Staging.',
    ioSimple: 'Recibe: archivos pendientes · Entrega: documentos/Excels a la rama documental y código a la rama AST.',
    who: 'Automático.'
  },
  'f5-parent-doc': {
    simpleBadge: '1 sola lectura (Docs/Excel)',
    simpleTitle: 'Particionador Documental (3 Niveles)',
    simpleSubtitle: 'PDF/EXCEL/TXT/DSX → bloques completos',
    what: 'Abre el archivo de Staging UNA SOLA VEZ y lo divide en unidades padre completas: en PDF/TXT aplica 3 niveles (1 Título/Sección → 2 Página → 3 Ventana solapada); en Excel toma todas las hojas (incluidas notas libres); en .dsx toma cada Stage.',
    why: 'Elimina el re-parseo: Paso 4 (Buscador) y Paso 5 (Grafo) consumen estos mismos bloques ya limpios, y Consumo los devuelve enteros al responder.',
    ioSimple: 'Recibe: 1 documento/Excel/.dsx · Entrega: lista parents[] con bloques completos etiquetados por parent_id.',
    who: 'Automático (con tamaños de ventana configurables).'
  },
  'f5-parent-code': {
    simpleBadge: '1 sola lectura (Código AST)',
    simpleTitle: 'Particionador AST + Copia Código',
    simpleSubtitle: 'Funciones/módulos + copia intacta',
    what: 'Lee el archivo de código con AST para separar cada función o módulo completo con índice ordinal (evitando colisiones como _foo y foo), y además guarda la copia íntegra del archivo en code_store/ para el parseo AST del Paso 5A.',
    why: 'Paso 4 usa estas funciones padre para cortar chunks sin romper sintaxis; Paso 5A usa code_store/ para extraer dependencias AST deterministas.',
    ioSimple: 'Recibe: 1 archivo de código · Entrega: lista parents[] + copia fiel en code_store/.',
    who: 'Automático.'
  },
  'f5-db-parent': {
    simpleBadge: 'Almacén 3 · Fuente Única',
    simpleTitle: 'Archivo de Textos y Código Completos',
    simpleSubtitle: 'Alimenta Paso 4, Paso 5 y Consumo',
    what: 'Es la biblioteca permanente donde viven las unidades padre completas (secciones, hojas, stages y funciones) y las carpetas intactas de código.',
    why: 'Un solo punto de verdad: evita parsear 3 veces el mismo PDF, asegura 0 parent_id huérfanos y permite expandir padres principales y vecinos 1-hop en Consumo sin recortes.',
    ioSimple: 'Recibe: parents[] y archivos de código · Entrega: bloques completos a Paso 4, Paso 5 y Consumo.',
    who: 'Automático.'
  },
  'f5-flag': {
    simpleBadge: 'Tabla 2 · flow_runs',
    simpleTitle: 'Registro de Pasos (flow_runs)',
    simpleSubtitle: 'Guarda step_3_parent=OK',
    what: 'Registra step_3_parent=OK para esa versión en la tabla separada flow_runs (sin tocar catalog_files).',
    why: 'Esta marca habilita que arranquen el Paso 4 (Buscador) y el Paso 5 (Grafo) leyendo los padres ya listos, y confirma al Paso 6 que el archivo completo está a salvo antes de borrar Staging.',
    ioSimple: 'Recibe: recibo del Almacén 3 · Entrega: fila guardada en flow_runs.',
    who: 'Automático.'
  },

  // --- FLUJO 6 ---
  'f6-poll-pending': {
    simpleBadge: 'Carril A · Cierre',
    simpleTitle: 'Revisar Archivos Pendientes',
    simpleSubtitle: 'Todos los tipos (y detectar bloqueos)',
    what: 'Revisa en la Lista de Control todos los archivos pendientes (PDF, Excel, notas, .dsx y código) y detecta si alguno se quedó colgado por un fallo.',
    why: 'Un solo punto central revisa el cierre para todos los tipos de archivo.',
    ioSimple: 'Recibe: estado de casillas desde Lista de Control · Entrega: archivos listos para verificar cierre.',
    who: 'Automático (con tiempo límite configurable, ej. 15 min).'
  },
  'f6-poll-deleted': {
    simpleBadge: 'Carril B · Borrados',
    simpleTitle: 'Revisar Archivos Borrados',
    simpleSubtitle: 'Toma los marcados para eliminar',
    what: 'Busca en la Lista de Control los archivos que el Paso 1 marcó como "Eliminados" porque desaparecieron de su carpeta original.',
    why: 'Garantiza que ningún archivo borrado quede respondiendo cosas viejas en el buscador o en las tablas.',
    ioSimple: 'Recibe: archivos marcados "DELETED" · Entrega: orden de limpieza al Limpiador de Borrados.',
    who: 'Automático.'
  },
  'f6-join-ack': {
    simpleBadge: 'Control final',
    simpleTitle: 'Verificador de Cierre',
    simpleSubtitle: '¿Terminaron todos los pasos?',
    what: 'Comprueba que TODAS las casillas requeridas para ese tipo de archivo (3 para PDF/Código, 4 para Excel) estén en verde para la misma versión.',
    why: 'Si falló el Buscador, jamás marca el archivo como "Listo"; así en la próxima corrida el sistema sabe que debe reintentarlo y no se pierde nada.',
    ioSimple: 'Recibe: casillas del archivo · Entrega: orden de cerrar como "Listo" o marcar como "Fallido" para reintento.',
    who: 'El equipo solo define qué pasos aplican a cada tipo de archivo.'
  },
  'f6-purge-worker': {
    simpleBadge: 'Limpieza real',
    simpleTitle: 'Limpiador de Borrados',
    simpleSubtitle: 'Borra rastros + recalcula grafo',
    what: 'Borra todas las filas, fragmentos, padres/código y hechos en graph_facts_staging que pertenezcan al archivo eliminado (usando sql_tables_to_clean[] si era Excel), y recalcula el subgrafo del caso_uso en graph_store.',
    why: 'Mantiene todos los almacenes (incluida la tabla intermedia graph_facts_staging) sincronizados con la realidad actual de las carpetas sin contradicciones fantasma.',
    ioSimple: 'Recibe: file_id, caso_uso y sql_tables_to_clean[] · Entrega: confirmación de almacenes limpiados y subgrafo recalculado.',
    who: 'Automático.'
  },
  'f6-clean-stg': {
    simpleBadge: 'Ahorro de espacio',
    simpleTitle: 'Borrar Copia Temporal',
    simpleSubtitle: 'Limpia Staging (ya hay copia fija)',
    what: 'Elimina el archivo temporal que se descargó en el Paso 1 (delete_staging_uri) una vez confirmado que todos los pasos requeridos terminaron en OK.',
    why: 'Libera espacio temporal sin perder nada, porque las unidades padre permanentes ya viven en el Almacén 3 desde el Paso 3.',
    ioSimple: 'Recibe: file_id, version, new_status="INDEXED" y delete_staging_uri · Entrega: confirmación staging_deleted=true a Lista de Control.',
    who: 'Automático.'
  },
  'f6-stores-del': {
    simpleBadge: 'Verificación',
    simpleTitle: 'Confirmar Almacenes Limpios',
    simpleSubtitle: '0 restos huérfanos + grafo al día',
    what: 'Verifica que el archivo borrado ya no exista en Tablas SQL, parent_store, chunks_index, graph_facts_staging ni graph_store.',
    why: 'Evita que el sistema cite documentos o muestre contradicciones de archivos que el equipo ya descartó.',
    ioSimple: 'Recibe: confirmación de almacenes limpiados y graph_recomputed_for_uc · Entrega: aviso new_status="PURGED" con marca de tiempo purged_at.',
    who: 'Automático.'
  },
  'f6-close-db': {
    simpleBadge: 'Estado final',
    simpleTitle: 'Cerrar en Lista de Control',
    simpleSubtitle: 'Marca "Listo" o "Purgado"',
    what: 'Cambia el estado final del archivo a "Listo" (INDEXED) para que futuras corridas lo salten, o a "Purgado" (PURGED) si fue eliminado.',
    why: 'Cierra el ciclo completo de forma segura y trazable.',
    ioSimple: 'Recibe: cierre o purga confirmados · Entrega: tablero actualizado.',
    who: 'Automático.'
  },

  // --- CONSUMO ---
  'u-onboarding': {
    simpleBadge: 'Usuario 1',
    simpleTitle: 'Persona Nueva (Onboarding)',
    simpleSubtitle: 'Quiere entender el proyecto',
    what: 'Alguien que acaba de entrar al proyecto y necesita entender cómo funciona el caso de uso y cómo se unen los 4 repositorios.',
    why: 'No puede leer 11 documentos y repositorios uno por uno desde cero.',
    ioSimple: 'Entrega: una pregunta guiada al Organizador de Consulta.',
    who: 'Usuario final.'
  },
  'u-track': {
    simpleBadge: 'Usuario 2',
    simpleTitle: 'Líder / PO (Avance)',
    simpleSubtitle: 'Quiere ver qué falta y qué choca',
    what: 'Quien valida cuánto se ha implementado realmente en código frente a lo que pide el negocio.',
    why: 'Necesita visibilidad honesta de contradicciones y pendientes con pruebas.',
    ioSimple: 'Entrega: consulta de estado y brechas al Organizador de Consulta.',
    who: 'Usuario final.'
  },
  'u-hybrid': {
    simpleBadge: 'Usuario 3',
    simpleTitle: 'Arquitecto / Dev (Híbrida)',
    simpleSubtitle: 'Cruza documentos, tablas y código',
    what: 'Hace preguntas complejas que requieren mezclar reglas de PDFs, datos de Excels y código de varios repositorios.',
    why: 'Ninguna fuente por separado tiene la historia completa.',
    ioSimple: 'Entrega: pregunta abierta al Organizador de Consulta.',
    who: 'Usuario final.'
  },
  'c-planner': {
    simpleBadge: 'Paso 1 · Organizar',
    simpleTitle: 'Organizador de Consulta',
    simpleSubtitle: '1) Mira qué existe · 2) Busca',
    what: 'Primero mira la Lista de Control para saber qué tablas y archivos existen en el proyecto, y luego lanza búsquedas en paralelo en Tablas, Buscador Híbrido y Mapa de Relaciones.',
    why: 'Evita inventar nombres de tablas o buscar a ciegas en fuentes equivocadas.',
    ioSimple: 'Recibe: pregunta del usuario · Entrega: consultas precisas a los almacenes.',
    who: 'Automático.'
  },
  'c-db-metadata': {
    simpleBadge: 'Fuente 1',
    simpleTitle: 'Lista de Control (Metadatos)',
    simpleSubtitle: 'Qué tablas y archivos existen',
    what: 'Le dice al Organizador qué tablas SQL y archivos están listos, y entrega los nombres/rutas exactas para las citas finales.',
    why: 'Garantiza que toda cita apunte a un archivo real vigente.',
    ioSimple: 'Recibe: consulta de catálogo · Entrega: nombres de tablas y enlaces de archivos.',
    who: 'Automático.'
  },
  'c-db-tabular': {
    simpleBadge: 'Fuente 2',
    simpleTitle: 'Base de Tablas (SQL)',
    simpleSubtitle: 'Datos exactos de Excels',
    what: 'Devuelve las filas exactas de los Excels limpios (por ejemplo, qué archivos llegan de forma manual).',
    why: 'Responde datos tabulares sin errores de conteo ni aproximaciones.',
    ioSimple: 'Recibe: consulta SQL · Entrega: filas exactas al Armador de Respuesta.',
    who: 'Automático.'
  },
  'c-db-dual': {
    simpleBadge: 'Fuente 3 · Buscador',
    simpleTitle: 'Buscador Híbrido (Exacto + Idea)',
    simpleSubtitle: 'Encuentra fragmentos y sus Padres',
    what: 'Combina búsqueda por palabra exacta (BM25) y por significado (vectores) para encontrar los mejores fragmentos y devuelve los IDs de sus documentos padre para leerlos completos.',
    why: 'El fragmento pequeño sirve para encontrar rápido la aguja en el pajar; su ID padre permite leer el contexto entero.',
    ioSimple: 'Recibe: texto de la pregunta · Entrega: fragmentos encontrados + IDs de sus secciones/archivos padre.',
    who: 'El equipo puede ajustar el balance exacto vs. significado.'
  },
  'c-db-graph': {
    simpleBadge: 'Fuente 4 · Mapa',
    simpleTitle: 'Mapa de Relaciones',
    simpleSubtitle: 'Cadena de repos y conflictos',
    what: 'Aporta la ruta completa entre los 4 repositorios, qué tablas se consumen y qué contradicciones ya se detectaron.',
    why: 'Un buscador de texto por sí solo no sabe cómo se encadenan 4 repositorios.',
    ioSimple: 'Recibe: proyecto a consultar · Entrega: mapa conectado y lista de choques.',
    who: 'Automático.'
  },
  'c-db-mirror': {
    simpleBadge: 'Fuente 5 · Completo',
    simpleTitle: 'Almacén de Padres y Señal title',
    simpleSubtitle: 'Principales + Vecinos 1-hop + Títulos',
    what: 'Entrega el 100% del texto de los Padres Principales (F3), expande Padres Vecinos 1-hop guiados por el Grafo (F4), evalúa qué términos de la pregunta aparecen en parent_store.title para señalizar influencia (sin descartar ninguno) y arma un índice genérico de títulos coincidentes.',
    why: 'Evita recortes y filtros hardcodeados: funciona igual para cualquier dominio y da al LLM tanto el contenido completo como las conexiones entre padres.',
    ioSimple: 'Recibe: primary_parent_ids (F3), neighbor_nodes (F4) y expanded_terms · Entrega: padres principales, vecinos 1-hop e índice de títulos completos.',
    who: 'Automático.'
  },
  'c-verifier': {
    simpleBadge: 'Paso 2 · Verificar',
    simpleTitle: 'Armador de Respuesta y Conflictos',
    simpleSubtitle: 'Cruza F3×F4×F5 sin recortes',
    what: 'Concatena el 100% del contenido recuperado sin recortar: Padres Principales con señal de título (Bloque A), aristas reales del Grafo (Bloque B1), Padres Vecinos 1-hop (Bloque B2), índice genérico de títulos (Bloque C) y contradicciones relevantes filtradas (Bloque D), dando igual peso a todas las fuentes.',
    why: 'Asegura respuestas completas, fundamentadas en relaciones reales entre padres y honestas cuando dos documentos se contradicen.',
    ioSimple: 'Recibe: evidencia de las 5 fuentes · Entrega: prompt completo sin recortes + citas primarias y vecinas.',
    who: 'Automático (política de peso equitativo configurada por el equipo).'
  },
  'c-response': {
    simpleBadge: 'Resultado final',
    simpleTitle: 'Respuesta Clara + Contradicciones',
    simpleSubtitle: 'Con enlaces a ambos documentos',
    what: 'Presenta al usuario la respuesta consolidada basada en documentos completos más una tabla explícita de dónde chocan las fuentes y por qué.',
    why: 'El usuario decide con evidencia real y enlaces clicables a cada archivo.',
    ioSimple: 'Recibe: evidencia verificada · Entrega: respuesta final + tabla de contradicciones + citas.',
    who: 'Automático.'
  }
};
