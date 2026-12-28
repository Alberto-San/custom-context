// =========================================================================
// FR47: MOTOR DE ANIMACIÓN CONTINUA CANVAS 2D PARA LOS 22 STAGES INTERMEDIOS
// -------------------------------------------------------------------------
// Excluye fuentes puras de entrada y bases de datos/almacenes puros
// (f4-match ya cuenta con sus Fases A, B y C en matchAnimations.js).
//
// Cada stage usa sus datos reales del escenario UC-042 con 4 hitos continuos:
//   1) 0%  Entrada real
//   2) 34% Transformación física en vivo
//   3) 68% Resultado intermedio clasificado/transformado
//   4) 96% Salida exacta emitida al siguiente stage
// =========================================================================

const WORLD_W = 960;
const WORLD_H = 480;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const segT = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function roundRect(ctx, x, y, w, h, r) {
  const rad = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rad, y);
  ctx.arcTo(x + w, y, x + w, y + h, rad);
  ctx.arcTo(x + w, y + h, x, y + h, rad);
  ctx.arcTo(x, y + h, x, y, rad);
  ctx.arcTo(x, y, x + w, y, rad);
  ctx.closePath();
}

function drawBadge(ctx, text, x, y, { bg = '#eff6ff', border = '#93c5fd', color = '#1e40af', font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace', padX = 7, h = 18 } = {}) {
  ctx.save();
  ctx.font = font;
  const w = ctx.measureText(text).width + padX * 2;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = border;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText(text, x + padX, y + h / 2 + 0.5);
  ctx.restore();
  return w;
}

function drawBeam(ctx, x1, y1, x2, y2, progress, { color = '#059669', width = 2.2, dashed = false, label = '' } = {}) {
  const p = clamp01(progress);
  if (p <= 0.01) return;
  const cx1 = lerp(x1, x2, 0.45);
  const cx2 = lerp(x1, x2, 0.55);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  const steps = 26;
  const maxI = Math.max(1, Math.floor(steps * p));
  for (let i = 0; i <= maxI; i++) {
    const s = i / steps;
    const u = 1 - s;
    const px = u * u * u * x1 + 3 * u * u * s * cx1 + 3 * u * s * s * cx2 + s * s * s * x2;
    const py = u * u * u * y1 + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  const s = p;
  const u = 1 - s;
  const tx = u * u * u * x1 + 3 * u * u * s * cx1 + 3 * u * s * s * cx2 + s * s * s * x2;
  const ty = u * u * u * y1 + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y2;
  ctx.beginPath();
  ctx.arc(tx, ty, 3.4, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (label && p > 0.65) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    ctx.font = '700 8.8px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(label).width + 10;
    roundRect(ctx, mx - tw / 2, my - 8.5, tw, 17, 8.5);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my + 0.5);
  }
  ctx.restore();
}

function drawCard(ctx, x, y, w, h, { title = '', lines = [], badge = '', bg = '#ffffff', bd = '#cbd5e1', tx = '#0f172a', alpha = 1 } = {}) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = bd;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  let curY = y + 12;
  if (badge) {
    drawBadge(ctx, badge, x + 10, curY - 2, { bg: '#f8fafc', border: bd, color: tx, font: '700 8.4px ui-monospace, Menlo, monospace', padX: 6, h: 16 });
    curY += 20;
  }
  if (title) {
    ctx.font = '700 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = tx;
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 10, curY);
    curY += 18;
  }
  ctx.font = '9.2px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillStyle = '#3f3f46';
  lines.forEach((ln, i) => {
    ctx.fillText(ln, x + 10, curY + i * 15);
  });
  ctx.restore();
}

