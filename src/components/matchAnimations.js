// =========================================================================
// FR40..FR42: MOTOR DE ANIMACIÓN CONTINUA EN CANVAS 2D (60 FPS + SLICER)
// -------------------------------------------------------------------------
// Contrato limpio de 3 listas: entities[] (con is_anchor: true|false),
// relations[] y claims[] — SIN columna redundante anchors[].
//
// Coreografía exacta de Fase A:
//   1) Tabla knowledge_units[] con JSON real {"name","type","is_anchor"}.
//      Oscurece relations[] y claims[], enfoca entities[].
//   2) EXPLODE con REFERENCIA: entities[] NO desaparece de la tabla origen.
//      Salen copias del 100% de los boxes JSON de entities[].
//   3) Partición suave: cada box JSON se separa en [name | type].
//   4) Arrastre escalonado de file_id hacia cada entidad (sin encimarse).
//   5) Tabla ordenada por entity.name (Columna 1 = clave GROUP BY) + colores.
//   6) Fade del marco + Fusión paralela de las 3 columnas:
//      - boxes entity.name iguales se juntan (fade suave de textos secundarios)
//      - badges entity.type convergen hacia MODE(type)
//      - file_id hace cross-fade EN SU MISMO CENTRO hacia ícono de archivo
//        produciendo COUNT + ARRAY_AGG.
//   7) Fade final -> tabla graph_nodes (id, type, sources_count, linked_file_ids[]).
// =========================================================================

const WORLD_W = 960;
const WORLD_H = 520;

const clamp01 = (v) => Math.max(0, Math.min(1, v));
const lerp = (a, b, t) => a + (b - a) * t;
const segT = (t, a, b) => clamp01((t - a) / (b - a));
const ease = (t) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
};

function hexToRgb(hex) {
  const h = hex.replace('#', '');
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
}
function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  const k = clamp01(t);
  return `rgb(${Math.round(lerp(a[0], b[0], k))},${Math.round(lerp(a[1], b[1], k))},${Math.round(lerp(a[2], b[2], k))})`;
}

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

