// Motor REAL en cliente para:
// 1. Chunking interactivo en vivo (Tamaño Fijo vs Estructural vs Contextual Retrieval)
// 2. Detección automática de cortes destructivos (reglas partidas, YAML roto, Excel mal troceado)
// 3. Embeddings interpretables de 16 dimensiones + proyección 2D + Índice BM25 real + similitud coseno en vivo

export const SEMANTIC_DIMS = [
  { key: 'saldos', label: 'Saldos Core', keywords: ['t_cred_saldos', 'saldos', 'oracle', 'svc_cartera_ro', 'ing_uc042_saldos_core', 'obligacion', 'core'] },
  { key: 'tasas', label: 'Tasas SFTP', keywords: ['tasas', 'sftp', 'regulador', 'factor_reg', 'sftp_reg_read', 'ing_uc042_tasas_sftp', 'pipe', 'delimiter'] },
  { key: 'oficinas', label: 'Oficinas', keywords: ['oficinas', 't_oficinas_maestro', 'regional', 'sprint 2', 'catalogo'] },
  { key: 'ajustes', label: 'Ajustes CSV', keywords: ['ajustes', 'ajustes_finmes', 'manual', 'correo', 'contabilidad', 'bloqueado', 'landing'] },
  { key: 'castigadas', label: 'Regla Castigadas', keywords: ['castigada', 'castigadas', 'est_cta', 'exclude_status', 'rn-01', "status: ['c']", '["c"]'] },
  { key: 'sucursal999', label: 'Filtro 999', keywords: ['999', 'cod_suc', 'piloto', 'sucursal', 'sucursales', 'duplicar', '4%'] },
  { key: 'mora', label: 'Mora Ponderada', keywords: ['mora_ponderada', 'mora', 'ponderada', 'saldo_cap', 'dias_mora', 'rn-02', 'partition by', 'seg_id'] },
  { key: 'legacy_dsx', label: 'Job Legacy .dsx', keywords: ['dsx', 'dsjob', 'dsrecord', 'ext_cartera_mensual', 'datastage', 'softwarex', 'xfm_reglas_mora', 'constraint'] },
  { key: 'infra', label: 'Repo 1 Infra', keywords: ['terraform', 'uc042_cartera.tf', 'dev_raw_cartera_uc042', 'curated_cartera_dev', 'repo-01', 'secret://', 'bucket'] },
  { key: 'ingesta', label: 'Repo 2 Ingesta', keywords: ['repo-02', 'ingestion_id', 'register-ingestion', 'connector', 'watermark', 'ing_saldos', 'ing_tasas'] },
  { key: 'transform', label: 'Repo 3 Transform', keywords: ['repo-03', 'trf_uc042_mora_ponderada', 'deploy-transform', 'business_rules', 'metrics', 'trf_mora'] },
  { key: 'orquestacion', label: 'Repo 4 DAG', keywords: ['repo-04', 'dag_uc042_cartera_mensual', 'schedule', 'depends_on', 'invoke_registered', 'cron', 'orquestacion'] },
  { key: 'cicd', label: 'CI/CD Framework', keywords: ['github', 'workflow', 'framework-cli', 'merge', 'push', 'matricular', 'control plane', 'parametriz'] },
  { key: 'tablas', label: 'Linaje Tablas', keywords: ['dm_cartera_consolidada', 'ref_calendario_contable', 'uc-089', 'riesgos', 'provisiones', 'consumes', 'produces'] },
  { key: 'gobierno', label: 'Estado Track', keywords: ['pendiente', 'bloqueado', 'sprint', 'roberto', 'validador', 'maria', 'avance', 'brecha', 'dev'] },
  { key: 'negocio', label: 'Negocio PO', keywords: ['uc-042', 'cartera comercial', 'conciliacion', 'consolidacion', 'objetivo', 'migracion', 'habil 2'] }
];

