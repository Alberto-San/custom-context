// Lienzo Interactivo estilo Apache NiFi / IBM DataStage (Light Theme Académico)
// Mejoras:
// - Etiquetas de links dibujadas DESPUÉS de los nodos (capa superior) para evitar recortes/solapamientos
// - Soporte de canales limpios (routeTop, routeBottom, routeAboveMid) para cero "spaghetti" sobre cajas
// - Curvas bidireccionales separadas (Lookup Catálogo ↔ Planificador y Verificador ↔ grep Código)
// - Clic y doble clic en nodos abre el Editor de Stage (DataStage); doble clic en links abre el FlowFile JSON

export class NiFiFlowCanvas {
  constructor(canvas, diagram, { onSelectNode, onSelectEdge, onOpenEdge, wheelNeedsModifier = false } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onSelectNode = onSelectNode || (() => {});
    this.onSelectEdge = onSelectEdge || (() => {});
    this.onOpenEdge = onOpenEdge || (() => {});
    this.wheelNeedsModifier = wheelNeedsModifier;

    this.selectedNodeId = null;
    this.selectedEdgeId = null;
    this.hoveredNodeId = null;
    this.hoveredEdgeId = null;
    this.edgeGeoms = [];

    this.cam = { x: 0, y: 0, zoom: 1 };
    this.isPanning = false;
    this.lastMouse = { x: 0, y: 0 };
    this.phase = 0;
    this.pulseBoost = 0;
    this.destroyed = false;

    this.setDiagram(diagram, false);
    this.bindEvents();
    this.resize(true);
    this.loop();
  }

  setDiagram(diagram, shouldFit = true) {
    this.diagram = diagram;
    this.nodes = diagram.nodes;
    this.edges = diagram.edges;
    this.lanes = diagram.lanes;
    this.worldW = diagram.worldW;
    this.worldH = diagram.worldH;
    this.activeNodeSet = new Set(this.nodes.map((n) => n.id));
    this.selectedEdgeId = null;
    if (shouldFit) this.fitToView();
  }

  setSelection(nodeId, edgeId = null) {
    this.selectedNodeId = nodeId;
    this.selectedEdgeId = edgeId;
  }

  setActiveTrace(nodeIds) {
    this.activeNodeSet = new Set(nodeIds);
    this.pulseBoost = 1.0;
  }

  fitToView() {
    if (!this.width || !this.height) return;
    const padX = 22;
    const padY = 18;
    const zx = (this.width - padX * 2) / this.worldW;
    const zy = (this.height - padY * 2) / this.worldH;
    this.cam.zoom = Math.max(0.42, Math.min(1.18, Math.min(zx, zy)));
    this.cam.x = (this.width - this.worldW * this.cam.zoom) / 2;
    this.cam.y = (this.height - this.worldH * this.cam.zoom) / 2;
  }

  zoomBy(factor) {
    const cx = this.width / 2;
    const cy = this.height / 2;
    const oldZ = this.cam.zoom;
    const newZ = Math.max(0.4, Math.min(1.9, oldZ * factor));
    this.cam.x = cx - ((cx - this.cam.x) / oldZ) * newZ;
    this.cam.y = cy - ((cy - this.cam.y) / oldZ) * newZ;
    this.cam.zoom = newZ;
  }

  resize(doFit = false) {
    if (!this.canvas || this.destroyed) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(360, Math.floor(rect.width));
    const h = Math.max(300, Math.floor(rect.height));
    if (this.canvas.width !== w * dpr || this.canvas.height !== h * dpr) {
      this.canvas.width = w * dpr;
      this.canvas.height = h * dpr;
    }
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    if (doFit) this.fitToView();
  }

  s2w(sx, sy) {
    return {
      x: (sx - this.cam.x) / this.cam.zoom,
      y: (sy - this.cam.y) / this.cam.zoom
    };
  }

  hitNode(sx, sy) {
    const p = this.s2w(sx, sy);
    for (let i = this.nodes.length - 1; i >= 0; i--) {
      const n = this.nodes[i];
      if (p.x >= n.x - n.w / 2 && p.x <= n.x + n.w / 2 && p.y >= n.y - n.h / 2 && p.y <= n.y + n.h / 2) {
        return n;
      }
    }
    return null;
  }