// =========================================================================
// CONFIGURACIÓN REAL DE LOS 22 STAGES INTERMEDIOS (UC-042)
// =========================================================================
export const STAGE_ANIM_CONFIGS = {
  // ---------------- PASO 1: INGESTA INCREMENTAL ----------------
  'f1-sp-pdf': {
    kind: 'connector', title: 'Conector SP · PDF/SVG', durationMs: 9500,
    pattern: '*.pdf, *.svg', source: 'SharePoint /UC-042/',
    items: [
      { name: '01_Negocio_UC042.pdf', meta: '2.4 MB · v1', match: true },
      { name: '04_Arquitectura_AsIs.svg', meta: '180 KB · v1', match: true },
      { name: '02_Fuentes_Juan.xlsx', meta: '410 KB', match: false },
      { name: 'EXT_CARTERA_MENSUAL.dsx', meta: '95 KB', match: false }
    ],
    outputLabel: '1 evento por archivo PDF/SVG → Gatekeeper',
    outLines: ['{file_id, path, mtime, caso_uso:"UC-042"}', 'Solo archivos que cumplen *.pdf, *.svg'],
    captions: [
      'Entrada: listado completo de SharePoint /UC-042/ recibido por el conector.',
      'Filtro explícito por patrón: evalúa cada ruta contra *.pdf, *.svg.',
      'Descarte limpio: archivos Excel y .dsx se omiten aquí (tienen su propio conector).',
      'Salida: emite 1 evento independiente por cada archivo PDF/SVG coincidente.'
    ]
  },
  'f1-sp-excel': {
    kind: 'connector', title: 'Conector SP · Excels/CSV', durationMs: 9500,
    pattern: '*.xlsx, *.csv', source: 'SharePoint /UC-042/',
    items: [
      { name: '02_Fuentes_Juan.xlsx', meta: '3 hojas · v2', match: true },
      { name: 'ajustes_finmes.csv', meta: '120 filas · v1', match: true },
      { name: '01_Negocio_UC042.pdf', meta: '2.4 MB', match: false },
      { name: 'Discovery.txt', meta: '48 KB', match: false }
    ],
    outputLabel: '1 evento por archivo Excel/CSV → Gatekeeper',
    outLines: ['{file_id, path, tipo:"EXCEL|CSV", caso_uso}', 'Listo para validar SHA-256 sin abrir hojas'],
    captions: [
      'Entrada: inventario de la carpeta SharePoint /UC-042/.',
      'Filtro explícito por patrón: *.xlsx, *.csv.',
      'Los demás tipos quedan atenuados (no se procesan en este conector).',
      'Salida: 1 evento limpio por cada libro tabular detectado.'
    ]
  },
  'f1-sp-txt': {
    kind: 'connector', title: 'Conector SP · Reuniones', durationMs: 9500,
    pattern: '*.txt, *.md', source: 'SharePoint /UC-042/Actas/',
    items: [
      { name: 'Discovery_2026.txt', meta: '48 KB · v1', match: true },
      { name: 'Notas_Maria.txt', meta: '16 KB · v1', match: true },
      { name: '01_Negocio_UC042.pdf', meta: '2.4 MB', match: false },
      { name: '02_Fuentes_Juan.xlsx', meta: '410 KB', match: false }
    ],
    outputLabel: '1 evento por acta/transcript → Gatekeeper',
    outLines: ['{file_id, path, tipo:"TXT", caso_uso:"UC-042"}', 'Sin re-parsear contenido en este paso'],
    captions: [
      'Entrada: inventario de notas y transcripciones en SharePoint.',
      'Filtro explícito por patrón: *.txt, *.md.',
      'Solo los textos no estructurados avanzan por esta rama.',
      'Salida: 1 evento independiente por cada archivo de reunión.'
    ]
  },
  'f1-sp-dsx': {
    kind: 'connector', title: 'Conector SP · Legacy .dsx', durationMs: 9500,
    pattern: '*.dsx', source: 'SharePoint /UC-042/Legacy/',
    items: [
      { name: 'EXT_CARTERA_MENSUAL.dsx', meta: '95 KB · v1', match: true },
      { name: '01_Negocio_UC042.pdf', meta: '2.4 MB', match: false },
      { name: 'Discovery_2026.txt', meta: '48 KB', match: false }
    ],
    outputLabel: '1 evento por job legacy .dsx → Gatekeeper',
    outLines: ['{file_id:"doc-dsx-legacy", tipo:"DSX"}', 'Conserva ruta original para trazabilidad'],
    captions: [
      'Entrada: inventario de exportaciones legacy en SharePoint.',
      'Filtro explícito por patrón: *.dsx.',
      'Aísla exclusivamente los jobs DataStage exportados.',
      'Salida: emite 1 evento explícito hacia el Gatekeeper SHA-256.'
    ]
  },
  'f1-code': {
    kind: 'connector', title: 'Conector Carpeta Código', durationMs: 9500,
    pattern: '*.tf, *.yaml, *.yml, *.py, *.sql', source: 'Git /4 repos UC-042/',
    items: [
      { name: 'envs/dev/uc042_cartera.tf', meta: 'repo-01', match: true },
      { name: 'pipelines/uc042/ing_saldos.yaml', meta: 'repo-02', match: true },
      { name: 'configs/uc042/trf_mora.yaml', meta: 'repo-03', match: true },
      { name: 'node_modules/pkg/index.js', meta: 'ignorado', match: false }
    ],
    outputLabel: '1 evento por archivo de código → Gatekeeper',
    outLines: ['{file_id, source_path, repo, tipo:"CODIGO"}', 'Excluye binarios, .git y node_modules'],
    captions: [
      'Entrada: recorrido recursivo sobre los 4 repositorios configurados.',
      'Filtro explícito por extensiones de código e infraestructura.',
      'Carpetas ignoradas (.git, node_modules) se descartan al vuelo.',
      'Salida: 1 evento con source_path intacta para cada archivo de código.'
    ]
  },
  'f1-gate': {
    kind: 'gatekeeper', title: 'Gatekeeper SHA-256', durationMs: 11000,
    captions: [
      'Entrada: llegan 3 eventos de archivo con su ruta y tamaño.',
      'Cálculo SHA-256: obtiene la huella digital exacta del contenido y consulta catalog_files.',
      'Decisión determinista: mismo hash = NO-OP · hash nuevo = PENDING · ausente = DELETED.',
      'Salida: únicamente los archivos nuevos/modificados avanzan a Zona Staging (0 gasto en NO-OP).'
    ]
  },
  'f1-stage': {
    kind: 'staging', title: 'Zona Staging (1 descarga)', durationMs: 9500,
    captions: [
      'Entrada: archivo aprobado por Gatekeeper (PENDING, versión V).',
      'Descarga única desde SharePoint/Git hacia almacenamiento temporal inmutable.',
      'Asigna staging_uri = staging://uc042/v2/02_Fuentes_Juan.xlsx.',
      'Salida: Pasos 2..5 leen siempre desde staging_uri (sin saturar la fuente original).'
    ]
  },
  'f1-del': {
    kind: 'softdelete', title: 'Marcar Eliminado (DELETED)', durationMs: 9500,
    captions: [
      'Entrada: comparación entre inventario actual y filas activas en catalog_files.',
      'Detección: el archivo antiguo_anexo.pdf ya no existe en la carpeta origen.',
      'Soft-delete seguro: actualiza status = DELETED y guarda deleted_at (no borra aún).',
      'Salida: emite evento de purga para que el Paso 6 limpie todos los almacenes.'
    ]
  },

  // ---------------- PASO 2: TABULAR SQL ----------------
  'f2-clean': {
    kind: 'tabular', title: 'Lector de Hojas y Tablas', durationMs: 11000,
    captions: [
      'Entrada: libro 02_Fuentes_Juan.xlsx (v2) leído desde staging_uri.',
      'Inspección ForEach hoja: detecta cuáles son tablas estructuradas y cuáles son notas.',
      'Clasificación segura: Hojas 1 y 2 generan tablas SQL; "Notas_Ojo" se omite sin fallar.',
      'Salida: tablas limpias + skipped_non_tabular_sheets[] listas para BD Tabular SQL.'
    ]
  },

  // ---------------- PASO 3: UNIDADES PADRE ----------------
  'f5-parent-doc': {
    kind: 'parentsplit', title: 'Particionador Documental (3 Niveles)', durationMs: 11000,
    badge: 'Docs + Excel · 1 Sola Lectura',
    sourceTitle: '01_Negocio_UC042.pdf (1 lectura)',
    sourceLines: ['Sección 1: Reglas de cartera', 'Página 2: Exclusión RN-01', 'Texto libre sin encabezados'],
    rule: 'Respaldo 3 niveles: Sección → Página → Ventana',
    outputs: [
      { id: 'par_pdf_01', title: 'Sección 1 · Contexto base', unit: 'SECCION_MD' },
      { id: 'par_pdf_02', title: 'Página 2 · Regla RN-01', unit: 'PAGINA_PDF' },
      { id: 'par_txt_01', title: 'Ventana 1 · Acta sin títulos', unit: 'VENTANA_TXT' }
    ],
    captions: [
      'Entrada: archivo documental leído 1 sola vez desde staging_uri.',
      'Regla de respaldo en 3 niveles: intenta Sección; si falta, usa Página; si no hay orden, Ventana.',
      'Genera identificadores deterministas (parent_id) con ordinal para evitar colisiones.',
      'Salida: lista parents[] consumida por Paso 4 (Dual) y Paso 5A (GraphRAG) sin re-parsear.'
    ]
  },
  'f5-parent-code': {
    kind: 'parentsplit', title: 'Particionador AST + Copia Código', durationMs: 11000,
    badge: 'Código · AST + Ordinal + Copia',
    sourceTitle: 'envs/dev/uc042_cartera.tf',
    sourceLines: ['module "uc042_data_zone" {', '  raw_bucket = dev_raw_cartera', '}'],
    rule: 'Frontera sintáctica AST (nunca corta una función)',
    outputs: [
      { id: 'par_repo01_01', title: 'module.uc042_data_zone', unit: 'ARCHIVO_MODULO_TF' },
      { id: 'par_repo01_02', title: 'output.raw_bucket_key', unit: 'BLOQUE_OUTPUT_TF' },
      { id: 'code_copy_01', title: 'Copia íntegra para AST', unit: 'FILE_STORE_CODE' }
    ],
    captions: [
      'Entrada: archivo fuente completo leído 1 sola vez desde staging_uri.',
      'Parser AST: identifica módulos, funciones y outputs respetando fronteras sintácticas.',
      'Asigna parent_id con ordinal y guarda copia íntegra del archivo para parseo AST en Paso 5A.',
      'Salida: lista parents[] + copia física de código lista para Paso 4 y Paso 5A.'
    ]
  },

  // ---------------- PASO 4: DUAL ----------------
  'f3-chunker': {
    kind: 'chunker', title: 'Chunker + Context Retrieval', durationMs: 12000,
    captions: [
      'Entrada: parents[] recibidos desde el Paso 3 (0 re-parseo del archivo original).',
      'Corte + Context Retrieval: divide en chunks y antepone cabecera contextual (Sobre + LLM 1-2 líneas).',
      'Cálculo paralelo: tokenizador léxico (tf, doc_len) + modelo de embeddings float[1024].',
      'Salida: registro listo para chunks_index con sus 3 índices (B-Tree, BM25 y HNSW).'
    ]
  },

  // ---------------- PASO 5A: EXTRACTORES + FUNNEL + DEDUP ----------------
  'f4-ext-pdf': {
    kind: 'extractor', title: 'Extractor PDF / TXT', durationMs: 11000,
    mode: 'ONTOLOGIA_LLM', badge: 'Regex + Custom + LLM',
    inputTitle: 'parents[] (PDF / Transcript)',
    inputLines: ['"Excluir cartera castigada (RN-01)"', '"Leer tabla T_CRED_SALDOS"'],
    stepLabel: '1) Regex+Custom  2) LLM cita',
    outEntities: ['T_CRED_SALDOS (anchor:true)', 'Cartera castigada (anchor:false)'],
    outRels: ['UC-042 —CONSUME→ T_CRED_SALDOS'],
    outClaims: ['RN-01: Excluir castigada (p.2)'],
    captions: [
      'Entrada: recibe parents[] ya divididos del Paso 3.',
      'Paso determinista + LLM: Regex marca anclas exactas (is_anchor:true) y el LLM extrae conceptos libres y citas.',
      'Verifica cada cita textual y construye las 3 listas ortogonales (sin columna anchors[]).',
      'Salida: contrato canónico GraphKnowledgeUnit hacia el Funnel.'
    ]
  },
  'f4-ext-excel': {
    kind: 'extractor', title: 'Extractor Excel (Anclas)', durationMs: 10000,
    mode: 'DETERMINISTA_EXCEL', badge: 'Sin IA · Determinista',
    inputTitle: 'parents[] (Hojas Excel)',
    inputLines: ['Fila 5: ajustes_finmes.csv', 'Columna "Ojo": correo día 2'],
    stepLabel: 'Lee columnas y alertas "Ojo"',
    outEntities: ['ajustes_finmes.csv (anchor:true)', 'T_CRED_SALDOS (anchor:true)'],
    outRels: ['UC-042 —CONSUME→ ajustes_finmes.csv'],
    outClaims: ['Correo manual día 2 (fila 5)'],
    captions: [
      'Entrada: resumen de hojas y notas "Ojo" de 02_Fuentes_Juan.xlsx.',
      'Extracción determinista: convierte tablas, llaves y alertas en hechos estructurados.',
      'Cero llamadas a LLM: todo queda etiquetado con is_anchor:true.',
      'Salida: contrato canónico GraphKnowledgeUnit hacia el Funnel.'
    ]
  },
  'f4-ext-dsx': {
    kind: 'extractor', title: 'Parser .dsx → Contrato', durationMs: 10000,
    mode: 'AST_DSX', badge: 'AST .dsx · Sin IA',
    inputTitle: 'parents[] (Stages .dsx)',
    inputLines: ['Stage Filter_Sucursal', 'Constraint: COD_SUC <> 999'],
    stepLabel: 'AST XML → filtros y stages',
    outEntities: ['EXT_CARTERA (anchor:true)', 'COD_SUC (anchor:true)'],
    outRels: ['EXT_CARTERA —CONSUME→ T_CRED_SALDOS'],
    outClaims: ['COD_SUC <> 999 (Stage Filter)'],
    captions: [
      'Entrada: bloques sintácticos del job legacy EXT_CARTERA_MENSUAL.dsx.',
      'Parser AST .dsx: extrae fuentes, destinos y reglas de filtro sin IA.',
      'Cada regla conserva el nombre exacto del stage como evidencia.',
      'Salida: contrato canónico GraphKnowledgeUnit hacia el Funnel.'
    ]
  },
  'f4-ext-code': {
    kind: 'extractor', title: 'Parser Código → Contrato', durationMs: 10000,
    mode: 'AST_CODIGO', badge: 'AST Código · Sin IA',
    inputTitle: 'parents[] (Terraform / YAML)',
    inputLines: ['output "raw_bucket_key"', 'env: ${cuenta}-${env}-raw'],
    stepLabel: 'AST → EXPORTA/REF_INFRA/GLOB',
    outEntities: ['dev_raw_cartera (anchor:true)', 'ing_saldos.yaml (anchor:true)'],
    outRels: ['module —EXPORTA→ dev_raw_cartera'],
    outClaims: ['exclude_status:["C"] (L9)'],
    captions: [
      'Entrada: archivos de código y configuración con su source_path.',
      'Parser AST: identifica explícitamente roles EXPORTA, REF_INFRA y GLOB_TARGET.',
      'Adjunta extractor_mode = "AST_CODIGO" para habilitar Fase B y Fase C.',
      'Salida: contrato canónico GraphKnowledgeUnit hacia el Funnel.'
    ]
  },
  'f4-funnel': {
    kind: 'funnel', title: 'Funnel (Unión de Ramas)', durationMs: 10000,
    captions: [
      'Entrada: 4 ramas asíncronas producen 1 GraphKnowledgeUnit cada una.',
      'UNION ALL (NO es un Join): agrupa los paquetes que llegan sin mezclar ni cruzar sus campos.',
      'Mantiene intacto el file_id, version y source_path de cada archivo.',
      'Salida: List[GraphKnowledgeUnit] (knowledge_units[]) hacia el Deduplicador.'
    ]
  },
  'f4-dedup': {
    kind: 'dedup', title: 'Deduplicador Intra-Archivo', durationMs: 10500,
    captions: [
      'Entrada: List[GraphKnowledgeUnit] desde el Funnel (datos puros).',
      'Por cada archivo u: aplica DISTINCT dentro de entities[], relations[] y claims[].',
      'Elimina duplicados causados por ventanas solapadas (no borra otros archivos).',
      'Salida: List[GraphKnowledgeUnit] limpio y puro hacia Target DB graph_facts_staging.'
    ]
  },

  // ---------------- PASO 6: CIERRE Y PURGA ----------------
  'f6-join-ack': {
    kind: 'barrier', title: 'Barrera de Cierre (Por Tipo)', durationMs: 10500,
    captions: [
      'Entrada: recibos asíncronos de flow_runs para 02_Fuentes_Juan.xlsx (tipo EXCEL).',
      'Evalúa banderas requeridas: tabular_ok, parent_ok, dual_ok y graph_ok.',
      'Mientras falte 1 bandera (ej. graph_ok=false), el archivo permanece PENDING.',
      'Salida: cuando todas están true, libera cierre hacia status = INDEXED.'
    ]
  },
  'f6-purge-worker': {
    kind: 'purge', title: 'Ejecutor de Purga por file_id', durationMs: 10500,
    mode: 'worker',
    captions: [
      'Entrada: evento con file_id marcado status = DELETED en catalog_files.',
      'Fan-out coordinado: ordena DELETE WHERE file_id en paralelo por tipo de almacén.',
      'Evita registros huérfanos entre SQL, Padres, Dual y Grafo.',
      'Salida: emite órdenes estructuradas con caso_uso y sql_tables_to_clean[].'
    ]
  },
  'f6-clean-stg': {
    kind: 'purge', title: 'Purgar Staging Temporal', durationMs: 9500,
    mode: 'staging',
    captions: [
      'Entrada: confirmación de cierre o purga con staging_uri exacta.',
      'Elimina el archivo temporal en la zona Landing/Staging.',
      'Libera espacio sin afectar la fuente original ni los almacenes indexados.',
      'Salida: recibo estructurado con staging_deleted = true.'
    ]
  },
  'f6-stores-del': {
    kind: 'purge', title: 'Confirmar Borrado en Almacenes', durationMs: 10500,
    mode: 'confirm',
    captions: [
      'Entrada: confirmaciones de borrado en SQL, Parent/Code, Dual y graph_facts_staging.',
      'Verifica que stores_cleaned[] cubra el 100% de los almacenes y recomputa contradicciones.',
      'Actualiza el registro en catalog_files a status = PURGED.',
      'Salida: ciclo de vida cerrado con 0 residuos huérfanos.'
    ]
  },

  // ---------------- FLUJO DE CONSUMO (7 STAGES INTERMEDIOS) ----------------
  'c-planner': {
    kind: 'c_planner', title: 'Planificador & Router', durationMs: 11500,
    captions: [
      'Entrada: pregunta híbrida del usuario sobre UC-042 (RN-01 y relaciones entre repos DEV).',
      'Lookup síncrono: consulta catalog_files para obtener únicamente file_ids[] con status=INDEXED.',
      'Enrutamiento: descompone la pregunta en 3 sub-consultas paralelas (SQL, Dual BM25+HNSW+RRF, Grafo).',
      'Salida: despacha sub-consultas en paralelo hacia SQL, Dual y Grafo (sin grep).'
    ]
  },
  'c-db-metadata': {
    kind: 'c_meta', title: 'BD Catálogo Metadatos (Lookup)', durationMs: 10000,
    captions: [
      'Entrada: solicitud Lookup del Planificador con caso_uso = "UC-042".',
      'Filtro estricto: evalúa status en catalog_files (conserva INDEXED, bloquea PENDING y DELETED).',
      'Evita leer documentos a medio indexar o ya eliminados.',
      'Salida: whitelist de file_ids[] válidos autorizados para la consulta.'
    ]
  },
  'c-db-tabular': {
    kind: 'c_tabular', title: 'BD Tabular (SQL Runtime)', durationMs: 10000,
    captions: [
      'Entrada: sub-consulta SQL estructurada filtrada por file_ids[] autorizados.',
      'Ejecución exacta: recorre filas de uc042_fuentes buscando el ajuste manual.',
      'Recupera el valor exacto sin alucinación (sin embeddings).',
      'Salida: resultado tabular exacto hacia el Verificador.'
    ]
  },
  'c-db-dual': {
    kind: 'c_dual', title: 'Índice Dual (BM25 + HNSW + RRF)', durationMs: 12500,
    captions: [
      'Entrada: consulta en lenguaje natural + whitelist file_ids[] del Lookup.',
      'Cálculo paralelo: BM25(IDF runtime) busca palabras exactas; HNSW busca similitud vectorial.',
      'Fusión RRF (Reciprocal Rank Fusion): combina ambos rankings en un Top-K único.',
      'Salida: chunk_id ganador junto con su parent_id para expandirlo en Documentos Padre.'
    ]
  },
  'c-db-graph': {
    kind: 'c_graph', title: 'Grafo de Relaciones (Runtime)', durationMs: 11000,
    captions: [
      'Entrada: entidades detectadas en la pregunta (RN-01, COD_SUC).',
      'Recorrido: consulta graph_edges (CONSUME/DESPLIEGA) y graph_contradictions abiertas.',
      'Localiza linaje técnico y alertas activas (CONF-01 OPEN).',
      'Salida: sub-grafo relevante + contradicciones hacia el Verificador.'
    ]
  },
  'c-db-mirror': {
    kind: 'c_mirror', title: 'Almacén de Padres y Señal title', durationMs: 11500,
    captions: [
      'Entrada: primary_parent_ids (desde Dual/RRF), neighbor_nodes (desde Grafo) y expanded_terms.',
      'Operación doble: trae el 100% de Padres Principales + señal title y expande Padres Vecinos 1-hop.',
      'Genera además un índice genérico de títulos coincidentes en parent_store.title (sin recortes).',
      'Salida: Padres Principales + Vecinos 1-hop + índice de títulos completos hacia el Verificador.'
    ]
  },
  'c-verifier': {
    kind: 'c_verifier', title: 'Verificador & Contradicciones', durationMs: 11500,
    captions: [
      'Entrada: SQL, Padres Principales + señal title, Grafo (edges + Vecinos 1-hop + CONF) e índice de títulos.',
      'Cruce con peso equitativo: concatena el 100% del contexto sin recortes (A + B1 + B2 + C + D).',
      'RN-01 coincide (CONSISTENTE); COD_SUC y ajustes_finmes muestran alertas CONF-01/CONF-02.',
      'Salida: respuesta completa fundamentada con citas primarias/vecinas y alertas visibles.'
    ]
  }
};

