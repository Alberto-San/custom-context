// =========================================================================
// FR50: ANIMACIÓN CONTINUA CANVAS 2D END-TO-END DEL FLUJO DE CONSUMO
// -------------------------------------------------------------------------
// Recorre de principio a fin (0% → 100%) una pregunta real de usuario:
//   "¿De qué se trata el caso de uso UC-042 y cuál es el estado actual?"
//
// 6 hitos continuos:
//   1) 0%  Pregunta (2 intenciones: Funcional + Estado DEV)
//   2) 18% Lookup síncrono en catalog_files (status = INDEXED)
//   3) 36% Fan-out paralelo a los almacenes (SQL, Dual, Grafo, Almacén de Padres)
//   4) 56% Cruce clave: Dual (BM25+HNSW+RRF) + Grafo (1-hop) → Padres Principales + Vecinos + señal title
//   5) 76% Verificador imparcial (peso equitativo entre fuentes)
//   6) 96% Respuesta final con citas literales y alertas CONF-01 / CONF-02
// =========================================================================

const WORLD_W = 960;
const WORLD_H = 440;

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

function drawBadge(ctx, text, x, y, { bg = '#eff6ff', border = '#93c5fd', color = '#1e40af', font = '700 9px ui-monospace, SFMono-Regular, Menlo, monospace', padX = 7, h = 18 } = {}) {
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

function drawBeam(ctx, x1, y1, x2, y2, p, { color = '#2563eb', width = 2.2, dashed = false, label = '' } = {}) {
  const prog = clamp01(p);
  if (prog <= 0.01) return;
  const cx1 = lerp(x1, x2, 0.45);
  const cx2 = lerp(x1, x2, 0.55);
  ctx.save();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  if (dashed) ctx.setLineDash([5, 4]);
  ctx.beginPath();
  const steps = 24;
  const maxI = Math.max(1, Math.floor(steps * prog));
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
  const s = prog;
  const u = 1 - s;
  const tx = u * u * u * x1 + 3 * u * u * s * cx1 + 3 * u * s * s * cx2 + s * s * s * x2;
  const ty = u * u * u * y1 + 3 * u * u * s * y1 + 3 * u * s * s * y2 + s * s * s * y2;
  ctx.beginPath();
  ctx.arc(tx, ty, 3.2, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();
  if (label && prog > 0.65) {
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    ctx.font = '700 8.2px ui-monospace, Menlo, monospace';
    const tw = ctx.measureText(label).width + 8;
    roundRect(ctx, mx - tw / 2, my - 8, tw, 16, 8);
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

function drawCard(ctx, x, y, w, h, { badge = '', title = '', lines = [], bg = '#ffffff', bd = '#cbd5e1', tx = '#0f172a', alpha = 1 } = {}) {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.globalAlpha *= alpha;
  roundRect(ctx, x, y, w, h, 9);
  ctx.fillStyle = bg;
  ctx.fill();
  ctx.strokeStyle = bd;
  ctx.lineWidth = 1.4;
  ctx.stroke();
  let curY = y + 10;
  if (badge) {
    drawBadge(ctx, badge, x + 9, curY, { bg: '#f8fafc', border: bd, color: tx, font: '700 7.8px ui-monospace, Menlo, monospace', padX: 5, h: 15 });
    curY += 19;
  }
  if (title) {
    ctx.font = '700 9.4px ui-monospace, Menlo, monospace';
    ctx.fillStyle = tx;
    ctx.textBaseline = 'top';
    ctx.fillText(title, x + 9, curY);
    curY += 16;
  }
  ctx.font = '8.6px ui-monospace, Menlo, monospace';
  ctx.fillStyle = '#3f3f46';
  lines.forEach((ln, i) => ctx.fillText(ln, x + 9, curY + i * 14));
  ctx.restore();
}

export const CONS_E2E_DURATION_MS = 18000;

export const CONS_E2E_MARKS = [
  { t: 0.0, label: '1. Pregunta' },
  { t: 0.18, label: '2. Lookup' },
  { t: 0.36, label: '3. Fan-out' },
  { t: 0.56, label: '4. Dual→Padre' },
  { t: 0.76, label: '5. Verificador' },
  { t: 0.96, label: '6. Respuesta' }
];

export function getConsumptionE2ECaption(t) {
  if (t < 0.14) return '1. El usuario pregunta: "¿De qué se trata UC-042 y cuál es el estado actual?". El Planificador detecta 2 intenciones: (A) resumen funcional y (B) estado real en DEV.';
  if (t < 0.30) return '2. Lookup síncrono en catalog_files: filtra caso_uso="UC-042" AND status="INDEXED". Entrega la whitelist de 6 file_ids[] (excluye PENDING y DELETED).';
  if (t < 0.49) return '3. Fan-out paralelo: el Planificador envía sub-consultas hacia BD Tabular (SQL), Índice Dual (BM25+HNSW+RRF) y Grafo de Relaciones (edges + CONF).';
  if (t < 0.68) return '4. Cruce real Padres × Grafo: Dual devuelve distinct_parent_ids y el Grafo aporta neighbor_nodes/edges → Almacén 5 trae Padres Principales + Vecinos 1-hop + señalización en title (100% sin recorte).';
  if (t < 0.87) return '5. Verificador imparcial: concatena A (Principales+title) + B1 (edges) + B2 (Vecinos 1-hop) + C (Títulos) + D (CONF-01/CONF-02 relevantes) sin recortes y con peso equitativo.';
  return '6. Respuesta final verificada: sintetiza sobre el 100% de las unidades padre y sus conexiones 1-hop, con citas primarias/vecinas y las 2 alertas abiertas.';
}

export function drawConsumptionE2EFrame(canvas, progress) {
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
  ctx.fillStyle = 'rgba(24, 24, 27, 0.055)';
  for (let gx = 20; gx < WORLD_W; gx += 24) {
    for (let gy = 20; gy < WORLD_H; gy += 24) ctx.fillRect(gx, gy, 1.2, 1.2);
  }

  const t = clamp01(progress);
  const lookK = ease(segT(t, 0.08, 0.22));
  const fanK = ease(segT(t, 0.26, 0.42));
  const handoffK = ease(segT(t, 0.46, 0.62));
  const verK = ease(segT(t, 0.66, 0.82));
  const ansK = ease(segT(t, 0.83, 0.96));

  // Header continuo
  drawBadge(ctx, 'Consumo End-to-End · "¿De qué se trata UC-042 y cuál es el estado actual?"', 24, 12, {
    bg: ansK > 0.4 ? '#ecfdf5' : '#eff6ff',
    border: ansK > 0.4 ? '#059669' : '#3b82f6',
    color: ansK > 0.4 ? '#065f46' : '#1d4ed8',
    font: '700 10.2px -apple-system, BlinkMacSystemFont, sans-serif',
    padX: 11,
    h: 22
  });

  // 1) PREGUNTA + PLANIFICADOR (izquierda)
  drawCard(ctx, 20, 62, 184, 134, {
    badge: '1. USUARIO', title: 'Pregunta E2E',
    lines: ['"¿De qué se trata', 'UC-042 y cuál es', 'el estado actual?"', '', 'A: Qué es · B: DEV'],
    bg: '#ffffff', bd: '#2563eb', tx: '#1e3a8a'
  });

  // 2) LOOKUP SÍNCRONO (abajo izquierda)
  drawBeam(ctx, 112, 196, 112, 248, lookK, { color: '#0f766e', width: 2.2, label: 'LOOKUP' });
  drawCard(ctx, 20, 248, 184, 128, {
    badge: '2. catalog_files', title: 'Filtro seguridad',
    lines: ['caso_uso = UC-042', 'status = INDEXED', '', '✓ 6 file_ids[]', '✕ PENDING / DELETED'],
    bg: '#f0fdfa', bd: '#0f766e', tx: '#115e59',
    alpha: Math.max(0.28, lookK)
  });

  // 3) 4 ALMACENES EN PARALELO (centro-izq)
  const stores = [
    { y: 48, badge: 'SQL', title: 'c-db-tabular', lines: ['uc042_fuentes:', 'ajustes_finmes.csv'], bd: '#059669', bg: '#ecfdf5', tx: '#065f46' },
    { y: 138, badge: 'BM25+HNSW+RRF', title: 'c-db-dual', lines: ['Top-K chunks +', 'parent_id=par_sec2'], bd: '#2563eb', bg: '#eff6ff', tx: '#1e3a8a' },
    { y: 228, badge: 'PADRES + TITLE', title: 'c-db-mirror', lines: ['Principales + Vecinos 1-hop', 'Señal title (100% sin recorte)'], bd: '#0f766e', bg: '#f0fdfa', tx: '#115e59' },
    { y: 318, badge: 'GRAFO', title: 'c-db-graph', lines: ['repo01→02→04', 'CONF-01, CONF-02'], bd: '#7c3aed', bg: '#f5f3ff', tx: '#4c1d95' }
  ];

  stores.forEach((s, i) => {
    if (i !== 2) drawBeam(ctx, 204, 129, 256, s.y + 38, fanK, { color: s.bd, width: 2 });
    drawCard(ctx, 256, s.y, 198, 76, {
      badge: s.badge, title: s.title, lines: s.lines, bg: s.bg, bd: s.bd, tx: s.tx,
      alpha: Math.max(0.22, fanK)
    });
    // Alimentación hacia el Verificador
    drawBeam(ctx, 454, s.y + 38, 508, 224, verK, { color: s.bd, width: 2 });
  });

  // 4) HANDOFF CRÍTICO: Dual + Grafo -> Mirror (Padres Principales + Vecinos 1-hop)
  if (handoffK > 0.05) {
    drawBeam(ctx, 355, 214, 355, 228, handoffK, { color: '#2563eb', width: 2.8, label: 'parent_id' });
    drawBeam(ctx, 355, 318, 355, 304, handoffK, { color: '#7c3aed', width: 2.6, label: 'neighbors' });
  }

  // 5) VERIFICADOR IMPARCIAL (centro-der)
  drawCard(ctx, 508, 134, 178, 180, {
    badge: '5. VERIFICADOR', title: 'Peso equitativo',
    lines: ['• RN-01: PDF == DEV', '  → CONSISTENTE ✓', '', '• COD_SUC: sin en DEV', '  → CONF-01 OPEN', '• ajustes: manual', '  → CONF-02 OPEN'],
    bg: '#f8fafc', bd: '#334155', tx: '#0f172a',
    alpha: Math.max(0.22, verK)
  });

  // 6) RESPUESTA FINAL VERIFICADA (derecha)
  drawBeam(ctx, 686, 224, 722, 224, ansK, { color: '#059669', width: 2.8, label: 'CITAS' });
  drawCard(ctx, 722, 68, 218, 308, {
    badge: '6. RESPUESTA FINAL', title: 'UC-042 · Verificada',
    lines: [
      'Qué es (Padres):',
      '  Saldos cartera +',
      '  RN-01 (p.2 / L9)',
      '',
      'Estado en DEV:',
      '  ✓ repo-01→02→04',
      '  ✓ RN-01 en prod/dev',
      '',
      'Alertas abiertas:',
      '  ⚠ CONF-01: COD_SUC',
      '    (sin repo DEV)',
      '  ⚠ CONF-02: ajustes',
      '    (manual, sin job)'
    ],
    bg: '#ecfdf5', bd: '#059669', tx: '#065f46',
    alpha: Math.max(0.20, ansK)
  });

  ctx.restore();
}

export function renderConsumptionE2ELab({ progress = 0, playing = false, speed = 1 } = {}) {
  const pct = Math.round(clamp01(progress) * 1000);
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `
    <details class="cons-e2e-details">
      <summary>🎬 Ver recorrido End-to-End animado (opcional): "¿De qué se trata UC-042 y cuál es el estado actual?"</summary>
      <div class="ma-lab" style="margin-top:10px;">
        <div class="ma-canvas-shell">
          <canvas id="cons-e2e-canvas" class="ma-canvas"></canvas>
        </div>
        <div class="ma-slicer-panel">
          <div class="ma-slicer-top">
            <div class="ma-controls">
              <button id="ce-btn-toggle" class="btn btn-sm ${playing ? 'btn-primary' : ''}" data-ce-action="toggle">${playing ? '⏸ Pausar' : '▶ Reproducir'}</button>
              <button class="btn btn-sm" data-ce-action="reset" title="Volver al inicio">↺</button>
              <div class="seg" style="margin-left:4px;">
                ${[0.5, 1, 1.5]
                  .map((sp) => `<button class="${speed === sp ? 'active' : ''}" data-ce-speed="${sp}">${sp}×</button>`)
                  .join('')}
              </div>
            </div>
            <span id="ce-pct-label" class="ma-pct-label">${Math.round(clamp01(progress) * 100)}%</span>
          </div>
          <input id="ce-slicer" class="ma-slicer-range" type="range" min="0" max="1000" step="1" value="${pct}" aria-label="Línea de tiempo End-to-End de Consumo" />
          <div class="ma-marks-row">
            ${CONS_E2E_MARKS.map((m) => `<button class="ma-mark-btn" style="left:${Math.round(m.t * 100)}%;" data-ce-jump="${m.t}">${esc(m.label)}</button>`).join('')}
          </div>
          <div id="ce-live-caption" class="ma-live-caption">${esc(getConsumptionE2ECaption(clamp01(progress)))}</div>
        </div>
      </div>
    </details>`;
}
