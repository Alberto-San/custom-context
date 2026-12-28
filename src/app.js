import { RAW_ARTIFACTS } from './data/scenarioData.js';
import { METADATA_CATALOG_DOCS, FLOW_RUN_CHECKPOINTS } from './data/flowGraphData.js';
import {
  AST_SAMPLES,
  CONTRADICTIONS_REPORT,
  SUBDIAGRAM_SP_PDF,
  SUBDIAGRAM_SP_EXCEL,
  SUBDIAGRAM_SP_TXT,
  SUBDIAGRAM_SP_DSX,
  SUBDIAGRAM_CODE,
  CONSUMPTION_DIAGRAM,
  getEdgeContractSpec
} from './data/flowContractsData.js';
import {
  DUAL_INDEX_ANATOMY,
  SUBDIAGRAM_CHUNKER,
  SUBDIAGRAM_MATCHER,
  STAGE_PROPERTIES,
  STAGE_EMULATOR_PRESETS
} from './data/developerSpecsData.js';
import {
  PRODUCTION_FLOWS,
  FLOW_NODE_PROPERTIES,
  FLOW_NODE_EMULATORS
} from './data/productionFlowsData.js';
import {
  PLAIN_FLOW_COPY,
  PLAIN_LANE_LABELS,
  PLAIN_NODE_GUIDE
} from './data/plainGuideData.js';
import { getLogicPlaybookForNode } from './data/logicPlaybookData.js';
import { getTablePreviewConfig } from './data/tablePreviewsData.js';
import { NORMALIZATION_CASES, MATCH_PHASES } from './data/guideStepsData.js';
import {
  artifactToRawText,
  chunkTextLive,
  buildCorpusIndex,
  runHybridSearch
} from './engine/vectorEngine.js';
import {
  DESIGN_BLOCKS,
  RUNTIME_SCENARIOS,
  simulateConsumptionRun
} from './engine/ablationEngine.js';
import { NiFiFlowCanvas } from './engine/nifiCanvas.js';
import {
  renderAsIsDiagramSvg,
  renderExtractorVisualSvg,
  renderLayeredGraphSvg,
  renderEmbeddings2dSvg,
  renderLogicStepsSvg
} from './components/svgVisuals.js';
import { renderMatchAnimationLab, drawMatchAnimationFrame, MATCH_ANIM_PHASES } from './components/matchAnimations.js';
import {
  hasStageAnimation,
  renderStageAnimationLab,
  drawStageAnimationFrame,
  getStageCaptionAt,
  STAGE_ANIM_CONFIGS
} from './components/stageAnimations.js';
import {
  renderConsumptionE2ELab,
  drawConsumptionE2EFrame,
  getConsumptionE2ECaption,
  CONS_E2E_DURATION_MS,
  CONS_E2E_MARKS
} from './components/consumptionE2eAnim.js';

const SUBDIAGRAMS = {
  'sub-sp-pdf': SUBDIAGRAM_SP_PDF,
  'sub-sp-excel': SUBDIAGRAM_SP_EXCEL,
  'sub-sp-txt': SUBDIAGRAM_SP_TXT,
  'sub-sp-dsx': SUBDIAGRAM_SP_DSX,
  'sub-code': SUBDIAGRAM_CODE,
  'sub-chunker': SUBDIAGRAM_CHUNKER,
  'sub-matcher': SUBDIAGRAM_MATCHER
};

// Mapa de alias entre nodos de los 6 flujos apilados y propiedades/emuladores compartidos
const NODE_ALIAS_MAP = {
  'f1-sp-pdf': 'conn-sp-pdf',
  'f1-sp-excel': 'conn-sp-excel',
  'f1-sp-txt': 'conn-sp-txt',
  'f1-sp-dsx': 'conn-sp-dsx',
  'f1-code': 'conn-code',
  'f1-noop': 'node-noop',
  'f1-db-meta': 'db-metadata',
  'f2-clean': 'proc-excel',
  'f2-db-sql': 'db-tabular',
  'f3-chunker': 'prep-chunker',
  'f3-db-dual': 'db-dual',
  'f4-ext-dsx': 'proc-dsx',
  'f4-ext-code': 'proc-repos',
  'f4-match': 'prep-matcher',
  'f4-db-graph': 'db-graph',
  'f5-db-parent': 'db-mirror',
  'f6-join-ack': 'node-join-ack',
  'f6-close-db': 'db-metadata'
};

const ALL_FLOW_DIAGRAMS = new Map([
  ...PRODUCTION_FLOWS.map((f) => [f.id, f]),
  ['consumption', CONSUMPTION_DIAGRAM],
  ...Object.entries(SUBDIAGRAMS)
]);

// Relaciona cada subdiagrama con su nodo contenedor en el diagrama principal
// para heredar automáticamente las entradas/salidas reales en los bordes del subflujo.
const SUBDIAGRAM_PARENT_MAP = new Map();
for (const f of PRODUCTION_FLOWS) {
  for (const n of f.nodes) {
    if (n.subdiagramId) SUBDIAGRAM_PARENT_MAP.set(n.subdiagramId, { flowId: f.id, nodeId: n.id });
  }
}

function getInheritedBoundaryEdges(flowId, nodeId, dir) {
  const parentRef = SUBDIAGRAM_PARENT_MAP.get(flowId);
  if (!parentRef) return [];
  const parentDiag = getFlowDiagram(parentRef.flowId);
  if (!parentDiag) return [];
  let edges = dir === 'in'
    ? parentDiag.edges.filter((e) => e.to === parentRef.nodeId)
    : parentDiag.edges.filter((e) => e.from === parentRef.nodeId);

  // En sub-chunker hay 2 entradas diferenciadas: Prosa/Excel/TXT (ck-split-doc) vs Código (ck-split-code)
  if (flowId === 'sub-chunker' && dir === 'in') {
    if (nodeId === 'ck-split-doc') edges = edges.filter((e) => e.id === 'f3e-doc-parents');
    else if (nodeId === 'ck-split-code') edges = edges.filter((e) => e.id === 'f3e-code-parents');
  }
  return edges.map((e) => ({ edge: e, sourceFlowId: parentRef.flowId }));
}

const state = {
  diagramId: 'production',
  viewMode: 'simple', // 'simple' (intuitivo por defecto) | 'tech' (detalle técnico completo)
  activeConsTraceId: 'c-all',

  modal: null,
  subScenarioId: null,
  subSelection: null,
  emuPresetByNode: {},
  previewTableByNode: {},
  previewFilterByNode: {},

  joinFileType: 'excel',
  joinSinks: { 'db-tabular': true, 'db-dual': true, 'db-graph': true, 'db-parent': true },

  metaFilter: 'all',
  metaTab: 'catalog', // 'catalog' (catalog_files limpio) | 'runs' (flow_runs separado)
  metaSelectedDocId: 'doc-excel-fuentes',

  chunkArtifactId: 'repo-01-infra',
  chunkStrategy: 'contextual',
  chunkSize: 220,
  chunkOverlap: 40,

  sqlFilter: 'all',
  dualViewMode: 'anatomy', // 'anatomy' | 'rag_compare' | 'search'
  dualExampleKey: 'pdf', // 'pdf' | 'terraform'
  dualQuery: 'excluir cuentas castigadas RN-01',
  dualAlpha: 0.6,
  dualContextual: true,

  parentStoreTab: 'parents', // 'parents' | 'grep'
  parentExampleKey: 'pdf',
  grepTerm: 'COD_SUC',

  matchPhaseCount: 4,
  matchAnimPhase: 'phaseA',
  matchAnimProgress: 0,
  matchAnimSpeed: 1,
  matchAnimPlaying: false,
  stageAnimProgress: 0,
  stageAnimSpeed: 1,
  stageAnimPlaying: false,
  consE2eProgress: 0,
  consE2eSpeed: 1,
  consE2ePlaying: false,
  graphPrRepo03: false,
  graphPrRepo02: false,
  graphLayers: { pdf: true, excel: true, dsx: true, code: true },

  consumeFrontId: 'sim-hybrid',
  consumeQuery: RUNTIME_SCENARIOS[2].query,
  consumeSwitches: {
    parser: true,
    contextual: true,
    dualIndex: true,
    multiRepo: true,
    graphAudit: true
  }
};

const stackedStage = document.getElementById('stacked-flows-stage');
const consCanvasEl = document.getElementById('global-flow-canvas');
const tracePillsRoot = document.getElementById('trace-pills');
const traceHintRoot = document.getElementById('trace-hint');
const edgeToast = document.getElementById('edge-toast');

const modalBackdrop = document.getElementById('modal-backdrop');
const subwindow = document.getElementById('subwindow');
const subwinDragHandle = document.getElementById('subwin-drag-handle');
const subwinKicker = document.getElementById('subwin-kicker');
const subwinTitle = document.getElementById('subwin-title');
const subwinHeaderActions = document.getElementById('subwin-header-actions');
const subwinTabs = document.getElementById('subwin-tabs');
const subwinBody = document.getElementById('subwin-body');

const drawer = document.getElementById('evidence-drawer');
const drawerBackdrop = document.getElementById('drawer-backdrop');

const prodCanvases = new Map();
let consCanvas = null;
let subFlowCanvas = null;
let matchAnimRaf = null;
let matchAnimLastTs = 0;
let stageAnimRaf = null;
let stageAnimLastTs = 0;
let consE2eRaf = null;
let consE2eLastTs = 0;

function syncConsE2EUI() {
  const cv = document.getElementById('cons-e2e-canvas');
  if (!cv) return;
  drawConsumptionE2EFrame(cv, state.consE2eProgress);
  const slicer = document.getElementById('ce-slicer');
  if (slicer) slicer.value = String(Math.round(state.consE2eProgress * 1000));
  const pct = document.getElementById('ce-pct-label');
  if (pct) pct.textContent = `${Math.round(state.consE2eProgress * 100)}%`;
  const cap = document.getElementById('ce-live-caption');
  if (cap) cap.textContent = getConsumptionE2ECaption(state.consE2eProgress);
  const btn = document.getElementById('ce-btn-toggle');
  if (btn) {
    btn.textContent = state.consE2ePlaying ? '⏸ Pausar' : '▶ Reproducir';
    btn.classList.toggle('btn-primary', state.consE2ePlaying);
  }
}

function stopConsE2ETimer() {
  if (consE2eRaf) {
    cancelAnimationFrame(consE2eRaf);
    consE2eRaf = null;
  }
  consE2eLastTs = 0;
  state.consE2ePlaying = false;
  const btn = document.getElementById('ce-btn-toggle');
  if (btn) {
    btn.textContent = '▶ Reproducir';
    btn.classList.remove('btn-primary');
  }
}

function startConsE2ETimer() {
  stopConsE2ETimer();
  state.consE2ePlaying = true;
  const tick = (ts) => {
    if (!state.consE2ePlaying || !document.getElementById('cons-e2e-canvas')) {
      stopConsE2ETimer();
      return;
    }
    if (!consE2eLastTs) consE2eLastTs = ts;
    const dt = Math.min(64, ts - consE2eLastTs);
    consE2eLastTs = ts;
    state.consE2eProgress = Math.min(1, state.consE2eProgress + (dt / CONS_E2E_DURATION_MS) * state.consE2eSpeed);
    syncConsE2EUI();
    if (state.consE2eProgress >= 1) {
      stopConsE2ETimer();
      return;
    }
    consE2eRaf = requestAnimationFrame(tick);
  };
  syncConsE2EUI();
  consE2eRaf = requestAnimationFrame(tick);
}

function ensureConsumptionE2EHost() {
  let host = document.getElementById('consumption-e2e-host');
  if (!host && consCanvasEl?.parentElement) {
    host = document.createElement('div');
    host.id = 'consumption-e2e-host';
    host.className = 'cons-e2e-host hidden';
    consCanvasEl.parentElement.insertBefore(host, consCanvasEl);
  }
  if (!host) return null;
  if (!host.dataset.mounted) {
    host.innerHTML = renderConsumptionE2ELab({
      progress: state.consE2eProgress,
      playing: state.consE2ePlaying,
      speed: state.consE2eSpeed
    });
    host.dataset.mounted = '1';
    host.querySelectorAll('[data-ce-speed]').forEach((b) =>
      b.addEventListener('click', () => {
        state.consE2eSpeed = Number(b.dataset.ceSpeed);
        host.querySelectorAll('[data-ce-speed]').forEach((x) => x.classList.toggle('active', x === b));
      })
    );
    host.querySelectorAll('[data-ce-jump]').forEach((b) =>
      b.addEventListener('click', () => {
        stopConsE2ETimer();
        state.consE2eProgress = Number(b.dataset.ceJump);
        syncConsE2EUI();
      })
    );
    host.querySelectorAll('[data-ce-action]').forEach((b) =>
      b.addEventListener('click', () => {
        if (b.dataset.ceAction === 'reset') {
          stopConsE2ETimer();
          state.consE2eProgress = 0;
          syncConsE2EUI();
        } else if (state.consE2ePlaying) {
          stopConsE2ETimer();
        } else {
          if (state.consE2eProgress >= 0.995) state.consE2eProgress = 0;
          startConsE2ETimer();
        }
      })
    );
    const slicer = host.querySelector('#ce-slicer');
    if (slicer) {
      slicer.addEventListener('input', (ev) => {
        stopConsE2ETimer();
        state.consE2eProgress = Number(ev.target.value) / 1000;
        syncConsE2EUI();
      });
    }
    const details = host.querySelector('.cons-e2e-details');
    if (details) {
      details.addEventListener('toggle', () => {
        if (details.open) {
          requestAnimationFrame(() => {
            syncConsE2EUI();
            consCanvas?.resize(true);
          });
        } else {
          stopConsE2ETimer();
          requestAnimationFrame(() => consCanvas?.resize(true));
        }
      });
    }
  }
  return host;
}

function syncStageAnimCanvasUI() {
  const cv = document.getElementById('stage-anim-canvas');
  if (!cv) return;
  const nodeId = cv.dataset.stageId;
  drawStageAnimationFrame(cv, nodeId, state.stageAnimProgress);

  const slicer = document.getElementById('sa-slicer');
  if (slicer) slicer.value = String(Math.round(state.stageAnimProgress * 1000));

  const pct = document.getElementById('sa-pct-label');
  if (pct) pct.textContent = `${Math.round(state.stageAnimProgress * 100)}%`;

  const cap = document.getElementById('sa-live-caption');
  if (cap) cap.textContent = getStageCaptionAt(nodeId, state.stageAnimProgress);

  const btn = document.getElementById('sa-btn-toggle');
  if (btn) {
    btn.textContent = state.stageAnimPlaying ? '⏸ Pausar' : '▶ Reproducir';
    btn.classList.toggle('btn-primary', state.stageAnimPlaying);
  }
}

function stopStageAnimTimer() {
  if (stageAnimRaf) {
    cancelAnimationFrame(stageAnimRaf);
    stageAnimRaf = null;
  }
  stageAnimLastTs = 0;
  state.stageAnimPlaying = false;
  const btn = document.getElementById('sa-btn-toggle');
  if (btn) {
    btn.textContent = '▶ Reproducir';
    btn.classList.remove('btn-primary');
  }
}

function startStageAnimTimer() {
  stopStageAnimTimer();
  const cv = document.getElementById('stage-anim-canvas');
  if (!cv) return;
  const cfg = STAGE_ANIM_CONFIGS[cv.dataset.stageId];
  if (!cfg) return;
  state.stageAnimPlaying = true;
  const tick = (ts) => {
    if (!state.stageAnimPlaying || !document.getElementById('stage-anim-canvas')) {
      stopStageAnimTimer();
      return;
    }
    if (!stageAnimLastTs) stageAnimLastTs = ts;
    const dt = Math.min(64, ts - stageAnimLastTs);
    stageAnimLastTs = ts;
    state.stageAnimProgress = Math.min(1, state.stageAnimProgress + (dt / cfg.durationMs) * state.stageAnimSpeed);
    syncStageAnimCanvasUI();
    if (state.stageAnimProgress >= 1) {
      stopStageAnimTimer();
      return;
    }
    stageAnimRaf = requestAnimationFrame(tick);
  };
  syncStageAnimCanvasUI();
  stageAnimRaf = requestAnimationFrame(tick);
}

function syncMatchAnimCanvasUI() {
  const cv = document.getElementById('match-anim-canvas');
  if (!cv) return;
  const phase = MATCH_ANIM_PHASES[state.matchAnimPhase] || MATCH_ANIM_PHASES.phaseA;
  drawMatchAnimationFrame(cv, phase.id, state.matchAnimProgress);

  const slicer = document.getElementById('ma-slicer');
  if (slicer) slicer.value = String(Math.round(state.matchAnimProgress * 1000));

  const pct = document.getElementById('ma-pct-label');
  if (pct) pct.textContent = `${Math.round(state.matchAnimProgress * 100)}%`;

  const cap = document.getElementById('ma-live-caption');
  if (cap) cap.textContent = phase.captionAt(state.matchAnimProgress);

  const btn = document.getElementById('ma-btn-toggle');
  if (btn) {
    btn.textContent = state.matchAnimPlaying ? '⏸ Pausar' : '▶ Reproducir';
    btn.classList.toggle('btn-primary', state.matchAnimPlaying);
  }
}

function stopMatchAnimTimer() {
  if (matchAnimRaf) {
    cancelAnimationFrame(matchAnimRaf);
    matchAnimRaf = null;
  }
  matchAnimLastTs = 0;
  state.matchAnimPlaying = false;
  const btn = document.getElementById('ma-btn-toggle');
  if (btn) {
    btn.textContent = '▶ Reproducir';
    btn.classList.remove('btn-primary');
  }
}

function startMatchAnimTimer() {
  stopMatchAnimTimer();
  state.matchAnimPlaying = true;
  const phase = MATCH_ANIM_PHASES[state.matchAnimPhase] || MATCH_ANIM_PHASES.phaseA;
  const tick = (ts) => {
    if (!state.matchAnimPlaying || !document.getElementById('match-anim-canvas')) {
      stopMatchAnimTimer();
      return;
    }
    if (!matchAnimLastTs) matchAnimLastTs = ts;
    const dt = Math.min(64, ts - matchAnimLastTs);
    matchAnimLastTs = ts;
    state.matchAnimProgress = Math.min(1, state.matchAnimProgress + (dt / phase.durationMs) * state.matchAnimSpeed);
    syncMatchAnimCanvasUI();
    if (state.matchAnimProgress >= 1) {
      stopMatchAnimTimer();
      return;
    }
    matchAnimRaf = requestAnimationFrame(tick);
  };
  syncMatchAnimCanvasUI();
  matchAnimRaf = requestAnimationFrame(tick);
}