export function hasStageAnimation(nodeId) {
  return Boolean(STAGE_ANIM_CONFIGS[nodeId]);
}

// =========================================================================
// RENDERIZADORES POR FAMILIA (CONTINUIDAD FÍSICA 0% -> 100%)
// =========================================================================
function drawHeader(ctx, title, sub, bg = '#eff6ff', bd = '#3b82f6', tx = '#1d4ed8') {
  drawBadge(ctx, `${title} · ${sub}`, 24, 14, {
    bg, border: bd, color: tx, font: '700 10.2px -apple-system, BlinkMacSystemFont, sans-serif', padX: 11, h: 22
  });
}

function renderConnector(ctx, cfg, t) {
  const filterK = ease(segT(t, 0.14, 0.42));
  const emitK = ease(segT(t, 0.56, 0.90));
  drawHeader(ctx, cfg.title, `Patrón: ${cfg.pattern}`);

  drawCard(ctx, 24, 58, 224, 344, {
    badge: 'FUENTE', title: cfg.source,
    lines: [`Filtro: ${cfg.pattern}`, '', 'Evalúa cada archivo', 'por separado.'],
    bg: '#f8fafc', bd: '#94a3b8', tx: '#334155'
  });

  cfg.items.forEach((it, idx) => {
    const startX = 290, startY = 66 + idx * 84;
    const endX = it.match ? 626 : 290;
    const endY = it.match ? 66 + cfg.items.slice(0, idx).filter((x) => x.match).length * 98 : startY;
    const x = lerp(startX, endX, emitK);
    const y = lerp(startY, endY, emitK);
    const alpha = it.match ? 1 : lerp(1, 0.22, filterK);

    drawCard(ctx, x, y, it.match ? 306 : 276, 68, {
      badge: filterK > 0.35 ? (it.match ? 'MATCH' : 'OMITIDO') : 'ARCHIVO',
      title: it.name, lines: [it.meta],
      bg: it.match && filterK > 0.35 ? '#ecfdf5' : '#ffffff',
      bd: it.match && filterK > 0.35 ? '#059669' : '#cbd5e1',
      tx: it.match && filterK > 0.35 ? '#065f46' : '#52525b',
      alpha
    });
    if (it.match) drawBeam(ctx, 248, startY + 34, x, y + 34, filterK, { color: '#059669', width: 2 });
  });

  if (emitK > 0.2) {
    ctx.save();
    ctx.globalAlpha = emitK;
    drawCard(ctx, 626, 360, 306, 78, {
      badge: 'SALIDA', title: cfg.outputLabel, lines: cfg.outLines,
      bg: '#f0fdf4', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderGatekeeper(ctx, t) {
  const hashK = ease(segT(t, 0.16, 0.44));
  const routeK = ease(segT(t, 0.52, 0.88));
  drawHeader(ctx, 'Gatekeeper SHA-256', 'Compara hash actual vs catalog_files', '#f8fafc', '#475569', '#0f172a');

  const files = [
    { name: '01_Negocio.pdf', oldH: 'a91f…', newH: 'a91f…', res: 'NO-OP (IGUAL)', bg: '#f4f4f5', bd: '#71717a', tx: '#3f3f46', dy: 0 },
    { name: '02_Fuentes_Juan.xlsx', oldH: 'c22b…', newH: 'e88d…', res: 'PENDING (v2)', bg: '#ecfdf5', bd: '#059669', tx: '#065f46', dy: 1 },
    { name: 'antiguo_anexo.pdf', oldH: 'f04a…', newH: '—', res: 'DELETED', bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b', dy: 2 }
  ];

  // Caja central Gatekeeper
  drawCard(ctx, 356, 128, 224, 210, {
    badge: 'SHA-256', title: 'Comparación de hash',
    lines: ['Lee huella en catalog_files', '', '• Igual → NO-OP', '• Nuevo/Distinto → PENDING', '• Ausente → DELETED'],
    bg: '#ffffff', bd: '#334155', tx: '#0f172a'
  });

  files.forEach((f, idx) => {
    const sy = 68 + idx * 124;
    const ox = 656;
    drawCard(ctx, 24, sy, 270, 92, {
      badge: 'ENTRADA', title: f.name, lines: [`prev: ${f.oldH}`, `now:  ${hashK > 0.3 ? f.newH : 'calculando…'}`],
      bg: '#ffffff', bd: '#94a3b8', tx: '#18181b'
    });
    drawBeam(ctx, 294, sy + 46, 356, 232, hashK, { color: '#475569', width: 2 });
    if (routeK > 0.05) {
      drawBeam(ctx, 580, 232, ox, sy + 46, routeK, { color: f.bd, width: 2.4 });
      ctx.save();
      ctx.globalAlpha = routeK;
      drawCard(ctx, ox, sy, 280, 92, {
        badge: f.res, title: f.name,
        lines: [idx === 1 ? 'Avanza a Zona Staging' : idx === 0 ? '0 llamadas LLM / 0 reproceso' : 'Encola purga Paso 6'],
        bg: f.bg, bd: f.bd, tx: f.tx
      });
      ctx.restore();
    }
  });
}

function renderStaging(ctx, t) {
  const copyK = ease(segT(t, 0.18, 0.56));
  const fanK = ease(segT(t, 0.62, 0.92));
  drawHeader(ctx, 'Zona Staging (1 descarga)', 'Copia temporal inmutable para Pasos 2..5', '#fffbeb', '#d97706', '#92400e');

  drawCard(ctx, 24, 152, 230, 146, {
    badge: 'ORIGEN', title: 'SharePoint / Git',
    lines: ['02_Fuentes_Juan.xlsx', 'version: 2', '', '1 única lectura externa'],
    bg: '#ffffff', bd: '#94a3b8', tx: '#334155'
  });

  drawBeam(ctx, 254, 225, 344, 225, copyK, { color: '#d97706', width: 3, label: 'COPY 1×' });

  drawCard(ctx, 344, 128, 272, 194, {
    badge: 'LANDING', title: 'Zona Staging',
    lines: ['staging_uri:', 'staging://uc042/v2/', '  02_Fuentes_Juan.xlsx', '', 'hash: e88d… (verificado)'],
    bg: '#fffbeb', bd: '#d97706', tx: '#92400e'
  });

  ['Paso 2 · Tabular SQL', 'Paso 3 · Unidades Padre', 'Paso 4 · Dual (BM25+Vec)', 'Paso 5A · GraphRAG'].forEach((lbl, i) => {
    const ty = 58 + i * 96;
    drawBeam(ctx, 616, 225, 692, ty + 34, fanK, { color: '#059669', width: 2 });
    if (fanK > 0.15) {
      ctx.save();
      ctx.globalAlpha = fanK;
      drawCard(ctx, 692, ty, 244, 68, {
        badge: 'LEE STAGING', title: lbl, lines: ['Sin volver a SharePoint'],
        bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
      });
      ctx.restore();
    }
  });
}

function renderSoftDelete(ctx, t) {
  const diffK = ease(segT(t, 0.20, 0.54));
  const outK = ease(segT(t, 0.58, 0.90));
  drawHeader(ctx, 'Marcar Eliminado (DELETED)', 'Soft-delete seguro sin pérdida súbita', '#fef2f2', '#dc2626', '#991b1b');

  drawCard(ctx, 24, 68, 280, 150, {
    badge: 'INVENTARIO ACTUAL', title: 'SharePoint /UC-042/',
    lines: ['✓ 01_Negocio_UC042.pdf', '✓ 02_Fuentes_Juan.xlsx', '✕ antiguo_anexo.pdf (ausente)'],
    bg: '#ffffff', bd: '#94a3b8', tx: '#18181b'
  });
  drawCard(ctx, 24, 246, 280, 150, {
    badge: 'BD METADATOS', title: 'catalog_files (antes)',
    lines: ['• 01_Negocio_UC042.pdf [INDEXED]', '• 02_Fuentes_Juan.xlsx [PENDING]', '• antiguo_anexo.pdf    [INDEXED]'],
    bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59'
  });

  drawBeam(ctx, 304, 143, 376, 224, diffK, { color: '#475569', width: 2 });
  drawBeam(ctx, 304, 321, 376, 224, diffK, { color: '#0f766e', width: 2 });

  drawCard(ctx, 376, 158, 210, 132, {
    badge: 'DIFF', title: 'Ausentes en lote',
    lines: ['Detecta file_id presente', 'en BD pero ausente en', 'el listado actual.'],
    bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b'
  });

  if (outK > 0.05) {
    drawBeam(ctx, 586, 224, 650, 224, outK, { color: '#dc2626', width: 2.6, label: 'DELETED' });
    ctx.save();
    ctx.globalAlpha = outK;
    drawCard(ctx, 650, 138, 286, 174, {
      badge: 'SALIDA · PASO 6', title: 'antiguo_anexo.pdf',
      lines: ['status: "DELETED"', 'deleted_at: "2026-12-27Z"', '', 'Dispara purga real en:', 'SQL · Padres · Dual · Grafo'],
      bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b'
    });
    ctx.restore();
  }
}

function renderTabular(ctx, t) {
  const splitK = ease(segT(t, 0.16, 0.48));
  const outK = ease(segT(t, 0.56, 0.90));
  drawHeader(ctx, 'Lector de Hojas y Tablas', '1 libro Excel → N tablas SQL (omite hojas no tabulares)', '#ecfdf5', '#059669', '#065f46');

  drawCard(ctx, 24, 156, 224, 156, {
    badge: 'ENTRADA', title: '02_Fuentes_Juan.xlsx',
    lines: ['version: 2 (staging_uri)', '3 hojas detectadas:', '1. Fuentes', '2. Reglas_Carga', '3. Notas_Ojo'],
    bg: '#ffffff', bd: '#059669', tx: '#065f46'
  });

  const sheets = [
    { name: 'Hoja 1: Fuentes', type: 'TABULAR', out: 'SQL TABLE: uc042_fuentes', ok: true },
    { name: 'Hoja 2: Reglas_Carga', type: 'TABULAR', out: 'SQL TABLE: uc042_reglas', ok: true },
    { name: 'Hoja 3: Notas_Ojo', type: 'NO TABULAR', out: 'OMITIDA (sin fallar)', ok: false }
  ];
  sheets.forEach((s, i) => {
    const sy = 76 + i * 116;
    drawBeam(ctx, 248, 234, 326, sy + 42, splitK, { color: s.ok ? '#059669' : '#d97706', width: 2.2 });
    if (splitK > 0.1) {
      ctx.save();
      ctx.globalAlpha = splitK;
      drawCard(ctx, 326, sy, 238, 84, {
        badge: s.type, title: s.name,
        lines: [s.ok ? 'Columnas válidas y tipos OK' : 'Texto libre / celdas sueltas'],
        bg: s.ok ? '#ecfdf5' : '#fffbeb', bd: s.ok ? '#059669' : '#d97706', tx: s.ok ? '#065f46' : '#92400e'
      });
      ctx.restore();
    }
    if (outK > 0.1) {
      drawBeam(ctx, 564, sy + 42, 646, sy + 42, outK, { color: s.ok ? '#059669' : '#d97706', width: 2, dashed: !s.ok });
      ctx.save();
      ctx.globalAlpha = outK;
      drawCard(ctx, 646, sy, 290, 84, {
        badge: s.ok ? 'INSERT SQL' : 'SKIPPED', title: s.out,
        lines: [s.ok ? 'Transacción por file_id+version' : 'Va a skipped_non_tabular_sheets[]'],
        bg: s.ok ? '#f0fdf4' : '#f8fafc', bd: s.ok ? '#059669' : '#94a3b8', tx: s.ok ? '#065f46' : '#475569'
      });
      ctx.restore();
    }
  });
}

function renderParentSplit(ctx, cfg, t) {
  const isCode = cfg.kind === 'parentsplit' && cfg.badge.includes('Código');
  const scanK = ease(segT(t, 0.08, 0.36));
  const splitK = ease(segT(t, 0.34, 0.66));
  const outK = ease(segT(t, 0.66, 0.94));

  if (!isCode) {
    // f5-parent-doc: PDF dummy REAL con 2 secciones x 2 párrafos + cascada 3 niveles
    drawHeader(ctx, 'Particionador Documental (3 Niveles)', 'PDF dummy: 2 secciones × 2 párrafos → split físico', '#f0fdfa', '#0f766e', '#115e59');

    // Documento dummy a la izquierda (se mantiene visible como referencia!)
    const dx = 24, dy = 52, dw = 330, dh = 320;
    roundRect(ctx, dx, dy, dw, dh, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    drawBadge(ctx, '01_Negocio_UC042.pdf (1 lectura)', dx + 12, dy + 10, { bg: '#f8fafc', border: '#64748b', color: '#334155', font: '700 8.6px ui-monospace, Menlo, monospace', padX: 6, h: 17 });

    const docLines = [
      { y: 42, hdr: true, txt: '1. Alcance y Fuentes', sec: 0 },
      { y: 66, hdr: false, txt: 'P1: Consolida saldos desde', sec: 0 },
      { y: 82, hdr: false, txt: '    T_CRED_SALDOS cada mes.', sec: 0 },
      { y: 108, hdr: false, txt: 'P2: Cruza con tasas_ref y', sec: 0 },
      { y: 124, hdr: false, txt: '    catálogo de sucursales.', sec: 0 },
      { y: 162, hdr: true, txt: '2. Reglas de Cartera', sec: 1 },
      { y: 186, hdr: false, txt: 'P1: Excluir cartera castigada', sec: 1 },
      { y: 202, hdr: false, txt: '    (regla oficial RN-01).', sec: 1 },
      { y: 228, hdr: false, txt: 'P2: Validar excepción COD_SUC', sec: 1 },
      { y: 244, hdr: false, txt: '    antes del cierre contable.', sec: 1 }
    ];
    docLines.forEach((ln) => {
      if (ln.hdr && scanK > 0.2) {
        roundRect(ctx, dx + 10, dy + ln.y - 3, dw - 20, 20, 4);
        ctx.fillStyle = ln.sec === 0 ? '#ccfbf1' : '#dbeafe';
        ctx.fill();
      }
      ctx.font = ln.hdr ? '700 9.6px ui-monospace, Menlo, monospace' : '9px ui-monospace, Menlo, monospace';
      ctx.fillStyle = ln.hdr ? (ln.sec === 0 ? '#0f766e' : '#1d4ed8') : '#3f3f46';
      ctx.textBaseline = 'top';
      ctx.fillText(ln.txt, dx + 16, dy + ln.y);
    });

    // Línea de escaneo animada
    if (scanK > 0.02 && scanK < 0.98) {
      const sy = lerp(dy + 34, dy + 286, scanK);
      ctx.save();
      ctx.strokeStyle = '#0f766e';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(dx + 6, sy);
      ctx.lineTo(dx + dw - 6, sy);
      ctx.stroke();
      ctx.restore();
    }

    // Split físico en 2 bloques parent_id (conservan sus 2 párrafos intactos!)
    const secs = [
      { id: 'par_pdf_sec1', title: 'Sección 1: Alcance y Fuentes', p1: 'P1: Consolida T_CRED_SALDOS.', p2: 'P2: Cruza con tasas_ref.', oy: dy + 42, ty: 58, bd: '#0f766e', bg: '#f0fdfa', tx: '#115e59' },
      { id: 'par_pdf_sec2', title: 'Sección 2: Reglas de Cartera', p1: 'P1: Excluir castigada (RN-01).', p2: 'P2: Validar COD_SUC en cierre.', oy: dy + 162, ty: 204, bd: '#2563eb', bg: '#eff6ff', tx: '#1e3a8a' }
    ];
    secs.forEach((s) => {
      if (splitK > 0.05) {
        drawBeam(ctx, dx + dw, s.oy + 24, 412, s.ty + 58, splitK, { color: s.bd, width: 2.4, label: 'SPLIT' });
        const x = lerp(dx + 20, 412, splitK);
        const y = lerp(s.oy, s.ty, splitK);
        ctx.save();
        ctx.globalAlpha = clamp01(splitK * 1.3);
        drawCard(ctx, x, y, 276, 122, {
          badge: `SECCION_PDF · ${s.id}`, title: s.title,
          lines: [s.p1, s.p2, 'ordinal estable → 0 colisión'],
          bg: s.bg, bd: s.bd, tx: s.tx
        });
        ctx.restore();
      }
    });

    // Salida parents[]
    if (outK > 0.1) {
      drawBeam(ctx, 688, 119, 738, 188, outK, { color: '#059669', width: 2 });
      drawBeam(ctx, 688, 265, 738, 188, outK, { color: '#059669', width: 2 });
      ctx.save();
      ctx.globalAlpha = outK;
      drawCard(ctx, 738, 96, 198, 184, {
        badge: 'parents[] SALIDA', title: '1 PDF → 2 padres',
        lines: ['[0] par_pdf_sec1', '[1] par_pdf_sec2', '', 'Sin re-parsear en', 'Paso 4 ni Paso 5A'],
        bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
      });
      ctx.restore();
    }

    // Franja inferior: cascada estándar RAG de 3 niveles
    roundRect(ctx, 24, 396, 912, 62, 9);
    ctx.fillStyle = '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = '#cbd5e1';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = '700 9.4px ui-monospace, Menlo, monospace';
    ctx.fillStyle = '#0f766e';
    ctx.textBaseline = 'top';
    ctx.fillText('Cascada de respaldo (estándar RAG):', 38, 408);
    drawBadge(ctx, '1. Título / Sección ✓ (activo aquí)', 38, 429, { bg: '#ccfbf1', border: '#0f766e', color: '#0f766e', font: '700 8.6px ui-monospace, Menlo, monospace', padX: 7, h: 19 });
    drawBadge(ctx, '2. Página (si es PDF escaneado)', 318, 429, { bg: '#f1f5f9', border: '#94a3b8', color: '#475569', font: '700 8.6px ui-monospace, Menlo, monospace', padX: 7, h: 19 });
    drawBadge(ctx, '3. Ventana solapada (si es transcript corrido)', 592, 429, { bg: '#f1f5f9', border: '#94a3b8', color: '#475569', font: '700 8.6px ui-monospace, Menlo, monospace', padX: 7, h: 19 });
    return;
  }

  // f5-parent-code: Terraform REAL escaneado por AST ({ }) + copia íntegra AST
  drawHeader(ctx, 'Particionador AST + Copia Código', 'Respeta llaves { } sin cortar bloques + copia para AST', '#eff6ff', '#2563eb', '#1e3a8a');

  const cx = 24, cy = 54, cw = 326, ch = 310;
  roundRect(ctx, cx, cy, cw, ch, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#94a3b8';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawBadge(ctx, 'envs/dev/uc042_cartera.tf', cx + 12, cy + 10, { bg: '#eff6ff', border: '#2563eb', color: '#1e3a8a', font: '700 8.6px ui-monospace, Menlo, monospace', padX: 6, h: 17 });

  const tfLines = [
    { y: 42, txt: 'L1  module "uc042_data_zone" {', blk: 0 },
    { y: 62, txt: 'L2    source = "./modules/raw"', blk: 0 },
    { y: 82, txt: 'L3    raw_bucket = dev_raw_cartera', blk: 0 },
    { y: 102, txt: 'L4  }   // depth 1 → 0', blk: 0 },
    { y: 146, txt: 'L6  output "curated_cartera_dev" {', blk: 1 },
    { y: 166, txt: 'L7    value = module.uc042.db', blk: 1 },
    { y: 186, txt: 'L8  }   // depth 1 → 0', blk: 1 }
  ];
  tfLines.forEach((ln) => {
    if (scanK > 0.2) {
      ctx.fillStyle = ln.blk === 0 ? 'rgba(37,99,235,0.08)' : 'rgba(15,118,110,0.09)';
      ctx.fillRect(cx + 8, cy + ln.y - 2, cw - 16, 18);
    }
    ctx.font = '8.8px ui-monospace, Menlo, monospace';
    ctx.fillStyle = ln.blk === 0 ? '#1e3a8a' : '#0f766e';
    ctx.textBaseline = 'top';
    ctx.fillText(ln.txt, cx + 14, cy + ln.y);
  });

  if (splitK > 0.05) {
    drawBeam(ctx, cx + cw, cy + 72, 412, 114, splitK, { color: '#2563eb', width: 2.2, label: 'AST' });
    drawBeam(ctx, cx + cw, cy + 166, 412, 232, splitK, { color: '#0f766e', width: 2.2, label: 'AST' });
    drawBeam(ctx, cx + cw, cy + 258, 412, 356, splitK, { color: '#475569', width: 2, dashed: true, label: 'COPY' });
    ctx.save();
    ctx.globalAlpha = clamp01(splitK * 1.3);
    drawCard(ctx, 412, 58, 282, 102, {
      badge: 'BLOQUE 1 · ordinal fn1', title: 'par_repo01_fn1_uc042_tf',
      lines: ['module.uc042_data_zone (L1-L4)', 'Integridad sintáctica 100%'],
      bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a'
    });
    drawCard(ctx, 412, 180, 282, 102, {
      badge: 'BLOQUE 2 · ordinal fn2', title: 'par_repo01_fn2_outputs',
      lines: ['output.curated_cartera_dev (L6-L8)', 'Anti-colisión _foo vs foo'],
      bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59'
    });
    drawCard(ctx, 412, 304, 282, 92, {
      badge: 'COPIA ÍNTEGRA', title: 'code_store/repo-01/uc042.tf',
      lines: ['Sin partir · lista para AST Paso 5A'],
      bg: '#f8fafc', bd: '#475569', tx: '#334155'
    });
    ctx.restore();
  }
  if (outK > 0.1) {
    drawBeam(ctx, 694, 170, 740, 210, outK, { color: '#059669', width: 2.4 });
    ctx.save();
    ctx.globalAlpha = outK;
    drawCard(ctx, 740, 120, 196, 184, {
      badge: 'SALIDA Paso 3', title: 'ParentCodeRecords',
      lines: ['parents[0]: module', 'parents[1]: output', 'store_path: code_store', '', 'Hacia Target DB'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderChunker(ctx, t) {
  const cutK = ease(segT(t, 0.10, 0.28));
  const ctxK = ease(segT(t, 0.28, 0.48));
  const midK = ease(segT(t, 0.50, 0.72));
  const idxK = ease(segT(t, 0.74, 0.94));
  drawHeader(ctx, 'Chunker + Context Retrieval', 'Muestra la transformación REAL intermedia hacia B-Tree, BM25 y HNSW', '#eff6ff', '#2563eb', '#1e3a8a');

  // Col 1: parents[]
  drawCard(ctx, 20, 152, 134, 154, {
    badge: 'P3', title: 'parents[]', lines: ['par_pdf_sec2', 'RN-01 completa', '0 re-parseo'],
    bg: '#ffffff', bd: '#0f766e', tx: '#115e59'
  });
  drawBeam(ctx, 154, 229, 178, 229, cutK, { color: '#2563eb', width: 2 });

  // Col 2: chunk + Context Retrieval
  if (cutK > 0.1) {
    ctx.save();
    ctx.globalAlpha = cutK;
    drawCard(ctx, 178, 136, 168, 186, {
      badge: 'CORTADOR + CTX', title: 'chk_pdf_02',
      lines: ['raw: "Excluir', 'castigada (RN-01)"', '', '+ Context header:', '"UC-042 · Reglas"'],
      bg: ctxK > 0.4 ? '#f5f3ff' : '#eff6ff', bd: ctxK > 0.4 ? '#7c3aed' : '#2563eb', tx: '#4c1d95'
    });
    ctx.restore();
  }

  // Col 3: PROCESAMIENTO INTERMEDIO REAL (3 ramas diferentes!)
  const branches = [
    {
      y: 66, bd: '#475569', bg: '#f8fafc', tx: '#0f172a',
      midBadge: '4a · EXTRACTOR LLAVES', midTitle: 'Campos de filtro', midLines: ['file_id: doc-pdf', 'parent_id: par_pdf_02', 'caso_uso: UC-042'],
      endTitle: 'Índice B-Tree', endLines: ['Búsqueda exacta O(log n)', 'WHERE file_id = ?']
    },
    {
      y: 196, bd: '#059669', bg: '#ecfdf5', tx: '#065f46',
      midBadge: '4b · TOKENIZADOR', midTitle: 'Tokens + Frecuencia', midLines: ['["excluir","castigada",', ' "rn01","uc042"]', 'tf=1 · doc_len=14'],
      endTitle: 'Índice BM25', endLines: ['Lista invertida postings', 'IDF se calcula en Consumo']
    },
    {
      y: 326, bd: '#2563eb', bg: '#eff6ff', tx: '#1e3a8a',
      midBadge: '4c · MODELO EMBEDDING', midTitle: 'Texto → Vector denso', midLines: ['encoder(text_with_ctx)', '→ [0.14, -0.82, 0.37,', '   ... 1024 floats]'],
      endTitle: 'Índice HNSW', endLines: ['Grafo de vecinos cerc.', 'Búsqueda por significado']
    }
  ];

  branches.forEach((b) => {
    drawBeam(ctx, 346, 229, 412, b.y + 49, midK, { color: b.bd, width: 2.2 });
    if (midK > 0.08) {
      ctx.save();
      ctx.globalAlpha = midK;
      drawCard(ctx, 412, b.y, 226, 98, {
        badge: b.midBadge, title: b.midTitle, lines: b.midLines,
        bg: '#ffffff', bd: b.bd, tx: b.tx
      });
      ctx.restore();
    }
    if (idxK > 0.08) {
      drawBeam(ctx, 638, b.y + 49, 698, b.y + 49, idxK, { color: b.bd, width: 2.2, label: 'WRITE' });
      ctx.save();
      ctx.globalAlpha = idxK;
      drawCard(ctx, 698, b.y, 238, 98, {
        badge: 'chunks_index', title: b.endTitle, lines: b.endLines,
        bg: b.bg, bd: b.bd, tx: b.tx
      });
      ctx.restore();
    }
  });
}

function renderExtractor(ctx, cfg, t) {
  const procK = ease(segT(t, 0.16, 0.50));
  const outK = ease(segT(t, 0.54, 0.92));
  drawHeader(ctx, cfg.title, `extractor_mode = "${cfg.mode}"`, '#eff6ff', '#2563eb', '#1e3a8a');

  // Caja de entrada REAL con los fragmentos concretos
  drawCard(ctx, 24, 128, 250, 198, {
    badge: `ENTRADA · ${cfg.badge}`, title: cfg.inputTitle,
    lines: [...cfg.inputLines, '', 'Se lee 1 vez (sin', 're-parsear Staging)'],
    bg: '#ffffff', bd: '#94a3b8', tx: '#18181b'
  });

  drawBeam(ctx, 274, 227, 336, 227, procK, { color: '#2563eb', width: 2.4 });
  if (procK > 0.08) {
    ctx.save();
    ctx.globalAlpha = procK;
    drawCard(ctx, 336, 128, 248, 198, {
      badge: 'REGLA EXACTA', title: cfg.mode,
      lines: [cfg.stepLabel, '', '✓ Sin columna anchors[]', '✓ 3 listas ortogonales', '✓ Cita literal verificada'],
      bg: '#f5f3ff', bd: '#7c3aed', tx: '#4c1d95'
    });
    ctx.restore();
  }

  // 3 Haces físicos distintos hacia las 3 listas ortogonales
  [
    { y: 68, badge: 'entities[]', title: 'Nodos canónicos', lines: cfg.outEntities, bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a' },
    { y: 186, badge: 'relations[]', title: 'Aristas explícitas', lines: cfg.outRels, bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59' },
    { y: 304, badge: 'claims[]', title: 'Afirmaciones + citas', lines: cfg.outClaims, bg: '#ecfdf5', bd: '#059669', tx: '#065f46' }
  ].forEach((b) => {
    drawBeam(ctx, 584, 227, 638, b.y + 48, outK, { color: b.bd, width: 2.2 });
    if (outK > 0.08) {
      ctx.save();
      ctx.globalAlpha = outK;
      drawCard(ctx, 638, b.y, 298, 96, {
        badge: b.badge, title: b.title, lines: b.lines, bg: b.bg, bd: b.bd, tx: b.tx
      });
      ctx.restore();
    }
  });
}

function renderFunnel(ctx, t) {
  const mergeK = ease(segT(t, 0.22, 0.62));
  const outK = ease(segT(t, 0.66, 0.94));
  drawHeader(ctx, 'Funnel (UNION ALL)', 'NO es un Join: junta paquetes en una lista ordenada', '#f0fdfa', '#0f766e', '#115e59');

  [
    { name: 'doc-pdf-negocio', mode: 'ONTOLOGIA_LLM', bd: '#7c3aed' },
    { name: 'doc-excel-fuentes', mode: 'DETERMINISTA_EXCEL', bd: '#059669' },
    { name: 'doc-dsx-legacy', mode: 'AST_DSX', bd: '#ea580c' },
    { name: 'repo-01-infra', mode: 'AST_CODIGO', bd: '#2563eb' }
  ].forEach((r, i) => {
    const sy = 62 + i * 96;
    drawCard(ctx, 24, sy, 250, 74, {
      badge: r.mode, title: r.name, lines: ['1 GraphKnowledgeUnit'], bg: '#ffffff', bd: r.bd, tx: '#18181b'
    });
    drawBeam(ctx, 274, sy + 37, 396, 232, mergeK, { color: r.bd, width: 2.2 });
  });

  drawCard(ctx, 396, 152, 180, 160, {
    badge: 'UNION ALL', title: 'Embudo', lines: ['0 cruces entre', 'archivos.', 'Solo agrupa en', 'knowledge_units[]'],
    bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59'
  });
  drawBeam(ctx, 576, 232, 646, 232, outK, { color: '#059669', width: 2.8 });
  if (outK > 0.1) {
    ctx.save();
    ctx.globalAlpha = outK;
    drawCard(ctx, 646, 108, 290, 248, {
      badge: 'List[GraphKnowledgeUnit]', title: 'knowledge_units[]',
      lines: ['[0] doc-pdf-negocio', '[1] doc-excel-fuentes', '[2] doc-dsx-legacy', '[3] repo-01-infra', '', 'Pasa a Deduplicador'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderDedup(ctx, t) {
  const hiK = ease(segT(t, 0.16, 0.44));
  const dropK = ease(segT(t, 0.46, 0.72));
  const outK = ease(segT(t, 0.70, 0.94));
  drawHeader(ctx, 'Deduplicador Intra-Archivo', 'Elimina duplicados dentro del mismo archivo (ventanas solapadas)', '#fffbeb', '#d97706', '#92400e');

  // Lista real antes (con duplicados que se resaltan y desvanecen!)
  roundRect(ctx, 24, 68, 360, 326, 10);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = '#d97706';
  ctx.lineWidth = 1.4;
  ctx.stroke();
  drawBadge(ctx, 'ENTRADA: doc-pdf-negocio (con solape)', 38, 82, { bg: '#fffbeb', border: '#d97706', color: '#92400e', font: '700 8.6px ui-monospace, Menlo, monospace', padX: 6, h: 17 });

  const items = [
    { lbl: 'entity · T_CRED_SALDOS', dupe: false },
    { lbl: 'entity · T_CRED_SALDOS  [DUPE]', dupe: true },
    { lbl: 'entity · Cartera castigada', dupe: false },
    { lbl: 'claim  · RN-01 (p.2)', dupe: false },
    { lbl: 'claim  · RN-01 (p.2)    [DUPE]', dupe: true }
  ];
  items.forEach((it, idx) => {
    const ry = 118 + idx * 50;
    const selfAlpha = it.dupe ? 1 - dropK * 0.85 : 1;
    ctx.save();
    ctx.globalAlpha = selfAlpha;
    roundRect(ctx, 40, ry, 328, 38, 7);
    ctx.fillStyle = it.dupe && hiK > 0.2 ? '#fef2f2' : '#f8fafc';
    ctx.fill();
    ctx.strokeStyle = it.dupe && hiK > 0.2 ? '#dc2626' : '#cbd5e1';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    ctx.font = '700 9.4px ui-monospace, Menlo, monospace';
    ctx.fillStyle = it.dupe && hiK > 0.2 ? '#991b1b' : '#18181b';
    ctx.textBaseline = 'middle';
    ctx.fillText(it.lbl, 52, ry + 19);
    ctx.restore();
  });

  drawBeam(ctx, 384, 231, 474, 231, hiK, { color: '#d97706', width: 2.6, label: 'DISTINCT' });
  drawCard(ctx, 474, 152, 134, 158, {
    badge: 'REGLA', title: 'Intra-file', lines: ['(name, type)', '(subj, stmt)', '', 'NO borra', 'otros archivos'],
    bg: '#fffbeb', bd: '#d97706', tx: '#92400e'
  });
  drawBeam(ctx, 608, 231, 660, 231, outK, { color: '#059669', width: 2.6 });

  if (outK > 0.08) {
    ctx.save();
    ctx.globalAlpha = outK;
    drawCard(ctx, 660, 88, 276, 286, {
      badge: 'List[GraphKnowledgeUnit]', title: 'SALIDA LIMPIA (datos puros)',
      lines: [
        'entities[] (2 únicos):',
        '  • T_CRED_SALDOS',
        '  • Cartera castigada',
        '',
        'claims[] (1 único):',
        '  • RN-01 (p.2)',
        '',
        '0 comandos SQL en el link'
      ],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderBarrier(ctx, t) {
  const checkK = ease(segT(t, 0.20, 0.58));
  const outK = ease(segT(t, 0.64, 0.94));
  drawHeader(ctx, 'Barrera de Cierre (Join Ack)', 'Espera todas las banderas de flow_runs para este tipo', '#eff6ff', '#2563eb', '#1e3a8a');

  [
    { k: 'tabular_ok = true', sub: 'Paso 2 (EXCEL)', ok: true },
    { k: 'parent_ok  = true', sub: 'Paso 3 (Padres)', ok: true },
    { k: 'dual_ok    = true', sub: 'Paso 4 (Dual)', ok: true },
    { k: 'graph_ok   = true', sub: 'Paso 5B (Grafo)', ok: true }
  ].forEach((f, i) => {
    const sy = 64 + i * 94;
    drawCard(ctx, 24, sy, 250, 72, {
      badge: f.sub, title: f.k, lines: ['02_Fuentes_Juan.xlsx (v2)'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    drawBeam(ctx, 274, sy + 36, 386, 228, checkK, { color: '#059669', width: 2.2 });
  });

  drawCard(ctx, 386, 152, 200, 152, {
    badge: 'JOIN ACK', title: '4 / 4 listos', lines: ['Guarda WHERE', 'version = 2', '(anti-carreras v1/v2)'],
    bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a'
  });
  drawBeam(ctx, 586, 228, 656, 228, outK, { color: '#059669', width: 2.8, label: 'INDEXED' });
  if (outK > 0.1) {
    ctx.save();
    ctx.globalAlpha = outK;
    drawCard(ctx, 656, 136, 280, 184, {
      badge: 'CIERRE OK', title: 'catalog_files UPDATE',
      lines: ['file_id: doc-excel-fuentes', 'version: 2', 'new_status: "INDEXED"', 'staging_deleted: true'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderPurge(ctx, cfg, t) {
  const fanK = ease(segT(t, 0.20, 0.56));
  const outK = ease(segT(t, 0.62, 0.94));
  drawHeader(ctx, cfg.title, 'Limpieza total coordinada por file_id', '#fef2f2', '#dc2626', '#991b1b');

  if (cfg.mode === 'staging') {
    drawCard(ctx, 24, 152, 260, 152, {
      badge: 'EVENTO', title: 'staging_uri', lines: ['staging://uc042/v2/', '02_Fuentes_Juan.xlsx'],
      bg: '#ffffff', bd: '#d97706', tx: '#92400e'
    });
    drawBeam(ctx, 284, 228, 376, 228, fanK, { color: '#dc2626', width: 2.6, label: 'DELETE' });
    drawCard(ctx, 376, 152, 200, 152, {
      badge: 'LIMPIEZA', title: 'Purgar Staging', lines: ['Borra copia temporal', 'sin tocar fuente real'],
      bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b'
    });
    drawBeam(ctx, 576, 228, 656, 228, outK, { color: '#059669', width: 2.4 });
    if (outK > 0.1) {
      ctx.save();
      ctx.globalAlpha = outK;
      drawCard(ctx, 656, 152, 280, 152, {
        badge: 'RECIBO', title: 'Staging Limpio', lines: ['staging_deleted: true', 'new_status: "INDEXED"'],
        bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
      });
      ctx.restore();
    }
    return;
  }

  drawCard(ctx, 24, 148, 232, 160, {
    badge: cfg.mode === 'worker' ? 'DELETED' : 'CONFIRMACIÓN',
    title: 'antiguo_anexo.pdf',
    lines: ['caso_uso: "UC-042"', 'DELETE WHERE file_id'],
    bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b'
  });

  ['BD Tabular SQL', 'Parent & Code Store', 'Índice Dual (chunks)', 'Grafo + staging'].forEach((st, i) => {
    const sy = 62 + i * 96;
    drawBeam(ctx, 256, 228, 344, sy + 36, fanK, { color: '#dc2626', width: 2 });
    if (fanK > 0.1) {
      ctx.save();
      ctx.globalAlpha = fanK;
      drawCard(ctx, 344, sy, 230, 72, {
        badge: cfg.mode === 'worker' ? 'PURGAR' : 'LIMPIO',
        title: st, lines: ['0 filas residuales'],
        bg: cfg.mode === 'worker' ? '#fff7ed' : '#ecfdf5',
        bd: cfg.mode === 'worker' ? '#ea580c' : '#059669',
        tx: cfg.mode === 'worker' ? '#9a3412' : '#065f46'
      });
      ctx.restore();
    }
    drawBeam(ctx, 574, sy + 36, 656, 228, outK, { color: '#059669', width: 1.8 });
  });

  if (outK > 0.1) {
    ctx.save();
    ctx.globalAlpha = outK;
    drawCard(ctx, 656, 136, 280, 184, {
      badge: cfg.mode === 'worker' ? 'FAN-OUT OK' : 'PURGED',
      title: cfg.mode === 'worker' ? 'stores_cleaned[]' : 'catalog_files UPDATE',
      lines: ['sql_tables_to_clean[]', 'graph_facts_staging OK', 'new_status: "PURGED"', '0 huérfanos en el sistema'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

export function drawStageAnimationFrame(canvas, nodeId, progress) {
  const cfg = STAGE_ANIM_CONFIGS[nodeId];
  if (!canvas || !cfg) return;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = canvas.clientWidth || WORLD_W;
  const cssH = Math.round((cssW * WORLD_H) / WORLD_W);
  if (canvas.width !== Math.round(cssW * dpr) || canvas.height !== Math.round(cssH * dpr)) {
    canvas.width = Math.round(cssW * dpr);
    canvas.height = Math.round(cssH * dpr);
    canvas.style.height = `${cssH}px`;
  }
  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale((cssW * dpr) / WORLD_W, (cssH * dpr) / WORLD_H);

  ctx.fillStyle = '#fcfcfa';
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);
  ctx.fillStyle = 'rgba(24, 24, 27, 0.06)';
  for (let gx = 20; gx < WORLD_W; gx += 24) {
    for (let gy = 20; gy < WORLD_H; gy += 24) ctx.fillRect(gx, gy, 1.2, 1.2);
  }

  const t = clamp01(progress);
  if (cfg.kind === 'connector') renderConnector(ctx, cfg, t);
  else if (cfg.kind === 'gatekeeper') renderGatekeeper(ctx, t);
  else if (cfg.kind === 'staging') renderStaging(ctx, t);
  else if (cfg.kind === 'softdelete') renderSoftDelete(ctx, t);
  else if (cfg.kind === 'tabular') renderTabular(ctx, t);
  else if (cfg.kind === 'parentsplit') renderParentSplit(ctx, cfg, t);
  else if (cfg.kind === 'chunker') renderChunker(ctx, t);
  else if (cfg.kind === 'extractor') renderExtractor(ctx, cfg, t);
  else if (cfg.kind === 'funnel') renderFunnel(ctx, t);
  else if (cfg.kind === 'dedup') renderDedup(ctx, t);
  else if (cfg.kind === 'barrier') renderBarrier(ctx, t);
  else if (cfg.kind === 'purge') renderPurge(ctx, cfg, t);
  else if (cfg.kind === 'c_planner') renderCPlanner(ctx, t);
  else if (cfg.kind === 'c_meta') renderCMeta(ctx, t);
  else if (cfg.kind === 'c_tabular') renderCTabular(ctx, t);
  else if (cfg.kind === 'c_dual') renderCDual(ctx, t);
  else if (cfg.kind === 'c_graph') renderCGraph(ctx, t);
  else if (cfg.kind === 'c_mirror') renderCMirror(ctx, t);
  else if (cfg.kind === 'c_verifier') renderCVerifier(ctx, t);

  ctx.restore();
}

// =========================================================================
// RENDERIZADORES DEDICADOS DE CONSUMO DE DATOS (FR49 · OPCIÓN A)
// =========================================================================
function renderCPlanner(ctx, t) {
  const lkK = ease(segT(t, 0.14, 0.42));
  const outK = ease(segT(t, 0.50, 0.90));
  drawHeader(ctx, 'Planificador & Router', 'Lookup síncrono → 4 sub-consultas dirigidas', '#eff6ff', '#2563eb', '#1e3a8a');

  drawCard(ctx, 24, 152, 232, 156, {
    badge: 'PREGUNTA', title: 'Usuario · UC-042',
    lines: ['"¿Cómo están RN-01', 'y COD_SUC en DEV,', 'y qué ajustes hay?"'],
    bg: '#ffffff', bd: '#2563eb', tx: '#1e3a8a'
  });
  drawBeam(ctx, 256, 230, 314, 230, lkK, { color: '#0f766e', width: 2.4, label: 'LOOKUP' });
  if (lkK > 0.08) {
    ctx.save(); ctx.globalAlpha = lkK;
    drawCard(ctx, 314, 138, 224, 184, {
      badge: 'SÍNCRONO', title: 'catalog_files',
      lines: ['WHERE caso_uso=UC-042', '  AND status="INDEXED"', '', 'Whitelist: 6 file_ids[]', '(omite PENDING/DELETED)'],
      bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59'
    });
    ctx.restore();
  }
  [
    { lbl: 'Sub-query SQL', sub: 'uc042_fuentes (ajustes)', bd: '#059669', bg: '#ecfdf5', tx: '#065f46' },
    { lbl: 'Sub-query Dual', sub: 'BM25(IDF) + HNSW + RRF', bd: '#2563eb', bg: '#eff6ff', tx: '#1e3a8a' },
    { lbl: 'Sub-query Grafo', sub: 'nodes + edges + CONF', bd: '#7c3aed', bg: '#f5f3ff', tx: '#4c1d95' }
  ].forEach((q, i) => {
    const ty = 86 + i * 114;
    drawBeam(ctx, 538, 230, 622, ty + 42, outK, { color: q.bd, width: 2.2 });
    if (outK > 0.08) {
      ctx.save(); ctx.globalAlpha = outK;
      drawCard(ctx, 622, ty, 314, 84, { badge: 'PARALELO', title: q.lbl, lines: [q.sub], bg: q.bg, bd: q.bd, tx: q.tx });
      ctx.restore();
    }
  });
}

function renderCMeta(ctx, t) {
  const fK = ease(segT(t, 0.16, 0.50));
  const oK = ease(segT(t, 0.56, 0.90));
  drawHeader(ctx, 'BD Catálogo Metadatos', 'Whitelist runtime: solo archivos status = INDEXED', '#f0fdfa', '#0f766e', '#115e59');

  const rows = [
    { id: 'doc-pdf-negocio', st: 'INDEXED', ok: true },
    { id: 'doc-excel-fuentes', st: 'INDEXED', ok: true },
    { id: 'repo-03-transform', st: 'INDEXED', ok: true },
    { id: 'borrador_nuevo.pdf', st: 'PENDING', ok: false },
    { id: 'antiguo_anexo.pdf', st: 'DELETED', ok: false }
  ];
  rows.forEach((r, i) => {
    const ry = 60 + i * 74;
    const al = r.ok ? 1 : lerp(1, 0.22, fK);
    drawCard(ctx, 24, ry, 316, 58, {
      badge: r.st, title: r.id, lines: [],
      bg: r.ok ? '#ecfdf5' : '#fef2f2', bd: r.ok ? '#059669' : '#dc2626', tx: r.ok ? '#065f46' : '#991b1b', alpha: al
    });
    if (r.ok) drawBeam(ctx, 340, ry + 29, 444, 232, fK, { color: '#059669', width: 2 });
  });
  drawCard(ctx, 444, 158, 174, 148, {
    badge: 'FILTRO', title: 'status = INDEXED', lines: ['Evita datos en', 'curso o borrados'],
    bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59'
  });
  drawBeam(ctx, 618, 232, 668, 232, oK, { color: '#059669', width: 2.6, label: 'ALLOW' });
  if (oK > 0.08) {
    ctx.save(); ctx.globalAlpha = oK;
    drawCard(ctx, 668, 126, 268, 212, {
      badge: 'WHITELIST', title: 'file_ids[] permitidos',
      lines: ['• doc-pdf-negocio', '• doc-excel-fuentes', '• repo-03-transform', '', 'Bloqueados: PENDING/DEL'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderCTabular(ctx, t) {
  const sK = ease(segT(t, 0.16, 0.50));
  const oK = ease(segT(t, 0.58, 0.90));
  drawHeader(ctx, 'BD Tabular (SQL Runtime)', 'Consulta exacta sobre uc042_fuentes (0 embeddings)', '#ecfdf5', '#059669', '#065f46');

  drawCard(ctx, 24, 148, 266, 168, {
    badge: 'QUERY SQL', title: 'SELECT exacto',
    lines: ['FROM uc042_fuentes', 'WHERE uso = "ajuste"', '  AND file_id IN (...)', '', '100% determinista'],
    bg: '#ffffff', bd: '#059669', tx: '#065f46'
  });
  drawBeam(ctx, 290, 232, 352, 232, sK, { color: '#059669', width: 2.4 });
  if (sK > 0.08) {
    ctx.save(); ctx.globalAlpha = sK;
    drawCard(ctx, 352, 92, 274, 280, {
      badge: 'SCAN TABLA', title: 'uc042_fuentes',
      lines: ['r1: T_CRED_SALDOS  [ok]', 'r2: T_OFICINAS     [ok]', 'r3: ajustes_finmes [MATCH]', '    Ojo: correo día 2', 'r4: tasas_ref      [ok]'],
      bg: '#f0fdf4', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
  drawBeam(ctx, 626, 232, 680, 232, oK, { color: '#059669', width: 2.6, label: '1 FILA' });
  if (oK > 0.08) {
    ctx.save(); ctx.globalAlpha = oK;
    drawCard(ctx, 680, 140, 256, 184, {
      badge: 'SALIDA SQL', title: 'Evidencia exacta',
      lines: ['tabla: uc042_fuentes', 'fuente: ajustes_finmes.csv', 'nota: "correo día 2"', '', '→ Verificador'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderCDual(ctx, t) {
  const splitK = ease(segT(t, 0.12, 0.42));
  const rrfK = ease(segT(t, 0.46, 0.72));
  const outK = ease(segT(t, 0.72, 0.94));
  drawHeader(ctx, 'Índice Dual Runtime', 'BM25(IDF) + HNSW → Fusión RRF → chunk_id + parent_id', '#eff6ff', '#2563eb', '#1e3a8a');

  drawCard(ctx, 20, 152, 196, 156, {
    badge: 'CONSULTA', title: 'Pregunta UC-042',
    lines: ['"exclusión cartera', 'castigada RN-01"', '', 'Filtro: file_ids[]'],
    bg: '#ffffff', bd: '#2563eb', tx: '#1e3a8a'
  });

  // Rama 1: BM25
  drawBeam(ctx, 216, 230, 266, 134, splitK, { color: '#059669', width: 2.2 });
  if (splitK > 0.08) {
    ctx.save(); ctx.globalAlpha = splitK;
    drawCard(ctx, 266, 72, 236, 124, {
      badge: 'LÉXICO', title: 'BM25 + IDF runtime',
      lines: ['tokens: ["rn01","castigada"]', '#1 chk_pdf_02 (9.4)', '#2 chk_repo03 (6.1)'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }

  // Rama 2: HNSW
  drawBeam(ctx, 216, 230, 266, 326, splitK, { color: '#2563eb', width: 2.2 });
  if (splitK > 0.08) {
    ctx.save(); ctx.globalAlpha = splitK;
    drawCard(ctx, 266, 264, 236, 124, {
      badge: 'VECTORIAL', title: 'HNSW (cosine)',
      lines: ['vec: [0.14, -0.82, …]', '#1 chk_repo03 (0.91)', '#2 chk_pdf_02 (0.89)'],
      bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a'
    });
    ctx.restore();
  }

  // Fusión RRF
  drawBeam(ctx, 502, 134, 548, 230, rrfK, { color: '#059669', width: 2.2 });
  drawBeam(ctx, 502, 326, 548, 230, rrfK, { color: '#2563eb', width: 2.2 });
  if (rrfK > 0.08) {
    ctx.save(); ctx.globalAlpha = rrfK;
    drawCard(ctx, 548, 152, 148, 156, {
      badge: 'FUSIÓN', title: 'RRF', lines: ['score =', '1/(60+rank_bm25)', '+ 1/(60+rank_vec)'],
      bg: '#f5f3ff', bd: '#7c3aed', tx: '#4c1d95'
    });
    ctx.restore();
  }

  drawBeam(ctx, 696, 230, 728, 230, outK, { color: '#7c3aed', width: 2.4 });
  if (outK > 0.08) {
    ctx.save(); ctx.globalAlpha = outK;
    drawCard(ctx, 728, 124, 208, 212, {
      badge: 'TOP-K + PADRE', title: 'Hacia c-db-mirror',
      lines: ['#1 chk_pdf_02', ' → par_pdf_sec2', '', '#2 chk_repo03', ' → par_repo03_01'],
      bg: '#f0fdf4', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderCGraph(ctx, t) {
  const trK = ease(segT(t, 0.16, 0.54));
  const outK = ease(segT(t, 0.60, 0.92));
  drawHeader(ctx, 'Grafo de Relaciones (Runtime)', 'Recorre graph_edges y graph_contradictions', '#f5f3ff', '#7c3aed', '#4c1d95');

  drawCard(ctx, 24, 152, 224, 156, {
    badge: 'NODOS', title: 'Entidades semilla', lines: ['• RN-01', '• COD_SUC', '• ajustes_finmes.csv'],
    bg: '#ffffff', bd: '#7c3aed', tx: '#4c1d95'
  });
  drawBeam(ctx, 248, 230, 326, 134, trK, { color: '#7c3aed', width: 2.2 });
  drawBeam(ctx, 248, 230, 326, 326, trK, { color: '#dc2626', width: 2.2 });
  if (trK > 0.08) {
    ctx.save(); ctx.globalAlpha = trK;
    drawCard(ctx, 326, 74, 276, 120, {
      badge: 'graph_edges', title: 'Linaje técnico',
      lines: ['ing_saldos —CONSUME→ raw', 'register.yml —DESPLIEGA→ ing'],
      bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a'
    });
    drawCard(ctx, 326, 266, 276, 120, {
      badge: 'graph_contradictions', title: 'Alertas abiertas',
      lines: ['CONF-01: COD_SUC (OPEN)', 'CONF-02: ajustes (OPEN)'],
      bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b'
    });
    ctx.restore();
  }
  drawBeam(ctx, 602, 230, 666, 230, outK, { color: '#7c3aed', width: 2.4 });
  if (outK > 0.08) {
    ctx.save(); ctx.globalAlpha = outK;
    drawCard(ctx, 666, 128, 270, 204, {
      badge: 'SALIDA GRAFO', title: 'Contexto relacional',
      lines: ['Aristas verificadas', '+ 2 contradicciones OPEN', '', 'Pasa al Verificador'],
      bg: '#f5f3ff', bd: '#7c3aed', tx: '#4c1d95'
    });
    ctx.restore();
  }
}

function renderCMirror(ctx, t) {
  const opK = ease(segT(t, 0.16, 0.54));
  const outK = ease(segT(t, 0.60, 0.92));
  drawHeader(ctx, 'Almacén de Padres y Señal title', 'Principales (F3) + Vecinos 1-hop (F4) + Índice title (100%)', '#f0fdfa', '#0f766e', '#115e59');

  drawCard(ctx, 24, 78, 248, 126, {
    badge: 'DESDE DUAL (RRF)', title: 'primary_parent_ids[]', lines: ['par_pdf_sec2, par_repo01', '+ expanded_terms[]'],
    bg: '#eff6ff', bd: '#2563eb', tx: '#1e3a8a'
  });
  drawCard(ctx, 24, 258, 248, 126, {
    badge: 'DESDE GRAFO (F4)', title: 'neighbor_nodes + edges', lines: ['COD_SUC, repo-03-transform', 'linked_files[]'],
    bg: '#f5f3ff', bd: '#7c3aed', tx: '#4c1d95'
  });

  drawBeam(ctx, 272, 141, 354, 141, opK, { color: '#0f766e', width: 2.4, label: 'SIGNAL' });
  drawBeam(ctx, 272, 321, 354, 321, opK, { color: '#7c3aed', width: 2.4, label: '1-HOP' });
  if (opK > 0.08) {
    ctx.save(); ctx.globalAlpha = opK;
    drawCard(ctx, 354, 78, 260, 126, {
      badge: 'parent_store · A + C', title: 'Principales + señal title',
      lines: ['ALTA/MEDIA/CONTEXTO', '(sin descartar ni recortar)'],
      bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59'
    });
    drawCard(ctx, 354, 258, 260, 126, {
      badge: 'parent_store · B2', title: 'Padres Vecinos 1-hop',
      lines: ['Expande vía aristas F4', 'content_text 100% íntegro'],
      bg: '#f5f3ff', bd: '#7c3aed', tx: '#4c1d95'
    });
    ctx.restore();
  }

  drawBeam(ctx, 614, 141, 676, 230, outK, { color: '#059669', width: 2.2 });
  drawBeam(ctx, 614, 321, 676, 230, outK, { color: '#7c3aed', width: 2.2 });
  if (outK > 0.08) {
    ctx.save(); ctx.globalAlpha = outK;
    drawCard(ctx, 676, 130, 260, 200, {
      badge: 'SALIDA · 100%', title: 'Contexto sin recorte',
      lines: ['• Principales + señal title', '• Vecinos 1-hop + vía arista', '• Índice genérico títulos', 'Hacia Verificador'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

function renderCVerifier(ctx, t) {
  const chkK = ease(segT(t, 0.16, 0.56));
  const outK = ease(segT(t, 0.62, 0.94));
  drawHeader(ctx, 'Verificador & Contradicciones', 'Cruza F3×F4×F5 (100% sin recortes · peso equitativo)', '#ecfdf5', '#059669', '#065f46');

  [
    { t: 'SQL · ajustes_finmes', b: 'correo día 2', bd: '#d97706' },
    { t: 'A · Principales + title', b: 'ALTA_INFLUENCIA (100%)', bd: '#059669' },
    { t: 'B · Edges + Vecinos 1-hop', b: 'aristas + padres conectados', bd: '#7c3aed' },
    { t: 'C/D · Títulos + CONF rel.', b: 'índice title + alertas OPEN', bd: '#dc2626' }
  ].forEach((ev, i) => {
    const sy = 62 + i * 96;
    drawCard(ctx, 24, sy, 250, 74, { badge: 'EVIDENCIA', title: ev.t, lines: [ev.b], bg: '#ffffff', bd: ev.bd, tx: '#18181b' });
    drawBeam(ctx, 274, sy + 37, 378, 232, chkK, { color: ev.bd, width: 2.2 });
  });

  drawCard(ctx, 378, 138, 210, 188, {
    badge: 'VERIFICADOR', title: 'Merge 100% íntegro',
    lines: ['• A+B1+B2+C+D completos', '• 0 caracteres recortados', '• CONF-01 / CONF-02 OPEN', '', 'Cita ambos lados'],
    bg: '#f8fafc', bd: '#334155', tx: '#0f172a'
  });
  drawBeam(ctx, 588, 232, 650, 232, outK, { color: '#059669', width: 2.6, label: 'FULL_CTX' });
  if (outK > 0.08) {
    ctx.save(); ctx.globalAlpha = outK;
    drawCard(ctx, 650, 118, 286, 228, {
      badge: 'SALIDA → RESPUESTA', title: 'Paquete completo',
      lines: ['Citas primarias + vecinas:', '  PRIMARY_RRF + GRAPH_1HOP', '', 'Alertas visibles:', '  CONF-01 (OPEN)', '  CONF-02 (OPEN)'],
      bg: '#ecfdf5', bd: '#059669', tx: '#065f46'
    });
    ctx.restore();
  }
}

export function getStageCaptionAt(nodeId, progress) {
  const cfg = STAGE_ANIM_CONFIGS[nodeId];
  if (!cfg) return '';
  const t = clamp01(progress);
  if (t < 0.25) return cfg.captions[0];
  if (t < 0.52) return cfg.captions[1];
  if (t < 0.80) return cfg.captions[2];
  return cfg.captions[3];
}

export function renderStageAnimationLab(nodeId, { progress = 0, playing = false, speed = 1 } = {}) {
  const cfg = STAGE_ANIM_CONFIGS[nodeId];
  if (!cfg) return '';
  const pct = Math.round(clamp01(progress) * 1000);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  const marks = [
    { t: 0.0, label: '1. Entrada' },
    { t: 0.34, label: '2. Proceso' },
    { t: 0.68, label: '3. Resultado' },
    { t: 0.96, label: '4. Salida' }
  ];

  return `
    <div class="ma-lab">
      <div class="ma-canvas-shell">
        <canvas id="stage-anim-canvas" class="ma-canvas" data-stage-id="${esc(nodeId)}"></canvas>
      </div>
      <div class="ma-slicer-panel">
        <div class="ma-slicer-top">
          <div class="ma-controls">
            <button id="sa-btn-toggle" class="btn btn-sm ${playing ? 'btn-primary' : ''}" data-sa-action="toggle">${playing ? '⏸ Pausar' : '▶ Reproducir'}</button>
            <button class="btn btn-sm" data-sa-action="reset" title="Volver al inicio">↺</button>
            <div class="seg" style="margin-left:4px;">
              ${[0.5, 1, 1.5]
                .map((sp) => `<button class="${speed === sp ? 'active' : ''}" data-sa-speed="${sp}">${sp}×</button>`)
                .join('')}
            </div>
          </div>
          <span id="sa-pct-label" class="ma-pct-label">${Math.round(clamp01(progress) * 100)}%</span>
        </div>
        <input id="sa-slicer" class="ma-slicer-range" type="range" min="0" max="1000" step="1" value="${pct}" aria-label="Línea de tiempo del stage" />
        <div class="ma-marks-row">
          ${marks.map((m) => `<button class="ma-mark-btn" style="left:${Math.round(m.t * 100)}%;" data-sa-jump="${m.t}">${esc(m.label)}</button>`).join('')}
        </div>
        <div id="sa-live-caption" class="ma-live-caption">${esc(getStageCaptionAt(nodeId, progress))}</div>
      </div>
    </div>`;
}