function drawBadge(ctx, text, x, y, { bg = '#eff6ff', border = '#93c5fd', color = '#1e40af', font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace', padX = 7, h = 18 } = {}) {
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

function drawWrappedLines(ctx, text, x, y, maxW, lineH, maxLines = 3) {
  const words = String(text).split(' ');
  const lines = [];
  let cur = '';
  for (const w of words) {
    const test = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(test).width > maxW && cur) {
      lines.push(cur);
      cur = w;
      if (lines.length === maxLines - 1) break;
    } else {
      cur = test;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  lines.forEach((ln, i) => ctx.fillText(ln, x, y + i * lineH));
  return lines.length;
}

function drawCurvedBeam(ctx, x1, y1, x2, y2, progress, { color = '#059669', width = 2.2, dashed = false, label = '' } = {}) {
  const p = clamp01(progress);
  if (p <= 0.005) return;
  const cx1 = lerp(x1, x2, 0.45);
  const cy1 = y1;
  const cx2 = lerp(x1, x2, 0.55);
  const cy2 = y2;

  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  const steps = 32;
  const maxI = Math.max(1, Math.floor(steps * p));
  for (let i = 0; i <= maxI; i++) {
    const s = i / steps;
    const u = 1 - s;
    const px = u * u * u * x1 + 3 * u * u * s * cx1 + 3 * u * s * s * cx2 + s * s * s * x2;
    const py = u * u * u * y1 + 3 * u * u * s * cy1 + 3 * u * s * s * cy2 + s * s * s * y2;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.stroke();
  ctx.setLineDash([]);

  const s = p;
  const u = 1 - s;
  const tx = u * u * u * x1 + 3 * u * u * s * cx1 + 3 * u * s * s * cx2 + s * s * s * x2;
  const ty = u * u * u * y1 + 3 * u * u * s * cy1 + 3 * u * s * s * cy2 + s * s * s * y2;
  ctx.beginPath();
  ctx.arc(tx, ty, 3.6, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  if (label && p > 0.6) {
    const mx = 0.125 * x1 + 0.375 * cx1 + 0.375 * cx2 + 0.125 * x2;
    const my = 0.125 * y1 + 0.375 * cy1 + 0.375 * cy2 + 0.125 * y2;
    ctx.globalAlpha = clamp01((p - 0.6) / 0.3);
    ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
    const tw = ctx.measureText(label).width + 12;
    roundRect(ctx, mx - tw / 2, my - 9, tw, 18, 9);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = color;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, mx, my + 0.5);
  }
  ctx.restore();
}

function drawFileGlyph(ctx, x, y, color, shortLbl, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, x - 11, y - 11, 22, 22, 4);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fillRect(x - 6, y - 5, 12, 2);
  ctx.fillRect(x - 6, y - 1, 9, 2);
  ctx.fillRect(x - 6, y + 3, 11, 2);
  if (shortLbl) {
    ctx.font = '700 8px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = color;
    ctx.fillText(shortLbl, x, y + 13);
  }
  ctx.restore();
}

// ---------------- METADATOS ----------------
export const MATCH_ANIM_PHASES = {
  phaseA: {
    id: 'phaseA',
    shortLabel: 'Fase A · Unificar entities[] (GROUP BY + AGG)',
    durationMs: 14500,
    marks: [
      { t: 0.0, label: '1. Tabla + Foco' },
      { t: 0.22, label: '2. Explode + Partición' },
      { t: 0.44, label: '3. Arrastre file_id' },
      { t: 0.58, label: '4. Tabla por entity' },
      { t: 0.80, label: '5. Fusión paralela' },
      { t: 0.96, label: '6. Tabla final' }
    ],
    captionAt(t) {
      if (t < 0.14) return 'Entrada: contrato limpio de 3 listas (sin columna anchors[] redundante). entities[] contiene el 100% de los nodos: códigos técnicos (is_anchor: true) y conceptos en lenguaje natural (is_anchor: false).';
      if (t < 0.30) return 'Explode con referencia intacta: entities[] NO desaparece de la tabla superior. Salen copias del 100% de sus objetos JSON (7/7) y cada box se particiona suavemente en [name | type].';
      if (t < 0.45) return 'Arrastre escalonado de file_id: cada file_id viaja desde su fila hasta cada box de entidad que le pertenece (el protagonista sigue siendo la entidad).';
      if (t < 0.62) return 'Tabla ordenada por entity.name (Columna 1 = clave GROUP BY): tanto códigos (T_CRED_SALDOS) como conceptos libres (Cartera castigada) comparten color entre archivos iguales.';
      if (t < 0.84) return 'Fusión paralela de las 3 columnas: (1) boxes de entity.name iguales se combinan en 1 nodo; (2) badges type convergen en MODE(type); (3) file_ids se convierten en íconos agrupados (COUNT + ARRAY_AGG).';
      return 'Tabla final graph_nodes: paridad 1:1 con f4e-g (id, type, sources_count, linked_file_ids[]).';
    },
    pseudoSql: `-- Sin columna anchors[] redundante: entities[] es la ÚNICA fuente de nodos
WITH flat_entities AS (
  SELECT
    ku.file_id,
    TRIM(e.name) AS entity_name,
    e.type       AS entity_type,
    e.is_anchor  AS is_anchor
  FROM knowledge_units ku, UNNEST(ku.entities) AS t(e)
)
SELECT
  entity_name                  AS id,
  MODE(entity_type)            AS type,
  COUNT(DISTINCT file_id)      AS sources_count,
  ARRAY_AGG(DISTINCT file_id)  AS linked_file_ids
FROM flat_entities
GROUP BY entity_name
ORDER BY entity_name;`
  },

  phaseB: {
    id: 'phaseB',
    shortLabel: 'Fase B · GitOps (env/ + Options → unresolved_vars)',
    durationMs: 16500,
    marks: [
      { t: 0.0, label: '1. Tabla + env/' },
      { t: 0.20, label: '2. Explode vivo' },
      { t: 0.40, label: '3. Cubetas + env/' },
      { t: 0.60, label: '4. JOIN + GLOB' },
      { t: 0.79, label: '5. unresolved_vars' },
      { t: 0.96, label: '6. Tablas finales' }
    ],
    explanationParagraphs: [
      'En un proyecto real con múltiples repositorios bajo un esquema GitOps, el código que construye, consume y despliega un caso de uso suele estar repartido en repositorios independientes que rara vez se mencionan entre sí por nombre exacto. Un repositorio de infraestructura puede crear un bucket o una tabla usando variables por ambiente (por ejemplo, ${cuenta}-${env}-${name_bucket_raw} definidas en una carpeta env/), mientras que otro repositorio de ingesta o transformación lo referencia mediante sus propias variables o un prefijo distinto, y un flujo de CI/CD decide qué desplegar usando un patrón comodín como pipelines/uc042/*.yaml. Como la Fase A únicamente unifica nodos cuando los textos son idénticos, todas estas dependencias indirectas quedan desconectadas si no se resuelve explícitamente cada referencia antes de cerrar el grafo.',
      'La Fase B resuelve ese problema de forma 100% determinista y sin inferencias ocultas. Primero aísla exclusivamente el código en la tabla intermedia graph_facts_staging filtrando por extractor_mode = "AST_CODIGO", para no mezclar documentos de negocio ni actas en este análisis. De cada archivo conserva su identificador (file_id), su ruta real (source_path) y sus relaciones (relations[]), y las separa en tres conjuntos explícitos según su papel técnico: en PRODUCERS entran las relaciones con rel.type = "EXPORTA" (recursos que un archivo crea y pone a disposición de otros), en CONSUMERS entran las relaciones con rel.type = "REF_INFRA" (archivos que declaran necesitar un recurso externo mediante variables) y en CICD_RULES entran las relaciones con rel.type = "GLOB_TARGET" (reglas de automatización que seleccionan qué archivos desplegar usando comodines).',
      'Para sustituir las variables compuestas por valores concretos existen únicamente dos fuentes explícitas y auditables: primero los archivos de ambiente del propio repositorio (env/*.tfvars, values-*.yaml, .env) y, en segundo lugar, los mapeos manuales que el equipo declare dentro de Options / Propiedades del componente (extra_env_vars). Cuando una expresión como ${cuenta}-${env}-${name_bucket_raw} tiene todas sus llaves definidas en esas fuentes, se interpola a un identificador físico comparable (por ejemplo, 123456-dev-raw-cartera).',
      'Con los nombres ya resueltos, la Fase B ejecuta dos cruces exactos: primero une CONSUMERS (rel.type = "REF_INFRA") con PRODUCERS (rel.type = "EXPORTA") mediante un INNER JOIN sobre ese nombre concreto para emitir aristas CONSUME, y luego evalúa cada patrón GLOB_TARGET de CICD_RULES contra la ruta source_path de cada archivo para emitir aristas DESPLIEGA. Todas estas aristas quedan marcadas como resolution_mode = "DETERMINISTA", porque nacen de definiciones explícitas y reproducibles.',
      'Si una variable (como ${alias_mora_bucket}) no está definida ni en env/ ni en las Options manuales del componente, la Fase B NO intenta adivinarla ni inferirla con un LLM, ya que inventar una dependencia en el linaje técnico es riesgoso. En su lugar, enruta esa referencia a una tabla dedicada llamada unresolved_vars (con file_id, raw_ref, missing_key, source_path y status = "UNDEFINED_VAR") para que el equipo corrija la configuración o declare la variable explícitamente en Options en la siguiente corrida.'
    ],
    captionAt(t) {
      if (t < 0.13) return 'Entrada: filtramos graph_facts_staging por extractor_mode = "AST_CODIGO" y cargamos env/dev.tfvars + Options (extra_env_vars) del componente.';
      if (t < 0.30) return 'Explode con referencia intacta: las 4 relaciones salen (la tabla superior permanece visible) distinguiendo PRODUCERS (rel.type=EXPORTA), CONSUMERS (REF_INFRA) y CICD_RULES (GLOB_TARGET).';
      if (t < 0.49) return 'Cubetas + env/ + Options: env/dev.tfvars sustituye ${cuenta}-${env}-${name_bucket_raw} → 123456-dev-raw-cartera. ${alias_mora_bucket} no existe en env/ ni en Options → queda UNDEFINED_VAR.';
      if (t < 0.68) return 'JOIN + GLOB (100% DETERMINISTA): repo-02 empata con PRODUCERS (rel.type=EXPORTA) emitiendo CONSUME, y con CICD_RULES emitiendo DESPLIEGA. repo-03 queda sin definición.';
      if (t < 0.87) return 'Cero inferencia: ${alias_mora_bucket} NO pasa a un LLM; se envía explícitamente a la tabla unresolved_vars (status = "UNDEFINED_VAR") para que el usuario la defina en env/ o en Options.';
      return 'Resultado final: graph_edges (100% aristas deterministas y auditables) + tabla unresolved_vars (variables pendientes de definición).';
    },
    pseudoSql: `-- 100% DETERMINISTA · CERO INFERENCIA LLM DE VARIABLES INDEFINIDAS
WITH env_catalog AS (
  SELECT key, value FROM env_files       -- env/*.tfvars, values-*.yaml
  UNION ALL
  SELECT key, value FROM component_opts  -- Options -> extra_env_vars (manual)
),
producers AS (  -- PRODUCERS corresponde explícitamente a rel.type = 'EXPORTA'
  SELECT file_id, r.from AS producer_node, INTERPOLATE(r.to, env_catalog) AS resource_key
  FROM graph_facts_staging, UNNEST(relations) AS t(r)
  WHERE extractor_mode = 'AST_CODIGO' AND r.type = 'EXPORTA'
),
consumers AS (  -- CONSUMERS corresponde a rel.type = 'REF_INFRA'
  SELECT file_id, r.from AS consumer_node, r.to AS raw_ref,
         INTERPOLATE(r.to, env_catalog) AS ref_key
  FROM graph_facts_staging, UNNEST(relations) AS t(r)
  WHERE extractor_mode = 'AST_CODIGO' AND r.type = 'REF_INFRA'
)
-- Salida 1: Aristas deterministas (graph_edges)
SELECT c.consumer_node AS from_node, 'CONSUME' AS rel_type, p.resource_key AS to_node
FROM consumers c INNER JOIN producers p ON c.ref_key = p.resource_key
WHERE c.ref_key IS NOT NULL
UNION ALL
SELECT w.from, 'DESPLIEGA', ku.file_id
FROM cicd_rules w INNER JOIN graph_facts_staging ku ON GLOB(ku.source_path, w.to);

-- Salida 2: Cuarentena de variables no definidas (unresolved_vars)
SELECT file_id, raw_ref, missing_keys, source_path, 'UNDEFINED_VAR' AS status
FROM consumers WHERE ref_key IS NULL;`
  },

  phaseC: {
    id: 'phaseC',
    shortLabel: 'Fase C · Claims (≠ AST vs == AST) → Contradicciones',
    durationMs: 16000,
    marks: [
      { t: 0.0, label: '1. Tabla + Foco' },
      { t: 0.18, label: '2. Explode vivo' },
      { t: 0.36, label: '3. GROUP BY subj' },
      { t: 0.56, label: '4. ≠AST vs ==AST' },
      { t: 0.74, label: '5. Veredicto' },
      { t: 0.96, label: '6. Contradicciones' }
    ],
    captionAt(t) {
      if (t < 0.12) return 'Entrada: tabla graph_facts_staging enfocando claims[] (con file_id y extractor_mode heredados desde mte-1). entities[] y relations[] se oscurecen.';
      if (t < 0.29) return 'Explode con referencia intacta: la tabla superior permanece visible mientras salen copias físicas de las 5 afirmaciones.';
      if (t < 0.48) return 'GROUP BY subject: las mismas 5 fichas vuelan y se agrupan en 3 columnas (RN-01, COD_SUC, ajustes_finmes.csv).';
      if (t < 0.67) return 'Separación explícita de bandos: arriba se ubican las fuentes de Negocio/Legacy (extractor_mode ≠ AST_CODIGO) y abajo el Código DEV (== AST_CODIGO).';
      if (t < 0.86) return 'Veredicto visual: RN-01 conecta ambos bandos con arco verde (COINCIDE); COD_SUC y ajustes_finmes.csv quedan emparejados con "0 menciones en AST_CODIGO" (CONF-01, CONF-02).';
      return 'Resultado final: las fichas consistentes se atenúan suavemente y las conflictivas aterrizan en las filas de graph_contradictions.';
    },
    pseudoSql: `SELECT a.subject,
       a.file_id || ' (' || a.location || '): ' || a.statement AS source_a,
       COALESCE(b.file_id || ': ' || b.statement, 'Código DEV: 0 menciones') AS source_b,
       'OPEN' AS status
FROM flattened_claims a
LEFT JOIN flattened_claims b
  ON a.subject = b.subject AND a.file_id <> b.file_id AND b.extractor_mode = 'AST_CODIGO'
WHERE a.extractor_mode <> 'AST_CODIGO'
  AND (b.file_id IS NULL OR conflict_predicate(a.statement, b.statement));`
  }
};

// =========================================================================
// ESCENA A — 100% DE entities[] (TÉCNICAS + CONCEPTO EN LENGUAJE NATURAL)
// =========================================================================
const ROWS_A = [
  {
    file: 'doc-pdf-negocio',
    short: 'PDF',
    entities: [
      { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
      { name: 'Cartera castigada', type: 'GLOSARIO', is_anchor: false }
    ],
    rels: 'CONSUME',
    claims: 'RN-01'
  },
  {
    file: 'doc-transcript',
    short: 'TXT',
    entities: [
      { name: 'Cartera castigada', type: 'GLOSARIO', is_anchor: false },
      { name: 'COD_SUC', type: 'REGLA', is_anchor: true }
    ],
    rels: 'FILTRA',
    claims: 'COD_SUC'
  },
  {
    file: 'doc-dsx-legacy',
    short: 'DSX',
    entities: [
      { name: 'T_CRED_SALDOS', type: 'FUENTE', is_anchor: true },
      { name: 'EXT_CARTERA', type: 'PROCESO', is_anchor: true }
    ],
    rels: 'CONSUME',
    claims: 'COD_SUC'
  },
  {
    file: 'repo-01-infra',
    short: 'TF',
    entities: [
      { name: 'dev_raw_cartera', type: 'FUENTE', is_anchor: true }
    ],
    rels: 'EXPORTA',
    claims: 'DEP'
  }
];

const PALETTE_A = {
  'Cartera castigada': { fill: '#ede9fe', stroke: '#7c3aed', text: '#4c1d95' },
  COD_SUC: { fill: '#ffedd5', stroke: '#ea580c', text: '#7c2d12' },
  dev_raw_cartera: { fill: '#d1fae5', stroke: '#059669', text: '#064e3b' },
  EXT_CARTERA: { fill: '#e2e8f0', stroke: '#475569', text: '#0f172a' },
  T_CRED_SALDOS: { fill: '#dbeafe', stroke: '#2563eb', text: '#1e3a8a' }
};

const ALL_ENTITIES_A = [];
ROWS_A.forEach((r, rIdx) => {
  r.entities.forEach((e, eIdx) => {
    ALL_ENTITIES_A.push({
      rowIdx: rIdx,
      entIdx: eIdx,
      unsortedIdx: ALL_ENTITIES_A.length,
      file: r.file,
      short: r.short,
      name: e.name,
      type: e.type,
      is_anchor: e.is_anchor
    });
  });
});

const SORTED_NAMES_A = ['Cartera castigada', 'COD_SUC', 'dev_raw_cartera', 'EXT_CARTERA', 'T_CRED_SALDOS'];
const GROUPS_A = SORTED_NAMES_A.map((name) => {
  const members = ALL_ENTITIES_A.filter((m) => m.name === name);
  return {
    id: name,
    type: members[0].type,
    is_anchor: members.some((m) => m.is_anchor),
    files: members.map((m) => m.file),
    shorts: members.map((m) => m.short),
    members
  };
});

let sortIdx = 0;
const ITEMS_A = [];
GROUPS_A.forEach((g, gIdx) => {
  g.members.forEach((m, mIdx) => {
    ITEMS_A.push({
      ...m,
      sortedIdx: sortIdx++,
      groupIdx: gIdx,
      slotInGroup: mIdx,
      groupSize: g.members.length
    });
  });
});

function renderSceneA(ctx, t) {
  const focusK = ease(segT(t, 0.05, 0.14));
  const explodeEntK = ease(segT(t, 0.15, 0.25));
  const splitK = ease(segT(t, 0.25, 0.34));
  const dragFileK = ease(segT(t, 0.33, 0.44));
  const srcTableFade = 1 - ease(segT(t, 0.44, 0.52));
  const sortTableK = ease(segT(t, 0.46, 0.58));
  const colorK = ease(segT(t, 0.48, 0.60));
  const midTableFade = ease(segT(t, 0.52, 0.58)) * (1 - ease(segT(t, 0.65, 0.72)));
  const mergeK = ease(segT(t, 0.67, 0.84));
  const itemsFadeOut = 1 - ease(segT(t, 0.85, 0.91));
  const finalK = ease(segT(t, 0.86, 0.96));

  // 1) TABLA ORIGEN (entities[] SIEMPRE visible como referencia mientras salen las copias!)
  const tblX = 24, tblY = 20, tblW = 912, headH = 26, rowH = 44;
  const cols = [
    { x: 0, w: 148, label: 'file_id', mode: 'file' },
    { x: 148, w: 544, label: 'entities[]  (JSON real: {"name","type","is_anchor"})', mode: 'entity' },
    { x: 692, w: 110, label: 'relations[]', mode: 'dim' },
    { x: 802, w: 110, label: 'claims[]', mode: 'dim' }
  ];

  if (srcTableFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = srcTableFade;
    roundRect(ctx, tblX, tblY, tblW, headH + ROWS_A.length * rowH, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    roundRect(ctx, tblX, tblY, tblW, headH, 10);
    ctx.fillStyle = '#f4f4f0';
    ctx.fill();

    cols.forEach((c) => {
      ctx.save();
      ctx.globalAlpha = srcTableFade * (c.mode === 'dim' ? lerp(1, 0.14, focusK) : 1);
      if (c.mode === 'entity' && focusK > 0.05) {
        ctx.fillStyle = `rgba(29,78,216,${0.055 * focusK})`;
        ctx.fillRect(tblX + c.x, tblY, c.w, headH + ROWS_A.length * rowH);
      }
      ctx.font = '700 10.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = c.mode === 'entity' && focusK > 0.2 ? '#1d4ed8' : '#3f3f46';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(c.label, tblX + c.x + 10, tblY + headH / 2);
      ctx.restore();
      if (c.x > 0) {
        ctx.beginPath();
        ctx.moveTo(tblX + c.x, tblY);
        ctx.lineTo(tblX + c.x, tblY + headH + ROWS_A.length * rowH);
        ctx.strokeStyle = '#e4e4e7';
        ctx.stroke();
      }
    });

    ROWS_A.forEach((r, idx) => {
      const ry = tblY + headH + idx * rowH;
      ctx.beginPath();
      ctx.moveTo(tblX, ry);
      ctx.lineTo(tblX + tblW, ry);
      ctx.strokeStyle = '#ecece8';
      ctx.stroke();

      // file_id
      ctx.save();
      if (dragFileK > 0.05) {
        roundRect(ctx, tblX + 6, ry + 11, cols[0].w - 12, 22, 6);
        ctx.fillStyle = '#fffbeb';
        ctx.fill();
        ctx.strokeStyle = '#d97706';
        ctx.stroke();
      }
      ctx.font = '700 10.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = dragFileK > 0.05 ? '#92400e' : '#18181b';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.file, tblX + 10, ry + rowH / 2);
      ctx.restore();

      // entities[] PERMANECE VISIBLE como referencia (1 línea por objeto JSON, 0 desborde!)
      ctx.font = '9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textBaseline = 'middle';
      r.entities.forEach((e, eIdx) => {
        const ey = r.entities.length === 1 ? ry + rowH / 2 : ry + 14 + eIdx * 16;
        ctx.fillStyle = e.is_anchor ? '#1e3a8a' : '#6d28d9';
        ctx.fillText(`{"name":"${e.name}","type":"${e.type}","is_anchor":${e.is_anchor}}`, tblX + cols[1].x + 10, ey);
      });

      // relations[] y claims[] oscurecidas
      ctx.save();
      ctx.globalAlpha = srcTableFade * lerp(1, 0.14, focusK);
      ctx.font = '10.2px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#52525b';
      ctx.fillText(r.rels, tblX + cols[2].x + 10, ry + rowH / 2);
      ctx.fillText(r.claims, tblX + cols[3].x + 10, ry + rowH / 2);
      ctx.restore();
      if (focusK > 0.05) {
        ctx.fillStyle = `rgba(24,24,27,${0.12 * focusK})`;
        ctx.fillRect(tblX + cols[2].x, ry, cols[2].w + cols[3].w, rowH);
      }
    });

    if (focusK > 0.05) {
      ctx.strokeStyle = `rgba(29,78,216,${0.78 * focusK * srcTableFade})`;
      ctx.lineWidth = 2;
      roundRect(ctx, tblX + cols[1].x + 1, tblY + 1, cols[1].w - 2, headH + ROWS_A.length * rowH - 2, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Banner de estado en zona fija (siempre fuera del área de vuelo!)
  if (explodeEntK > 0.02 && finalK < 0.72) {
    ctx.save();
    ctx.globalAlpha = clamp01(explodeEntK * 2) * (1 - clamp01((finalK - 0.1) * 2));
    const yBanner = lerp(230, 14, sortTableK);
    const label =
      mergeK > 0.05
        ? 'Fusión paralela: entity.name → 1 nodo  ·  type → MODE(type)  ·  file_id → íconos (COUNT + ARRAY_AGG)'
        : sortTableK > 0.2
          ? 'Tabla recreada ordenada por entity.name (Col 1 = GROUP BY) · mismo color = misma entidad'
          : dragFileK > 0.05
            ? 'Arrastrando cada file_id desde su fila hacia sus entidades (copia visible arriba)'
            : splitK > 0.05
              ? 'Particionando cada objeto JSON en [name | type] (100% de entities[]: 7/7)'
              : 'EXPLODE de entities[] (copias abajo; la tabla superior permanece visible como referencia)';
    drawBadge(ctx, label, 24, yBanner, {
      bg: mergeK > 0.05 ? '#fffbeb' : '#eff6ff',
      border: mergeK > 0.05 ? '#d97706' : '#3b82f6',
      color: mergeK > 0.05 ? '#92400e' : '#1d4ed8',
      font: '700 11px -apple-system, BlinkMacSystemFont, sans-serif',
      padX: 11,
      h: 23
    });
    ctx.restore();
  }

  // 3) MARCO TABLA INTERMEDIA ORDENADA POR ENTITY (Col 1 = entity.name)
  const midX = 24, midY = 50, midW = 912, midHead = 28, midRowH = 56;
  if (midTableFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = midTableFade;
    roundRect(ctx, midX, midY, midW, midHead + ITEMS_A.length * midRowH, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 1.3;
    ctx.stroke();
    roundRect(ctx, midX, midY, midW, midHead, 10);
    ctx.fillStyle = '#eff6ff';
    ctx.fill();
    [
      [14, '1. entity.name (GROUP BY)'],
      [298, '2. entity.type'],
      [476, '3. file_id (arrastrado)'],
      [754, '4. origen']
    ].forEach(([cx, txt]) => {
      ctx.font = '700 10.8px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#1e3a8a';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, midX + cx, midY + midHead / 2);
    });
    for (let i = 0; i < ITEMS_A.length; i++) {
      const ry = midY + midHead + i * midRowH;
      ctx.beginPath();
      ctx.moveTo(midX, ry);
      ctx.lineTo(midX + midW, ry);
      ctx.strokeStyle = '#ecece8';
      ctx.stroke();
    }
    ctx.restore();
  }

  // 4) FILAS DE FUSIÓN PARALELA (entity.name | MODE(type) | íconos file_id | COUNT+ARRAY_AGG)
  const groupRowY = (gIdx) => 70 + gIdx * 82;
  if (mergeK > 0.05 && itemsFadeOut > 0.01) {
    ctx.save();
    ctx.globalAlpha = clamp01(mergeK * 1.4) * itemsFadeOut;
    ctx.font = '700 10.2px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#52525b';
    ctx.textBaseline = 'middle';
    ctx.fillText('1. entity.name (fusión)', 34, 52);
    ctx.fillText('2. MODE(type)', 288, 52);
    ctx.fillText('3. file_id → íconos', 442, 52);
    ctx.fillText('4. COUNT + ARRAY_AGG', 628, 52);

    GROUPS_A.forEach((g, gIdx) => {
      const gy = groupRowY(gIdx);
      const pal = PALETTE_A[g.id];
      roundRect(ctx, 24, gy - 8, 912, 66, 10);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = pal.stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();

      if (mergeK > 0.55) {
        const ak = clamp01((mergeK - 0.55) / 0.35);
        ctx.save();
        ctx.globalAlpha = ak * itemsFadeOut;
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#18181b';
        ctx.fillText(`COUNT = ${g.files.length}`, 628, gy + 14);
        ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#52525b';
        ctx.fillText(`[${g.shorts.join(', ')}]`, 628, gy + 34);
        if (g.files.length > 1) {
          ctx.beginPath();
          ctx.arc(140, gy + 24, 14 + ak * 22, 0, Math.PI * 2);
          ctx.strokeStyle = pal.stroke;
          ctx.globalAlpha = (1 - ak) * 0.55;
          ctx.lineWidth = 2;
          ctx.stroke();
        }
        ctx.restore();
      }
    });
    ctx.restore();
  }

  // 2..4) LOS 7 OBJETOS VIVOS (100% de entities[])
  if (explodeEntK > 0.01 && itemsFadeOut > 0.01) {
    ITEMS_A.forEach((it) => {
      const pal = PALETTE_A[it.name];
      const originX = tblX + cols[1].x + 16;
      const originY = tblY + headH + it.rowIdx * rowH + (it.entIdx === 0 ? 6 : 22);

      const exCol = it.unsortedIdx < 4 ? 0 : 1;
      const exRow = it.unsortedIdx < 4 ? it.unsortedIdx : it.unsortedIdx - 4;
      const exX = 24 + exCol * 462;
      const exY = 266 + exRow * 58;

      const stX = midX + 12;
      const stY = midY + midHead + it.sortedIdx * midRowH + 12;

      const mgEntityX = 36;
      const mgEntityY = groupRowY(it.groupIdx) + 9;

      const x1 = lerp(originX, exX, explodeEntK);
      const y1 = lerp(originY, exY, explodeEntK);
      const x2 = lerp(x1, stX, sortTableK);
      const y2 = lerp(y1, stY, sortTableK);
      const entX = lerp(x2, mgEntityX, mergeK);
      const entY = lerp(y2, mgEntityY, mergeK);

      const fillCol = lerpColor('#eff6ff', pal.fill, colorK);
      const strokeCol = lerpColor(it.is_anchor ? '#2563eb' : '#7c3aed', pal.stroke, colorK);
      const textCol = lerpColor('#1e3a8a', pal.text, colorK);

      // Si es secundario en el grupo, su box y texto hacen fade suave conforme se fusiona en el primario
      const boxSelfAlpha = it.slotInGroup === 0 ? 1 : 1 - clamp01((mergeK - 0.50) / 0.40);

      ctx.save();
      ctx.globalAlpha = itemsFadeOut * boxSelfAlpha;

      // A) entity.name con transición continua desde JSON crudo (CERO salto brusco!)
      const nameW = lerp(lerp(282, 186, splitK), 220, Math.max(sortTableK, mergeK));
      roundRect(ctx, entX, entY, nameW, 32, 7);
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Texto JSON se desvanece suavemente en splitK
      if (splitK < 0.85) {
        ctx.save();
        ctx.globalAlpha = itemsFadeOut * boxSelfAlpha * clamp01(1 - splitK * 1.4);
        ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = textCol;
        ctx.textBaseline = 'middle';
        ctx.fillText(`{"name":"${it.name}","type":"${it.type}"}`, entX + 8, entY + 16);
        ctx.restore();
      }
      // Texto entity.name limpio aparece suavemente en splitK
      if (splitK > 0.15) {
        ctx.save();
        ctx.globalAlpha = itemsFadeOut * boxSelfAlpha * clamp01((splitK - 0.15) * 1.5);
        ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = textCol;
        ctx.textBaseline = 'middle';
        ctx.fillText(it.name, entX + 10, entY + 16);
        ctx.restore();
      }
      ctx.restore();

      // B) Badge entity.type (converge paralelamente hacia MODE(type) — nada desaparece por magia!)
      if (splitK > 0.12) {
        const typeIn = clamp01((splitK - 0.12) * 1.8);
        const typeBaseX = lerp(entX + nameW + 6, midX + 296, sortTableK);
        const typeX = lerp(typeBaseX, 286, mergeK);
        const typeY = lerp(entY + 6, groupRowY(it.groupIdx) + 15, mergeK);
        const typeAlpha = it.slotInGroup === 0 ? 1 : 1 - clamp01((mergeK - 0.18) / 0.30);
        ctx.save();
        ctx.globalAlpha = itemsFadeOut * typeIn * typeAlpha;
        drawBadge(ctx, it.type, typeX, typeY, {
          bg: mergeK > 0.6 && it.slotInGroup === 0 ? '#eff6ff' : '#ffffff',
          border: mergeK > 0.6 && it.slotInGroup === 0 ? '#2563eb' : strokeCol,
          color: mergeK > 0.6 && it.slotInGroup === 0 ? '#1e40af' : textCol,
          padX: 7,
          h: 20
        });
        ctx.restore();
      }

      // Etiqueta de naturaleza en tabla intermedia (Ancla vs Concepto LLM)
      if (sortTableK > 0.35 && mergeK < 0.35) {
        ctx.save();
        ctx.globalAlpha = clamp01((sortTableK - 0.35) * 2) * (1 - mergeK * 3) * itemsFadeOut;
        drawBadge(ctx, it.is_anchor ? 'is_anchor: true' : 'concepto (LLM)', midX + 752, stY + 6, {
          bg: it.is_anchor ? '#f0fdfa' : '#f5f3ff',
          border: it.is_anchor ? '#0f766e' : '#7c3aed',
          color: it.is_anchor ? '#0f766e' : '#5b21b6',
          padX: 7,
          h: 20
        });
        ctx.restore();
      }

      // C) Arrastre escalonado de file_id -> CROSS-FADE EN EL MISMO CENTRO hacia ícono de archivo!
      if (dragFileK > 0.01) {
        const stagDrag = clamp01((dragFileK - it.entIdx * 0.28) / 0.72);
        const srcFileX = tblX + 8;
        const srcFileY = tblY + headH + it.rowIdx * rowH + 11;
        const exFileX = exX + 298;
        const exFileY = exY + 5;
        const stFileX = midX + 474;
        const stFileY = stY + 4;
        const iconCenterX = 468 + it.slotInGroup * 54;
        const iconCenterY = groupRowY(it.groupIdx) + 23;

        const fx1 = lerp(srcFileX, exFileX, stagDrag);
        const fy1 = lerp(srcFileY, exFileY, stagDrag);
        const fx2 = lerp(fx1, stFileX, sortTableK);
        const fy2 = lerp(fy1, stFileY, sortTableK);

        const curCX = lerp(fx2 + 64, iconCenterX, mergeK);
        const curCY = lerp(fy2 + 11, iconCenterY, mergeK);

        const crossK = clamp01((mergeK - 0.25) / 0.45);
        const pillAlpha = itemsFadeOut * (1 - crossK);
        const iconAlpha = itemsFadeOut * crossK;

        if (pillAlpha > 0.03) {
          ctx.save();
          ctx.globalAlpha = pillAlpha;
          const pw = lerp(128, 34, crossK);
          roundRect(ctx, curCX - pw / 2, curCY - 11, pw, 22, 6);
          ctx.fillStyle = '#fffbeb';
          ctx.fill();
          ctx.strokeStyle = lerpColor('#d97706', pal.stroke, colorK);
          ctx.lineWidth = 1.2;
          ctx.stroke();
          if (crossK < 0.5) {
            ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillStyle = '#78350f';
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(it.file, curCX, curCY + 0.5);
          }
          ctx.restore();
        }
        drawFileGlyph(ctx, curCX, curCY, pal.stroke, it.short, iconAlpha);
      }
    });
  }

  // 5) TABLA FINAL graph_nodes (0 desborde, 100% dentro de [24..936])
  if (finalK > 0.01) {
    ctx.save();
    ctx.globalAlpha = finalK;
    const fx = 24, fy = lerp(84, 52, finalK), fw = 912, fHead = 34, fRow = 68;
    drawBadge(ctx, '✅ RESULTADO FINAL · Tabla graph_nodes (paridad 1:1 con f4e-g · 7 menciones → 5 nodos)', fx, fy - 28, {
      bg: '#ecfdf5', border: '#059669', color: '#065f46', font: '700 11.2px -apple-system, sans-serif', padX: 12, h: 22
    });

    roundRect(ctx, fx, fy, fw, fHead + GROUPS_A.length * fRow, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    roundRect(ctx, fx, fy, fw, fHead, 11);
    ctx.fillStyle = '#f0fdf4';
    ctx.fill();

    [
      [14, 'id (entity.name)'],
      [230, 'type (MODE)'],
      [360, 'COUNT'],
      [460, 'linked_file_ids[] (ARRAY_AGG)']
    ].forEach(([cx, txt]) => {
      ctx.font = '700 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#065f46';
      ctx.textBaseline = 'middle';
      ctx.fillText(txt, fx + cx, fy + fHead / 2);
    });

    GROUPS_A.forEach((g, idx) => {
      const ry = fy + fHead + idx * fRow;
      const pal = PALETTE_A[g.id];
      ctx.beginPath();
      ctx.moveTo(fx, ry);
      ctx.lineTo(fx + fw, ry);
      ctx.strokeStyle = '#e4e4e7';
      ctx.stroke();

      ctx.fillStyle = pal.stroke;
      ctx.fillRect(fx + 1, ry + 1, 5, fRow - 2);

      drawBadge(ctx, g.id, fx + 14, ry + 23, { bg: pal.fill, border: pal.stroke, color: pal.text, padX: 8, h: 22 });
      drawBadge(ctx, g.type, fx + 230, ry + 23, { bg: '#eff6ff', border: '#93c5fd', color: '#1e40af', padX: 8, h: 22 });

      ctx.font = '700 12.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#18181b';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${g.files.length} ${g.files.length === 1 ? 'doc' : 'docs'}`, fx + 360, ry + fRow / 2);

      ctx.font = '600 10.5px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#3f3f46';
      ctx.textBaseline = 'top';
      drawWrappedLines(ctx, JSON.stringify(g.files), fx + 460, ry + 22, 434, 15, 2);
    });
    ctx.restore();
  }
}

// =========================================================================
// ESCENA B (FR46): DATAFLOW FÍSICO CONTINUO · 100% DETERMINISTA (CERO INFERENCIA)
//   - PRODUCERS corresponde explícitamente a rel.type = 'EXPORTA'
//   - Variables solo desde env/ o Options (extra_env_vars) del componente
//   - Variables indefinidas (${alias_mora_bucket}) NO se infieren: se envían
//     a la tabla dedicada unresolved_vars (status = 'UNDEFINED_VAR')
// =========================================================================
const ROWS_B = [
  { id: 'doc-pdf-negocio', mode: 'ONTOLOGIA_LLM', path: '/UC-042/01_Negocio.pdf', relType: 'CONSUME', relTo: 'T_CRED_SALDOS', dim: true },
  { id: 'repo-01-infra', mode: 'AST_CODIGO', path: 'envs/dev/uc042_cartera.tf', relType: 'EXPORTA', relTo: '${cuenta}-${env}-${name_bucket_raw}', resolved: '123456-dev-raw-cartera', fromNode: 'module.uc042_data_zone', bucket: 0, slot: 0, canResolve: true, finalRow: 0, finalType: 'EXPORTA', finalMode: 'DETERMINISTA' },
  { id: 'repo-02-ingest', mode: 'AST_CODIGO', path: 'pipelines/uc042/ing_saldos.yaml', relType: 'REF_INFRA', relTo: '${cuenta}-${env}-${name_bucket_raw}', resolved: '123456-dev-raw-cartera', fromNode: 'ing_saldos.yaml', bucket: 1, slot: 0, canResolve: true, finalRow: 1, finalType: 'CONSUME', finalMode: 'DETERMINISTA' },
  { id: 'repo-03-transform', mode: 'AST_CODIGO', path: 'configs/uc042/trf_mora.yaml', relType: 'REF_INFRA', relTo: '${alias_mora_bucket}', resolved: 'UNDEFINED_VAR → unresolved_vars', fromNode: 'trf_mora_ponderada.yaml', bucket: 1, slot: 1, canResolve: false, finalRow: 3, finalType: 'UNDEFINED_VAR', finalMode: 'unresolved_vars' },
  { id: 'repo-04-cicd', mode: 'AST_CODIGO', path: '.github/workflows/register.yml', relType: 'GLOB_TARGET', relTo: 'pipelines/uc042/*.yaml', resolved: 'pipelines/uc042/*.yaml', fromNode: 'register-ingestion.yml', bucket: 2, slot: 0, canResolve: true, finalRow: 2, finalType: 'DESPLIEGA', finalMode: 'DETERMINISTA' }
];

const REL_PALETTE_B = {
  EXPORTA: { fill: '#f0fdfa', stroke: '#0f766e', text: '#115e59' },
  REF_INFRA: { fill: '#eff6ff', stroke: '#2563eb', text: '#1e3a8a' },
  GLOB_TARGET: { fill: '#f5f3ff', stroke: '#7c3aed', text: '#4c1d95' },
  ENV_VARS: { fill: '#fffbeb', stroke: '#d97706', text: '#92400e' }
};

function renderSceneB(ctx, t) {
  const filterK = ease(segT(t, 0.02, 0.11));
  const explodeK = ease(segT(t, 0.11, 0.21));
  const srcFade = 1 - ease(segT(t, 0.24, 0.31));
  const bucketK = ease(segT(t, 0.26, 0.38));
  const bucketFrame = ease(segT(t, 0.26, 0.34)) * (1 - ease(segT(t, 0.45, 0.51)));
  const chipFlyK = ease(segT(t, 0.33, 0.41));
  const morphK = ease(segT(t, 0.38, 0.45));
  const joinLayoutK = ease(segT(t, 0.46, 0.56));
  const beamK = ease(segT(t, 0.54, 0.62));
  const joinDecoFade = ease(segT(t, 0.49, 0.55)) * (1 - ease(segT(t, 0.66, 0.72)));
  const unresLayoutK = ease(segT(t, 0.67, 0.75));
  const unresBeamK = ease(segT(t, 0.74, 0.81));
  const unresFrame = ease(segT(t, 0.68, 0.74)) * (1 - ease(segT(t, 0.86, 0.91)));
  const finalLayoutK = ease(segT(t, 0.85, 0.93));
  const cardsToTableFade = 1 - ease(segT(t, 0.90, 0.95));
  const finalK = ease(segT(t, 0.88, 0.96));

  // Banner dinámico continuo
  if (finalK < 0.85) {
    ctx.save();
    ctx.globalAlpha = 1 - clamp01((finalK - 0.35) / 0.5);
    const bTxt =
      unresLayoutK > 0.1
        ? '5. Cero inferencia: variable indefinida se enruta a tabla unresolved_vars (sin LLM)'
        : joinLayoutK > 0.1
          ? '4. JOIN (CONSUMERS ↔ PRODUCERS · rel.type=EXPORTA) + GLOB CI/CD (DETERMINISTA)'
          : bucketK > 0.1
            ? '3. 3 Cubetas (PRODUCERS = EXPORTA) + interpolación desde env/ y Options'
            : explodeK > 0.1
              ? '2. EXPLODE vivo: copias de relations[] salen (tabla origen visible como referencia)'
              : '1. Filtro graph_facts_staging: extractor_mode="AST_CODIGO" + env/ + Options';
    drawBadge(ctx, bTxt, 24, 14, {
      bg: unresLayoutK > 0.1 ? '#fef2f2' : joinLayoutK > 0.1 ? '#ecfdf5' : '#eff6ff',
      border: unresLayoutK > 0.1 ? '#dc2626' : joinLayoutK > 0.1 ? '#059669' : '#3b82f6',
      color: unresLayoutK > 0.1 ? '#991b1b' : joinLayoutK > 0.1 ? '#065f46' : '#1d4ed8',
      font: '700 10.4px -apple-system, BlinkMacSystemFont, sans-serif',
      padX: 11,
      h: 22
    });
    ctx.restore();
  }

  // 1) TABLA ORIGEN (visible como referencia durante Explode)
  const tblX = 24, tblY = 44, tblW = 912, headH = 24, rowH = 30;
  const colsB = [
    { x: 0, w: 146, label: 'file_id' },
    { x: 146, w: 122, label: 'extractor_mode' },
    { x: 268, w: 238, label: 'source_path' },
    { x: 506, w: 406, label: 'relations[] (rel.type → to)' }
  ];
  if (srcFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = srcFade;
    roundRect(ctx, tblX, tblY, tblW, headH + ROWS_B.length * rowH, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    roundRect(ctx, tblX, tblY, tblW, headH, 10);
    ctx.fillStyle = '#f4f4f0';
    ctx.fill();
    colsB.forEach((c) => {
      ctx.font = '700 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = c.x === 146 || c.x === 506 ? '#1d4ed8' : '#3f3f46';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(c.label, tblX + c.x + 8, tblY + headH / 2);
      if (c.x > 0) {
        ctx.beginPath();
        ctx.moveTo(tblX + c.x, tblY);
        ctx.lineTo(tblX + c.x, tblY + headH + ROWS_B.length * rowH);
        ctx.strokeStyle = '#e4e4e7';
        ctx.stroke();
      }
    });
    ROWS_B.forEach((r, idx) => {
      const ry = tblY + headH + idx * rowH;
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(tblX, ry);
      ctx.lineTo(tblX + tblW, ry);
      ctx.strokeStyle = '#ecece8';
      ctx.stroke();
      if (r.dim) ctx.globalAlpha = srcFade * lerp(0.55, 0.22, filterK);
      ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#18181b';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.id, tblX + 8, ry + rowH / 2);
      drawBadge(ctx, r.mode, tblX + colsB[1].x + 6, ry + 6, {
        bg: r.dim ? '#f4f4f5' : '#ecfdf5',
        border: r.dim ? '#d4d4d8' : '#059669',
        color: r.dim ? '#71717a' : '#065f46',
        font: '700 8.6px ui-monospace, SFMono-Regular, Menlo, monospace', padX: 5, h: 18
      });
      ctx.font = '9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = r.dim ? '#71717a' : '#0f766e';
      ctx.fillText(r.path, tblX + colsB[2].x + 6, ry + rowH / 2);
      ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = r.dim ? '#71717a' : REL_PALETTE_B[r.relType].text;
      ctx.fillText(`${r.relType} → ${r.relTo}`, tblX + colsB[3].x + 6, ry + rowH / 2);
      ctx.restore();
    });
    // Franja env/ + Options
    roundRect(ctx, 24, 228, 912, 30, 7);
    ctx.fillStyle = '#fffbeb';
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#92400e';
    ctx.textBaseline = 'middle';
    ctx.fillText('Fuentes válidas de variables:  env/dev.tfvars (cuenta, env, name_bucket_raw)   +   Options → extra_env_vars (manual)', 38, 243);
    ctx.restore();
  }

  // 3) MARCO DE 3 CUBETAS (PRODUCERS = rel.type=EXPORTA explícito!)
  const buckets = [
    { x: 24, title: 'PRODUCERS (rel.type = EXPORTA)', sub: 'Crea y expone un recurso', pal: REL_PALETTE_B.EXPORTA },
    { x: 334, title: 'CONSUMERS (rel.type = REF_INFRA)', sub: 'Usa un recurso vía variable', pal: REL_PALETTE_B.REF_INFRA },
    { x: 644, title: 'CICD_RULES (GLOB_TARGET)', sub: 'Patrón comodín de despliegue', pal: REL_PALETTE_B.GLOB_TARGET }
  ];
  if (bucketFrame > 0.01) {
    ctx.save();
    ctx.globalAlpha = bucketFrame;
    roundRect(ctx, 24, 46, 912, 34, 8);
    ctx.fillStyle = '#fffbeb';
    ctx.fill();
    ctx.strokeStyle = '#d97706';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#92400e';
    ctx.textBaseline = 'middle';
    ctx.fillText('env/dev.tfvars + Options(extra_env_vars)  →   cuenta="123456"  |  env="dev"  |  name_bucket_raw="raw-cartera"', 40, 63);

    buckets.forEach((b) => {
      roundRect(ctx, b.x, 96, 292, 344, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = b.pal.stroke;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      roundRect(ctx, b.x, 96, 292, 46, 12);
      ctx.fillStyle = b.pal.fill;
      ctx.fill();
      ctx.font = '700 10.2px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = b.pal.text;
      ctx.textBaseline = 'top';
      ctx.fillText(b.title, b.x + 12, 106);
      ctx.font = '9.4px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillStyle = b.pal.stroke;
      ctx.fillText(b.sub, b.x + 12, 125);
    });
    ctx.restore();
  }

  // Chips volando desde env/ hacia repo-01 y repo-02
  if (chipFlyK > 0.01 && chipFlyK < 0.99 && bucketFrame > 0.1) {
    [
      { x0: 210, y0: 63, x1: 168, y1: 216, txt: '123456 · dev · raw-cartera' },
      { x0: 470, y0: 63, x1: 478, y1: 216, txt: '123456 · dev · raw-cartera' }
    ].forEach((ch) => {
      const cx = lerp(ch.x0, ch.x1, chipFlyK);
      const cy = lerp(ch.y0, ch.y1, chipFlyK);
      ctx.save();
      ctx.globalAlpha = bucketFrame * (1 - clamp01((chipFlyK - 0.8) / 0.2));
      drawBadge(ctx, ch.txt, cx - 80, cy - 9, {
        bg: '#fef3c7', border: '#d97706', color: '#92400e',
        font: '700 8.8px ui-monospace, SFMono-Regular, Menlo, monospace', padX: 6, h: 18
      });
      ctx.restore();
    });
  }

  // 4) DECORACIÓN JOIN + GLOB
  if (joinDecoFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = joinDecoFade;
    roundRect(ctx, 560, 206, 376, 98, 10);
    ctx.fillStyle = '#ecfdf5';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#065f46';
    ctx.textBaseline = 'top';
    ctx.fillText('TARGET source_path · repo-02-ingest', 574, 218);
    ctx.font = '700 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#18181b';
    ctx.fillText('pipelines/uc042/ing_saldos.yaml', 574, 246);
    drawBadge(ctx, 'GLOB MATCH → DESPLIEGA', 574, 272, {
      bg: '#d1fae5', border: '#059669', color: '#065f46',
      font: '700 8.8px ui-monospace, SFMono-Regular, Menlo, monospace', padX: 6, h: 18
    });
    drawCurvedBeam(ctx, 356, 118, 560, 118, beamK, { color: '#059669', width: 2.8, label: 'CONSUME' });
    drawCurvedBeam(ctx, 356, 255, 560, 255, beamK, { color: '#7c3aed', width: 2.8, label: 'DESPLIEGA' });
    ctx.restore();
  }

  // 5) ESTACIÓN DE CUARENTENA unresolved_vars (CERO INFERENCIA LLM!)
  if (unresFrame > 0.01) {
    ctx.save();
    ctx.globalAlpha = unresFrame;
    const checks = [
      { y: 120, t: '¿En env/dev.tfvars?', b: 'NO encontrado', bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b' },
      { y: 242, t: '¿En Options (extra_env_vars)?', b: 'NO declarado por usuario', bg: '#fffbeb', bd: '#d97706', tx: '#92400e' }
    ];
    checks.forEach((bx) => {
      roundRect(ctx, 24, bx.y, 260, 88, 10);
      ctx.fillStyle = bx.bg;
      ctx.fill();
      ctx.strokeStyle = bx.bd;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = bx.tx;
      ctx.textBaseline = 'top';
      ctx.fillText(bx.t, 38, bx.y + 18);
      ctx.font = '9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#18181b';
      ctx.fillText(bx.b, 38, bx.y + 48);
      drawCurvedBeam(ctx, 284, bx.y + 44, 344, 232, unresBeamK, { color: bx.bd, width: 2, dashed: true });
    });

    roundRect(ctx, 344, 166, 178, 132, 12);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.font = '700 10.4px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#991b1b';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('Política Segura', 433, 206);
    ctx.font = '9.6px -apple-system, BlinkMacSystemFont, sans-serif';
    ctx.fillStyle = '#52525b';
    ctx.fillText('NO inferir con LLM', 433, 234);
    ctx.fillText('→ enviar a auditoría', 433, 254);
    ctx.textAlign = 'left';

    drawCurvedBeam(ctx, 522, 232, 578, 232, unresBeamK, { color: '#dc2626', width: 2.6, label: 'QUARANTINE' });
    ctx.restore();
  }

  // LAS 4 FICHAS FÍSICAS VIVAS
  const astRows = ROWS_B.filter((r) => !r.dim);
  if (explodeK > 0.01 && cardsToTableFade > 0.01) {
    astRows.forEach((r, idx) => {
      const origX = tblX + colsB[3].x + 6;
      const origY = tblY + headH + (idx + 1) * rowH + 3;

      const exCol = idx < 2 ? 0 : 1;
      const exRow = idx % 2;
      const exX = 24 + exCol * 464;
      const exY = 278 + exRow * 98;
      const exW = 448, exH = 82;

      const bk = buckets[r.bucket];
      const bkX = bk.x + 12;
      const bkY = 160 + r.slot * 124;
      const bkW = 268, bkH = 104;

      let jX = 24, jY = 70, jW = 332, jH = 98;
      if (r.id === 'repo-02-ingest') { jX = 560; jY = 70; jW = 376; jH = 98; }
      else if (r.id === 'repo-04-cicd') { jX = 24; jY = 206; jW = 332; jH = 98; }
      else if (r.id === 'repo-03-transform') { jX = 24; jY = 344; jW = 912; jH = 84; }

      let uX = 24 + idx * 230, uY = 50, uW = 218, uH = 44;
      if (r.id === 'repo-03-transform') { uX = 578; uY = 166; uW = 358; uH = 132; }

      const fX = 24, fY = r.canResolve ? 168 + r.finalRow * 54 : 388, fW = 912, fH = 48;

      let x = lerp(origX, exX, explodeK);
      let y = lerp(origY, exY, explodeK);
      let w = lerp(396, exW, explodeK);
      let h = lerp(24, exH, explodeK);

      x = lerp(x, bkX, bucketK); y = lerp(y, bkY, bucketK); w = lerp(w, bkW, bucketK); h = lerp(h, bkH, bucketK);
      x = lerp(x, jX, joinLayoutK); y = lerp(y, jY, joinLayoutK); w = lerp(w, jW, joinLayoutK); h = lerp(h, jH, joinLayoutK);
      x = lerp(x, uX, unresLayoutK); y = lerp(y, uY, unresLayoutK); w = lerp(w, uW, unresLayoutK); h = lerp(h, uH, unresLayoutK);
      x = lerp(x, fX, finalLayoutK); y = lerp(y, fY, finalLayoutK); w = lerp(w, fW, finalLayoutK); h = lerp(h, fH, finalLayoutK);

      const isUndefined = !r.canResolve && morphK > 0.4;
      const pal = REL_PALETTE_B[r.relType];
      const strokeCol = isUndefined ? '#dc2626' : pal.stroke;
      const fillCol = isUndefined ? '#fef2f2' : pal.fill;
      const cardAlpha = (unresLayoutK > 0.2 && finalLayoutK < 0.2 && r.id !== 'repo-03-transform')
        ? lerp(1, 0.42, unresLayoutK)
        : 1;

      ctx.save();
      ctx.globalAlpha = cardsToTableFade * cardAlpha;
      roundRect(ctx, x, y, w, h, 9);
      ctx.fillStyle = fillCol;
      ctx.fill();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = isUndefined ? 1.8 : 1.5;
      ctx.stroke();

      if (unresLayoutK > 0.6 && finalLayoutK < 0.3 && r.id !== 'repo-03-transform') {
        ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#065f46';
        ctx.textBaseline = 'middle';
        ctx.fillText(`OK · ${r.id}`, x + 10, y + h / 2);
      } else {
        const badgeLbl = isUndefined
          ? 'UNDEFINED_VAR'
          : r.relType === 'EXPORTA'
            ? 'PRODUCER (EXPORTA)'
            : r.relType;
        drawBadge(ctx, badgeLbl, x + 10, y + 8, {
          bg: '#ffffff', border: strokeCol, color: isUndefined ? '#991b1b' : pal.text,
          font: '700 8.6px ui-monospace, SFMono-Regular, Menlo, monospace', padX: 6, h: 17
        });
        ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#18181b';
        ctx.textBaseline = 'middle';
        const idOffset = isUndefined ? 104 : r.relType === 'EXPORTA' ? 132 : r.relType === 'GLOB_TARGET' ? 92 : 80;
        if (w > 220) ctx.fillText(r.id, x + idOffset, y + 16.5);

        const displayTo = r.canResolve ? (morphK > 0.5 ? r.resolved : r.relTo) : r.relTo;
        if (h > 56) {
          ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = isUndefined ? '#991b1b' : '#065f46';
          ctx.textBaseline = 'top';
          ctx.fillText(displayTo, x + 10, y + 36);

          ctx.font = '8.8px -apple-system, BlinkMacSystemFont, sans-serif';
          ctx.fillStyle = '#52525b';
          const foot = isUndefined
            ? 'NO inferida · va a tabla unresolved_vars'
            : `from: ${r.fromNode}`;
          ctx.fillText(foot, x + 10, y + 58);
        }
      }
      ctx.restore();
    });
  }

  // 6) DOS TABLAS FINALES: graph_edges (100% DETERMINISTA) + unresolved_vars
  if (finalK > 0.01) {
    ctx.save();
    ctx.globalAlpha = finalK;
    drawBadge(ctx, '✅ RESULTADO FINAL · 2 salidas limpias: graph_edges (DETERMINISTA) + unresolved_vars (auditoría)', 24, 16, {
      bg: '#ecfdf5', border: '#059669', color: '#065f46', font: '700 10.4px -apple-system, BlinkMacSystemFont, sans-serif', padX: 11, h: 22
    });

    // Tabla 1: graph_edges
    const t1x = 24, t1y = 54, t1w = 912, t1h = 30, t1r = 52;
    const edges = [
      ['module.uc042_data_zone', 'EXPORTA', '123456-dev-raw-cartera', 'PRODUCERS (rel.type=EXPORTA)'],
      ['ing_saldos.yaml', 'CONSUME', '123456-dev-raw-cartera', 'DETERMINISTA (env/)'],
      ['register-ingestion.yml', 'DESPLIEGA', 'ing_saldos.yaml', 'DETERMINISTA (GLOB)']
    ];
    drawBadge(ctx, 'Tabla graph_edges (3 aristas verificables)', t1x, t1y, { bg: '#f0fdf4', border: '#059669', color: '#065f46', font: '700 9.6px ui-monospace, Menlo, monospace', padX: 8, h: 20 });
    roundRect(ctx, t1x, t1y + 26, t1w, t1h + edges.length * t1r, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#059669';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    roundRect(ctx, t1x, t1y + 26, t1w, t1h, 10);
    ctx.fillStyle = '#f0fdf4';
    ctx.fill();
    ['from_node', 'rel_type', 'to_node', 'origen'].forEach((h, i) => {
      const xs = [14, 240, 368, 616];
      ctx.font = '700 10.4px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#065f46';
      ctx.textBaseline = 'middle';
      ctx.fillText(h, t1x + xs[i], t1y + 26 + t1h / 2);
    });
    edges.forEach((e, idx) => {
      const ry = t1y + 26 + t1h + idx * t1r;
      ctx.beginPath();
      ctx.moveTo(t1x, ry);
      ctx.lineTo(t1x + t1w, ry);
      ctx.strokeStyle = '#ecece8';
      ctx.stroke();
      ctx.font = '600 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#18181b';
      ctx.fillText(e[0], t1x + 14, ry + t1r / 2);
      drawBadge(ctx, e[1], t1x + 240, ry + t1r / 2 - 9, { bg: '#eff6ff', border: '#93c5fd', color: '#1e40af' });
      ctx.fillText(e[2], t1x + 368, ry + t1r / 2);
      drawBadge(ctx, e[3], t1x + 616, ry + t1r / 2 - 9, { bg: '#ecfdf5', border: '#059669', color: '#065f46', font: '700 9px ui-monospace, Menlo, monospace' });
    });

    // Tabla 2: unresolved_vars
    const t2y = 302;
    drawBadge(ctx, 'Tabla unresolved_vars (1 variable SIN definición — NO inferida)', 24, t2y, { bg: '#fef2f2', border: '#dc2626', color: '#991b1b', font: '700 9.6px ui-monospace, Menlo, monospace', padX: 8, h: 20 });
    roundRect(ctx, 24, t2y + 26, 912, 30 + 62, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    roundRect(ctx, 24, t2y + 26, 912, 30, 10);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
    ['file_id', 'raw_ref', 'missing_key', 'source_path', 'status'].forEach((h, i) => {
      const xs = [14, 178, 376, 540, 774];
      ctx.font = '700 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#991b1b';
      ctx.textBaseline = 'middle';
      ctx.fillText(h, 24 + xs[i], t2y + 26 + 15);
    });
    const ry2 = t2y + 56;
    ctx.font = '700 9.8px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#18181b';
    ctx.fillText('repo-03-transform', 38, ry2 + 31);
    ctx.fillStyle = '#991b1b';
    ctx.fillText('${alias_mora_bucket}', 202, ry2 + 31);
    ctx.fillText('alias_mora_bucket', 400, ry2 + 31);
    ctx.font = '9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillStyle = '#52525b';
    ctx.fillText('configs/uc042/trf_mora.yaml', 564, ry2 + 31);
    drawBadge(ctx, 'UNDEFINED_VAR', 798, ry2 + 22, { bg: '#fee2e2', border: '#dc2626', color: '#991b1b', font: '700 8.8px ui-monospace, Menlo, monospace' });
    ctx.restore();
  }
}

// =========================================================================
// =========================================================================
// ESCENA C (FR46): SEPARACIÓN EXPLÍCITA ≠ AST_CODIGO vs == AST_CODIGO
// Y TRANSICIÓN (4) -> (5) -> (6) PAUSADA Y CONTINUA
// =========================================================================
const ROWS_C = [
  { file: 'doc-pdf-negocio', mode: 'ONTOLOGIA_LLM', isAst: false, subj: 'RN-01', txt: 'Excluir EST_CTA = C (p.2)', col: 0, slotNonAst: 0, slotAst: 0, conflictRow: -1, pal: { bg: '#ecfdf5', bd: '#059669', tx: '#065f46' } },
  { file: 'repo-03-transform', mode: 'AST_CODIGO', isAst: true, subj: 'RN-01', txt: 'exclude_status:["C"] (L9)', col: 0, slotNonAst: 0, slotAst: 0, conflictRow: -1, pal: { bg: '#ecfdf5', bd: '#059669', tx: '#065f46' } },
  { file: 'doc-dsx-legacy', mode: 'AST_DSX', isAst: false, subj: 'COD_SUC', txt: 'COD_SUC <> 999 (Stage)', col: 1, slotNonAst: 0, slotAst: 0, conflictRow: 0, pal: { bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b' } },
  { file: 'doc-transcript', mode: 'ONTOLOGIA_LLM', isAst: false, subj: 'COD_SUC', txt: 'Excluir piloto 999 (18:05)', col: 1, slotNonAst: 1, slotAst: 0, conflictRow: 0, pal: { bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b' } },
  { file: 'doc-excel-fuentes', mode: 'DETERMINISTA_EXCEL', isAst: false, subj: 'ajustes_finmes.csv', txt: 'Correo manual día 2 (fila 5)', col: 2, slotNonAst: 0, slotAst: 0, conflictRow: 1, pal: { bg: '#fffbeb', bd: '#d97706', tx: '#92400e' } }
];

function renderSceneC(ctx, t) {
  const focusK = ease(segT(t, 0.02, 0.10));
  const explodeK = ease(segT(t, 0.10, 0.19));
  const srcFade = 1 - ease(segT(t, 0.22, 0.29));
  const groupK = ease(segT(t, 0.26, 0.37));
  const splitAstK = ease(segT(t, 0.44, 0.56));     // 4. Separa ≠ AST_CODIGO vs == AST_CODIGO
  const verdictK = ease(segT(t, 0.62, 0.74));      // 5. Veredicto pausado y legible
  const colFrame = ease(segT(t, 0.26, 0.34)) * (1 - ease(segT(t, 0.84, 0.90)));
  const finalLayoutK = ease(segT(t, 0.80, 0.92));  // 6. Aterrizaje suave en tabla final
  const cardsToTableFade = 1 - ease(segT(t, 0.88, 0.94));
  const finalK = ease(segT(t, 0.85, 0.96));

  if (finalK < 0.85) {
    ctx.save();
    ctx.globalAlpha = 1 - clamp01((finalK - 0.35) / 0.5);
    const bTxt =
      verdictK > 0.1
        ? '5. Veredicto: RN-01 COINCIDE (✅) · COD_SUC y ajustes_finmes sin cobertura en AST_CODIGO'
        : splitAstK > 0.1
          ? '4. Separación explícita: arriba Negocio/Legacy (≠ AST_CODIGO) vs abajo Código DEV (== AST_CODIGO)'
          : groupK > 0.1
            ? '3. GROUP BY subject: las 5 fichas se agrupan en RN-01, COD_SUC y ajustes_finmes.csv'
            : explodeK > 0.1
              ? '2. EXPLODE vivo: copias de claims[] salen (la tabla superior queda visible como referencia)'
              : '1. Tabla graph_facts_staging: enfoca claims[] (entities[] y relations[] oscurecidas)';
    drawBadge(ctx, bTxt, 24, 14, {
      bg: verdictK > 0.1 ? '#fef2f2' : splitAstK > 0.1 ? '#fffbeb' : '#eff6ff',
      border: verdictK > 0.1 ? '#dc2626' : splitAstK > 0.1 ? '#d97706' : '#3b82f6',
      color: verdictK > 0.1 ? '#991b1b' : splitAstK > 0.1 ? '#92400e' : '#1d4ed8',
      font: '700 10.2px -apple-system, BlinkMacSystemFont, sans-serif',
      padX: 11,
      h: 22
    });
    ctx.restore();
  }

  // 1) TABLA ORIGEN (visible durante Explode)
  const tblX = 24, tblY = 44, tblW = 912, headH = 24, rowH = 30;
  const colsC = [
    { x: 0, w: 152, label: 'file_id', mode: 'file' },
    { x: 152, w: 132, label: 'entities[]', mode: 'dim' },
    { x: 284, w: 120, label: 'relations[]', mode: 'dim' },
    { x: 404, w: 508, label: 'claims[] (subject · statement · mode)', mode: 'focus' }
  ];
  if (srcFade > 0.01) {
    ctx.save();
    ctx.globalAlpha = srcFade;
    roundRect(ctx, tblX, tblY, tblW, headH + ROWS_C.length * rowH, 10);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#d4d4d8';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    roundRect(ctx, tblX, tblY, tblW, headH, 10);
    ctx.fillStyle = '#f4f4f0';
    ctx.fill();
    colsC.forEach((c) => {
      ctx.save();
      ctx.globalAlpha = srcFade * (c.mode === 'dim' ? lerp(1, 0.16, focusK) : 1);
      if (c.mode === 'focus' && focusK > 0.05) {
        ctx.fillStyle = `rgba(29,78,216,${0.055 * focusK})`;
        ctx.fillRect(tblX + c.x, tblY, c.w, headH + ROWS_C.length * rowH);
      }
      ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = c.mode === 'focus' && focusK > 0.2 ? '#1d4ed8' : '#3f3f46';
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillText(c.label, tblX + c.x + 8, tblY + headH / 2);
      ctx.restore();
      if (c.x > 0) {
        ctx.beginPath();
        ctx.moveTo(tblX + c.x, tblY);
        ctx.lineTo(tblX + c.x, tblY + headH + ROWS_C.length * rowH);
        ctx.strokeStyle = '#e4e4e7';
        ctx.stroke();
      }
    });
    ROWS_C.forEach((r, idx) => {
      const ry = tblY + headH + idx * rowH;
      ctx.beginPath();
      ctx.moveTo(tblX, ry);
      ctx.lineTo(tblX + tblW, ry);
      ctx.strokeStyle = '#ecece8';
      ctx.stroke();
      ctx.font = '700 9.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#18181b';
      ctx.textBaseline = 'middle';
      ctx.fillText(r.file, tblX + 8, ry + rowH / 2);
      ctx.save();
      ctx.globalAlpha = srcFade * lerp(1, 0.14, focusK);
      ctx.font = '9.2px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#52525b';
      ctx.fillText('nodes[]', tblX + colsC[1].x + 8, ry + rowH / 2);
      ctx.fillText('edges[]', tblX + colsC[2].x + 8, ry + rowH / 2);
      ctx.restore();
      ctx.font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = r.pal.tx;
      ctx.fillText(`${r.subj}: ${r.txt} [${r.mode}]`, tblX + colsC[3].x + 8, ry + rowH / 2);
    });
    if (focusK > 0.05) {
      ctx.strokeStyle = `rgba(29,78,216,${0.7 * focusK * srcFade})`;
      ctx.lineWidth = 1.8;
      roundRect(ctx, tblX + colsC[3].x + 1, tblY + 1, colsC[3].w - 2, headH + ROWS_C.length * rowH - 2, 6);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3..5) COLUMNAS GROUP BY + SUB-CARRILES EXPLÍCITOS (≠ AST_CODIGO arriba / == AST_CODIGO abajo)
  const colsMeta = [
    { title: 'subject = RN-01', verdict: 'COINCIDE', bg: '#ecfdf5', bd: '#059669', tx: '#065f46', hasAst: true },
    { title: 'subject = COD_SUC', verdict: 'CONF-01 (OPEN)', bg: '#fef2f2', bd: '#dc2626', tx: '#991b1b', hasAst: false },
    { title: 'subject = ajustes_finmes', verdict: 'CONF-02 (OPEN)', bg: '#fffbeb', bd: '#d97706', tx: '#92400e', hasAst: false }
  ];
  if (colFrame > 0.01) {
    ctx.save();
    ctx.globalAlpha = colFrame;
    colsMeta.forEach((c, ci) => {
      const cx = 24 + ci * 308, cy = 50, cw = 292, ch = 418;
      roundRect(ctx, cx, cy, cw, ch, 12);
      ctx.fillStyle = c.bg;
      ctx.fill();
      ctx.strokeStyle = c.bd;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.font = '700 10.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = c.tx;
      ctx.textBaseline = 'top';
      ctx.fillText(c.title, cx + 12, cy + 12);

      if (splitAstK > 0.08) {
        ctx.save();
        ctx.globalAlpha = colFrame * splitAstK;
        // Bando A: ≠ AST_CODIGO
        ctx.font = '700 8.8px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#3f3f46';
        ctx.fillText('A · Negocio / Legacy (≠ AST_CODIGO)', cx + 12, cy + 38);

        // Línea divisoria horizontal
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy + 278);
        ctx.lineTo(cx + cw - 12, cy + 278);
        ctx.strokeStyle = '#94a3b8';
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);

        // Bando B: == AST_CODIGO
        ctx.fillStyle = '#0f766e';
        ctx.fillText('B · Código DEV (== AST_CODIGO)', cx + 12, cy + 290);

        if (!c.hasAst) {
          roundRect(ctx, cx + 12, cy + 312, cw - 24, 62, 8);
          ctx.fillStyle = '#ffffff';
          ctx.fill();
          ctx.strokeStyle = c.bd;
          ctx.setLineDash([4, 3]);
          ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = '700 9.4px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillStyle = c.tx;
          ctx.fillText('0 menciones en código DEV', cx + 22, cy + 336);
        }
        ctx.restore();
      }

      if (verdictK > 0.08) {
        ctx.save();
        ctx.globalAlpha = colFrame * verdictK;
        drawBadge(ctx, c.verdict, cx + 12, cy + ch - 34, {
          bg: '#ffffff', border: c.bd, color: c.tx,
          font: '700 9px ui-monospace, SFMono-Regular, Menlo, monospace', padX: 7, h: 18
        });
        ctx.restore();
      }
    });

    if (verdictK > 0.15) {
      drawCurvedBeam(ctx, 170, 198, 170, 362, verdictK, { color: '#059669', width: 2.8 });
    }
    ctx.restore();
  }

  // LAS 5 FICHAS FÍSICAS VIVAS DE claims[]
  if (explodeK > 0.01 && cardsToTableFade > 0.01) {
    ROWS_C.forEach((cl, idx) => {
      const origX = tblX + colsC[3].x + 6;
      const origY = tblY + headH + idx * rowH + 3;

      const exCol = idx < 3 ? 0 : 1;
      const exRow = idx < 3 ? idx : idx - 3;
      const exX = 24 + exCol * 464;
      const exY = 236 + exRow * 78;
      const exW = 448, exH = 66;

      // Posición 3: GROUP BY subject
      const gX = 24 + cl.col * 308 + 12;
      const gY = 112 + (cl.isAst ? 108 : cl.slotNonAst * 98);
      const gW = 268, gH = 78;

      // Posición 4: Separación explícita ≠ AST_CODIGO (arriba) vs == AST_CODIGO (abajo)
      const sX = gX;
      const sY = cl.isAst ? 362 : 112 + cl.slotNonAst * 94;
      const sW = 268, sH = 78;

      // Posición 6: Aterrizaje suave en graph_contradictions
      const fX = cl.conflictRow >= 0 ? 236 : sX;
      const fY = cl.conflictRow >= 0 ? 132 + cl.conflictRow * 94 : sY;
      const fW = cl.conflictRow >= 0 ? 310 : sW;
      const fH = cl.conflictRow >= 0 ? 64 : sH;

      let x = lerp(origX, exX, explodeK);
      let y = lerp(origY, exY, explodeK);
      let w = lerp(496, exW, explodeK);
      let h = lerp(24, exH, explodeK);

      x = lerp(x, gX, groupK); y = lerp(y, gY, groupK); w = lerp(w, gW, groupK); h = lerp(h, gH, groupK);
      x = lerp(x, sX, splitAstK); y = lerp(y, sY, splitAstK); w = lerp(w, sW, splitAstK); h = lerp(h, sH, splitAstK);
      x = lerp(x, fX, finalLayoutK); y = lerp(y, fY, finalLayoutK); w = lerp(w, fW, finalLayoutK); h = lerp(h, fH, finalLayoutK);

      const fadeOk = cl.conflictRow < 0 ? 1 - finalLayoutK : 1;
      ctx.save();
      ctx.globalAlpha = cardsToTableFade * fadeOk;
      roundRect(ctx, x, y, w, h, 9);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = lerpColor('#cbd5e1', cl.pal.bd, Math.max(explodeK * 0.4, groupK));
      ctx.lineWidth = 1.6;
      ctx.stroke();

      ctx.font = '700 9.2px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = cl.pal.tx;
      ctx.textBaseline = 'top';
      ctx.fillText(`${cl.file} [${cl.mode}]`, x + 10, y + 10);
      if (h > 44) {
        ctx.font = '9.8px -apple-system, sans-serif';
        ctx.fillStyle = '#18181b';
        drawWrappedLines(ctx, `${cl.subj}: ${cl.txt}`, x + 10, y + 30, w - 20, 14, 2);
      }
      ctx.restore();
    });
  }

  // 6) TABLA FINAL graph_contradictions
  if (finalK > 0.01) {
    ctx.save();
    ctx.globalAlpha = finalK;
    drawBadge(ctx, '✅ RESULTADO FINAL · Tabla graph_contradictions (2 choques abiertos)', 24, 48, {
      bg: '#fef2f2', border: '#dc2626', color: '#991b1b', font: '700 11px -apple-system, sans-serif', padX: 12, h: 24
    });
    const tx = 24, ty = 92, tw = 912, hh = 34, rh = 94;
    const confs = [
      ['CONF-01', 'COD_SUC', 'doc-dsx-legacy (Stage) + doc-transcript (18:05): excluir 999', 'repo-03-transform: 0 menciones en DEV', 'OPEN'],
      ['CONF-02', 'ajustes_finmes.csv', 'doc-excel-fuentes (fila 5): correo manual día 2', 'repo-02-ingest: 0 pipelines en DEV', 'OPEN']
    ];
    roundRect(ctx, tx, ty, tw, hh + confs.length * rh, 11);
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.strokeStyle = '#dc2626';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    roundRect(ctx, tx, ty, tw, hh, 11);
    ctx.fillStyle = '#fef2f2';
    ctx.fill();
    ['id', 'subject', 'source_a (≠ AST_CODIGO)', 'source_b (== AST_CODIGO)', 'status'].forEach((h, i) => {
      const xs = [14, 96, 236, 566, 830];
      ctx.font = '700 10.6px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#991b1b';
      ctx.textBaseline = 'middle';
      ctx.fillText(h, tx + xs[i], ty + hh / 2);
    });
    confs.forEach((c, idx) => {
      const ry = ty + hh + idx * rh;
      ctx.beginPath();
      ctx.moveTo(tx, ry);
      ctx.lineTo(tx + tw, ry);
      ctx.strokeStyle = '#fecaca';
      ctx.stroke();
      ctx.font = '700 10.8px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillStyle = '#991b1b';
      ctx.textBaseline = 'middle';
      ctx.fillText(c[0], tx + 14, ry + rh / 2);
      ctx.fillStyle = '#18181b';
      ctx.fillText(c[1], tx + 96, ry + rh / 2);
      ctx.font = '10.6px -apple-system, sans-serif';
      ctx.textBaseline = 'top';
      drawWrappedLines(ctx, c[2], tx + 236, ry + 32, 310, 16, 2);
      drawWrappedLines(ctx, c[3], tx + 566, ry + 32, 244, 16, 2);
      drawBadge(ctx, c[4], tx + 826, ry + rh / 2 - 9, { bg: '#fee2e2', border: '#dc2626', color: '#991b1b' });
    });
    ctx.restore();
  }
}

export function drawMatchAnimationFrame(canvas, phaseId, progress) {
  if (!canvas) return;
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
    for (let gy = 20; gy < WORLD_H; gy += 24) {
      ctx.fillRect(gx, gy, 1.2, 1.2);
    }
  }

  const t = clamp01(progress);
  if (phaseId === 'phaseA') renderSceneA(ctx, t);
  else if (phaseId === 'phaseB') renderSceneB(ctx, t);
  else renderSceneC(ctx, t);

  ctx.restore();
}

export function renderMatchAnimationLab({ phaseId = 'phaseA', progress = 0, playing = false, speed = 1 } = {}) {
  const phase = MATCH_ANIM_PHASES[phaseId] || MATCH_ANIM_PHASES.phaseA;
  const pct = Math.round(clamp01(progress) * 1000);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

  return `
    <div class="ma-lab">
      <div class="ma-phase-bar">
        ${Object.values(MATCH_ANIM_PHASES)
          .map(
            (p) =>
              `<button class="btn btn-sm ${p.id === phase.id ? 'btn-primary' : ''}" data-ma-phase="${p.id}">${esc(p.shortLabel)}</button>`
          )
          .join('')}
      </div>

      <div class="ma-canvas-shell">
        <canvas id="match-anim-canvas" class="ma-canvas"></canvas>
      </div>

      <div class="ma-slicer-panel">
        <div class="ma-slicer-top">
          <div class="ma-controls">
            <button id="ma-btn-toggle" class="btn btn-sm ${playing ? 'btn-primary' : ''}" data-ma-action="toggle">${playing ? '⏸ Pausar' : '▶ Reproducir'}</button>
            <button class="btn btn-sm" data-ma-action="reset" title="Volver al inicio">↺</button>
            <div class="seg" style="margin-left:4px;">
              ${[0.5, 1, 1.5]
                .map((sp) => `<button class="${speed === sp ? 'active' : ''}" data-ma-speed="${sp}">${sp}×</button>`)
                .join('')}
            </div>
          </div>
          <span id="ma-pct-label" class="ma-pct-label">${Math.round(clamp01(progress) * 100)}%</span>
        </div>

        <input
          id="ma-slicer"
          class="ma-slicer-range"
          type="range"
          min="0"
          max="1000"
          step="1"
          value="${pct}"
          aria-label="Línea de tiempo de la transformación"
        />

        <div class="ma-marks-row">
          ${phase.marks
            .map(
              (m) =>
                `<button class="ma-mark-btn" style="left:${Math.round(m.t * 100)}%;" data-ma-jump="${m.t}">${esc(m.label)}</button>`
            )
            .join('')}
        </div>

        <div id="ma-live-caption" class="ma-live-caption">${esc(phase.captionAt(clamp01(progress)))}</div>
      </div>

      <details class="ma-sql-details">
        <summary>💻 Ver consulta / transformación lógica equivalente (sin anchors[] redundante)</summary>
        <pre class="code-box" style="margin-top:8px;">${esc(phase.pseudoSql)}</pre>
      </details>

      ${
        Array.isArray(phase.explanationParagraphs) && phase.explanationParagraphs.length
          ? `<div class="ma-explanation-box">
              <div class="ma-explanation-title">📖 Explicación completa de la ${esc(phase.id === 'phaseB' ? 'Fase B (GitOps híbrida: Capa 1 determinista + Capa 2 LLM opcional)' : phase.shortLabel)}</div>
              ${phase.explanationParagraphs.map((p) => `<p>${esc(p)}</p>`).join('')}
            </div>`
          : ''
      }
    </div>`;
}