function esc(s = '') {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function getFlowDiagram(flowId) {
  return ALL_FLOW_DIAGRAMS.get(flowId) || PRODUCTION_FLOWS[0];
}

function getDisplayDiagram(flowId) {
  const base = getFlowDiagram(flowId);
  if (state.viewMode === 'tech') return base;
  const plainLanes = PLAIN_LANE_LABELS[flowId];
  return {
    ...base,
    lanes: base.lanes.map((l, idx) =>
      plainLanes?.[idx] ? { ...l, label: plainLanes[idx].label, sub: plainLanes[idx].sub } : l
    ),
    nodes: base.nodes.map((n) => {
      const g = PLAIN_NODE_GUIDE[n.id];
      return g
        ? { ...n, badge: g.simpleBadge, title: g.simpleTitle, subtitle: g.simpleSubtitle }
        : n;
    })
  };
}

function getNode(flowId, nodeId) {
  const diag = getDisplayDiagram(flowId);
  return diag.nodes.find((n) => n.id === nodeId) || diag.nodes[0];
}

function resolveCanonicalId(nodeId) {
  if (nodeId.startsWith('c-db-')) return nodeId.replace('c-', '');
  return NODE_ALIAS_MAP[nodeId] || nodeId;
}

function getArtifact(id) {
  return RAW_ARTIFACTS.find((a) => a.id === id) || RAW_ARTIFACTS[0];
}

function destroySubCanvas() {
  if (subFlowCanvas) {
    subFlowCanvas.destroy();
    subFlowCanvas = null;
  }
}

function clearCanvasSelections() {
  for (const cv of prodCanvases.values()) cv.setSelection(null, null);
  consCanvas?.setSelection(null, null);
}

function renderRawArtifact(art) {
  if (art.contentType === 'diagram-asis') return renderAsIsDiagramSvg();
  if (art.contentType === 'spreadsheet') {
    const s = art.sheets[0];
    return `
      <div style="border:1px solid var(--border);border-radius:8px;overflow:hidden;background:#fff;">
        <div style="padding:6px 10px;background:var(--ochre-soft);border-bottom:1px solid var(--border);font-family:var(--mono);font-size:11px;color:var(--ochre);">Hoja: ${esc(s.name)}</div>
        <div style="padding:6px 10px;background:var(--crimson-soft);border-bottom:1px dashed var(--crimson-border);font-size:11.5px;color:var(--crimson);font-style:italic;">${esc(s.note)}</div>
        <div style="overflow-x:auto;">
          <table class="data-table">
            <thead><tr>${s.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead>
            <tbody>${s.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }
  return `<pre class="code-box" style="max-height:260px;">${esc(art.content)}</pre>`;
}

function openDrawer(artifactId) {
  const art = getArtifact(artifactId);
  document.getElementById('drawer-kicker').textContent = `${art.world === 'codigo' ? 'CARPETA CÓDIGO' : 'SHAREPOINT'} · ${art.format}`;
  document.getElementById('drawer-title').textContent = `${art.category} — ${art.filename}`;
  document.getElementById('drawer-body').innerHTML = `<p style="margin-top:0;color:var(--ink-1);font-size:13px;">${esc(art.summary)}</p>${renderRawArtifact(art)}`;
  drawer.classList.remove('hidden');
  drawerBackdrop.classList.remove('hidden');
}

function closeDrawer() {
  drawer.classList.add('hidden');
  drawerBackdrop.classList.add('hidden');
}

// =========================================================================
// SUBVENTANA FLOTANTE ARRASTRABLE (DATASTAGE STAGE EDITOR)
// =========================================================================
function resetSubwindowPosition() {
  subwindow.style.top = '50%';
  subwindow.style.left = '50%';
  subwindow.style.transform = 'translate(-50%, -50%)';
}

function openNodeModal(flowId, nodeId, forcedTab = null, parentContext = null) {
  hideEdgeToast();
  stopMatchAnimTimer();
  const node = getNode(flowId, nodeId);
  const canon = resolveCanonicalId(nodeId);

  if (nodeId === 'c-db-dual') state.dualViewMode = 'search';
  else if (nodeId === 'f3-db-dual') state.dualViewMode = 'rag_compare';
  else if (nodeId === 'mt-det' || nodeId === 'f4-match') { state.matchAnimPhase = 'phaseA'; state.matchAnimProgress = 0; }
  else if (nodeId === 'mt-conf') { state.matchAnimPhase = 'phaseC'; state.matchAnimProgress = 0; }

  // En Vista Simple siempre abrimos primero la ficha intuitiva "Qué hace" (mínimo de información primero!)
  const defaultTab =
    forcedTab ||
    (state.viewMode === 'simple'
      ? 'overview'
      : nodeId === 'f1-config'
        ? 'config'
        : canon === 'db-dual' || canon === 'db-metadata' || canon === 'db-mirror' || canon === 'node-join-ack' || canon === 'prep-matcher' || nodeId === 'mt-det' || nodeId === 'mt-conf' || nodeId === 'f4-ext-pdf' || nodeId === 'f4-funnel' || nodeId === 'f4-dedup' || nodeId === 'f6-purge-worker'
          ? 'emulate'
          : 'contracts');
  state.modal = { kind: 'node', flowId, id: nodeId, tab: defaultTab, parentContext };

  if (node.subdiagramId) {
    const sub = SUBDIAGRAMS[node.subdiagramId];
    state.subScenarioId = sub.scenarios[0].id;
    state.subSelection = null;
  } else {
    state.subScenarioId = null;
    state.subSelection = null;
  }

  clearCanvasSelections();
  if (flowId === 'consumption') consCanvas?.setSelection(nodeId, null);
  else prodCanvases.get(flowId)?.setSelection(nodeId, null);

  resetSubwindowPosition();
  renderSubwindow();
}

function openEdgeModal(flowId, edge, parentContext = null) {
  hideEdgeToast();
  state.modal = { kind: 'edge', flowId, edge, parentContext };
  clearCanvasSelections();
  if (flowId === 'consumption') consCanvas?.setSelection(null, edge.id);
  else prodCanvases.get(flowId)?.setSelection(null, edge.id);

  resetSubwindowPosition();
  renderSubwindow();
}

function closeModal() {
  stopMatchAnimTimer();
  destroySubCanvas();
  state.modal = null;
  subwindow.classList.add('hidden');
  modalBackdrop.classList.add('hidden');
  clearCanvasSelections();
}

function showEdgeToast(flowId, edge) {
  const fromN = getNode(flowId, edge.from);
  const toN = getNode(flowId, edge.to);
  edgeToast.innerHTML = `
    <span class="tag tag-blue">Link</span>
    <span><strong>${esc(fromN.title)}</strong> → <strong>${esc(toN.title)}</strong> (<code>${esc(edge.label || edge.contract)}</code>)</span>
    <span style="color:var(--ink-2);font-size:11.5px;">Doble clic en la flecha o</span>
    <button id="btn-toast-open-edge" class="btn btn-primary btn-sm">Ver datos fluyendo</button>
  `;
  edgeToast.classList.remove('hidden');
  document.getElementById('btn-toast-open-edge').addEventListener('click', () => openEdgeModal(flowId, edge));
}

function hideEdgeToast() {
  edgeToast.classList.add('hidden');
}

function initDraggableSubwindow() {
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  subwinDragHandle.addEventListener('mousedown', (e) => {
    if (e.target.closest('button')) return;
    dragging = true;
    const rect = subwindow.getBoundingClientRect();
    subwindow.style.transform = 'none';
    subwindow.style.left = `${rect.left}px`;
    subwindow.style.top = `${rect.top}px`;
    offsetX = e.clientX - rect.left;
    offsetY = e.clientY - rect.top;
  });

  window.addEventListener('mousemove', (e) => {
    if (!dragging) return;
    const nx = Math.max(8, Math.min(window.innerWidth - 180, e.clientX - offsetX));
    const ny = Math.max(8, Math.min(window.innerHeight - 80, e.clientY - offsetY));
    subwindow.style.left = `${nx}px`;
    subwindow.style.top = `${ny}px`;
  });

  window.addEventListener('mouseup', () => { dragging = false; });
}

// =========================================================================
// TAB 0 (POR DEFECTO EN VISTA SIMPLE): QUÉ HACE EN PALABRAS SIMPLES
// =========================================================================
function renderNodeOverviewTab(flowId, node) {
  const rawNode = getFlowDiagram(flowId).nodes.find((n) => n.id === node.id) || node;
  const g = PLAIN_NODE_GUIDE[node.id] || {
    simpleTitle: node.title,
    what: node.plainRole,
    why: 'Asegura que esta etapa cumpla una sola responsabilidad clara dentro del flujo.',
    ioSimple: 'Recibe el resultado del paso anterior y entrega su salida lista al siguiente paso.',
    who: 'Consulta la pestaña Propiedades para ver qué se configura.'
  };
  const isCatalogNode = node.id === 'f1-db-meta' || node.id === 'f6-close-db' || node.id === 'c-db-metadata';
  const statusTableHtml = isCatalogNode
    ? `
      <div class="sub-label" style="margin-bottom:5px;">Ciclo de vida del campo <code>status</code> (por qué existe y cuándo cambia)</div>
      <table class="data-table" style="margin-bottom:14px;">
        <thead><tr><th style="width:155px;">Valor de status</th><th style="width:140px;">Quién lo cambia</th><th>Qué significa y qué dispara</th></tr></thead>
        <tbody>
          <tr><td><span class="tag tag-ochre">PENDING</span></td><td><strong>Paso 1</strong> (Detector)</td><td>Archivo nuevo o modificado. Señal para que los Pasos 2, 3, 4 y 5 lo procesen.</td></tr>
          <tr><td><span class="tag tag-forest">INDEXED</span></td><td><strong>Paso 6</strong> (Cierre)</td><td>Todos los pasos aplicables en <code>flow_runs</code> están OK. Mañana el Paso 1 lo omite (sin reprocesar).</td></tr>
          <tr><td><span class="tag tag-crimson">FAILED</span></td><td><strong>Paso 6</strong> (Cierre)</td><td>Un paso falló o venció el tiempo límite (15m). Queda marcado para reintento seguro.</td></tr>
          <tr><td><span class="tag tag-crimson">DELETED</span></td><td><strong>Paso 1</strong> (Detector)</td><td>El archivo ya no existe en la carpeta original. Orden de limpieza para el Paso 6.</td></tr>
          <tr><td><span class="tag tag-neutral">PURGED</span></td><td><strong>Paso 6</strong> (Limpieza)</td><td>Ya se eliminaron todos sus rastros de Tablas, Buscador, Mapa y Archivo Completo.</td></tr>
        </tbody>
      </table>`
    : '';

  return `
    <div class="callout callout-teal" style="margin-bottom:14px;">
      <strong>${esc(g.simpleTitle || node.title)}</strong>
      ${rawNode.title !== (g.simpleTitle || node.title) ? `<span class="tag tag-neutral" style="margin-left:8px;">Nombre técnico: ${esc(rawNode.title)}</span>` : ''}
    </div>
    <div class="overview-grid">
      <div class="overview-card">
        <h4>1. ¿Qué hace esta caja?</h4>
        <p>${esc(g.what)}</p>
      </div>
      <div class="overview-card">
        <h4>2. ¿Por qué existe?</h4>
        <p>${esc(g.why)}</p>
      </div>
      <div class="overview-card">
        <h4>3. Qué entra y qué sale</h4>
        <p>${esc(g.ioSimple)}</p>
      </div>
      <div class="overview-card">
        <h4>4. ¿Qué configuras tú?</h4>
        <p>${esc(g.who)}</p>
      </div>
    </div>
    ${statusTableHtml}
    <div class="ctrl-row" style="justify-content:flex-end;margin-bottom:0;">
      <span style="font-size:12px;color:var(--ink-2);margin-right:auto;">¿Quieres entender el mecanismo lógico completo o ver los datos reales?</span>
      ${getTablePreviewConfig(node.id) ? `<button class="btn btn-primary btn-sm" data-modal-tab="preview">🗄️ Vista de Datos (Tabla)</button>` : ''}
      <button class="btn ${getTablePreviewConfig(node.id) ? '' : 'btn-primary '}btn-sm" data-modal-tab="logic">🧠 Cómo funciona (Lógica)</button>
      <button class="btn btn-sm" data-modal-tab="contracts">⇄ Contratos JSON (E/S)</button>
      <button class="btn btn-sm" data-modal-tab="config">⚙ Propiedades</button>
      <button class="btn btn-sm" data-modal-tab="emulate">▶ Probar con ejemplo</button>
      ${node.subdiagramId ? `<button class="btn btn-sm" data-modal-tab="subdiagram">⊞ Pasos internos</button>` : ''}
    </div>`;
}

// =========================================================================
// TAB 0C (FR38): VISTA DE DATOS EN TABLA ("View Data" estilo DataStage / NiFi)
// =========================================================================
function formatPreviewCell(col, val) {
  if (val == null || val === 'NULL') return `<span class="db-null">NULL</span>`;
  if (col.json) {
    const formatted = typeof val === 'string' ? val : JSON.stringify(val, null, 2);
    return `<pre class="db-json-cell">${esc(formatted)}</pre>`;
  }
  const s = String(val);
  if (col.status) {
    const up = s.toUpperCase();
    const cls =
      up === 'INDEXED' || up === 'OK'
        ? 'tag-forest'
        : up === 'PENDING'
          ? 'tag-ochre'
          : up === 'DELETED' || up === 'FAILED' || up === 'OPEN'
            ? 'tag-crimson'
            : 'tag-neutral';
    return `<span class="tag ${cls}">${esc(s)}</span>`;
  }
  if (col.tag === 'blue') return `<span class="tag tag-blue">${esc(s)}</span>`;
  if (col.mono) return `<code class="db-mono-cell">${esc(s)}</code>`;
  return esc(s);
}

function previewValToSearchText(val) {
  if (val == null) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function renderPreviewTableRowsHtml(tbl, filterText, highlightStep) {
  const q = (filterText || '').trim().toLowerCase();
  const filtered = q
    ? tbl.rows.filter((r) => tbl.columns.some((c) => previewValToSearchText(r[c.key]).toLowerCase().includes(q)))
    : tbl.rows;

  if (!filtered.length) {
    return {
      count: 0,
      total: tbl.rows.length,
      html: `<tr><td colspan="${tbl.columns.length}" style="text-align:center;color:var(--ink-2);padding:16px;">Sin filas que coincidan con «${esc(filterText)}».</td></tr>`
    };
  }

  const html = filtered
    .map((r) => {
      const isHighlight = highlightStep && r.step === highlightStep;
      return `<tr class="${isHighlight ? 'db-row-highlight' : ''}">${tbl.columns
        .map((c) => `<td>${formatPreviewCell(c, r[c.key])}</td>`)
        .join('')}</tr>`;
    })
    .join('');

  return { count: filtered.length, total: tbl.rows.length, html };
}

function renderNodeDataPreviewTab(node) {
  const cfg = getTablePreviewConfig(node.id);
  if (!cfg || !cfg.resolvedTables.length) {
    return `<div class="callout">Esta etapa no persiste tablas directamente; revisa <strong>⇄ Contratos E/S</strong> o <strong>▶ Emular</strong>.</div>`;
  }

  const activeId = state.previewTableByNode[node.id] || cfg.defaultTable || cfg.resolvedTables[0].id;
  const tbl = cfg.resolvedTables.find((t) => t.id === activeId) || cfg.resolvedTables[0];
  const filterVal = state.previewFilterByNode[node.id] || '';
  const { count, total, html: rowsHtml } = renderPreviewTableRowsHtml(tbl, filterVal, cfg.highlightStep);

  const selectorHtml =
    cfg.resolvedTables.length > 1
      ? `<div class="db-preview-switcher" role="tablist" aria-label="Seleccionar tabla">
          ${cfg.resolvedTables
            .map(
              (t) =>
                `<button class="btn btn-sm ${t.id === tbl.id ? 'btn-primary' : ''}" data-preview-table="${esc(t.id)}">🗄️ ${esc(t.name)} <span class="db-row-pill">${t.rows.length}</span></button>`
            )
            .join('')}
        </div>`
      : '';

  return `
    <div class="callout" style="margin-bottom:12px;">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
        <strong>🗄️ Vista de Datos (Preview · UC-042): ${esc(cfg.title)}</strong>
        <span class="tag tag-teal">${esc(tbl.engineHint)}</span>
      </div>
      <div style="font-size:12.2px;color:var(--ink-1);">${esc(tbl.caption)}</div>
      ${cfg.highlightStep ? `<div style="margin-top:5px;font-size:11.6px;color:var(--blue);">★ Filas resaltadas corresponden al paso de este flujo: <code>${esc(cfg.highlightStep)}</code>.</div>` : ''}
    </div>

    ${selectorHtml}

    <div class="db-preview-toolbar">
      <input
        id="db-preview-search"
        class="db-preview-input"
        type="search"
        value="${esc(filterVal)}"
        placeholder="Filtrar filas por file_id, tabla, valor…"
        aria-label="Filtrar filas de la tabla"
      />
      <span id="db-preview-count" class="db-preview-count">Mostrando <strong>${count}</strong> de <strong>${total}</strong> filas · <code>${esc(tbl.name)}</code></span>
    </div>

    <div class="db-preview-scroll">
      <table class="data-table db-preview-table">
        <thead>
          <tr>
            ${tbl.columns
              .map(
                (c) =>
                  `<th><span class="db-th-inner">${esc(c.label)}${c.badge ? `<span class="db-key-badge db-key-${c.badge.replace('/', '').toLowerCase()}">${esc(c.badge)}</span>` : ''}</span></th>`
              )
              .join('')}
          </tr>
        </thead>
        <tbody id="db-preview-tbody">
          ${rowsHtml}
        </tbody>
      </table>
    </div>
  `;
}

// =========================================================================
// TAB 0B (FR29): CÓMO FUNCIONA (CAPA LÓGICA + IMAGEN MENTAL + PARÁMETROS)
// =========================================================================
function renderNodeLogicTab(flowId, node) {
  const canon = resolveCanonicalId(node.id);
  const props = FLOW_NODE_PROPERTIES[node.id] || STAGE_PROPERTIES[canon] || [];
  const propsByName = new Map(props.map((p) => [p.param, p]));
  const pb = getLogicPlaybookForNode(node, canon, flowId, props);

  const modeMeta = {
    det: { label: '⚙️ Sin IA (Determinista)', cls: 'tag-blue' },
    llm: { label: '⚡ Con IA (Controlada)', cls: 'tag-crimson' },
    store: { label: '🗄️ Almacenamiento', cls: 'tag-forest' },
    human: { label: '🧑‍💻 Configura el equipo', cls: 'tag-ochre' }
  };

  const extractorVisualMap = {
    'f4-ext-pdf': 'pdf',
    'f4-ext-excel': 'excel',
    'f4-ext-dsx': 'dsx',
    'f4-ext-code': 'code'
  };
  const extraVisual = extractorVisualMap[node.id]
    ? renderExtractorVisualSvg(extractorVisualMap[node.id])
    : node.id === 'ck-idx-hnsw'
      ? renderEmbeddings2dSvg()
      : (node.id === 'f4-match' || node.id === 'mt-det' || node.id === 'mt-conf')
        ? `<div class="callout callout-teal" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;margin-bottom:12px;">
            <div><strong>🎬 ¿Quieres ver paso a paso cómo se transforman los datos (sin magia)?</strong><br/><span style="font-size:12px;color:var(--ink-1);">Reproduce la animación interactiva de <code>UNNEST → GROUP BY → AGGREGATE</code>, <code>INNER JOIN \${infra.*}</code>, <code>GLOB CI/CD</code> y contradicciones.</span></div>
            <button class="btn btn-primary btn-sm" data-modal-tab="emulate">🎬 Abrir Simulador Animado →</button>
          </div>`
        : '';

  const stepsHtml = pb.steps
    .map((st) => {
      const m = modeMeta[st.mode] || modeMeta.det;
      const linkedParams = (st.params || [])
        .map((pname) => {
          const pr = propsByName.get(pname);
          if (!pr) return `<span class="tag tag-neutral">⚙ ${esc(pname)}</span>`;
          return `
            <div style="margin-top:5px;padding:6px 8px;background:var(--bg-subtle);border:1px solid var(--border);border-radius:6px;font-size:11.5px;">
              <span class="tag ${pr.owner === 'auto' ? 'tag-teal' : 'tag-ochre'}" style="margin-right:6px;">${pr.owner === 'auto' ? '⚙️ Sistema' : '🧑‍💻 Parámetro'}</span>
              <code>${esc(pr.param)}</code> = <strong style="color:var(--blue);">${esc(pr.value)}</strong>
              <div style="color:var(--ink-2);margin-top:2px;">Cómo influye aquí: ${esc(pr.desc)}</div>
            </div>`;
        })
        .join('');

      return `
        <div style="background:#ffffff;border:1px solid var(--border);border-radius:8px;padding:11px 13px;margin-bottom:9px;">
          <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:5px;">
            <strong style="font-size:13px;color:var(--ink-0);">${esc(st.title)}</strong>
            <span class="tag ${m.cls}">${m.label}</span>
          </div>
          <p style="margin:0 0 6px;font-size:12.5px;line-height:1.5;color:var(--ink-1);">${esc(st.detail)}</p>
          ${linkedParams}
          ${st.produces ? `<div style="margin-top:6px;font-size:12px;color:var(--forest);"><strong>→ Sale de este paso:</strong> ${esc(st.produces)}</div>` : ''}
        </div>`;
    })
    .join('');

  return `
    <div class="callout callout-teal" style="margin-bottom:10px;">
      <strong>💡 Imagen mental:</strong> ${esc(pb.mentalImage)}
    </div>
    ${renderLogicStepsSvg(pb.steps)}
    ${extraVisual}
    <div class="sub-label" style="margin-bottom:6px;">Paso a paso lógico (qué ocurre exactamente y dónde entra cada parámetro)</div>
    ${stepsHtml}
    <div class="two-col" style="margin-top:10px;">
      <div class="callout callout-warn" style="margin:0;">
        <strong>🛡️ Caso borde / Qué pasa si algo varía:</strong> ${esc(pb.edgeCase)}
      </div>
      <div class="callout callout-ok" style="margin:0;">
        <strong>🔧 Capa física libre (cómo implementarlo):</strong> ${esc(pb.physicalFreedom)}
      </div>
    </div>`;
}

// =========================================================================
// TAB 1: CONTRATOS E/S (ESQUEMA + EJEMPLO REAL)
// =========================================================================
function getPresetsForNode(nodeId) {
  return FLOW_NODE_EMULATORS[nodeId] || STAGE_EMULATOR_PRESETS[resolveCanonicalId(nodeId)] || null;
}


// Tabla de campos de contrato: cada campo responde Qué es / De dónde sale / Valores / Para qué sirve
// Si se pasa `originResolver(fieldPath)`, añade badge visual "↳ De la entrada" vs "✨ Producido aquí".
function renderFieldRows(spec, originResolver = null) {
  return `<tbody>${spec.schemaFields
    .map((f) => {
      const origin = originResolver ? originResolver(f.field) : null;
      const originBadge =
        origin === 'in'
          ? '<span class="tag tag-neutral" style="margin-left:4px;">↳ De la entrada</span>'
          : origin === 'out'
            ? '<span class="tag tag-forest" style="margin-left:4px;">✨ Producido aquí</span>'
            : '';
      return `<tr>
        <td style="vertical-align:top;${f.nested ? 'padding-left:18px;' : ''}"><code>${esc(f.field)}</code><div style="margin-top:3px;display:flex;gap:4px;flex-wrap:wrap;align-items:center;"><span class="tag tag-neutral">${esc(f.type)}</span>${originBadge}</div></td>
        <td style="vertical-align:top;font-size:12px;line-height:1.45;">
          <div style="color:var(--ink-0);font-weight:600;margin-bottom:2px;">${esc(f.desc)}</div>
          ${f.origen ? `<div><span style="color:var(--ochre);font-weight:600;">De dónde sale:</span> ${esc(f.origen)}</div>` : ''}
          ${f.valores ? `<div><span style="color:var(--blue);font-weight:600;">Valores:</span> ${esc(f.valores)}</div>` : ''}
          ${f.uso ? `<div><span style="color:var(--forest);font-weight:600;">Para qué sirve:</span> ${esc(f.uso)}</div>` : ''}
        </td>
      </tr>`;
    })
    .join('')}</tbody>`;
}

function buildOutputOriginResolver(inEdges, presets) {
  const inputExact = new Set();
  const inputPassthroughLeaves = new Set();
  const PASSTHROUGH_KEYS = new Set(['file_id', '_id', 'version', 'caso_uso', 'use_case', 'origen', 'tipo', 'staging_uri', 'file_uri', 'source_path', 'parent_unit', 'parent_id', 'chunk_id', 'root_path', 'root_paths', 'file_pattern']);

  const collect = (spec) => {
    for (const f of spec.schemaFields) {
      inputExact.add(f.field);
      const leaf = f.field.split('[].').pop();
      if (PASSTHROUGH_KEYS.has(leaf)) inputPassthroughLeaves.add(leaf);
    }
  };
  for (const item of inEdges) collect(getEdgeContractSpec(item.edge));
  if (!inEdges.length && presets?.length) {
    collect(getEdgeContractSpec({ sample: JSON.stringify(presets[0].input) }));
  }

  // Si la caja no tiene entradas previas (es un origen/configuración), todo lo que emite lo produce ella
  if (!inputExact.size) return () => 'out';

  const TRANSFORMED_CONTAINERS = new Set(['chunks', 'parents', 'tables', 'tables_created', 'entities', 'relations', 'claims', 'postings']);
  return (fieldPath) => {
    const leaf = fieldPath.split('[].').pop();
    if (TRANSFORMED_CONTAINERS.has(fieldPath)) return 'out';
    if (PASSTHROUGH_KEYS.has(leaf) && (inputExact.has(fieldPath) || inputPassthroughLeaves.has(leaf))) return 'in';
    if (inputExact.has(fieldPath) && !fieldPath.includes('text') && !fieldPath.includes('status') && !fieldPath.includes('result')) return 'in';
    return 'out';
  };
}

function renderNodeContractsTab(flowId, node) {
  const diag = getFlowDiagram(flowId);
  const directIn = diag.edges.filter((e) => e.to === node.id).map((e) => ({ edge: e, sourceFlowId: flowId, inherited: false }));
  const directOut = diag.edges.filter((e) => e.from === node.id).map((e) => ({ edge: e, sourceFlowId: flowId, inherited: false }));
  const inEdges = directIn.length ? directIn : getInheritedBoundaryEdges(flowId, node.id, 'in').map((x) => ({ ...x, inherited: true }));
  const outEdges = directOut.length ? directOut : getInheritedBoundaryEdges(flowId, node.id, 'out').map((x) => ({ ...x, inherited: true }));
  const presets = getPresetsForNode(node.id);

  const inSectionHtml = inEdges.length
    ? inEdges
        .map(({ edge: e, sourceFlowId, inherited }, idx) => {
          const fromN = getNode(sourceFlowId, e.from);
          const spec = getEdgeContractSpec(e);
          return `
          <div class="port-card in" style="margin-bottom:10px;">
            <div class="port-head">
              <span class="port-id in">ENTRADA ${idx + 1} · ${esc(e.contract || e.label)}${inherited ? ' (desde flujo padre)' : ''}</span>
              <button class="btn btn-sm" data-open-node="${fromN.id}" data-open-flow="${sourceFlowId}" ${!inherited && state.modal?.parentContext ? 'data-keep-parent="1"' : ''}>← ${esc(fromN.title)}</button>
            </div>
            <table class="data-table" style="margin-bottom:8px;">
              <thead><tr><th style="width:170px;">Campo · Tipo</th><th>Qué es · De dónde sale · Valores · Para qué sirve</th></tr></thead>
              ${renderFieldRows(spec)}
            </table>
            <div class="sub-label" style="margin-bottom:3px;">Ejemplo real que ingresa:</div>
            <pre class="code-box" style="max-height:130px;">${esc(spec.prettySample)}</pre>
          </div>`;
        })
        .join('')
    : presets?.length
      ? (() => {
          const sample = JSON.stringify(presets[0].input, null, 2);
          const spec = getEdgeContractSpec({ sample });
          return `
          <div class="port-card in">
            <div class="port-head">
              <span class="port-id in">ENTRADA DEL FLUJO · Origen</span>
              <span class="tag tag-ochre">Fuente configurada</span>
            </div>
            <table class="data-table" style="margin-bottom:8px;">
              <thead><tr><th style="width:170px;">Campo · Tipo</th><th>Qué es · De dónde sale · Valores · Para qué sirve</th></tr></thead>
              ${renderFieldRows(spec)}
            </table>
            <pre class="code-box" style="max-height:135px;">${esc(sample)}</pre>
          </div>`;
        })()
      : `<div class="port-card in"><div class="port-head"><span class="port-id in">ENTRADA DE COLA / CONFIGURACIÓN</span></div><p style="margin:4px 0 0;font-size:12px;color:var(--ink-1);">Disparado leyendo la cola de <code>catalog_files</code> o la configuración manual del proyecto.</p></div>`;

  const outOriginResolver = buildOutputOriginResolver(inEdges, presets);
  const outSectionHtml = outEdges.length
    ? outEdges
        .map(({ edge: e, sourceFlowId, inherited }, idx) => {
          const toN = getNode(sourceFlowId, e.to);
          const spec = getEdgeContractSpec(e);
          return `
          <div class="port-card out" style="margin-bottom:10px;">
            <div class="port-head">
              <span class="port-id out">SALIDA ${idx + 1} · ${esc(e.contract || e.label)}${inherited ? ' (hacia flujo padre)' : ''}</span>
              <button class="btn btn-sm" data-open-node="${toN.id}" data-open-flow="${sourceFlowId}" ${!inherited && state.modal?.parentContext ? 'data-keep-parent="1"' : ''}>${esc(toN.title)} →</button>
            </div>
            <div style="font-size:11.5px;color:var(--ink-2);margin-bottom:6px;">
              <span class="tag tag-neutral">↳ De la entrada</span> pasa sin cambios · <span class="tag tag-forest">✨ Producido aquí</span> creado o transformado por esta etapa
            </div>
            <table class="data-table" style="margin-bottom:8px;">
              <thead><tr><th style="width:185px;">Campo · Tipo · Origen</th><th>Qué es · De dónde sale · Valores · Para qué sirve</th></tr></thead>
              ${renderFieldRows(spec, outOriginResolver)}
            </table>
            <div class="sub-label" style="margin-bottom:3px;color:var(--forest);">Ejemplo real que sale hacia <strong>${esc(toN.title)}</strong>:</div>
            <pre class="code-box" style="max-height:130px;">${esc(spec.prettySample)}</pre>
          </div>`;
        })
        .join('')
    : `<div class="port-card out"><div class="port-head"><span class="port-id out">FIN DE ESTE FLUJO</span></div><p style="margin:4px 0 0;font-size:12px;color:var(--ink-1);">Esta caja es el final del flujo: escribe su resultado en la tabla indicada (por ejemplo su avance en <code>flow_runs</code>) y no envía datos a otra caja. Abre <strong>▶ Emular</strong> para ver la escritura exacta.</p></div>`;

  return `
    <div class="callout callout-info" style="display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;">
      <div><strong>Rol del componente:</strong> ${esc(node.plainRole)}</div>
      <div style="display:flex;gap:6px;flex-shrink:0;">
        <button class="btn btn-sm" data-modal-tab="config">⚙ Propiedades</button>
        <button class="btn btn-primary btn-sm" data-modal-tab="emulate">▶ Emular Componente</button>
        ${node.subdiagramId ? `<button class="btn btn-sm" data-modal-tab="subdiagram">⊞ Subflujo</button>` : ''}
      </div>
    </div>
    <div class="two-col">
      <div>
        <div class="sub-label" style="color:var(--ochre);">Lo que ENTRA (Esquema + Ejemplo real)</div>
        ${inSectionHtml}
      </div>
      <div>
        <div class="sub-label" style="color:var(--forest);">Lo que SALE (Esquema + Ejemplo real + Destino)</div>
        ${outSectionHtml}
      </div>
    </div>`;
}

// =========================================================================
// TAB 2: PROPIEDADES (TÚ CONFIGURAS vs SISTEMA CALCULA)
// =========================================================================
function renderStageConfigTab(node) {
  const canon = resolveCanonicalId(node.id);
  const props = FLOW_NODE_PROPERTIES[node.id] || STAGE_PROPERTIES[canon] || [
    { param: 'component_type', owner: 'manual', value: node.badge, desc: 'Tipo de componente lógico en este flujo independiente' },
    { param: 'responsibility', owner: 'auto', value: node.title, desc: node.plainRole }
  ];
  return `
    <div class="callout callout-info" style="display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;">
      <div><strong>Propiedades de ${esc(node.title)}:</strong> distingue qué <strong>configuras tú</strong> vs qué <strong>calcula el sistema</strong> en ejecución.</div>
      <button class="btn btn-primary btn-sm" data-modal-tab="emulate">▶ Emular Componente</button>
    </div>
    <table class="data-table">
      <thead><tr><th style="width:140px;">Quién lo define</th><th style="width:190px;">Parámetro / Campo</th><th style="width:270px;">Valor (UC-042)</th><th>Qué controla o calcula</th></tr></thead>
      <tbody>
        ${props
          .map((p) => {
            const isAuto = p.owner === 'auto';
            return `<tr>
              <td><span class="tag ${isAuto ? 'tag-teal' : 'tag-ochre'}">${isAuto ? '⚙️ Sistema' : '🧑‍💻 Tú configuras'}</span></td>
              <td><code>${esc(p.param)}</code></td>
              <td><code style="color:var(--blue);font-weight:700;">${esc(p.value)}</code></td>
              <td>${esc(p.desc)}</td>
            </tr>`;
          })
          .join('')}
      </tbody>
    </table>`;
}

// =========================================================================
// TAB 3: SUBFLUJO INTERNO
// =========================================================================
function renderSubSelectionDetail(sub) {
  const sel = state.subSelection;
  if (!sel) {
    return `<div class="sub-inspect-box" style="font-size:12.5px;color:var(--ink-2);">Haz clic en cualquier etapa interna o flecha del subflujo para ver su explicación y el detalle completo de cada campo del contrato (Qué es · De dónde sale · Valores · Para qué sirve).</div>`;
  }
  if (sel.type === 'edge') {
    const e = sel.edge;
    const fromN = sub.nodes.find((n) => n.id === e.from);
    const toN = sub.nodes.find((n) => n.id === e.to);
    const spec = getEdgeContractSpec(e);
    return `
      <div class="sub-inspect-box">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:10px;">
          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="tag tag-blue">Link interno</span>
            <button class="btn btn-sm" data-sub-pick-node="${esc(fromN?.id || '')}">← ${esc(fromN?.title)}</button>
            <span style="font-size:12px;color:var(--ink-2);">──[ <strong>${esc(e.label || e.contract)}</strong> ]──►</span>
            <button class="btn btn-sm" data-sub-pick-node="${esc(toN?.id || '')}">${esc(toN?.title)} →</button>
          </div>
          <span class="tag tag-neutral">${esc(e.contract)}</span>
        </div>
        <div class="two-col">
          <div>
            <div class="sub-label" style="margin-bottom:4px;">Detalle del contrato (Qué es · De dónde sale · Valores · Uso)</div>
            <table class="data-table">
              <thead><tr><th style="width:170px;">Campo · Tipo</th><th>Qué es · De dónde sale · Valores · Para qué sirve</th></tr></thead>
              ${renderFieldRows(spec)}
            </table>
          </div>
          <div>
            <div class="sub-label" style="color:var(--forest);margin-bottom:4px;">Paquete JSON fluyendo por este link</div>
            <pre class="code-box" style="max-height:260px;">${esc(spec.prettySample)}</pre>
          </div>
        </div>
      </div>`;
  }

  const n = sel.node;
  const inE = sub.edges.filter((e) => e.to === n.id);
  const outE = sub.edges.filter((e) => e.from === n.id);

  const renderSubPortCards = (edges, dir) => {
    const isIn = dir === 'in';
    if (!edges.length) {
      return `<div class="port-card ${dir}"><div class="port-head"><span class="port-id ${dir}">${isIn ? 'ENTRADA DEL SUBFLUJO' : 'SALIDA DEL SUBFLUJO'}</span></div><p style="margin:4px 0 0;font-size:12px;color:var(--ink-1);">${isIn ? 'Esta etapa recibe el paquete inicial que entra al subflujo desde el diagrama principal.' : 'Esta etapa entrega el resultado final del subflujo hacia la siguiente caja del diagrama principal.'}</p></div>`;
    }
    return edges
      .map((e, idx) => {
        const peer = sub.nodes.find((x) => x.id === (isIn ? e.from : e.to));
        const spec = getEdgeContractSpec(e);
        return `
          <div class="port-card ${dir}" style="margin-bottom:10px;">
            <div class="port-head">
              <span class="port-id ${dir}">${isIn ? 'ENTRADA' : 'SALIDA'} ${idx + 1} · ${esc(e.contract || e.label)}</span>
              <div style="display:flex;gap:4px;">
                <button class="btn btn-sm" data-sub-pick-edge="${esc(e.id)}">⇄ Ver link</button>
                ${peer ? `<button class="btn btn-sm" data-sub-pick-node="${esc(peer.id)}">${isIn ? '← ' : ''}${esc(peer.title)}${isIn ? '' : ' →'}</button>` : ''}
              </div>
            </div>
            <table class="data-table" style="margin-bottom:8px;">
              <thead><tr><th style="width:155px;">Campo · Tipo</th><th>Qué es · De dónde sale · Valores · Para qué sirve</th></tr></thead>
              ${renderFieldRows(spec)}
            </table>
            <div class="sub-label" style="margin-bottom:3px;color:${isIn ? 'var(--ochre)' : 'var(--forest)'};">Ejemplo JSON ${isIn ? 'que entra' : 'que sale'}:</div>
            <pre class="code-box" style="max-height:150px;">${esc(spec.prettySample)}</pre>
          </div>`;
      })
      .join('');
  };

  return `
    <div class="sub-inspect-box">
      <div class="callout callout-teal" style="margin-bottom:10px;">
        <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px;">
          <span class="tag tag-teal">${esc(n.badge)}</span>
          <strong>${esc(n.title)}</strong>
          ${n.subtitle ? `<span style="font-size:12px;color:var(--ink-2);">(${esc(n.subtitle)})</span>` : ''}
        </div>
        <div style="font-size:12.5px;color:var(--ink-1);">${esc(n.plainRole)}</div>
      </div>
      <div class="two-col">
        <div>
          <div class="sub-label" style="color:var(--ochre);">Lo que ENTRA (${inE.length})</div>
          ${renderSubPortCards(inE, 'in')}
        </div>
        <div>
          <div class="sub-label" style="color:var(--forest);">Lo que SALE (${outE.length})</div>
          ${renderSubPortCards(outE, 'out')}
        </div>
      </div>
    </div>`;
}

function bindSubInspectEvents(sub) {
  const root = document.getElementById('sub-inspect-root');
  if (!root) return;
  root.querySelectorAll('[data-sub-pick-node]').forEach((b) =>
    b.addEventListener('click', () => {
      const target = sub.nodes.find((x) => x.id === b.dataset.subPickNode);
      if (!target) return;
      state.subSelection = { type: 'node', node: target };
      subFlowCanvas?.setSelection(target.id, null);
      root.innerHTML = renderSubSelectionDetail(sub);
      bindSubInspectEvents(sub);
    })
  );
  root.querySelectorAll('[data-sub-pick-edge]').forEach((b) =>
    b.addEventListener('click', () => {
      const target = sub.edges.find((x) => x.id === b.dataset.subPickEdge);
      if (!target) return;
      state.subSelection = { type: 'edge', edge: target };
      subFlowCanvas?.setSelection(null, target.id);
      root.innerHTML = renderSubSelectionDetail(sub);
      bindSubInspectEvents(sub);
    })
  );
}

function renderSubdiagramTab(node) {
  const sub = SUBDIAGRAMS[node.subdiagramId];
  const activeSc = sub.scenarios.find((s) => s.id === state.subScenarioId) || sub.scenarios[0];

  return `
    <div class="ctrl-row" style="margin-bottom:8px;">
      <span class="sub-label" style="margin:0;">Simular escenario en este subflujo:</span>
      ${sub.scenarios.map((s) => `<button class="pill ${s.id === activeSc.id ? 'active' : ''}" data-sub-sc="${s.id}">${esc(s.label)}</button>`).join('')}
    </div>
    <div class="callout callout-info" style="margin-bottom:10px;">
      <strong>${esc(activeSc.label)}:</strong> ${esc(activeSc.desc)}
    </div>
    <div class="subdiagram-stage"><canvas id="sub-flow-canvas"></canvas></div>
    <div class="sub-inspect-box" style="font-size:12.5px;color:var(--ink-1);">
      💡 <strong>Este subflujo funciona igual que los flujos principales:</strong> haz clic en cualquier <strong>etapa interna</strong> (o <strong>flecha</strong>) para abrir su subventana completa con <em>📖 Qué hace · ⇄ Contratos E/S (incluyendo los datos que entran desde el flujo padre) · ⚙ Propiedades · ▶ Emular</em>.
    </div>`;
}

function mountSubdiagramCanvas(node) {
  destroySubCanvas();
  const canvasEl = document.getElementById('sub-flow-canvas');
  if (!canvasEl) return;

  const sub = SUBDIAGRAMS[node.subdiagramId];
  const activeSc = sub.scenarios.find((s) => s.id === state.subScenarioId) || sub.scenarios[0];
  const parentCtx = { flowId: state.modal.flowId, nodeId: node.id, title: node.title };

  subFlowCanvas = new NiFiFlowCanvas(canvasEl, sub, {
    onSelectNode: (nid) => openNodeModal(sub.id, nid, null, parentCtx),
    onSelectEdge: (edge) => openEdgeModal(sub.id, edge, parentCtx),
    onOpenEdge: (edge) => openEdgeModal(sub.id, edge, parentCtx)
  });

  subFlowCanvas.setActiveTrace(activeSc.nodes);
}

// =========================================================================
// SUBVENTANA DE LINK (DOBLE CLIC EN FLECHA)
// =========================================================================
function renderEdgeModalContent(flowId, edge) {
  const fromN = getNode(flowId, edge.from);
  const toN = getNode(flowId, edge.to);
  const spec = getEdgeContractSpec(edge);
  const diag = getFlowDiagram(flowId);

  subwinKicker.textContent = `DATOS FLUYENDO POR EL LINK · ${diag.badge || diag.title}`;
  subwinTitle.textContent = `Contrato: ${edge.contract || edge.label}`;

  const parentCtx = state.modal?.parentContext;
  subwinHeaderActions.innerHTML = `
    ${parentCtx ? `<button class="btn btn-primary btn-sm" data-back-subflow="1">← Volver a Pasos internos (${esc(parentCtx.title)})</button>` : ''}
    <button class="btn btn-sm" data-open-node="${fromN.id}" data-open-flow="${flowId}" ${parentCtx ? 'data-keep-parent="1"' : ''}>← ${esc(fromN.title)}</button>
    <button class="btn btn-sm" data-open-node="${toN.id}" data-open-flow="${flowId}" ${parentCtx ? 'data-keep-parent="1"' : ''}>${esc(toN.title)} →</button>
    <button id="btn-modal-close" class="btn btn-sm">✕</button>
  `;

  subwinTabs.innerHTML = `
    <span class="tag tag-blue">Esquema esperado + Paquete real (FlowFile)</span>
    <span style="font-size:12px;color:var(--ink-2);">Arrastra la barra superior para mover</span>
  `;

  subwinBody.innerHTML = `
    <div class="link-visual-flow">
      <div class="link-endpoint"><div class="sub-label" style="color:var(--ochre);margin-bottom:2px;">Origen</div><strong>${esc(fromN.title)}</strong></div>
      <div class="link-wire-pill">──[ ${esc(edge.label || edge.contract)} ]──►</div>
      <div class="link-endpoint"><div class="sub-label" style="color:var(--forest);margin-bottom:2px;">Destino</div><strong>${esc(toN.title)}</strong></div>
    </div>
    <div class="two-col">
      <div>
        <div class="sub-label">Esquema Esperado (Campos del contrato)</div>
        <table class="data-table">
          <thead><tr><th style="width:170px;">Campo · Tipo</th><th>Qué es · De dónde sale · Valores · Para qué sirve</th></tr></thead>
          ${renderFieldRows(spec)}
        </table>
      </div>
      <div>
        <div class="sub-label" style="color:var(--forest);">Paquete JSON fluyendo por este link</div>
        <pre class="code-box" style="max-height:330px;">${esc(spec.prettySample)}</pre>
      </div>
    </div>`;
}

// =========================================================================
// TAB 4: EMULADORES Y CONSOLAS VIVAS
// =========================================================================
function renderPresetEmulator(node, presets) {
  const chosenId = state.emuPresetByNode[node.id] || presets[0].id;
  const p = presets.find((x) => x.id === chosenId) || presets[0];

  return `
    <div class="ctrl-row" style="margin-bottom:10px;">
      <span class="sub-label" style="margin:0;">Caso de prueba a emular:</span>
      ${presets.map((pr) => `<button class="pill ${pr.id === p.id ? 'active' : ''}" data-emu-preset="${pr.id}">▶ ${esc(pr.label)}</button>`).join('')}
      ${node.artifactId ? `<button class="btn btn-sm" style="margin-left:auto;" data-open-art="${node.artifactId}">📄 Ver archivo real</button>` : ''}
    </div>
    <div class="two-col" style="margin-bottom:12px;">
      <div>
        <div class="sub-label" style="color:var(--ochre);">1. Entrada inyectada al componente</div>
        <pre class="code-box" style="max-height:170px;">${esc(JSON.stringify(p.input, null, 2))}</pre>
      </div>
      <div>
        <div class="sub-label" style="color:var(--blue);">2. Ejecución interna paso a paso</div>
        <div style="background:var(--bg-subtle);border:1px solid var(--border);border-radius:8px;padding:10px 12px;font-size:12.5px;color:var(--ink-1);">
          ${p.steps.map((st) => `<div style="margin-bottom:6px;">${esc(st)}</div>`).join('')}
        </div>
      </div>
    </div>
    <div class="sub-label" style="color:var(--forest);">3. Salida generada por puerto (${p.outputs.length} flujo${p.outputs.length > 1 ? 's' : ''})</div>
    <div class="${p.outputs.length > 1 ? 'two-col' : ''}">
      ${p.outputs
        .map((o) => `<div class="port-card out"><div class="port-head"><span class="port-id out">${esc(o.port)}</span></div><pre class="code-box" style="max-height:210px;">${esc(JSON.stringify(o.payload, null, 2))}</pre></div>`)
        .join('')}
    </div>`;
}

function renderJoinAckEmulator() {
  const cases = {
    pdf: { label: 'PDF (3 pasos en flow_runs)', file_id: 'doc-pdf-negocio', version: 1, sinks: ['db-dual', 'db-graph', 'db-parent'] },
    excel: { label: 'Excel (4 pasos en flow_runs)', file_id: 'doc-excel-fuentes', version: 2, sinks: ['db-tabular', 'db-dual', 'db-graph', 'db-parent'] },
    terraform: { label: 'Terraform .tf (3 pasos en flow_runs)', file_id: 'repo-01-infra', version: 1, sinks: ['db-dual', 'db-graph', 'db-parent'] }
  };
  const c = cases[state.joinFileType] || cases.excel;
  const sinkLabels = {
    'db-tabular': 'flow_runs: step_2_sql (Paso 2 · Tablas SQL)',
    'db-parent': 'flow_runs: step_3_parent (Paso 3 · Unidades Padre)',
    'db-dual': 'flow_runs: step_4_dual (Paso 4 · Buscador Híbrido)',
    'db-graph': 'flow_runs: step_5_graph (Paso 5 · Grafo)'
  };
  const ackList = c.sinks.map((s) => ({ sink: s, ok: !!state.joinSinks[s] }));
  const allOk = ackList.every((a) => a.ok);
  const failedSinks = ackList.filter((a) => !a.ok).map((a) => a.sink);

  const outputPayload = allOk
    ? {
        file_id: c.file_id,
        version: c.version,
        all_flags_ok: true,
        sql_update: `UPDATE catalog_files SET status = 'INDEXED', staging_uri = NULL WHERE _id = '${c.file_id}' AND version = ${c.version}`,
        staging_action: 'Purgar Staging temporal (las unidades padre ya viven permanentes en Almacén 5)'
      }
    : {
        file_id: c.file_id,
        version: c.version,
        missing_or_failed: failedSinks,
        all_flags_ok: false,
        sql_update: `UPDATE catalog_files SET status = 'FAILED' WHERE _id = '${c.file_id}' AND version = ${c.version}`,
        next_run: 'Solo re-ejecutas el flujo que falló; Staging se conserva intacto para el reintento'
      };

  return `
    <div class="callout ${allOk ? 'callout-ok' : 'callout-warn'}">
      <strong>Emulador Barrera Join Ack (Flujo 6 · Aplica a TODOS los tipos):</strong> Usa guarda <code>WHERE version = ${c.version}</code> para evitar que un ACK lento de v1 pise v2. Apaga cualquier flag abajo para ver qué ocurre.
    </div>
    <div class="ctrl-row">
      <span class="sub-label" style="margin:0;">Tipo de archivo:</span>
      ${Object.entries(cases).map(([k, v]) => `<button class="pill ${state.joinFileType === k ? 'active' : ''}" data-join-type="${k}">${esc(v.label)}</button>`).join('')}
    </div>
    <div class="ctrl-row">
      <span class="sub-label" style="margin:0;">Simular flags de los flujos independientes:</span>
      ${c.sinks.map((s) => `<button class="pill ${state.joinSinks[s] ? 'on' : 'off'}" data-join-sink="${s}">${state.joinSinks[s] ? '✓ OK:' : '✕ FALLÓ:'} ${esc(sinkLabels[s])}</button>`).join('')}
    </div>
    <div class="two-col">
      <div>
        <div class="sub-label" style="color:var(--ochre);">Flags evaluados (version = v${c.version})</div>
        <table class="data-table">
          <thead><tr><th>Flujo requerido para este tipo</th><th>Estado</th></tr></thead>
          <tbody>${ackList.map((a) => `<tr><td>${esc(sinkLabels[a.sink])}</td><td><span class="tag ${a.ok ? 'tag-forest' : 'tag-crimson'}">${a.ok ? 'TRUE (OK)' : 'FALSE / ERROR'}</span></td></tr>`).join('')}</tbody>
        </table>
      </div>
      <div>
        <div class="sub-label" style="color:${allOk ? 'var(--forest)' : 'var(--crimson)'};">Actualización emitida a catalog_files</div>
        <pre class="code-box">${esc(JSON.stringify(outputPayload, null, 2))}</pre>
      </div>
    </div>`;
}

function renderAstNodeHtml(node, isRoot = false) {
  const attrsHtml = node.attrs
    ? `<div class="ast-attrs">${Object.entries(node.attrs).map(([k, v]) => `<div><strong style="color:var(--blue);">${esc(k)}:</strong> ${esc(Array.isArray(v) ? JSON.stringify(v) : String(v))}</div>`).join('')}</div>`
    : '';
  const childrenHtml = node.children ? node.children.map((ch) => renderAstNodeHtml(ch, false)).join('') : '';
  return `<div class="ast-node ${isRoot ? 'root' : ''}"><div class="ast-head"><span class="ast-type">${esc(node.type)}</span><span class="ast-name">${esc(node.name)}</span></div>${attrsHtml}${childrenHtml}</div>`;
}

function renderAstConsole(kind) {
  const sample = AST_SAMPLES[kind];
  const rawArt = kind === 'dsx' ? getArtifact('doc-dsx-legacy') : getArtifact('repo-03-transform');
  return `
    <div class="callout callout-info"><strong>${esc(sample.title)}</strong> (${esc(sample.language)}) — ${esc(sample.description)}</div>
    <div class="two-col">
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
          <span class="sub-label" style="margin:0;">Entrada: ${esc(rawArt.filename)}</span>
          ${kind === 'multirepo'
            ? `<div style="display:flex;gap:4px;">${RAW_ARTIFACTS.filter((a) => a.world === 'codigo').map((r, i) => `<button class="btn btn-sm" data-open-art="${r.id}">Repo ${i + 1}</button>`).join('')}</div>`
            : `<button class="btn btn-sm" data-open-art="doc-dsx-legacy">Ver completo</button>`}
        </div>
        ${renderRawArtifact(rawArt)}
      </div>
      <div>
        <div class="sub-label" style="color:var(--plum);">Salida: Árbol de Sintaxis Abstracta (AST · 100% Determinista)</div>
        <div class="ast-tree">${renderAstNodeHtml(sample.tree, true)}</div>
      </div>
    </div>`;
}

function renderMetadataConsole() {
  const docs = METADATA_CATALOG_DOCS.filter((d) => {
    if (state.metaFilter === 'PENDING') return d.status === 'PENDING';
    if (state.metaFilter === 'INDEXED') return d.status === 'INDEXED';
    if (state.metaFilter === 'DELETED') return d.status === 'DELETED';
    return true;
  });
  const selDoc = docs.find((d) => d._id === state.metaSelectedDocId) || docs[0] || METADATA_CATALOG_DOCS[0];

  const switcher = `
    <div class="ctrl-row" style="justify-content:space-between;">
      <div class="seg">
        <button class="${state.metaTab === 'catalog' ? 'active' : ''}" data-mtab="catalog">🗂 Tabla 1: catalog_files (Solo datos del archivo)</button>
        <button class="${state.metaTab === 'runs' ? 'active' : ''}" data-mtab="runs">📋 Tabla 2: flow_runs (Avance Pasos 2..5)</button>
      </div>
      ${state.metaTab === 'catalog'
        ? `<div class="ctrl-row" style="margin:0;">
             <button class="pill ${state.metaFilter === 'all' ? 'active' : ''}" data-mfilter="all">Todos (${METADATA_CATALOG_DOCS.length})</button>
             <button class="pill ${state.metaFilter === 'PENDING' ? 'active' : ''}" data-mfilter="PENDING">PENDING (1)</button>
             <button class="pill ${state.metaFilter === 'INDEXED' ? 'active' : ''}" data-mfilter="INDEXED">INDEXED (9)</button>
             <button class="pill ${state.metaFilter === 'DELETED' ? 'active' : ''}" data-mfilter="DELETED">DELETED (1)</button>
           </div>`
        : ''}
    </div>`;

  if (state.metaTab === 'runs') {
    return `
      ${switcher}
      <div class="callout callout-info">
        <strong>Tabla separada <code>flow_runs</code> (escrita SOLO por los Pasos 2, 3, 4 y 5):</strong> el Flujo 1 nunca declara ni toca esta tabla. Cada paso guarda su propio checkpoint <code>(file_id, version, step, result)</code>. El <strong>Paso 6 (Verificador de Cierre)</strong> consulta esta tabla y solo cuando todos los pasos requeridos están en <code>OK</code> cambia <code>catalog_files.status</code> a <code>INDEXED</code>.
      </div>
      <table class="data-table">
        <thead><tr><th>file_id</th><th>version</th><th>step (Paso)</th><th>result</th><th>Detalle / Hora</th></tr></thead>
        <tbody>
          ${FLOW_RUN_CHECKPOINTS.map(
            (r) => `
            <tr>
              <td><code>${esc(r.file_id)}</code></td>
              <td><code>v${r.version}</code></td>
              <td><code>${esc(r.step)}</code></td>
              <td><span class="tag ${r.result === 'OK' ? 'tag-forest' : 'tag-crimson'}">${esc(r.result)}</span></td>
              <td style="font-size:11.5px;color:${r.error ? 'var(--crimson)' : 'var(--ink-2)'};">${esc(r.error || (r.tables_created ? `Tablas: ${r.tables_created.join(', ')}` : r.updated_at))}</td>
            </tr>`
          ).join('')}
        </tbody>
      </table>`;
  }

  return `
    ${switcher}
    <div class="callout callout-teal">
      <strong>Tabla <code>catalog_files</code> (limpia — sin flags de pasos posteriores):</strong> el Flujo 1 solo escribe aquí la identidad del archivo, su huella <code>checksum</code>, <code>version</code>, <code>staging_uri</code> y el semáforo global <code>status</code> (<code>PENDING</code> → <code>INDEXED</code> | <code>FAILED</code> · <code>DELETED</code> → <code>PURGED</code>). El avance individual de los Pasos 2..5 vive aparte en <strong>Tabla 2: <code>flow_runs</code></strong>.
    </div>
    <div style="max-height:220px;overflow-y:auto;margin-bottom:12px;">
      <table class="data-table">
        <thead>
          <tr>
            <th>file_id (PK)</th><th>caso_uso</th><th>origen</th><th>tipo</th><th>v</th><th>checksum</th><th>status</th>
          </tr>
        </thead>
        <tbody>
          ${docs
            .map(
              (d) => `
              <tr style="cursor:pointer;background:${d._id === selDoc._id ? 'var(--blue-soft)' : ''};" data-pick-mdoc="${d._id}">
                <td><code>${esc(d._id)}</code></td>
                <td><code>${esc(d.caso_uso)}</code></td>
                <td>${esc(d.origen)}</td>
                <td><span class="tag ${d.origen === 'Carpeta Código' ? 'tag-blue' : 'tag-ochre'}">${esc(d.tipo)}</span></td>
                <td><code>v${d.version}</code></td>
                <td><code>${esc(d.checksum)}</code></td>
                <td><span class="tag ${d.status === 'INDEXED' ? 'tag-forest' : d.status === 'PENDING' ? 'tag-ochre' : 'tag-crimson'}">${esc(d.status)}</span></td>
              </tr>`
            )
            .join('')}
        </tbody>
      </table>
    </div>
    <div class="two-col">
      <div>
        <div class="sub-label" style="margin-bottom:4px;">Cuándo cambia <code>status</code></div>
        <table class="data-table">
          <thead><tr><th>Valor de status</th><th>Quién lo escribe y por qué</th></tr></thead>
          <tbody>
            <tr><td><span class="tag tag-ochre">PENDING</span></td><td><strong>Paso 1:</strong> archivo nuevo o cambió su huella → habilita Pasos 2..5.</td></tr>
            <tr><td><span class="tag tag-forest">INDEXED</span></td><td><strong>Paso 6:</strong> todos los pasos en <code>flow_runs</code> están OK → mañana Paso 1 lo omite.</td></tr>
            <tr><td><span class="tag tag-crimson">FAILED</span></td><td><strong>Paso 6:</strong> falló un paso o venció el tiempo → permite reintento.</td></tr>
            <tr><td><span class="tag tag-crimson">DELETED → PURGED</span></td><td><strong>Paso 1 → Paso 6:</strong> archivo borrado → Paso 6 limpia las 4 bases.</td></tr>
          </tbody>
        </table>
      </div>
      <div>
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">
          <span class="sub-label" style="margin:0;">Registro JSON en <code>catalog_files</code>: <code>${esc(selDoc._id)}</code></span>
          ${RAW_ARTIFACTS.some((a) => a.id === selDoc._id) ? `<button class="btn btn-sm" data-open-art="${selDoc._id}">📄 Ver archivo</button>` : ''}
        </div>
        <pre class="code-box" style="max-height:190px;">${esc(JSON.stringify(selDoc, null, 2))}</pre>
      </div>
    </div>`;
}

function renderNoOpConsole() {
  return `
    <div class="callout callout-info">
      <strong>Finalizar / Omitir (NO-OP):</strong> Cuando el Flujo 1 confirma <code>checksum_actual == checksum_BD</code> y <code>status == "INDEXED"</code>, corta aquí: los Flujos 2..6 no se ejecutan para este archivo.
    </div>
    <pre class="code-box">${esc(JSON.stringify({ event: 'SKIP_UNCHANGED', file_id: 'doc-pdf-negocio', checksum_match: true, previous_status: 'INDEXED', downstream_flows_triggered: 0, action_taken: 'UPDATE last_seen_at -> STOP_NOOP' }, null, 2))}</pre>`;
}

function renderExcelForkConsole() {
  const excelArt = getArtifact('doc-excel-fuentes');
  const norm = NORMALIZATION_CASES.find((n) => n.id === 'norm-excel');
  return `<div class="two-col"><div><div class="sub-label">Entrada: Excel de Juan (staging_uri)</div>${renderRawArtifact(excelArt)}</div><div><div class="sub-label" style="color:var(--forest);">Salida limpia hacia BD Tabular (SQL)</div><pre class="code-box" style="max-height:280px;">${esc(norm.normalizedJson)}</pre></div></div>`;
}

function renderChunkerConsole() {
  const art = getArtifact(state.chunkArtifactId);
  const raw = artifactToRawText(art);
  const { chunks, warnings } = chunkTextLive(raw, { strategy: state.chunkStrategy, chunkSize: state.chunkSize, overlap: state.chunkOverlap, artifact: art });
  const isCode = art.world === 'codigo';
  const parentUnit = isCode ? 'ARCHIVO_MODULO_CODE (Módulo / Archivo completo)' : 'SECCION_PDF_DOC (Sección / Página completa)';
  const parentId = isCode ? `par_${art.id}_full` : `par_${art.id}_sec1`;
  const hlHtml = chunks.map((c, i) => `<span class="hl-c${i % 4}"><span class="hl-num">#${i + 1}</span>${esc(c.rawText)}</span>\n`).join('');

  return `
    <div class="callout callout-info" style="margin-bottom:10px;">
      <strong>Tipo detectado: ${isCode ? 'CÓDIGO FUENTE' : 'LENGUAJE NATURAL / DOCUMENTO'}</strong> → Frontera de unidad padre: <code>${esc(parentUnit)}</code> (<code>parent_id = ${esc(parentId)}</code>). En modo <strong>+ Context Retrieval (Sobre + LLM)</strong> se añade la cabecera híbrida (metadatos + resumen de 1–2 líneas del LLM local).
    </div>
    <div class="ctrl-row">
      <select id="c-chunk-art" class="select">${RAW_ARTIFACTS.map((a) => `<option value="${a.id}" ${a.id === art.id ? 'selected' : ''}>[${a.world === 'codigo' ? 'CÓDIGO' : 'DOC'} · ${a.format}] ${esc(a.category)}</option>`).join('')}</select>
      <div class="seg">
        <button class="${state.chunkStrategy === 'fixed' ? 'active' : ''}" data-c-strat="fixed">Tamaño Fijo</button>
        <button class="${state.chunkStrategy === 'structural' ? 'active' : ''}" data-c-strat="structural">Por Bloques (${isCode ? 'AST/YAML' : 'Sección'})</button>
        <button class="${state.chunkStrategy === 'contextual' ? 'active' : ''}" data-c-strat="contextual">+ Context Retrieval (Sobre + LLM)</button>
      </div>
      <div class="slider-wrap"><span class="sub-label" style="margin:0;">Tamaño</span><input id="c-chunk-size" type="range" min="110" max="460" step="10" value="${state.chunkSize}" /><span class="slider-num">${state.chunkSize}c</span></div>
    </div>
    ${warnings.length ? `<div class="callout callout-warn"><strong>Alerta:</strong> ${esc(warnings[0])}</div>` : `<div class="callout callout-ok"><strong>Bloques íntegros + Context Retrieval (Sobre + LLM 1–2L) + <code>parent_id</code> listos para <code>chunks_index</code>.</strong></div>`}
    <div class="two-col">
      <div><div class="sub-label">Cortes en vivo (${chunks.length} fragmentos hijos)</div><div class="hl-box">${hlHtml}</div></div>
      <div><div class="sub-label">Salida hacia chunks_index (con parent_id)</div><pre class="code-box" style="max-height:270px;">${esc(JSON.stringify({ chunk_id: chunks[0]?.id, parent_id: parentId, parent_unit: isCode ? 'ARCHIVO_MODULO_CODE' : 'SECCION_PDF', file_id: art.id, caso_uso: 'UC-042', context_retrieval_header: chunks[0]?.contextualHeader || '(apagado — sin cabecera LLM)', text_preview: chunks[0]?.rawText.slice(0, 170) }, null, 2))}</pre></div>
    </div>`;
}

function renderMatcherConsole() {
  const phases = MATCH_PHASES.slice(0, state.matchPhaseCount);
  const animHtml = renderMatchAnimationLab({
    phaseId: state.matchAnimPhase,
    progress: state.matchAnimProgress,
    playing: state.matchAnimPlaying,
    speed: state.matchAnimSpeed
  });
  return `
    ${animHtml}
    <details style="margin-top:14px;border:1px solid var(--border);border-radius:9px;padding:9px 12px;background:var(--bg-subtle);">
      <summary style="cursor:pointer;font-weight:700;font-size:12.4px;color:var(--ink-0);">📋 Resumen completo de cruces (Fases A..D en UC-042)</summary>
      <div style="margin-top:10px;">
        <div class="ctrl-row">
          <span class="sub-label" style="margin:0;">Filtrar fases del cruce:</span>
          ${[1, 2, 3, 4].map((n) => `<button class="pill ${state.matchPhaseCount === n ? 'active' : ''}" data-mphase="${n}">Hasta Fase ${'ABCD'[n - 1]}</button>`).join('')}
        </div>
        <table class="data-table">
          <thead><tr><th>Fase</th><th>SharePoint / AST .dsx</th><th>Carpeta Código / AST</th><th>Regla</th><th>Estado</th></tr></thead>
          <tbody>${phases.flatMap((ph) => ph.matches.map((m) => `<tr><td><span class="tag tag-blue">${esc(ph.phase)}</span></td><td>${esc(m.left)}</td><td><code>${esc(m.right)}</code></td><td>${esc(m.rule)}</td><td><span class="tag ${m.status.includes('DEFECTO') || m.status === 'BLOQUEADO' ? 'tag-crimson' : m.status === 'PENDIENTE' ? 'tag-ochre' : 'tag-forest'}">${esc(m.status)}</span></td></tr>`)).join('')}</tbody>
        </table>
      </div>
    </details>`;
}

function renderSqlConsole() {
  const sheet = getArtifact('doc-excel-fuentes').sheets[0];
  const sheet2Headers = ['campo_nota', 'detalle_acceso', 'responsable'];
  const sheet2Rows = [
    ['VPN requerida', 'Conectar VPN Corporativa antes de consultar Oracle', 'Infraestructura'],
    ['Archivo manual', 'ajustes_finmes.csv se sube el día 2 de cada mes', 'Juan (Negocio)']
  ];
  const map = {
    all: {
      table: 'tbl_fuentes_proactivo_juan (Hoja 1: Fuentes_Datos)',
      sql: 'SELECT * FROM tbl_fuentes_proactivo_juan;',
      headers: sheet.headers,
      rows: sheet.rows
    },
    manual: {
      table: 'tbl_fuentes_proactivo_juan (Hoja 1: filtro manuales)',
      sql: "SELECT * FROM tbl_fuentes_proactivo_juan WHERE usuario_tecnico LIKE '%manual%';",
      headers: sheet.headers,
      rows: sheet.rows.filter((r) => r[3].toLowerCase().includes('manual'))
    },
    oracle: {
      table: 'tbl_fuentes_proactivo_juan (Hoja 1: filtro Oracle)',
      sql: "SELECT * FROM tbl_fuentes_proactivo_juan WHERE ruta_host LIKE 'jdbc:oracle%';",
      headers: sheet.headers,
      rows: sheet.rows.filter((r) => r[1].startsWith('jdbc:oracle'))
    },
    sheet2: {
      table: 'tbl_notas_y_accesos (Hoja 2: Notas_y_Accesos · misma transacción)',
      sql: 'SELECT * FROM tbl_notas_y_accesos;',
      headers: sheet2Headers,
      rows: sheet2Rows
    }
  };
  const q = map[state.sqlFilter] || map.all;
  return `
    <div class="callout callout-teal" style="margin-bottom:10px;">
      <strong>1 tabla SQL por cada hoja (misma transacción):</strong> el Excel <code>02_Fuentes_Proactivo_Juan.xlsx</code> tenía <strong>2 hojas</strong>, así que se crearon <strong>2 tablas SQL independientes</strong> en esta base (<code>tbl_fuentes_proactivo_juan</code> y <code>tbl_notas_y_accesos</code>). Si falla una hoja, se revierte todo el archivo.
    </div>
    <div class="ctrl-row">
      <button class="pill ${state.sqlFilter === 'all' ? 'active' : ''}" data-sql="all">Hoja 1: Fuentes (4)</button>
      <button class="pill ${state.sqlFilter === 'manual' ? 'active' : ''}" data-sql="manual">Hoja 1: Manuales</button>
      <button class="pill ${state.sqlFilter === 'oracle' ? 'active' : ''}" data-sql="oracle">Hoja 1: Oracle</button>
      <button class="pill ${state.sqlFilter === 'sheet2' ? 'active' : ''}" data-sql="sheet2">Hoja 2: Notas_y_Accesos (2)</button>
    </div>
    <div class="sub-label" style="margin-bottom:4px;">Tabla consultada: <code>${esc(q.table)}</code></div>
    <pre class="code-box" style="margin-bottom:10px;color:var(--blue);">${esc(q.sql)}</pre>
    <table class="data-table"><thead><tr>${q.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${q.rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}

function renderDualIndexConsole() {
  const anat = DUAL_INDEX_ANATOMY;
  const ex = anat.examples[state.dualExampleKey] || anat.examples.pdf;
  const corpus = buildCorpusIndex(RAW_ARTIFACTS, state.dualContextual);
  const search = runHybridSearch(corpus, state.dualQuery, { alpha: state.dualAlpha, topK: 5, threshold: 0.05 });

  const headerControls = `
    <div class="ctrl-row" style="justify-content:space-between;">
      <div class="seg">
        <button class="${state.dualViewMode === 'rag_compare' ? 'active' : ''}" data-dual-mode="rag_compare">🧩 Context vs. Parent (Antes/Después)</button>
        <button class="${state.dualViewMode === 'anatomy' ? 'active' : ''}" data-dual-mode="anatomy">🗄 Tabla chunks_index + 3 Índices</button>
        <button class="${state.dualViewMode === 'search' ? 'active' : ''}" data-dual-mode="search">🔍 Runtime: BM25(TF×IDF) + HNSW</button>
      </div>
      ${state.dualViewMode !== 'search'
        ? `<div class="ctrl-row" style="margin:0;">
             <span class="sub-label" style="margin:0;">Fuente:</span>
             <button class="pill ${state.dualExampleKey === 'pdf' ? 'active' : ''}" data-dual-ex="pdf">Lenguaje Natural (PDF)</button>
             <button class="pill ${state.dualExampleKey === 'terraform' ? 'active' : ''}" data-dual-ex="terraform">Código (Terraform .tf)</button>
           </div>`
        : ''}
    </div>`;

  // MODO 1: COMPARATIVA AUTOCONTENIDA CONTEXT RETRIEVAL + PARENT DOCUMENT RETRIEVAL (GAP-02, GAP-03, GAP-07)
  if (state.dualViewMode === 'rag_compare') {
    const pr = ex.parentRetrievedRuntime;
    return `
      ${headerControls}
      <div class="callout callout-info" style="margin-bottom:12px;">
        <strong>${esc(ex.label)}:</strong> ${esc(ex.parentUnitExplain)}
      </div>
      <div class="two-col" style="margin-bottom:12px;">
        <div class="port-card in">
          <div class="port-head"><span class="port-id in">1. CHUNK SIN CONTEXT RETRIEVAL</span><span class="tag tag-crimson">Falla búsqueda</span></div>
          <pre class="code-box" style="margin-bottom:6px;">${esc(ex.chunkWithoutContext)}</pre>
          <div style="font-size:12px;color:var(--crimson);"><strong>Por qué falla:</strong> ${esc(ex.whyWithoutContextFails)}</div>
        </div>
        <div class="port-card out">
          <div class="port-head"><span class="port-id out">2. CHUNK CON CONTEXT RETRIEVAL (Sobre + LLM 1–2L)</span><span class="tag tag-forest">Indexado en chunks_index</span></div>
          <pre class="code-box" style="margin-bottom:6px;">${esc(ex.record.text)}</pre>
          <div style="font-size:12px;color:var(--ink-1);"><strong>Cómo se construyó:</strong> ${esc(ex.contextHeaderOrigin)}</div>
        </div>
      </div>
      <div class="port-card out" style="border-left-color:var(--blue);background:var(--blue-soft);">
        <div class="port-head">
          <span class="tag tag-blue">3. EN RUNTIME (CONSUMO) → PARENT DOCUMENT RETRIEVAL vía <code>parent_id = ${esc(pr.parent_id)}</code></span>
          <span class="tag tag-teal">${esc(pr.parent_unit)}</span>
        </div>
        <p style="margin:4px 0 8px;font-size:12.4px;color:var(--ink-1);"><strong>Por qué no basta con el chunk solo:</strong> ${esc(pr.whyNotChunkAlone)}</p>
        <pre class="code-box" style="background:#fff;max-height:185px;">${esc(pr.fullParentText)}</pre>
      </div>`;
  }

  // MODO 2: ANATOMÍA DE LA TABLA chunks_index (CON parent_id) + 3 ÍNDICES
  if (state.dualViewMode === 'anatomy') {
    return `
      ${headerControls}
      <div class="callout callout-info" style="margin-bottom:12px;">
        <strong>Tabla <code>${esc(anat.tableName)}</code> (con <code>parent_id</code>):</strong> 1 fila por fragmento pequeño (optimizado para encontrar coincidencias) que apunta por <code>parent_id</code> a su unidad padre completa en el <strong>Almacén 5 (Documentos Padre y Código)</strong>.
      </div>
      <div class="two-col" style="margin-bottom:14px;">
        <div>
          <div class="sub-label">1. Esquema de la tabla <code>${esc(anat.tableName)}</code></div>
          <table class="data-table">
            <thead><tr><th>Columna</th><th>Tipo</th><th>Para qué sirve</th></tr></thead>
            <tbody>${anat.columns.map((c) => `<tr><td><code>${esc(c.name)}</code></td><td><span class="tag tag-neutral">${esc(c.type)}</span></td><td>${esc(c.role)}</td></tr>`).join('')}</tbody>
          </table>
          <div class="sub-label" style="margin-top:10px;">Los 3 índices creados sobre esta tabla</div>
          <table class="data-table">
            <thead><tr><th>Índice</th><th>Columna</th><th>Propósito</th></tr></thead>
            <tbody>${anat.indexes.map((ix) => `<tr><td><strong>${esc(ix.name)}</strong></td><td><code>${esc(ix.column)}</code></td><td>${esc(ix.purpose)}</td></tr>`).join('')}</tbody>
          </table>
        </div>
        <div>
          <div class="sub-label" style="color:var(--blue);">2. Fila real insertada — ${esc(ex.label)}</div>
          <pre class="code-box" style="max-height:190px;margin-bottom:10px;">${esc(JSON.stringify(ex.record, null, 2))}</pre>

          <div class="sub-label" style="color:var(--ochre);">Índice A · Tabla Invertida BM25 (tf, doc_len)</div>
          <table class="data-table" style="margin-bottom:10px;">
            <thead><tr><th>Término exacto</th><th>Postings (chunk_id, tf, len)</th></tr></thead>
            <tbody>${ex.bm25Postings.map((p) => `<tr><td><code>${esc(p.term)}</code></td><td><code>${esc(p.postings)}</code></td></tr>`).join('')}</tbody>
          </table>

          <div class="sub-label" style="color:var(--plum);">Índice B · Vecinos Vectoriales HNSW</div>
          <table class="data-table">
            <thead><tr><th>Vecino cercano</th><th>Archivo</th><th>Similitud</th></tr></thead>
            <tbody>${ex.vectorNeighbors.map((v) => `<tr><td><code>${esc(v.id)}</code></td><td>${esc(v.file)}</td><td><span class="tag tag-forest">${esc(v.sim)}</span></td></tr>`).join('')}</tbody>
          </table>
        </div>
      </div>`;
  }

  // MODO 3: CÁLCULO EN RUNTIME (CONSUMO) — BM25(TF×IDF) + HNSW + EXPANSIÓN PARENT_ID (GAP-06, GAP-12)
  const wVec = Math.round(state.dualAlpha * 100);
  const wBm25 = 100 - wVec;
  return `
    ${headerControls}
    <div class="callout callout-teal" style="margin-bottom:10px;">
      <strong>Cálculo en tiempo de consulta (Consumo):</strong> Aquí sí se evalúa <code>BM25 = Σ IDF(término) × f(tf, doc_len/avgdl)</code> usando el corpus completo (<code>N=${corpus.N}</code> chunks, <code>avgdl=${Math.round(corpus.avgdl)}</code> tokens) y se fusiona con similitud coseno HNSW: <code>Score = ${wBm25}%·BM25 + ${wVec}%·HNSW</code>. Cada hit devuelve su <code>parent_id</code> para leer la sección/archivo completo en Almacén 5.
      <br/><strong>Qué hace el botón Context Retrieval (ON/OFF):</strong> al apagarlo, se quita la cabecera de 1–2 líneas de cada chunk y verás cómo los archivos YAML/Terraform bajan de ranking ante preguntas de negocio.
    </div>
    <div class="ctrl-row">
      <input id="c-dual-q" class="input" style="flex:1;min-width:210px;" value="${esc(state.dualQuery)}" />
      <div class="slider-wrap"><span class="sub-label" style="margin:0;">BM25 (${wBm25}%) ↔ HNSW (${wVec}%)</span><input id="c-dual-alpha" type="range" min="0" max="1" step="0.05" value="${state.dualAlpha}" /></div>
      <button id="c-dual-ctx" class="pill ${state.dualContextual ? 'on' : 'off'}">${state.dualContextual ? '● Context Retrieval: ON' : '○ Context Retrieval: OFF'}</button>
    </div>
    <table class="data-table">
      <thead><tr><th>#</th><th>Archivo</th><th>parent_id (→ Almacén 5)</th><th>Híbrido</th><th>HNSW (Vec)</th><th>BM25 (TF×IDF)</th><th>Fragmento encontrado</th></tr></thead>
      <tbody>${search.topResults.map((r, i) => `<tr><td><strong>#${i + 1}</strong></td><td><button class="btn btn-sm" data-open-art="${r.doc.artifactId}">${esc(r.doc.artifactName)}</button></td><td><code>par_${esc(r.doc.artifactId)}</code></td><td><span class="tag tag-forest">${r.hybridScore.toFixed(2)}</span></td><td><code>${r.cosine.toFixed(2)}</code></td><td><code>${r.bm25Norm.toFixed(2)}</code></td><td style="font-size:11.5px;">${esc(r.doc.indexedText.slice(0, 115))}...</td></tr>`).join('')}</tbody>
    </table>`;
}

function renderParentAndCodeStoreConsole() {
  const ex = DUAL_INDEX_ANATOMY.examples[state.parentExampleKey] || DUAL_INDEX_ANATOMY.examples.pdf;
  const pr = ex.parentRetrievedRuntime;

  const tabsHtml = `
    <div class="ctrl-row" style="justify-content:space-between;">
      <div class="seg">
        <button class="${state.parentStoreTab === 'parents' ? 'active' : ''}" data-ps-tab="parents">📚 Expansión Parent Document (get_parent)</button>
        <button class="${state.parentStoreTab === 'grep' ? 'active' : ''}" data-ps-tab="grep">🏷️ Señalización title + Vecinos 1-hop</button>
      </div>
      ${state.parentStoreTab === 'parents'
        ? `<div class="ctrl-row" style="margin:0;">
             <button class="pill ${state.parentExampleKey === 'pdf' ? 'active' : ''}" data-ps-ex="pdf">Padre PDF (Sección/Pág)</button>
             <button class="pill ${state.parentExampleKey === 'terraform' ? 'active' : ''}" data-ps-ex="terraform">Padre Código (Módulo/Archivo)</button>
           </div>`
        : ''}
    </div>`;

  if (state.parentStoreTab === 'parents') {
    return `
      ${tabsHtml}
      <div class="callout callout-info">
        <strong>Almacén 5 — Parent Document Store + File Store de Código:</strong> Sobrevive después de que el Flujo 6 purga la Zona Staging temporal. Permite expandir cualquier <code>parent_id</code> recuperado por el Índice Dual hacia su unidad completa (Sección/Página en lenguaje natural vs. Módulo/Archivo completo en código).
      </div>
      <div class="two-col">
        <div>
          <div class="sub-label" style="color:var(--ochre);">Lo que pide el Verificador (desde Índice Dual)</div>
          <pre class="code-box">${esc(JSON.stringify({ operation: 'get_parent', parent_id: pr.parent_id, triggered_by_chunk: ex.record.chunk_id, why: pr.whyNotChunkAlone }, null, 2))}</pre>
        </div>
        <div>
          <div class="sub-label" style="color:var(--forest);">Unidad Padre completa devuelta (${esc(pr.parent_unit)})</div>
          <pre class="code-box" style="max-height:240px;">${esc(pr.fullParentText)}</pre>
        </div>
      </div>`;
  }

  const termInput = (state.grepTerm || '').trim();
  const terms = termInput.toLowerCase().split(/[,\s]+/).filter((t) => t.length >= 2);
  const sampleParents = [
    { parent_id: 'par_pdf_sec1', role: 'PRIMARY_RRF', title: 'Sección 1: Alcance y Fuentes de Cartera (UC-042)', source: '01_Negocio.pdf', via: 'RRF rank #1' },
    { parent_id: 'par_pdf_sec2', role: 'PRIMARY_RRF', title: 'Sección 2: Reglas de Negocio RN-01 y RN-02', source: '01_Negocio.pdf', via: 'RRF rank #2' },
    { parent_id: 'par_repo01_fn1', role: 'GRAPH_1HOP', title: 'module.uc042_data_zone (bucket dev_raw_cartera)', source: 'uc042_cartera.tf', via: 'UC-042 ─[DESPLIEGA]→ repo-01' },
    { parent_id: 'par_repo03_trf', role: 'GRAPH_1HOP', title: 'trf_mora_ponderada (filtro EST_CTA=C)', source: 'trf_mora_ponderada.yaml', via: 'RN-01 ─[IMPL]→ repo-03' }
  ].map((p) => {
    const tl = p.title.toLowerCase();
    const matched = terms.filter((t) => tl.includes(t));
    const level = matched.length >= 2 ? 'ALTA_INFLUENCIA' : (matched.length === 1 ? 'MEDIA_INFLUENCIA' : 'CONTEXTO_BASE');
    return { ...p, matched, level };
  });
  return `
    ${tabsHtml}
    <div class="callout callout-teal" style="margin-bottom:10px;">
      <strong>Opción B (en sync con <code>:4180</code>):</strong> Consumo ya no usa <code>grep</code> hardcodeado. En su lugar, evalúa tus <code>expanded_terms</code> sobre <code>parent_store.title</code> para señalizar qué padres tienen mayor influencia (<strong>sin descartar ninguno</strong>) y expande <strong>Padres Vecinos 1-hop</strong> vía aristas del Grafo, enviando el <strong>100% del contenido sin recortes</strong> al LLM.
    </div>
    <div class="ctrl-row">
      <label class="sub-label" style="margin:0;">expanded_terms:</label>
      <input id="c-grep-in" class="input" style="width:260px;" value="${esc(state.grepTerm)}" placeholder="ej. uc-042 cartera rn-01" />
      ${['uc-042 cartera rn-01', 'dev_raw_cartera uc042', 'mora ponderada', 'COD_SUC'].map((t) => `<button class="pill ${state.grepTerm === t ? 'active' : ''}" data-grep-p="${t}">${t}</button>`).join('')}
    </div>
    <table class="data-table">
      <thead><tr><th>parent_id</th><th>Rol</th><th>title</th><th>Señal influencia</th><th>Matches</th><th>Origen / Arista</th></tr></thead>
      <tbody>${sampleParents.map((p) => `<tr><td><code>${esc(p.parent_id)}</code></td><td><code>${esc(p.role)}</code></td><td>${esc(p.title)}</td><td><strong>${esc(p.level)}</strong></td><td>${p.matched.length ? p.matched.map((m) => `<code>${esc(m)}</code>`).join(' ') : '—'}</td><td>${esc(p.via)}</td></tr>`).join('')}</tbody>
    </table>`;
}

function renderGraphStoreConsole() {
  let pct = 68;
  if (state.graphPrRepo03) pct += 16;
  if (state.graphPrRepo02) pct += 10;
  const layerLabels = [
    { key: 'pdf', label: '1. PDF Negocio' },
    { key: 'excel', label: '2. + Excel Juan' },
    { key: 'dsx', label: '3. + Job .dsx / Transcript' },
    { key: 'code', label: '4. + 4 Repos Código DEV' }
  ];
  return `
    <div class="ctrl-row" style="margin-bottom:8px;">
      <span class="sub-label" style="margin:0;">Construir el Grafo por capas (GraphRAG):</span>
      ${layerLabels.map((l) => `<button class="pill ${state.graphLayers[l.key] ? 'on' : 'off'}" data-g-layer="${l.key}">${state.graphLayers[l.key] ? '●' : '○'} ${esc(l.label)}</button>`).join('')}
    </div>
    ${renderLayeredGraphSvg(state.graphLayers)}
    <div class="ctrl-row">
      <span class="tag ${pct >= 90 ? 'tag-forest' : 'tag-ochre'}">Avance DEV: ${pct}%</span>
      <button class="pill ${state.graphPrRepo03 ? 'on' : 'off'}" data-g-pr="pr3">${state.graphPrRepo03 ? '✓' : '⚡'} Simular PR repo-03 (+COD_SUC!=999)</button>
      <button class="pill ${state.graphPrRepo02 ? 'on' : 'off'}" data-g-pr="pr2">${state.graphPrRepo02 ? '✓' : '⚡'} Simular PR repo-02 (+ajustes SFTP)</button>
    </div>
    <table class="data-table">
      <thead><tr><th>Relación / Contradicción en Grafo</th><th>Evidencia</th><th>Estado DEV</th></tr></thead>
      <tbody>
        <tr><td><strong>Cadena AST Multi-Repo</strong> (repo-01 → 02 → 03 → 04)</td><td>SingleFileAST[]</td><td><span class="tag tag-forest">CONECTADO</span></td></tr>
        <tr><td><strong>Filtro COD_SUC != '999'</strong></td><td>JobAST + Transcript vs PDF/repo-03</td><td>${state.graphPrRepo03 ? '<span class="tag tag-forest">CERRADO POR PR</span>' : '<span class="tag tag-crimson">CONTRADICCIÓN ABIERTA</span>'}</td></tr>
        <tr><td><strong>ajustes_finmes.csv</strong></td><td>Excel Juan + JobAST vs PDF/repo-02</td><td>${state.graphPrRepo02 ? '<span class="tag tag-forest">SFTP ACTIVO</span>' : '<span class="tag tag-crimson">CONTRADICCIÓN ABIERTA</span>'}</td></tr>
        <tr><td><strong>T_OFICINAS_MAESTRO</strong></td><td>PDF + JobAST vs Notas María/repo-02</td><td><span class="tag tag-ochre">PENDIENTE SPRINT 2</span></td></tr>
      </tbody>
    </table>`;
}

function renderConsumptionConsole() {
  const sim = simulateConsumptionRun(RAW_ARTIFACTS, state.consumeQuery, state.consumeSwitches, state.consumeFrontId);
  const col = sim.score >= 85 ? 'var(--forest)' : sim.score >= 55 ? 'var(--ochre)' : 'var(--crimson)';
  return `
    <div class="ctrl-row">
      <div class="seg">${RUNTIME_SCENARIOS.map((sc) => `<button class="${sc.id === state.consumeFrontId ? 'active' : ''}" data-c-front="${sc.id}">${esc(sc.front)}</button>`).join('')}</div>
      <input id="c-rt-query" class="input" style="flex:1;min-width:210px;" value="${esc(state.consumeQuery)}" />
      <span class="tag" style="color:${col};border-color:${col};background:#fff;">Cobertura: ${sim.score}%</span>
    </div>
    <div class="ctrl-row">
      <span class="sub-label" style="margin:0;">Almacenes activos:</span>
      ${DESIGN_BLOCKS.map((b) => `<button class="pill ${state.consumeSwitches[b.id] ? 'on' : 'off'}" data-c-sw="${b.id}">${state.consumeSwitches[b.id] ? '●' : '○'} ${esc(b.label)}</button>`).join('')}
    </div>
    <div class="callout ${sim.score >= 85 ? 'callout-ok' : 'callout-warn'}" style="margin-bottom:14px;">
      <strong>Respuesta consolidada (generada sobre Unidades Padre completas + citas):</strong> ${esc(sim.answerText)}
    </div>
    <div class="sub-label" style="color:var(--crimson);">Contradicciones Detectadas entre Fuentes (Peso Equitativo)</div>
    <table class="data-table">
      <thead><tr><th>Tema en conflicto</th><th>Postura A (con cita)</th><th>Postura B (con cita)</th><th>Por qué ocurre</th></tr></thead>
      <tbody>
        ${CONTRADICTIONS_REPORT.map(
          (c) => `
          <tr>
            <td><strong>${esc(c.topic)}</strong></td>
            <td><div style="margin-bottom:4px;">${esc(c.sourceA.claim)}</div><button class="btn btn-sm" data-open-art="${c.sourceA.id}">📄 ${esc(c.sourceA.label)}</button></td>
            <td><div style="margin-bottom:4px;">${esc(c.sourceB.claim)}</div><button class="btn btn-sm" data-open-art="${c.sourceB.id}">📄 ${esc(c.sourceB.label)}</button></td>
            <td style="font-size:11.5px;color:var(--ink-1);">${esc(c.reason)}</td>
          </tr>`
        ).join('')}
      </tbody>
    </table>`;
}

function renderFlowRunStepConsole(node) {
  const stepMap = {
    'f2-flag': { step: 'step_2_sql', label: 'Paso 2 (Tablas SQL)', extra: ", tables_created = ['tbl_fuentes_proactivo_juan', 'tbl_notas_y_accesos']" },
    'f5-flag': { step: 'step_3_parent', label: 'Paso 3 (Unidades Padre y Código)', extra: '' },
    'f3-flag': { step: 'step_4_dual', label: 'Paso 4 (Buscador Híbrido)', extra: '' },
    'f4-flag': { step: 'step_5_graph', label: 'Paso 5 (Grafo / GraphRAG)', extra: '' }
  };
  const info = stepMap[node.id];
  const upsertSql = `INSERT INTO flow_runs (file_id, version, step, result${info.step === 'step_2_sql' ? ', tables_created' : ''})\nVALUES ('doc-excel-fuentes', 2, '${info.step}', 'OK'${info.step === 'step_2_sql' ? ", ARRAY['tbl_fuentes_proactivo_juan', 'tbl_notas_y_accesos']" : ''})\nON CONFLICT (file_id, version, step) DO UPDATE SET result = 'OK'${info.extra};`;

  return `
    <div class="callout callout-teal" style="margin-bottom:10px;">
      <strong>Tabla separada <code>flow_runs</code> (en la MISMA BD operacional que <code>catalog_files</code>, NO otra BD):</strong> separar "qué archivos existen" (<code>catalog_files</code>) de "qué paso ya terminó" (<code>flow_runs</code>) evita que los Pasos 2, 3, 4 y 5 se pisen al correr en paralelo. <strong>¿Quién lee esta tabla después?</strong> (1) <strong>Este mismo paso</strong> para saltar archivos ya en OK y reintentar solo los FAILED, (2) <strong>Paso 6</strong> para cerrar a <code>INDEXED</code> y saber qué tablas SQL purgar si el archivo se borra, y (3) <strong>Consumo</strong> para descubrir qué tablas SQL consultar.
    </div>
    <div class="sub-label" style="margin-bottom:4px;">Escritura exacta ejecutada por este bloque</div>
    <pre class="code-box" style="margin-bottom:12px;color:var(--blue);">${esc(upsertSql)}</pre>
    <div class="sub-label" style="margin-bottom:4px;">Estado actual de Tabla 2: <code>flow_runs</code> (fila resaltada = este paso)</div>
    <table class="data-table">
      <thead><tr><th>file_id</th><th>version</th><th>step</th><th>result</th><th>Detalle / Tablas creadas</th></tr></thead>
      <tbody>
        ${FLOW_RUN_CHECKPOINTS.map(
          (r) => `
          <tr style="${r.step === info.step ? 'background:var(--blue-soft);font-weight:600;' : ''}">
            <td><code>${esc(r.file_id)}</code></td>
            <td><code>v${r.version}</code></td>
            <td><code>${esc(r.step)}</code></td>
            <td><span class="tag ${r.result === 'OK' ? 'tag-forest' : 'tag-crimson'}">${esc(r.result)}</span></td>
            <td style="font-size:11.5px;color:${r.error ? 'var(--crimson)' : 'var(--ink-2)'};">${esc(r.error || (r.tables_created ? `Tablas: ${r.tables_created.join(', ')}` : r.updated_at))}</td>
          </tr>`
        ).join('')}
      </tbody>
    </table>`;
}

function renderIndexAnatomyConsole(nodeId) {
  const anat = DUAL_INDEX_ANATOMY.examples.terraform;
  if (nodeId === 'ck-idx-btree') {
    return `
      <div class="callout callout-teal" style="margin-bottom:10px;">
        <strong>¿Qué es un Índice B-Tree y cómo se ve por dentro?</strong> Es un árbol ordenado (igual al índice clásico de cualquier base SQL) sobre las llaves <code>(caso_uso, file_id, version)</code>. <strong>Entra:</strong> las llaves de cada chunk. <strong>Para qué sirve:</strong> filtrar al instante por proyecto (<code>WHERE caso_uso = 'UC-042'</code>) y ejecutar <code>DELETE WHERE file_id = 'repo-01-infra'</code> en milisegundos al llegar v2 o una purga.
      </div>
      <div class="two-col">
        <div>
          <div class="sub-label" style="color:var(--ochre);">Qué entra (Llaves del archivo)</div>
          <pre class="code-box">${esc(JSON.stringify({ caso_uso: 'UC-042', file_id: 'repo-01-infra', version: 1, chunks: [{ chunk_id: 'chk_repo01_fn1_1', parent_id: 'par_repo01_fn1_uc042_tf' }, { chunk_id: 'chk_repo01_fn1_2', parent_id: 'par_repo01_fn1_uc042_tf' }] }, null, 2))}</pre>
        </div>
        <div>
          <div class="sub-label" style="color:var(--forest);">Cómo luce el Índice B-Tree por dentro</div>
          <table class="data-table">
            <thead><tr><th>Llave ordenada (caso_uso, file_id)</th><th>Filas apuntadas en chunks_index</th></tr></thead>
            <tbody>
              <tr><td><code>("UC-042", "doc-pdf-negocio")</code></td><td><code>[chk_pdf_sec2_1, chk_pdf_sec2_2]</code></td></tr>
              <tr style="background:var(--blue-soft);"><td><code>("UC-042", "repo-01-infra")</code></td><td><code>[chk_repo01_fn1_1, chk_repo01_fn1_2]</code></td></tr>
              <tr><td><code>("UC-042", "repo-02-ingesta")</code></td><td><code>[chk_repo02_fn1_1]</code></td></tr>
            </tbody>
          </table>
        </div>
      </div>`;
  }
  if (nodeId === 'ck-idx-bm25') {
    return `
      <div class="callout callout-info" style="margin-bottom:10px;">
        <strong>¿Qué es un Índice Invertido BM25 y cómo se ve por dentro?</strong> Es como el índice alfabético al final de un libro: en vez de recorrer texto por texto, guarda cada <strong>palabra/código técnico</strong> apuntando a los chunks donde aparece, su frecuencia (<code>tf</code>) y el largo del chunk (<code>doc_len</code>). En Consumo se multiplica por <code>IDF</code> (palabras raras como <code>dev_raw_cartera_uc042</code> pesan mucho más que "de" o "el").
      </div>
      <div class="two-col">
        <div>
          <div class="sub-label" style="color:var(--ochre);">Qué entra (desde 3a Tokenizador Léxico)</div>
          <pre class="code-box">${esc(JSON.stringify({ file_id: 'repo-01-infra', chunks: [{ chunk_id: 'chk_repo01_fn1_1', doc_len: 34, postings: [{ term: 'dev_raw_cartera_uc042', tf: 1 }, { term: 'svc_cartera_ro', tf: 1 }] }] }, null, 2))}</pre>
        </div>
        <div>
          <div class="sub-label" style="color:var(--forest);">Cómo luce la Tabla Invertida BM25 por dentro</div>
          <table class="data-table">
            <thead><tr><th>Término (Palabra / Código)</th><th>Lista de Postings (chunk_id, tf, doc_len)</th></tr></thead>
            <tbody>
              ${anat.bm25Postings.map((p) => `<tr><td><code>${esc(p.term)}</code></td><td style="font-size:11.5px;"><code>${esc(p.postings)}</code></td></tr>`).join('')}
            </tbody>
          </table>
        </div>
      </div>`;
  }
  return `
    <div class="callout callout-info" style="margin-bottom:10px;">
      <strong>¿Qué es un Índice Vectorial HNSW y cómo se ve por dentro?</strong> HNSW (*Hierarchical Navigable Small World*) es un <strong>grafo de vecinos cercanos</strong> sobre vectores numéricos (<code>float[1024]</code>). <strong>Entra:</strong> el vector de cada chunk generado por el modelo de embeddings. <strong>Cómo funciona:</strong> conecta cada vector con los chunks cuyo significado es más parecido (similitud coseno cercana a 1.0), permitiendo encontrar respuestas aunque el usuario use palabras distintas a las del código.
    </div>
    ${renderEmbeddings2dSvg()}
    <div class="two-col">
      <div>
        <div class="sub-label" style="color:var(--ochre);">Qué entra (desde 3b Generador de Vectores)</div>
        <pre class="code-box">${esc(JSON.stringify({ file_id: 'repo-01-infra', vector_dim: 1024, chunks: [{ chunk_id: 'chk_repo01_fn1_1', vector_preview: [0.0681, -0.0914, 0.1945, -0.0422, '...', 0.113] }] }, null, 2))}</pre>
      </div>
      <div>
        <div class="sub-label" style="color:var(--forest);">Cómo luce el Grafo de Vecinos HNSW (para chk_repo01_fn1_1)</div>
        <table class="data-table">
          <thead><tr><th>Vecino más cercano en el grafo</th><th>Archivo / Significado</th><th>Similitud Coseno</th></tr></thead>
          <tbody>
            ${anat.vectorNeighbors.map((v) => `<tr><td><code>${esc(v.id)}</code></td><td style="font-size:12px;">${esc(v.file)}</td><td><span class="tag tag-forest">${esc(v.sim)}</span></td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </div>`;
}

function renderNodeEmulateTab(flowId, node) {
  if (['ck-idx-btree', 'ck-idx-bm25', 'ck-idx-hnsw'].includes(node.id)) {
    return renderIndexAnatomyConsole(node.id);
  }
  if (['f2-flag', 'f3-flag', 'f4-flag', 'f5-flag'].includes(node.id)) {
    return renderFlowRunStepConsole(node);
  }
  const extractorVisualMap = {
    'f4-ext-pdf': 'pdf',
    'f4-ext-excel': 'excel',
    'f4-ext-dsx': 'dsx',
    'f4-ext-code': 'code'
  };
  const visualPrefix = extractorVisualMap[node.id] ? renderExtractorVisualSvg(extractorVisualMap[node.id]) : '';
  const presets = getPresetsForNode(node.id);
  const canon = resolveCanonicalId(node.id);

  if (presets) {
    const html = renderPresetEmulator(node, presets);
    if (canon === 'proc-repos') return `${visualPrefix}${html}<div style="margin-top:14px;">${renderAstConsole('multirepo')}</div>`;
    return `${visualPrefix}${html}`;
  }
  if (canon === 'node-join-ack') return renderJoinAckEmulator();
  if (canon === 'node-noop') return renderNoOpConsole();
  if (canon === 'proc-dsx') return `${visualPrefix}${renderAstConsole('dsx')}`;
  if (canon === 'db-metadata') return renderMetadataConsole();
  if (canon === 'proc-excel') return renderExcelForkConsole();
  if (canon === 'prep-chunker') return renderChunkerConsole();
  if (canon === 'prep-matcher' || node.id === 'mt-det' || node.id === 'mt-conf') return renderMatcherConsole();
  if (canon === 'db-tabular') return renderSqlConsole();
  if (canon === 'db-dual') return renderDualIndexConsole();
  if (canon === 'db-mirror') return renderParentAndCodeStoreConsole();
  if (canon === 'db-graph') return renderGraphStoreConsole();
  if (flowId === 'consumption') return renderConsumptionConsole();

  const diag = getFlowDiagram(flowId);
  const rawIn = diag.edges.filter((e) => e.to === node.id);
  const rawOut = diag.edges.filter((e) => e.from === node.id);
  const inE = rawIn.length ? rawIn : getInheritedBoundaryEdges(flowId, node.id, 'in').map((x) => x.edge);
  const outE = rawOut.length ? rawOut : getInheritedBoundaryEdges(flowId, node.id, 'out').map((x) => x.edge);
  return `
    ${visualPrefix}
    <div class="callout callout-info"><strong>Emulación de etapa (${esc(node.title)}):</strong> ${esc(node.plainRole)}</div>
    <div class="two-col">
      <div>
        <div class="sub-label" style="color:var(--ochre);">Entrada recibida${!rawIn.length && inE.length ? ' (desde flujo padre)' : ''}</div>
        ${inE.length ? inE.map((e) => `<pre class="code-box" style="margin-bottom:8px;">${esc(getEdgeContractSpec(e).prettySample)}</pre>`).join('') : '<pre class="code-box">{ "trigger": "POLL_CATALOG_FILES" }</pre>'}
      </div>
      <div>
        <div class="sub-label" style="color:var(--forest);">Salida emitida${!rawOut.length && outE.length ? ' (hacia flujo padre)' : ''}</div>
        ${outE.length ? outE.map((e) => `<pre class="code-box" style="margin-bottom:8px;">${esc(getEdgeContractSpec(e).prettySample)}</pre>`).join('') : '<pre class="code-box">{ "status": "OK", "version_guard": true }</pre>'}
      </div>
    </div>`;
}

// =========================================================================
// RENDER PRINCIPAL DEL EDITOR DE STAGE
// =========================================================================
function renderSubwindow() {
  destroySubCanvas();

  if (!state.modal) {
    subwindow.classList.add('hidden');
    modalBackdrop.classList.add('hidden');
    return;
  }

  subwindow.classList.remove('hidden');
  modalBackdrop.classList.remove('hidden');

  if (state.modal.kind === 'edge') {
    renderEdgeModalContent(state.modal.flowId, state.modal.edge);
    bindSubwindowEvents();
    return;
  }

  const { flowId, id } = state.modal;
  const node = getNode(flowId, id);
  const diag = getFlowDiagram(flowId);
  const canon = resolveCanonicalId(id);

  const consBridgeMap = {
    'db-metadata': 'c-db-metadata', 'db-tabular': 'c-db-tabular', 'db-dual': 'c-db-dual', 'db-graph': 'c-db-graph', 'db-mirror': 'c-db-mirror'
  };
  const prodFlowBridgeMap = {
    'c-db-metadata': { flowId: 'flow-metadata', nodeId: 'f1-db-meta' },
    'c-db-tabular': { flowId: 'flow-tabular', nodeId: 'f2-db-sql' },
    'c-db-dual': { flowId: 'flow-dual', nodeId: 'f3-db-dual' },
    'c-db-graph': { flowId: 'flow-graph-match', nodeId: 'f4-db-graph' },
    'c-db-mirror': { flowId: 'flow-parent-store', nodeId: 'f5-db-parent' }
  };

  const parentCtx = state.modal.parentContext;
  subwinKicker.textContent = `${parentCtx ? `SUBFLUJO · ${parentCtx.title}` : (diag.badge || 'CONSUMO DE DATOS')} · ${node.badge}`;
  subwinTitle.textContent = node.title;

  subwinHeaderActions.innerHTML = `
    ${parentCtx ? `<button class="btn btn-primary btn-sm" data-back-subflow="1">← Volver a Pasos internos (${esc(parentCtx.title)})</button>` : ''}
    ${!parentCtx && flowId !== 'consumption' && consBridgeMap[canon] ? `<button class="btn btn-primary btn-sm" data-bridge-cons="${consBridgeMap[canon]}">Ver en Consumo →</button>` : ''}
    ${flowId === 'consumption' && prodFlowBridgeMap[id] ? `<button class="btn btn-sm" data-bridge-prod-flow="${prodFlowBridgeMap[id].flowId}" data-bridge-prod-node="${prodFlowBridgeMap[id].nodeId}">← Ver en Producción</button>` : ''}
    <button id="btn-modal-close" class="btn btn-sm" title="Cerrar (Esc)">✕</button>
  `;

  const hasDataPreview = !!getTablePreviewConfig(node.id);
  const hasStageAnim = hasStageAnimation(node.id);
  subwinTabs.innerHTML = `
    <div class="seg">
      <button class="${state.modal.tab === 'overview' ? 'active' : ''}" data-modal-tab="overview">📖 Qué hace</button>
      ${hasStageAnim ? `<button class="${state.modal.tab === 'animate' ? 'active' : ''}" data-modal-tab="animate">🎬 Animar</button>` : ''}
      ${hasDataPreview ? `<button class="${state.modal.tab === 'preview' ? 'active' : ''}" data-modal-tab="preview">🗄️ Vista de Datos</button>` : ''}
      <button class="${state.modal.tab === 'logic' ? 'active' : ''}" data-modal-tab="logic">🧠 Cómo funciona</button>
      <button class="${state.modal.tab === 'contracts' ? 'active' : ''}" data-modal-tab="contracts">⇄ Contratos E/S</button>
      <button class="${state.modal.tab === 'config' ? 'active' : ''}" data-modal-tab="config">⚙ Propiedades</button>
      <button class="${state.modal.tab === 'emulate' ? 'active' : ''}" data-modal-tab="emulate">▶ Emular</button>
      ${node.subdiagramId ? `<button class="${state.modal.tab === 'subdiagram' ? 'active' : ''}" data-modal-tab="subdiagram">⊞ Pasos internos</button>` : ''}
    </div>
    <span style="font-size:11.5px;color:var(--ink-2);">Arrastra la barra superior para mover</span>
  `;

  if (state.modal.tab === 'overview') {
    subwinBody.innerHTML = renderNodeOverviewTab(flowId, node);
  } else if (state.modal.tab === 'animate' && hasStageAnim) {
    subwinBody.innerHTML = renderStageAnimationLab(node.id, {
      progress: state.stageAnimProgress,
      playing: state.stageAnimPlaying,
      speed: state.stageAnimSpeed
    });
  } else if (state.modal.tab === 'preview' && hasDataPreview) {
    subwinBody.innerHTML = renderNodeDataPreviewTab(node);
  } else if (state.modal.tab === 'logic') {
    subwinBody.innerHTML = renderNodeLogicTab(flowId, node);
  } else if (state.modal.tab === 'subdiagram' && node.subdiagramId) {
    subwinBody.innerHTML = renderSubdiagramTab(node);
    mountSubdiagramCanvas(node);
  } else if (state.modal.tab === 'config') {
    subwinBody.innerHTML = renderStageConfigTab(node);
  } else if (state.modal.tab === 'emulate') {
    subwinBody.innerHTML = renderNodeEmulateTab(flowId, node);
  } else {
    subwinBody.innerHTML = renderNodeContractsTab(flowId, node);
  }

  bindSubwindowEvents();
}

function bindSubwindowEvents() {
  const closeBtn = document.getElementById('btn-modal-close');
  if (closeBtn) closeBtn.addEventListener('click', closeModal);

  subwindow.querySelectorAll('[data-modal-tab]').forEach((b) =>
    b.addEventListener('click', () => {
      if (state.modal?.kind === 'node') {
        if (b.dataset.modalTab !== 'emulate') stopMatchAnimTimer();
        if (b.dataset.modalTab !== 'animate') stopStageAnimTimer();
        if (b.dataset.modalTab === 'animate') state.stageAnimProgress = 0;
        state.modal.tab = b.dataset.modalTab;
        renderSubwindow();
      }
    })
  );

  subwindow.querySelectorAll('[data-ma-phase]').forEach((b) =>
    b.addEventListener('click', () => {
      stopMatchAnimTimer();
      state.matchAnimPhase = b.dataset.maPhase;
      state.matchAnimProgress = 0;
      renderSubwindow();
    })
  );

  subwindow.querySelectorAll('[data-ma-speed]').forEach((b) =>
    b.addEventListener('click', () => {
      state.matchAnimSpeed = Number(b.dataset.maSpeed);
      subwindow.querySelectorAll('[data-ma-speed]').forEach((x) => x.classList.toggle('active', x === b));
    })
  );

  subwindow.querySelectorAll('[data-ma-jump]').forEach((b) =>
    b.addEventListener('click', () => {
      stopMatchAnimTimer();
      state.matchAnimProgress = Number(b.dataset.maJump);
      syncMatchAnimCanvasUI();
    })
  );

  subwindow.querySelectorAll('[data-ma-action]').forEach((b) =>
    b.addEventListener('click', () => {
      const act = b.dataset.maAction;
      if (act === 'reset') {
        stopMatchAnimTimer();
        state.matchAnimProgress = 0;
        syncMatchAnimCanvasUI();
      } else if (act === 'toggle') {
        if (state.matchAnimPlaying) {
          stopMatchAnimTimer();
        } else {
          if (state.matchAnimProgress >= 0.995) state.matchAnimProgress = 0;
          startMatchAnimTimer();
        }
      }
    })
  );

  const maSlicer = document.getElementById('ma-slicer');
  if (maSlicer) {
    maSlicer.addEventListener('input', (ev) => {
      stopMatchAnimTimer();
      state.matchAnimProgress = Number(ev.target.value) / 1000;
      syncMatchAnimCanvasUI();
    });
  }

  if (document.getElementById('match-anim-canvas')) {
    requestAnimationFrame(() => syncMatchAnimCanvasUI());
  }

  subwindow.querySelectorAll('[data-sa-speed]').forEach((b) =>
    b.addEventListener('click', () => {
      state.stageAnimSpeed = Number(b.dataset.saSpeed);
      subwindow.querySelectorAll('[data-sa-speed]').forEach((x) => x.classList.toggle('active', x === b));
    })
  );

  subwindow.querySelectorAll('[data-sa-jump]').forEach((b) =>
    b.addEventListener('click', () => {
      stopStageAnimTimer();
      state.stageAnimProgress = Number(b.dataset.saJump);
      syncStageAnimCanvasUI();
    })
  );

  subwindow.querySelectorAll('[data-sa-action]').forEach((b) =>
    b.addEventListener('click', () => {
      const act = b.dataset.saAction;
      if (act === 'reset') {
        stopStageAnimTimer();
        state.stageAnimProgress = 0;
        syncStageAnimCanvasUI();
      } else if (act === 'toggle') {
        if (state.stageAnimPlaying) {
          stopStageAnimTimer();
        } else {
          if (state.stageAnimProgress >= 0.995) state.stageAnimProgress = 0;
          startStageAnimTimer();
        }
      }
    })
  );

  const saSlicer = document.getElementById('sa-slicer');
  if (saSlicer) {
    saSlicer.addEventListener('input', (ev) => {
      stopStageAnimTimer();
      state.stageAnimProgress = Number(ev.target.value) / 1000;
      syncStageAnimCanvasUI();
    });
  }

  if (document.getElementById('stage-anim-canvas')) {
    requestAnimationFrame(() => syncStageAnimCanvasUI());
  }

  subwindow.querySelectorAll('[data-emu-preset]').forEach((b) =>
    b.addEventListener('click', () => {
      if (state.modal?.kind === 'node') {
        state.emuPresetByNode[state.modal.id] = b.dataset.emuPreset;
        renderSubwindow();
      }
    })
  );

  subwindow.querySelectorAll('[data-preview-table]').forEach((b) =>
    b.addEventListener('click', () => {
      if (state.modal?.kind === 'node') {
        state.previewTableByNode[state.modal.id] = b.dataset.previewTable;
        renderSubwindow();
      }
    })
  );

  const previewSearch = document.getElementById('db-preview-search');
  if (previewSearch && state.modal?.kind === 'node') {
    previewSearch.addEventListener('input', (ev) => {
      const nodeId = state.modal.id;
      const val = ev.target.value;
      state.previewFilterByNode[nodeId] = val;
      const cfg = getTablePreviewConfig(nodeId);
      if (!cfg) return;
      const activeId = state.previewTableByNode[nodeId] || cfg.defaultTable || cfg.resolvedTables[0].id;
      const tbl = cfg.resolvedTables.find((t) => t.id === activeId) || cfg.resolvedTables[0];
      const res = renderPreviewTableRowsHtml(tbl, val, cfg.highlightStep);
      const tbody = document.getElementById('db-preview-tbody');
      const cnt = document.getElementById('db-preview-count');
      if (tbody) tbody.innerHTML = res.html;
      if (cnt) cnt.innerHTML = `Mostrando <strong>${res.count}</strong> de <strong>${res.total}</strong> filas · <code>${esc(tbl.name)}</code>`;
    });
  }

  subwindow.querySelectorAll('[data-join-type]').forEach((b) =>
    b.addEventListener('click', () => { state.joinFileType = b.dataset.joinType; renderSubwindow(); })
  );
  subwindow.querySelectorAll('[data-join-sink]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.joinSink;
      state.joinSinks[k] = !state.joinSinks[k];
      renderSubwindow();
    })
  );

  subwindow.querySelectorAll('[data-sub-sc]').forEach((b) =>
    b.addEventListener('click', () => {
      state.subScenarioId = b.dataset.subSc;
      const node = getNode(state.modal.flowId, state.modal.id);
      const sub = SUBDIAGRAMS[node.subdiagramId];
      state.subSelection = { type: 'edge', edge: sub.edges[sub.edges.length - 1] || sub.edges[0] };
      renderSubwindow();
    })
  );

  subwindow.querySelectorAll('[data-back-subflow]').forEach((b) =>
    b.addEventListener('click', () => {
      const ctx = state.modal?.parentContext;
      if (ctx) openNodeModal(ctx.flowId, ctx.nodeId, 'subdiagram');
    })
  );

  subwindow.querySelectorAll('[data-open-node]').forEach((b) =>
    b.addEventListener('click', () =>
      openNodeModal(b.dataset.openFlow, b.dataset.openNode, null, b.dataset.keepParent ? state.modal?.parentContext : null)
    )
  );

  subwindow.querySelectorAll('[data-bridge-cons]').forEach((b) =>
    b.addEventListener('click', () => {
      switchDiagram('consumption');
      openNodeModal('consumption', b.dataset.bridgeCons);
    })
  );
  subwindow.querySelectorAll('[data-bridge-prod-flow]').forEach((b) =>
    b.addEventListener('click', () => {
      switchDiagram('production');
      document.getElementById(`card-${b.dataset.bridgeProdFlow}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      openNodeModal(b.dataset.bridgeProdFlow, b.dataset.bridgeProdNode);
    })
  );

  subwindow.querySelectorAll('[data-open-art]').forEach((b) =>
    b.addEventListener('click', () => openDrawer(b.dataset.openArt))
  );

  subwindow.querySelectorAll('[data-mtab]').forEach((b) =>
    b.addEventListener('click', () => { state.metaTab = b.dataset.mtab; renderSubwindow(); })
  );
  subwindow.querySelectorAll('[data-mfilter]').forEach((b) =>
    b.addEventListener('click', () => { state.metaFilter = b.dataset.mfilter; renderSubwindow(); })
  );
  subwindow.querySelectorAll('[data-pick-mdoc]').forEach((tr) =>
    tr.addEventListener('click', () => { state.metaSelectedDocId = tr.dataset.pickMdoc; renderSubwindow(); })
  );

  const cArt = document.getElementById('c-chunk-art');
  if (cArt) cArt.addEventListener('change', (e) => { state.chunkArtifactId = e.target.value; renderSubwindow(); });
  subwindow.querySelectorAll('[data-c-strat]').forEach((b) =>
    b.addEventListener('click', () => { state.chunkStrategy = b.dataset.cStrat; renderSubwindow(); })
  );
  const cSize = document.getElementById('c-chunk-size');
  if (cSize) cSize.addEventListener('input', (e) => { state.chunkSize = Number(e.target.value); renderSubwindow(); });

  subwindow.querySelectorAll('[data-sql]').forEach((b) =>
    b.addEventListener('click', () => { state.sqlFilter = b.dataset.sql; renderSubwindow(); })
  );

  subwindow.querySelectorAll('[data-dual-mode]').forEach((b) =>
    b.addEventListener('click', () => { state.dualViewMode = b.dataset.dualMode; renderSubwindow(); })
  );
  subwindow.querySelectorAll('[data-dual-ex]').forEach((b) =>
    b.addEventListener('click', () => { state.dualExampleKey = b.dataset.dualEx; renderSubwindow(); })
  );

  subwindow.querySelectorAll('[data-ps-tab]').forEach((b) =>
    b.addEventListener('click', () => { state.parentStoreTab = b.dataset.psTab; renderSubwindow(); })
  );
  subwindow.querySelectorAll('[data-ps-ex]').forEach((b) =>
    b.addEventListener('click', () => { state.parentExampleKey = b.dataset.psEx; renderSubwindow(); })
  );

  const dQ = document.getElementById('c-dual-q');
  if (dQ) {
    dQ.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      state.dualQuery = e.target.value;
      renderSubwindow();
      const nx = document.getElementById('c-dual-q');
      if (nx) { nx.focus(); nx.setSelectionRange(pos, pos); }
    });
  }
  const dA = document.getElementById('c-dual-alpha');
  if (dA) dA.addEventListener('input', (e) => { state.dualAlpha = Number(e.target.value); renderSubwindow(); });
  const dCtx = document.getElementById('c-dual-ctx');
  if (dCtx) dCtx.addEventListener('click', () => { state.dualContextual = !state.dualContextual; renderSubwindow(); });

  const gIn = document.getElementById('c-grep-in');
  if (gIn) {
    gIn.addEventListener('input', (e) => {
      const pos = e.target.selectionStart;
      state.grepTerm = e.target.value;
      renderSubwindow();
      const nx = document.getElementById('c-grep-in');
      if (nx) { nx.focus(); nx.setSelectionRange(pos, pos); }
    });
  }
  subwindow.querySelectorAll('[data-grep-p]').forEach((b) =>
    b.addEventListener('click', () => { state.grepTerm = b.dataset.grepP; renderSubwindow(); })
  );

  subwindow.querySelectorAll('[data-mphase]').forEach((b) =>
    b.addEventListener('click', () => { state.matchPhaseCount = Number(b.dataset.mphase); renderSubwindow(); })
  );

  subwindow.querySelectorAll('[data-g-layer]').forEach((b) =>
    b.addEventListener('click', () => {
      const k = b.dataset.gLayer;
      state.graphLayers[k] = !state.graphLayers[k];
      renderSubwindow();
    })
  );
  subwindow.querySelectorAll('[data-g-pr]').forEach((b) =>
    b.addEventListener('click', () => {
      if (b.dataset.gPr === 'pr3') state.graphPrRepo03 = !state.graphPrRepo03;
      else state.graphPrRepo02 = !state.graphPrRepo02;
      renderSubwindow();
    })
  );

  subwindow.querySelectorAll('[data-c-front]').forEach((b) =>
    b.addEventListener('click', () => {
      state.consumeFrontId = b.dataset.cFront;
      state.consumeQuery = RUNTIME_SCENARIOS.find((x) => x.id === state.consumeFrontId).query;
      renderSubwindow();
    })
  );
  const rtQ = document.getElementById('c-rt-query');
  if (rtQ) rtQ.addEventListener('input', (e) => { state.consumeQuery = e.target.value; });
  subwindow.querySelectorAll('[data-c-sw]').forEach((b) =>
    b.addEventListener('click', () => {
      state.consumeSwitches[b.dataset.cSw] = !state.consumeSwitches[b.dataset.cSw];
      renderSubwindow();
    })
  );
}

// =========================================================================
// MONTAJE DE LOS 6 LIENZOS APILADOS (PRODUCCIÓN) + ONBOARDING NOVATO
// =========================================================================
function destroyProdCanvases() {
  for (const cv of prodCanvases.values()) cv.destroy();
  prodCanvases.clear();
}

function mountStackedProductionFlows() {
  destroyProdCanvases();
  const isSimple = state.viewMode === 'simple';

  const heroHtml = `
    <section class="plain-hero-bar">
      <div class="plain-hero-top">
        <div>
          <strong style="font-family:var(--serif);font-size:15.5px;color:var(--ink-0);">Cómo leer este laboratorio (en 2 líneas)</strong>
          <p style="margin:3px 0 0;font-size:12.6px;color:var(--ink-1);">
            Tomamos <strong>documentos de SharePoint</strong> (PDFs, Excels, actas, jobs antiguos) y <strong>4 carpetas de código</strong> del proyecto <strong>UC-042</strong>, y los procesamos en <strong>6 pasos independientes</strong> (con el Paso 5 dividido en <strong>5A por archivo</strong> y <strong>5B por proyecto</strong>, desacoplados por BD) para cruzar ambos mundos. <strong>Haz clic en cualquier caja</strong> para ver en palabras simples qué hace.
          </p>
        </div>
        <span class="tag ${isSimple ? 'tag-teal' : 'tag-blue'}">${isSimple ? 'Vista Simple (sin jerga)' : 'Vista Técnica (nombres de ingeniería)'}</span>
      </div>
      <div class="status-legend-bar" aria-label="Estados del campo status">
        <strong style="color:var(--ink-0);">Semáforo <code>status</code>:</strong>
        <span class="status-legend-item"><span class="tag tag-ochre">PENDING</span> Paso 1 (nuevo/editado → Pasos 2..5)</span>
        <span class="status-legend-item"><span class="tag tag-forest">INDEXED</span> Paso 6 (todo OK → mañana se omite)</span>
        <span class="status-legend-item"><span class="tag tag-crimson">FAILED</span> Paso 6 (falló → reintentar)</span>
        <span class="status-legend-item"><span class="tag tag-crimson">DELETED</span> Paso 1 (borrado) → <span class="tag tag-neutral">PURGED</span> Paso 6 (limpio)</span>
      </div>
      <div class="plain-details-row">
        <details>
          <summary>📘 Si es tu primera vez: escenario UC-042 y 3 conceptos clave</summary>
          <div class="glossary-strip">
            <div class="glossary-box">
              <strong>1. Fragmento (Chunk) vs. Texto Completo (Padre)</strong>
              Buscamos sobre fragmentos cortos para acertar rápido, pero al responder leemos el bloque completo (en PDF es la sección/página; en código es el módulo/archivo entero) guardado en el Paso 5.
            </div>
            <div class="glossary-box">
              <strong>2. Contexto previo (Context Retrieval)</strong>
              Antes de indexar un fragmento, se le agrega una cabecera corta de 1–2 líneas explicando de qué trata, para que una pregunta de negocio encuentre código técnico.
            </div>
            <div class="glossary-box">
              <strong>3. Pasos independientes</strong>
              El Paso 1 detecta qué cambió. Los Pasos 2, 3, 4 y 5 procesan cada uno su destino y marcan su check. El Paso 6 cierra como "Listo" o borra archivos eliminados.
            </div>
          </div>
        </details>
        <details>
          <summary>🧑‍💻 Para el desarrollador: qué configuras tú vs. qué hace el sistema</summary>
          <div class="builder-guide-grid">
            <div class="builder-col">
              <strong style="color:var(--ochre);">🧑‍💻 Configuras tú (manual):</strong>
              <ul>
                <li>Nombre del proyecto (<code>UC-042</code>), rutas de carpetas y qué extensiones lee cada conector.</li>
                <li>Modelos locales (resumen/embeddings/extracción), tamaño de corte y qué pasos exige cada tipo de archivo.</li>
              </ul>
            </div>
            <div class="builder-col">
              <strong style="color:var(--teal);">⚙️ Calcula el sistema (automático):</strong>
              <ul>
                <li>Huella de cambios (SHA-256), copia temporal, detección de borrados, tablas limpias, índices de búsqueda, relaciones y contradicciones.</li>
              </ul>
            </div>
          </div>
        </details>
      </div>
    </section>`;

  stackedStage.innerHTML =
    heroHtml +
    PRODUCTION_FLOWS.map((flow, idx) => {
      const pc = PLAIN_FLOW_COPY[flow.id];
      const fTitle = isSimple && pc ? pc.title : flow.title;
      const fSub = isSimple && pc ? pc.subtitle : flow.subtitle;
      const fTarget = isSimple && pc ? pc.targetStore : flow.targetStore;
      const seqLabel =
        flow.id === 'flow-graph-match'
          ? (isSimple
              ? 'Desacoplado por BD · Paso 5B arranca leyendo TODOS los archivos acumulados en graph_facts_staging'
              : 'Desacoplado por tabla graph_facts_staging · 5A termina en Target DB, 5B inicia en Source DB (SELECT * WHERE caso_uso)')
          : (isSimple
              ? 'Paso independiente · Lee solo los pendientes de la Lista de Control'
              : 'Flujo independiente · Lee cola desde catalog_files (WHERE version = V)');
      return `
    ${idx > 0 ? `<div class="flow-seq-connector"><span>↓ ${seqLabel}</span></div>` : ''}
    <section id="card-${flow.id}" class="flow-card">
      <div class="flow-card-head">
        <div>
          <div class="flow-card-title-row">
            <span class="flow-order-pill">${isSimple ? `PASO ${flow.order}` : `FLUJO ${flow.order}`}</span>
            <h2 class="flow-card-title">${esc(fTitle)}</h2>
            <span class="tag tag-forest">${esc(fTarget)}</span>
          </div>
          <p class="flow-card-sub">${esc(fSub)}</p>
        </div>
        <div class="zoom-controls">
          <button class="btn btn-sm" data-fzoom="out" data-fid="${flow.id}" title="Alejar">−</button>
          <button class="btn btn-sm" data-fzoom="fit" data-fid="${flow.id}" title="Ajustar">Ajustar</button>
          <button class="btn btn-sm" data-fzoom="in" data-fid="${flow.id}" title="Acercar">+</button>
        </div>
      </div>
      <div class="flow-card-canvas-wrap" style="height:${flow.canvasHeight}px;">
        <canvas id="canvas-${flow.id}"></canvas>
      </div>
    </section>`;
    }).join('');

  for (const flow of PRODUCTION_FLOWS) {
    const el = document.getElementById(`canvas-${flow.id}`);
    const disp = getDisplayDiagram(flow.id);
    const cv = new NiFiFlowCanvas(el, disp, {
      wheelNeedsModifier: true,
      onSelectNode: (nodeId) => openNodeModal(flow.id, nodeId),
      onSelectEdge: (edge) => showEdgeToast(flow.id, edge),
      onOpenEdge: (edge) => openEdgeModal(flow.id, edge)
    });
    prodCanvases.set(flow.id, cv);
  }

  stackedStage.querySelectorAll('[data-fzoom]').forEach((b) => {
    b.addEventListener('click', () => {
      const cv = prodCanvases.get(b.dataset.fid);
      if (!cv) return;
      if (b.dataset.fzoom === 'in') cv.zoomBy(1.15);
      else if (b.dataset.fzoom === 'out') cv.zoomBy(0.86);
      else cv.fitToView();
    });
  });
}

function renderTopBar() {
  if (state.diagramId === 'production') {
    const isSimple = state.viewMode === 'simple';
    tracePillsRoot.innerHTML = PRODUCTION_FLOWS.map((f, i) => {
      const lbl = isSimple && PLAIN_FLOW_COPY[f.id] ? PLAIN_FLOW_COPY[f.id].shortLabel : f.shortLabel;
      return `<button class="pill ${i === 0 ? 'active' : ''}" data-jump-flow="${f.id}">${esc(lbl)}</button>`;
    }).join('');
    traceHintRoot.textContent = isSimple
      ? '6 pasos independientes (5A por archivo + 5B por proyecto). Haz clic en cualquier caja para ver qué hace.'
      : 'Vista Técnica: Flujos independientes ETL (1..4, 5A Target Staging, 5B Source→Grafo, 6 Join Ack/Purga).';

    tracePillsRoot.querySelectorAll('[data-jump-flow]').forEach((b) => {
      b.addEventListener('click', () => {
        tracePillsRoot.querySelectorAll('[data-jump-flow]').forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        document.getElementById(`card-${b.dataset.jumpFlow}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    });
    return;
  }

  const trace = CONSUMPTION_DIAGRAM.traces.find((t) => t.id === state.activeConsTraceId) || CONSUMPTION_DIAGRAM.traces[0];
  tracePillsRoot.innerHTML = CONSUMPTION_DIAGRAM.traces
    .map((t) => `<button class="pill ${t.id === trace.id ? 'active' : ''}" data-trace-id="${t.id}">${esc(t.label)}</button>`)
    .join('');
  traceHintRoot.textContent = trace.desc;

  tracePillsRoot.querySelectorAll('[data-trace-id]').forEach((b) => {
    b.addEventListener('click', () => {
      state.activeConsTraceId = b.dataset.traceId;
      const tr = CONSUMPTION_DIAGRAM.traces.find((x) => x.id === state.activeConsTraceId);
      hideEdgeToast();
      consCanvas?.setActiveTrace(tr.nodes);
      renderTopBar();
    });
  });
}

function switchViewMode(mode) {
  if (state.viewMode === mode) return;
  state.viewMode = mode;
  document.querySelectorAll('[data-view-mode]').forEach((b) => b.classList.toggle('active', b.dataset.viewMode === mode));
  closeModal();
  hideEdgeToast();
  mountStackedProductionFlows();
  if (consCanvas) {
    consCanvas.setDiagram(getDisplayDiagram('consumption'), true);
    const tr = CONSUMPTION_DIAGRAM.traces.find((x) => x.id === state.activeConsTraceId) || CONSUMPTION_DIAGRAM.traces[0];
    consCanvas.setActiveTrace(tr.nodes);
  }
  renderTopBar();
}

function switchDiagram(diagramId) {
  state.diagramId = diagramId;
  closeModal();
  hideEdgeToast();

  document.querySelectorAll('.diag-tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.diagram === diagramId);
  });

  const consHost = ensureConsumptionE2EHost();
  consCanvasEl?.parentElement?.classList.toggle('mode-consumption', diagramId === 'consumption');
  if (diagramId === 'production') {
    stopConsE2ETimer();
    stackedStage.classList.remove('hidden');
    consCanvasEl.classList.add('hidden');
    if (consHost) consHost.classList.add('hidden');
    for (const cv of prodCanvases.values()) cv.resize(true);
  } else {
    stackedStage.classList.add('hidden');
    if (consHost) consHost.classList.remove('hidden');
    consCanvasEl.classList.remove('hidden');
    if (!consCanvas) {
      consCanvas = new NiFiFlowCanvas(consCanvasEl, getDisplayDiagram('consumption'), {
        wheelNeedsModifier: false,
        onSelectNode: (nodeId) => openNodeModal('consumption', nodeId),
        onSelectEdge: (edge) => showEdgeToast('consumption', edge),
        onOpenEdge: (edge) => openEdgeModal('consumption', edge)
      });
    } else {
      consCanvas.setDiagram(getDisplayDiagram('consumption'), true);
      consCanvas.resize(true);
    }
    const tr = CONSUMPTION_DIAGRAM.traces.find((x) => x.id === state.activeConsTraceId) || CONSUMPTION_DIAGRAM.traces[0];
    consCanvas.setActiveTrace(tr.nodes);
    requestAnimationFrame(() => {
      consCanvas?.resize(true);
      const det = consHost?.querySelector('.cons-e2e-details');
      if (det?.open) syncConsE2EUI();
    });
  }

  renderTopBar();
}

function init() {
  mountStackedProductionFlows();
  initDraggableSubwindow();

  document.querySelectorAll('.diag-tab').forEach((btn) =>
    btn.addEventListener('click', () => switchDiagram(btn.dataset.diagram))
  );
  document.querySelectorAll('[data-view-mode]').forEach((btn) =>
    btn.addEventListener('click', () => switchViewMode(btn.dataset.viewMode))
  );

  document.getElementById('btn-zoom-in').addEventListener('click', () => {
    if (state.diagramId === 'consumption') consCanvas?.zoomBy(1.16);
    else for (const cv of prodCanvases.values()) cv.zoomBy(1.12);
  });
  document.getElementById('btn-zoom-out').addEventListener('click', () => {
    if (state.diagramId === 'consumption') consCanvas?.zoomBy(0.86);
    else for (const cv of prodCanvases.values()) cv.zoomBy(0.89);
  });
  document.getElementById('btn-zoom-fit').addEventListener('click', () => {
    if (state.diagramId === 'consumption') consCanvas?.fitToView();
    else for (const cv of prodCanvases.values()) cv.fitToView();
  });

  modalBackdrop.addEventListener('click', closeModal);
  document.getElementById('drawer-close').addEventListener('click', closeDrawer);
  drawerBackdrop.addEventListener('click', closeDrawer);
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!drawer.classList.contains('hidden')) closeDrawer();
      else closeModal();
    }
  });

  renderTopBar();
}

init();