// Posiciones base de cada dimensión en el plano 2D (layout semántico radial claro: Negocio/Docs izquierda, Reglas centro, Multi-Repo derecha)
const DIM_ANCHORS_2D = [
  [-0.58, -0.55], // saldos
  [-0.45, -0.20], // tasas
  [-0.62,  0.22], // oficinas
  [-0.78,  0.55], // ajustes
  [-0.08, -0.45], // castigadas
  [-0.12,  0.52], // sucursal999
  [ 0.05,  0.04], // mora
  [-0.42,  0.65], // legacy_dsx
  [ 0.65, -0.68], // infra
  [ 0.56, -0.25], // ingesta
  [ 0.52,  0.22], // transform
  [ 0.72,  0.60], // orquestacion
  [ 0.85, -0.05], // cicd
  [ 0.32,  0.68], // tablas
  [-0.18,  0.80], // gobierno
  [-0.78, -0.35]  // negocio
];

export function normalizeText(str = '') {
  return String(str)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

export function tokenize(str = '') {
  return normalizeText(str)
    .replace(/[^a-z0-9_.\-/:$]/g, ' ')
    .split(/\s+/)
    .filter((t) => t.length >= 2);
}

// Construye un texto plano representativo de cualquier artefacto (incluyendo Excel y Diagrama)
export function artifactToRawText(artifact) {
  if (artifact.contentType === 'spreadsheet') {
    const s = artifact.sheets[0];
    const header = s.headers.join(' | ');
    const rows = s.rows.map((r, i) => `Fila ${i + 4}: ${r.join(' | ')}`).join('\n');
    return `[HOJA: ${s.name}]\n[CELDA COMBINADA A1]: ${s.note}\n\n${header}\n${rows}`;
  }
  if (artifact.contentType === 'diagram-asis') {
    return `[DIAGRAMA VISUAL AS-IS: 04_Arquitectura_AsIs_Legacy.svg]
NODO: Core Oracle (CRED) [T_CRED_SALDOS, T_OFICINAS_MAESTRO] --> FLUJO --> Servidor ETL Software X [Job: EXT_CARTERA_MENSUAL.dsx]
NODO: SFTP Regulador [tasas_ref_YYYYMM.txt] --> FLUJO --> Servidor ETL Software X [Job: EXT_CARTERA_MENSUAL.dsx]
NODO: Archivo Manual Correo [ajustes_finmes.csv] --> FLUJO --> Servidor ETL Software X [Job: EXT_CARTERA_MENSUAL.dsx]
NODO: Servidor ETL Software X [Filtros + Cálculo MORA_PONDERADA] --> FLUJO --> BD Staging [DM_CARTERA_CONSOLIDADA] --> Consumidor: Equipo Riesgos (UC-089)`;
  }
  return artifact.content || '';
}

// Genera una cabecera contextual de Etapa 3 para un artefacto
export function buildContextualHeader(artifact) {
  const hints = {
    'doc-pdf-negocio': '[Contexto UC-042 | PDF Negocio PO | Define RN-01 cuentas castigadas, RN-02 mora ponderada y 3 fuentes base]',
    'doc-excel-fuentes': '[Contexto UC-042 | Excel Proactivo TI | Mapea T_CRED_SALDOS, svc_cartera_ro, tasas SFTP, T_OFICINAS_MAESTRO y revela ajustes_finmes.csv]',
    'doc-transcript': '[Contexto UC-042 | Transcript Discovery | Regla obligatoria COD_SUC != 999 sucursales piloto + dependencia UC-089 sobre DM_CARTERA_CONSOLIDADA y REF_CALENDARIO_CONTABLE]',
    'doc-diagrama-asis': '[Contexto UC-042 | Diagrama As-Is Legacy | Flujo visual fuentes -> EXT_CARTERA_MENSUAL.dsx -> DM_CARTERA_CONSOLIDADA -> Riesgos UC-089]',
    'doc-dsx-legacy': '[Contexto UC-042 | Job Legacy .dsx Productivo | EXT_CARTERA_MENSUAL: 4 fuentes, EST_CTA <> C (castigadas), COD_SUC <> 999 (piloto), fórmula MORA_PONDERADA]',
    'doc-analista-notas': '[Contexto UC-042 | Notas Analista María | Mapeo EST_CTA->exclude_status C, Sprint 2 T_OFICINAS_MAESTRO, bloqueo ajustes_finmes.csv, alerta verificar COD_SUC != 999]',
    'doc-pdf-tobe': '[Contexto UC-042 | Arquitectura To-Be DEV | Framework config-driven en 4 repositorios matriculados vía GitHub Actions CI/CD]',
    'repo-01-infra': '[Contexto UC-042 | Repo 1 Infra DEV | Provisiona dev_raw_cartera_uc042, curated_cartera_dev y secretos Oracle/SFTP para ingesta y transformación]',
    'repo-02-ingesta': '[Contexto UC-042 | Repo 2 Config Ingesta DEV + GitHub Actions | Matricula T_CRED_SALDOS y tasas SFTP vía register-ingestion.yml; faltan oficinas y ajustes]',
    'repo-03-transform': '[Contexto UC-042 | Repo 3 Config Transformación DEV + GitHub Actions | Implementa RN-01 cuentas castigadas (exclude_status C) y MORA_PONDERADA hacia DM_CARTERA_CONSOLIDADA; omite COD_SUC != 999]',
    'repo-04-orchestration': '[Contexto UC-042 | Repo 4 Orquestación DAG DEV | Encadena ingestas repo-02 y transformación repo-03 día 2, consume REF_CALENDARIO_CONTABLE y publica DM_CARTERA_CONSOLIDADA para UC-089]'
  };
  return hints[artifact.id] || `[Contexto UC-042 | ${artifact.category} | ${artifact.filename}]`;
}

// CHUNKER REAL EN VIVO
export function chunkTextLive(rawText, options) {
  const { strategy = 'fixed', chunkSize = 260, overlap = 40, artifact = null } = options;
  const text = rawText || '';
  const chunks = [];
  const warnings = [];

  if (!text.trim()) return { chunks, warnings };

  if (strategy === 'fixed') {
    const step = Math.max(40, chunkSize - Math.min(overlap, chunkSize - 20));
    let start = 0;
    let idx = 0;
    while (start < text.length && idx < 40) {
      const end = Math.min(text.length, start + chunkSize);
      const slice = text.slice(start, end);
      chunks.push({
        id: `${artifact?.id || 'custom'}_c${idx}`,
        index: idx,
        start,
        end,
        overlapStart: idx > 0 ? start : start,
        overlapEnd: idx > 0 ? Math.min(end, start + overlap) : start,
        rawText: slice,
        contextualHeader: '',
        indexedText: slice,
        artifactId: artifact?.id || 'custom',
        artifactName: artifact?.category || 'Texto editado',
        filename: artifact?.filename || 'custom.txt',
        world: artifact?.world || 'documental'
      });
      if (end >= text.length) break;
      start += step;
      idx += 1;
    }

    // Detectar cortes destructivos reales en el texto
    chunks.forEach((c, i) => {
      if (i < chunks.length - 1) {
        const boundary = text.slice(Math.max(0, c.end - 18), Math.min(text.length, c.end + 18));
        if (/COD_SUC|EST_CTA|MORA_PONDERADA|DSRECORD|infra\.|ajustes_finmes|secret:\/\//i.test(boundary)) {
          warnings.push(`Corte #${i + 1}→#${i + 2} parte una expresión/identificador crítico ("${boundary.replace(/\n/g, ' ').trim()}")`);
        }
      }
    });
    if (artifact?.contentType === 'spreadsheet') {
      warnings.push('En modo tamaño fijo, el Excel se trocea como texto plano perdiendo la relación fila ↔ encabezado de columna.');
    }
    if (artifact?.world === 'codigo') {
      warnings.push('Sin cabecera contextual, el bloque YAML/HCL pierde su vínculo con el lenguaje de negocio ("cuentas castigadas", "UC-042") y el workflow CI/CD.');
    }
  } else {
    // Estructural (por párrafos / bloques DSRECORD / documentos YAML --- / líneas de diálogo)
    let segments = [];
    if (text.includes('BEGIN DSRECORD')) {
      const regex = /BEGIN DSRECORD[\s\S]*?END DSRECORD/g;
      let m;
      while ((m = regex.exec(text)) !== null) {
        segments.push({ start: m.index, end: m.index + m[0].length, text: m[0] });
      }
    } else if (text.includes('\n---\n')) {
      let cursor = 0;
      text.split('\n---\n').forEach((part) => {
        const start = text.indexOf(part, cursor);
        segments.push({ start, end: start + part.length, text: part });
        cursor = start + part.length;
      });
    } else {
      const blocks = text.split(/\n\s*\n/);
      let cursor = 0;
      blocks.forEach((b) => {
        if (!b.trim()) return;
        const start = text.indexOf(b, cursor);
        segments.push({ start, end: start + b.length, text: b });
        cursor = start + b.length;
      });
    }

    if (segments.length === 0) {
      segments = [{ start: 0, end: text.length, text }];
    }

    // Reagrupar segmentos pequeños hasta chunkSize * 1.35 manteniendo fronteras íntegras
    const merged = [];
    let current = null;
    for (const seg of segments) {
      if (!current) {
        current = { ...seg };
      } else if (current.text.length + seg.text.length + 2 <= Math.max(chunkSize * 1.4, 340)) {
        current.end = seg.end;
        current.text = text.slice(current.start, current.end);
      } else {
        merged.push(current);
        current = { ...seg };
      }
    }
    if (current) merged.push(current);

    const header = strategy === 'contextual' && artifact ? buildContextualHeader(artifact) : '';
    merged.forEach((seg, idx) => {
      chunks.push({
        id: `${artifact?.id || 'custom'}_s${idx}`,
        index: idx,
        start: seg.start,
        end: seg.end,
        overlapStart: seg.start,
        overlapEnd: seg.start,
        rawText: seg.text,
        contextualHeader: header,
        indexedText: header ? `${header}\n${seg.text}` : seg.text,
        artifactId: artifact?.id || 'custom',
        artifactName: artifact?.category || 'Texto editado',
        filename: artifact?.filename || 'custom.txt',
        world: artifact?.world || 'documental'
      });
    });

    if (strategy === 'structural' && artifact?.world === 'codigo') {
      warnings.push('Estructura YAML/HCL preservada, pero aún falta la Cabecera Contextual para cerrar la brecha léxica con preguntas de negocio.');
    }
  }

  return { chunks, warnings };
}

// EMBEDDING VECTOR REAL (16 dimensiones semánticas interpretables, normalizado L2)
export function computeEmbedding(text) {
  const norm = normalizeText(text);
  const vec = SEMANTIC_DIMS.map((dim) => {
    let score = 0;
    for (const kw of dim.keywords) {
      const k = normalizeText(kw);
      if (norm.includes(k)) {
        // Más peso a coincidencias exactas técnicas largas
        score += k.length >= 8 ? 1.45 : 1.0;
      }
    }
    return score;
  });

  // Pequeña señal determinista por hash para evitar vectores cero y dar textura visual realista
  let hash = 0;
  for (let i = 0; i < norm.length; i++) {
    hash = (hash * 31 + norm.charCodeAt(i)) % 10007;
  }
  const adjusted = vec.map((v, idx) => v + (((hash + idx * 17) % 19) * 0.008));

  const mag = Math.sqrt(adjusted.reduce((acc, v) => acc + v * v, 0)) || 1;
  return adjusted.map((v) => Number((v / mag).toFixed(4)));
}

export function cosineSimilarity(a, b) {
  let dot = 0;
  for (let i = 0; i < a.length; i++) dot += a[i] * b[i];
  return Math.max(0, Math.min(1, dot));
}

// Proyecta el vector 16D a coordenadas 2D (-1..1) usando los anclajes semánticos
export function projectVector2D(vec, jitterSeed = 0) {
  let x = 0;
  let y = 0;
  let wSum = 0;
  for (let i = 0; i < vec.length; i++) {
    const w = vec[i] * vec[i];
    x += DIM_ANCHORS_2D[i][0] * w;
    y += DIM_ANCHORS_2D[i][1] * w;
    wSum += w;
  }
  if (wSum > 0) {
    x /= wSum;
    y /= wSum;
  }
  // Micro-separación determinista para que puntos cercanos no se tapen
  const jx = Math.sin(jitterSeed * 12.9898) * 0.055;
  const jy = Math.cos(jitterSeed * 78.233) * 0.055;
  return {
    x: Math.max(-0.92, Math.min(0.92, x * 1.18 + jx)),
    y: Math.max(-0.90, Math.min(0.90, y * 1.18 + jy))
  };
}

// ÍNDICE BM25 REAL + BÚSQUEDA HÍBRIDA
export function buildCorpusIndex(artifacts, useContextual = true) {
  const strategy = useContextual ? 'contextual' : 'structural';
  const docs = [];
  let seed = 1;
  for (const art of artifacts) {
    const raw = artifactToRawText(art);
    const { chunks } = chunkTextLive(raw, { strategy, chunkSize: 340, overlap: 0, artifact: art });
    for (const ch of chunks) {
      const tokens = tokenize(ch.indexedText);
      const tf = {};
      tokens.forEach((t) => {
        tf[t] = (tf[t] || 0) + 1;
      });
      const vector = computeEmbedding(ch.indexedText);
      const pos2d = projectVector2D(vector, seed++);
      docs.push({
        ...ch,
        tokens,
        tf,
        docLen: tokens.length || 1,
        vector,
        pos2d,
        format: art.format
      });
    }
  }

  // Document frequency para IDF
  const df = {};
  const N = docs.length || 1;
  let totalLen = 0;
  for (const d of docs) {
    totalLen += d.docLen;
    for (const term of Object.keys(d.tf)) {
      df[term] = (df[term] || 0) + 1;
    }
  }
  const avgdl = totalLen / N;

  return { docs, df, N, avgdl, useContextual };
}

export function runHybridSearch(corpus, queryText, { alpha = 0.55, topK = 5, threshold = 0.12 } = {}) {
  const qTokens = tokenize(queryText);
  const qVec = computeEmbedding(queryText);
  const qPos = projectVector2D(qVec, 99);

  const k1 = 1.5;
  const b = 0.75;

  const rawScored = corpus.docs.map((doc) => {
    // BM25 real
    let bm25 = 0;
    const matchedTerms = [];
    for (const qt of qTokens) {
      // Permitir coincidencia exacta o por prefijo técnico (ej. "cod_suc" o "999")
      let tfVal = doc.tf[qt] || 0;
      if (!tfVal && qt.length >= 3) {
        for (const [term, cnt] of Object.entries(doc.tf)) {
          if (term.includes(qt)) {
            tfVal += cnt * 0.7;
          }
        }
      }
      if (tfVal > 0) {
        matchedTerms.push(qt);
        const dfVal = corpus.df[qt] || 1;
        const idf = Math.log(1 + (corpus.N - dfVal + 0.5) / (dfVal + 0.5));
        bm25 += idf * ((tfVal * (k1 + 1)) / (tfVal + k1 * (1 - b + b * (doc.docLen / corpus.avgdl))));
      }
    }

    const cosine = cosineSimilarity(qVec, doc.vector);
    return {
      doc,
      bm25Raw: bm25,
      cosine,
      matchedTerms: [...new Set(matchedTerms)]
    };
  });

  const maxBm25 = Math.max(...rawScored.map((r) => r.bm25Raw), 0.0001);

  const results = rawScored
    .map((r) => {
      const bm25Norm = r.bm25Raw / maxBm25;
      const hybridScore = alpha * r.cosine + (1 - alpha) * bm25Norm;
      return {
        ...r,
        bm25Norm: Number(bm25Norm.toFixed(3)),
        cosine: Number(r.cosine.toFixed(3)),
        hybridScore: Number(hybridScore.toFixed(3))
      };
    })
    .sort((a, b) => b.hybridScore - a.hybridScore);

  const topResults = results.filter((r) => r.hybridScore >= threshold).slice(0, topK);

  return {
    queryText,
    qTokens,
    qVec,
    qPos,
    allScored: results,
    topResults
  };
}