  hitEdge(sx, sy) {
    const p = this.s2w(sx, sy);
    let best = null;
    let bestDist = 14;
    for (const g of this.edgeGeoms) {
      if (g.labelBox) {
        const b = g.labelBox;
        if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
          return g.edge;
        }
      }
      for (let t = 0.1; t <= 0.9; t += 0.1) {
        const u = 1 - t;
        const bx = u * u * u * g.x1 + 3 * u * u * t * g.c1x + 3 * u * t * t * g.c2x + t * t * t * g.x2;
        const by = u * u * u * g.y1 + 3 * u * u * t * g.c1y + 3 * u * t * t * g.c2y + t * t * t * g.y2;
        const d = Math.hypot(p.x - bx, p.y - by);
        if (d < bestDist) {
          bestDist = d;
          best = g.edge;
        }
      }
    }
    return best;
  }

  bindEvents() {
    this._onDown = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      // Primero probar etiquetas de links en capa superior (para poder hacer clic en etiquetas aunque estén cerca de un borde)
      const p = this.s2w(sx, sy);
      for (const g of this.edgeGeoms) {
        if (g.labelBox && p.x >= g.labelBox.x && p.x <= g.labelBox.x + g.labelBox.w && p.y >= g.labelBox.y && p.y <= g.labelBox.y + g.labelBox.h) {
          this.selectedEdgeId = g.edge.id;
          this.selectedNodeId = null;
          this.onSelectEdge(g.edge);
          return;
        }
      }
      const nHit = this.hitNode(sx, sy);
      if (nHit) {
        this.selectedNodeId = nHit.id;
        this.selectedEdgeId = null;
        this.onSelectNode(nHit.id);
        return;
      }
      const eHit = this.hitEdge(sx, sy);
      if (eHit) {
        this.selectedEdgeId = eHit.id;
        this.selectedNodeId = null;
        this.onSelectEdge(eHit);
        return;
      }
      this.isPanning = true;
      this.lastMouse = { x: e.clientX, y: e.clientY };
      this.canvas.style.cursor = 'grabbing';
    };

    this._onMove = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      if (this.isPanning) {
        this.cam.x += e.clientX - this.lastMouse.x;
        this.cam.y += e.clientY - this.lastMouse.y;
        this.lastMouse = { x: e.clientX, y: e.clientY };
        return;
      }
      const nHit = this.hitNode(sx, sy);
      if (nHit) {
        this.hoveredNodeId = nHit.id;
        this.hoveredEdgeId = null;
        this.canvas.style.cursor = 'pointer';
        return;
      }
      this.hoveredNodeId = null;
      const eHit = this.hitEdge(sx, sy);
      this.hoveredEdgeId = eHit ? eHit.id : null;
      this.canvas.style.cursor = eHit ? 'pointer' : 'grab';
    };

    this._onUp = () => {
      this.isPanning = false;
      this.canvas.style.cursor = this.hoveredNodeId || this.hoveredEdgeId ? 'pointer' : 'grab';
    };

    this._onWheel = (e) => {
      if (this.wheelNeedsModifier && !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      this.zoomBy(e.deltaY < 0 ? 1.09 : 0.92);
    };

    this._onDblClick = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const nHit = this.hitNode(sx, sy);
      if (nHit) {
        this.selectedNodeId = nHit.id;
        this.selectedEdgeId = null;
        this.onSelectNode(nHit.id);
        return;
      }
      const eHit = this.hitEdge(sx, sy);
      if (eHit) {
        this.selectedEdgeId = eHit.id;
        this.selectedNodeId = null;
        this.onOpenEdge(eHit);
      }
    };

    this._onResize = () => this.resize(true);

    this.canvas.addEventListener('mousedown', this._onDown);
    this.canvas.addEventListener('dblclick', this._onDblClick);
    window.addEventListener('mousemove', this._onMove);
    window.addEventListener('mouseup', this._onUp);
    this.canvas.addEventListener('wheel', this._onWheel, { passive: false });
    window.addEventListener('resize', this._onResize);
  }

  destroy() {
    this.destroyed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);
    this.canvas.removeEventListener('mousedown', this._onDown);
    this.canvas.removeEventListener('dblclick', this._onDblClick);
    window.removeEventListener('mousemove', this._onMove);
    window.removeEventListener('mouseup', this._onUp);
    this.canvas.removeEventListener('wheel', this._onWheel);
    window.removeEventListener('resize', this._onResize);
  }

  loop() {
    if (this.destroyed) return;
    this.phase += 0.011 + this.pulseBoost * 0.015;
    this.pulseBoost *= 0.96;
    this.draw();
    this.rafId = requestAnimationFrame(() => this.loop());
  }

  draw() {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    ctx.fillStyle = '#fafaf8';
    ctx.fillRect(0, 0, this.width, this.height);

    ctx.fillStyle = '#e4e4de';
    const step = Math.max(16, 26 * this.cam.zoom);
    const ox = ((this.cam.x % step) + step) % step;
    const oy = ((this.cam.y % step) + step) % step;
    for (let x = ox; x < this.width; x += step) {
      for (let y = oy; y < this.height; y += step) {
        ctx.fillRect(x, y, 1.3, 1.3);
      }
    }

    ctx.save();
    ctx.translate(this.cam.x, this.cam.y);
    ctx.scale(this.cam.zoom, this.cam.zoom);

    // Carriles de columnas
    for (const lane of this.lanes) {
      ctx.fillStyle = lane.bg;
      this.roundRect(ctx, lane.x, 8, lane.w, this.worldH - 22, 12);
      ctx.fill();
      ctx.strokeStyle = '#e7e7e0';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.textAlign = 'center';
      ctx.fillStyle = '#3f3f46';
      ctx.font = '700 10.5px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(lane.label, lane.x + lane.w / 2, 26);
      ctx.fillStyle = '#71717a';
      ctx.font = '500 9.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(lane.sub, lane.x + lane.w / 2, 39);
    }

    const byId = new Map(this.nodes.map((n) => [n.id, n]));
    const edgeStyle = {
      ingest: { color: '#b45309', dash: [] },
      ingest_code: { color: '#1d4ed8', dash: [] },
      metadata: { color: '#0f766e', dash: [] },
      meta_use: { color: '#0f766e', dash: [5, 4] },
      fork_sql: { color: '#047857', dash: [] },
      ast: { color: '#6d28d9', dash: [] },
      process: { color: '#52525b', dash: [] },
      store: { color: '#047857', dash: [] },
      query: { color: '#be123c', dash: [] },
      noop: { color: '#64748b', dash: [6, 4] },
      ack: { color: '#0284c7', dash: [4, 3] }
    };

    this.edgeGeoms = [];
    const deferredLabels = [];

    // 1. Dibujar líneas y paquetes animados
    this.edges.forEach((e, idx) => {
      const a = byId.get(e.from);
      const b = byId.get(e.to);
      if (!a || !b) return;

      const isActive = this.activeNodeSet.has(e.from) && this.activeNodeSet.has(e.to);
      const isEdgeSel = e.id === this.selectedEdgeId;
      const isEdgeHov = e.id === this.hoveredEdgeId;
      const isTouchNode = this.selectedNodeId && (e.from === this.selectedNodeId || e.to === this.selectedNodeId);
      const st = edgeStyle[e.kind] || edgeStyle.process;

      const sameCol = a.col === b.col;
      const isBackward = a.col > b.col;
      let x1, y1, x2, y2, c1x, c1y, c2x, c2y;

      if (e.routeTop) {
        // Canal superior limpio: sale de la parte superior de a y entra por la parte superior de b sin cruzar cajas
        const railY = 56;
        x1 = a.x;
        y1 = a.y - a.h / 2;
        x2 = b.x;
        y2 = b.y - b.h / 2;
        c1x = x1 + (x2 - x1) * 0.18;
        c1y = railY;
        c2x = x2 - (x2 - x1) * 0.18;
        c2y = railY;
      } else if (e.routeBottom) {
        // Canal inferior limpio: bordea por debajo sin cruzar ninguna caja
        const railY = this.worldH - 22;
        x1 = a.x;
        y1 = a.y + a.h / 2;
        x2 = b.x;
        y2 = b.y + b.h / 2;
        c1x = x1 + (x2 - x1) * 0.18;
        c1y = railY;
        c2x = x2 - (x2 - x1) * 0.18;
        c2y = railY;
      } else if (e.routeAboveMid) {
        // Arco limpio por encima de prep-chunker para Excel -> BD Tabular SQL
        x1 = a.x + a.w / 2;
        y1 = a.y - 14;
        x2 = b.x - b.w / 2;
        y2 = b.y - 6;
        c1x = x1 + (x2 - x1) * 0.35;
        c1y = 178;
        c2x = x2 - (x2 - x1) * 0.35;
        c2y = 178;
      } else if (sameCol) {
        const goingDown = b.y > a.y;
        x1 = a.x;
        y1 = goingDown ? a.y + a.h / 2 : a.y - a.h / 2;
        x2 = b.x;
        y2 = goingDown ? b.y - b.h / 2 : b.y + b.h / 2;
        c1x = x1;
        c1y = (y1 + y2) / 2;
        c2x = x2;
        c2y = (y1 + y2) / 2;
      } else if (isBackward) {
        const isGrep = e.id === 'ce-v-grep';
        const isCatResp = e.id === 'ce-m-p';
        const isJoinMeta = e.id === 'e-join-meta';
        x1 = a.x - a.w / 2;
        y1 = a.y + (isGrep ? 26 : isCatResp ? 14 : isJoinMeta ? -24 : 10);
        x2 = b.x + b.w / 2;
        y2 = b.y + (isGrep ? 16 : isCatResp ? -26 : isJoinMeta ? 14 : -10);
        const dx = Math.max(48, (x1 - x2) * 0.45);
        c1x = x1 - dx;
        c1y = y1 + (isGrep ? 28 : isCatResp ? 14 : 0);
        c2x = x2 + dx;
        c2y = y2 + (isGrep ? 28 : isCatResp ? 14 : 0);
      } else {
        const yShift = e.id === 'ce-r-v' ? -14 : e.id === 'ce-p-m' ? -16 : 0;
        x1 = a.x + a.w / 2;
        y1 = a.y + yShift;
        x2 = b.x - b.w / 2;
        y2 = b.y + yShift;
        const dx = Math.max(42, (x2 - x1) * 0.48);
        c1x = x1 + dx;
        c1y = y1;
        c2x = x2 - dx;
        c2y = y2;
      }

      const geom = { edge: e, x1, y1, x2, y2, c1x, c1y, c2x, c2y, labelBox: null };

      ctx.save();
      ctx.globalAlpha = isEdgeSel || isEdgeHov || isTouchNode ? 1 : isActive ? 0.76 : 0.1;
      ctx.strokeStyle = isEdgeSel ? '#1d4ed8' : st.color;
      ctx.lineWidth = isEdgeSel ? 3.2 : isEdgeHov || isTouchNode ? 2.5 : isActive ? 1.65 : 1.0;
      if (st.dash.length) ctx.setLineDash(st.dash);

      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.bezierCurveTo(c1x, c1y, c2x, c2y, x2, y2);
      ctx.stroke();
      ctx.setLineDash([]);

      const ang = Math.atan2(y2 - c2y, x2 - c2x);
      ctx.fillStyle = isEdgeSel ? '#1d4ed8' : st.color;
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - 8 * Math.cos(ang - 0.42), y2 - 8 * Math.sin(ang - 0.42));
      ctx.lineTo(x2 - 8 * Math.cos(ang + 0.42), y2 - 8 * Math.sin(ang + 0.42));
      ctx.closePath();
      ctx.fill();

      if (isActive) {
        const t = (this.phase + idx * 0.13) % 1;
        const u = 1 - t;
        const px = u * u * u * x1 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x2;
        const py = u * u * u * y1 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y2;
        ctx.beginPath();
        ctx.arc(px, py, isEdgeSel || isTouchNode ? 4.2 : 3.0, 0, Math.PI * 2);
        ctx.fillStyle = isEdgeSel ? '#1d4ed8' : st.color;
        ctx.fill();
      }

      // En Producción global, mostrar etiquetas de enlaces clave o del nodo seleccionado/hovered para evitar saturación;
      // en Subdiagramas y Consumo, mostrar todas las etiquetas activas en la capa superior (sin recorte!).
      const isGlobalProd = this.diagram.id === 'production' && this.activeNodeSet.size > 12;
      const showLabel =
        e.label &&
        (isEdgeSel ||
          isEdgeHov ||
          isTouchNode ||
          (isActive &&
            (!isGlobalProd ||
              e.routeTop ||
              e.routeBottom ||
              e.routeAboveMid ||
              e.kind === 'metadata' ||
              e.kind === 'store' ||
              e.kind === 'noop')));

      if (showLabel) {
        const t = 0.5;
        const u = 0.5;
        const lx = u * u * u * x1 + 3 * u * u * t * c1x + 3 * u * t * t * c2x + t * t * t * x2;
        const ly = u * u * u * y1 + 3 * u * u * t * c1y + 3 * u * t * t * c2y + t * t * t * y2;
        deferredLabels.push({ geom, e, st, lx, ly, isEdgeSel, isEdgeHov, isTouchNode, isActive });
      }

      this.edgeGeoms.push(geom);
      ctx.restore();
    });

    // 2. Dibujar todos los nodos
    const palettes = {
      source_sp: { stripe: '#d97706', bg: '#ffffff', border: '#e5d5b7', badgeBg: '#fffbeb', badgeTxt: '#b45309' },
      source_gh: { stripe: '#1d4ed8', bg: '#ffffff', border: '#bfdbfe', badgeBg: '#eff6ff', badgeTxt: '#1d4ed8' },
      process_group: { stripe: '#0f766e', bg: '#f0fdfa', border: '#0f766e', badgeBg: '#ccfbf1', badgeTxt: '#0f766e', doubleBorder: true },
      terminal_noop: { stripe: '#64748b', bg: '#f4f4f5', border: '#94a3b8', badgeBg: '#e4e4e7', badgeTxt: '#3f3f46', dashed: true },
      processor: { stripe: '#52525b', bg: '#ffffff', border: '#d4d4d8', badgeBg: '#f4f4f5', badgeTxt: '#3f3f46' },
      processor_fork: { stripe: '#047857', bg: '#ffffff', border: '#a7f3d0', badgeBg: '#ecfdf5', badgeTxt: '#047857' },
      processor_ast: { stripe: '#6d28d9', bg: '#faf5ff', border: '#c4b5fd', badgeBg: '#ede9fe', badgeTxt: '#6d28d9' },
      store_meta: { stripe: '#0f766e', bg: '#f0fdfa', border: '#5eead4', badgeBg: '#ccfbf1', badgeTxt: '#0f766e' },
      store: { stripe: '#047857', bg: '#ffffff', border: '#a7f3d0', badgeBg: '#ecfdf5', badgeTxt: '#047857' },
      runtime: { stripe: '#be123c', bg: '#ffffff', border: '#fecdd3', badgeBg: '#fff1f2', badgeTxt: '#be123c' }
    };

    for (const n of this.nodes) {
      const pal = palettes[n.kind] || palettes.processor;
      const isActive = this.activeNodeSet.has(n.id);
      const isSel = n.id === this.selectedNodeId;
      const isHov = n.id === this.hoveredNodeId;

      ctx.save();
      ctx.globalAlpha = isActive ? 1 : 0.2;

      const left = n.x - n.w / 2;
      const top = n.y - n.h / 2;

      if (pal.doubleBorder) {
        ctx.fillStyle = 'rgba(15, 118, 110, 0.06)';
        this.roundRect(ctx, left - 4, top - 4, n.w + 8, n.h + 8, 11);
        ctx.fill();
        ctx.strokeStyle = 'rgba(15, 118, 110, 0.42)';
        ctx.lineWidth = 1.2;
        ctx.setLineDash([4, 3]);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      ctx.shadowColor = isSel ? 'rgba(29, 78, 216, 0.22)' : 'rgba(24, 24, 27, 0.06)';
      ctx.shadowBlur = isSel ? 14 : 6;
      ctx.shadowOffsetY = 2;

      ctx.fillStyle = pal.bg;
      this.roundRect(ctx, left, top, n.w, n.h, 8);
      ctx.fill();

      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = isSel ? '#1d4ed8' : isHov ? '#3f3f46' : pal.border;
      ctx.lineWidth = isSel ? 2.4 : 1.4;
      if (pal.dashed) ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.fillStyle = pal.stripe;
      ctx.beginPath();
      ctx.moveTo(left + 8, top);
      ctx.lineTo(left + n.w - 8, top);
      ctx.quadraticCurveTo(left + n.w, top, left + n.w, top + 5);
      ctx.lineTo(left, top + 5);
      ctx.quadraticCurveTo(left, top, left + 8, top);
      ctx.closePath();
      ctx.fill();

      if (n.col > 1) {
        ctx.beginPath();
        ctx.arc(left, n.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = '#ffffff';
        ctx.fill();
        ctx.strokeStyle = pal.stripe;
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      if (n.col < this.lanes.length) {
        ctx.beginPath();
        ctx.arc(left + n.w, n.y, 3.5, 0, Math.PI * 2);
        ctx.fillStyle = pal.stripe;
        ctx.fill();
      }

      ctx.font = '700 8.5px ui-monospace, SFMono-Regular, monospace';
      const bw = ctx.measureText(n.badge).width + 10;
      ctx.fillStyle = pal.badgeBg;
      this.roundRect(ctx, left + 9, top + 10, bw, 13, 4);
      ctx.fill();
      ctx.fillStyle = pal.badgeTxt;
      ctx.textAlign = 'left';
      ctx.fillText(n.badge, left + 14, top + 19.5);

      ctx.fillStyle = '#18181b';
      ctx.font = '700 11.5px -apple-system, BlinkMacSystemFont, sans-serif';
      ctx.fillText(n.title, left + 10, top + 38);

      ctx.fillStyle = '#71717a';
      ctx.font = '500 9.6px ui-monospace, SFMono-Regular, monospace';
      ctx.fillText(n.subtitle, left + 10, top + 53);

      ctx.restore();
    }

    // 3. Dibujar etiquetas de links EN CAPA SUPERIOR (nunca recortadas por nodos!)
    for (const item of deferredLabels) {
      const { geom, e, st, lx, ly, isEdgeSel, isEdgeHov, isTouchNode, isActive } = item;
      ctx.save();
      ctx.globalAlpha = isEdgeSel || isEdgeHov || isTouchNode ? 1 : isActive ? 0.96 : 0.2;
      ctx.font = '700 8.8px ui-monospace, SFMono-Regular, monospace';
      const tw = ctx.measureText(e.label).width + 12;
      const th = 16;
      const bx = lx - tw / 2;
      const by = ly - th / 2;
      geom.labelBox = { x: bx, y: by, w: tw, h: th };

      ctx.shadowColor = 'rgba(24, 24, 27, 0.1)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 1;
      ctx.fillStyle = isEdgeSel ? '#eff6ff' : '#ffffff';
      this.roundRect(ctx, bx, by, tw, th, 4);
      ctx.fill();
      ctx.shadowColor = 'transparent';

      ctx.strokeStyle = isEdgeSel ? '#1d4ed8' : st.color;
      ctx.lineWidth = isEdgeSel ? 1.4 : 0.9;
      ctx.stroke();

      ctx.fillStyle = isEdgeSel ? '#1d4ed8' : st.color;
      ctx.textAlign = 'center';
      ctx.fillText(e.label, lx, ly + 3.2);
      ctx.restore();
    }

    ctx.restore();
    ctx.restore();
  }

  roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
