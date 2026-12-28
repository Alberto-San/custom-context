// Motor de Ablación en Vivo: calcula exactamente qué contexto entra al Prompt
// y qué tan precisa es la respuesta en cada uno de los 3 frentes de consumo
// según qué bloques de DISEÑO estén encendidos (ON) o apagados (OFF).

import { buildCorpusIndex, runHybridSearch } from './vectorEngine.js';

export const DESIGN_BLOCKS = [
  {
    id: 'parser',
    label: 'Parsers Especializados',
    sub: 'Excel irregular · .dsx · Diagrama',
    stage: 'Etapas 1–2',
    color: '#f59e0b'
  },
  {
    id: 'contextual',
    label: 'Cabeceras Contextuales',
    sub: 'Puente Negocio ↔ Código',
    stage: 'Etapa 3',
    color: '#a78bfa'
  },
  {
    id: 'dualIndex',
    label: 'Índice Dual + Tabular',
    sub: 'BM25 + Embeddings + SQL',
    stage: 'Etapa 4',
    color: '#22d3ee'
  },
  {
    id: 'multiRepo',
    label: 'Resolución Multi-Repo CI/CD',
    sub: '${infra.*} + GitHub Actions',
    stage: 'Etapa 6',
    color: '#38bdf8'
  },
  {
    id: 'graphAudit',
    label: 'Grafo Vivo & Auditoría',
    sub: 'Multi-hop + Diff Legacy/DEV',
    stage: 'Etapas 6–7',
    color: '#10b981'
  }
];

export const RUNTIME_SCENARIOS = [
  {
    id: 'sim-onboarding',
    front: 'Frente 1: Onboarding Guiado',
    frontBadge: 'onboarding',
    query: '¿Qué es UC-042, cuáles son TODAS sus fuentes reales y cómo se ensamblan los 4 repositorios con GitHub Actions en DEV?'
  },
  {
    id: 'sim-track',
    front: 'Frente 2: Validación de Track',
    frontBadge: 'auditoría',
    query: '¿Cuál es el avance real del track UC-042 en DEV frente a lo documentado y al job .dsx? ¿Hay defectos críticos?'
  },
  {
    id: 'sim-hybrid',
    front: 'Frente 3: Pregunta Híbrida (Docs + Código)',
    frontBadge: 'cruzado',
    query: 'Si ajustes_finmes.csv pasa a SFTP y corregimos la exclusión de sucursales piloto (999), ¿qué contradice el PDF y qué archivos de qué repos hay que tocar?'
  }
];

export function simulateConsumptionRun(artifacts, queryText, switches, scenarioId = 'sim-hybrid') {
  // 1. Recuperación real con nuestro motor BM25+Vector para mostrar chunks reales en el prompt
  const corpus = buildCorpusIndex(artifacts, switches.contextual);
  const alpha = switches.dualIndex ? 0.52 : 0.95; // Sin BM25 cae a solo vector
  const search = runHybridSearch(corpus, queryText, { alpha, topK: 4, threshold: 0.08 });

  const promptSections = [];
  const findings = [];
  const blindSpots = [];
  let score = 20; // Base mínima (solo leer PDF)

  // Sección 1: Chunks recuperados (siempre hay algún contexto, pero calidad varía con switches)
  const chunkLines = search.topResults
    .map(
      (r, idx) =>
        `  [${idx + 1}] (${r.doc.filename} · score=${r.hybridScore.toFixed(2)} | cos=${r.cosine.toFixed(2)} | bm25=${r.bm25Norm.toFixed(2)})\n      ${r.doc.indexedText.slice(0, 145).replace(/\n/g, ' ')}...`
    )
    .join('\n');
  promptSections.push({
    store: switches.dualIndex ? 'Índice Dual (BM25 + Embeddings)' : 'Solo Embeddings (Sin BM25)',
    active: true,
    color: switches.dualIndex ? '#22d3ee' : '#f43f5e',
    content: chunkLines || '  (Sin coincidencias relevantes)'
  });

  if (switches.dualIndex) {
    score += 14;
    findings.push('Coincidencia exacta BM25 localiza identificadores técnicos (T_CRED_SALDOS, COD_SUC, MORA_PONDERADA, UC-089).');
  } else {
    blindSpots.push('Sin BM25/Almacén Tabular, las búsquedas por códigos literales ("COD_SUC", "999", "svc_cartera_ro") pierden precisión.');
  }

  if (switches.contextual) {
    score += 14;
    findings.push('Cabeceras Contextuales conectan "cuentas castigadas" (PDF) con exclude_status: ["C"] (repo-03).');
  } else {
    blindSpots.push('Sin Cabeceras Contextuales, los YAML técnicos quedan lejos en el espacio vectorial de las reglas escritas en lenguaje de negocio.');
  }

  if (switches.parser) {
    score += 18;
    promptSections.push({
      store: 'Almacén Tabular + Parser .dsx',
      active: true,
      color: '#f59e0b',
      content:
        '  • SQL(tbl_fuentes_proactivo_juan): 4 fuentes -> T_CRED_SALDOS, tasas_ref_YYYYMM.txt, T_OFICINAS_MAESTRO, ajustes_finmes.csv [ALERTA: omitido en PDF].\n' +
        '  • AST(EXT_CARTERA_MENSUAL.dsx#V0S2): Constraint = EST_CTA <> "C" AND COD_SUC <> "999" | MORA_PONDERADA = (SALDO_CAP*DIAS_MORA*FACTOR_REG)/TOTAL_SALDO_SEG.'
    });
    findings.push('Parsers especializados rescatan la 4ta fuente (ajustes_finmes.csv) del Excel irregular y el filtro oculto COD_SUC != 999 del .dsx.');
  } else {
    promptSections.push({
      store: 'Almacén Tabular + Parser .dsx',
      active: false,
      color: '#f43f5e',
      content: '  [BLOQUE APAGADO] El Excel no estándar y el .dsx no fueron parseados estructuralmente.'
    });
    blindSpots.push('CRÍTICO: El sistema cree que solo existen 3 fuentes (las del PDF) y NUNCA descubre la regla COD_SUC != 999 del .dsx ni la nota de ajustes_finmes.csv.');
  }

  if (switches.multiRepo) {
    score += 18;
    promptSections.push({
      store: 'Espejo 4 Repos + Resolución CI/CD',
      active: true,
      color: '#38bdf8',
      content:
        '  • Cadena resuelta: repo-01(dev_raw_cartera_uc042) -> repo-02(ing_saldos + ing_tasas + GHA register-ingestion.yml) -> repo-03(trf_mora_ponderada + GHA deploy-transform.yml) -> repo-04(dag_uc042_cartera_mensual -> DM_CARTERA_CONSOLIDADA).'
    });
    findings.push('Resolución Multi-Repo reconstruye cómo los 4 repositorios declarativos y GitHub Actions se combinan en un solo pipeline operativo.');
  } else {
    promptSections.push({
      store: 'Espejo 4 Repos + Resolución CI/CD',
      active: false,
      color: '#f43f5e',
      content: '  [BLOQUE APAGADO] Los YAML de los 4 repos aparecen como archivos aislados sin vínculo ${infra.*} ni activación CI/CD.'
    });
    blindSpots.push('CRÍTICO: No puede explicar cómo los 4 repositorios se conectan entre sí ni qué archivos exactos tocar al agregar una nueva ingesta SFTP.');
  }

  if (switches.graphAudit) {
    score += 16;
    promptSections.push({
      store: 'Grafo Vivo & Auditoría de Cobertura',
      active: true,
      color: '#10b981',
      content:
        '  • Cobertura verificada DEV: 68% (Fuentes 2/4 | Reglas 2/3 | DAG 1/1).\n' +
        '  • Alerta #1 [CRÍTICA]: COD_SUC != 999 ausente en repo-03 (impacto ~4% saldo).\n' +
        '  • Alerta #2 [ALCANCE]: Faltan T_OFICINAS_MAESTRO (Sprint 2) y ajustes_finmes.csv (Bloqueado).\n' +
        '  • Linaje: consume shared.REF_CALENDARIO_CONTABLE -> publica DM_CARTERA_CONSOLIDADA para UC-089.'
    });
    findings.push('Grafo Vivo calcula avance real (68%), detecta la brecha silenciosa COD_SUC != 999 en repo-03 y protege el contrato con UC-089.');
  } else {
    promptSections.push({
      store: 'Grafo Vivo & Auditoría de Cobertura',
      active: false,
      color: '#f43f5e',
      content: '  [BLOQUE APAGADO] Sin grafo multi-hop ni diff automático Legacy/Docs vs DEV.'
    });
    blindSpots.push('No logra auditar el porcentaje real del track ni cruzar multi-salto el impacto hacia UC-089 Riesgo Provisiones.');
  }

  // Generar respuesta dinámica realista que refleja exactamente lo que el sistema SÍ ve y lo que PIERDE
  let answerText = '';
  if (scenarioId === 'sim-onboarding') {
    answerText =
      `UC-042 migra la conciliación mensual de Cartera Comercial. ` +
      (switches.parser
        ? `Existen 4 fuentes reales (T_CRED_SALDOS, tasas_ref_YYYYMM.txt, T_OFICINAS_MAESTRO y el archivo manual ajustes_finmes.csv rescatado del Excel proactivo y el .dsx). `
        : `Según el PDF base se identifican 3 fuentes (Core, Regulador y Oficinas). [Ciego a ajustes_finmes.csv porque el parser tabular/.dsx está apagado]. `) +
      (switches.multiRepo
        ? `En DEV el proceso se ensambla en 4 repos declarativos: repo-01 crea dev_raw_cartera_uc042, repo-02 matricula 2 ingestas vía GitHub Actions (register-ingestion.yml), repo-03 despliega trf_mora_ponderada (deploy-transform.yml) y repo-04 orquesta el DAG mensual hacia DM_CARTERA_CONSOLIDADA.`
        : `Se encontraron archivos YAML sueltos pero no se pudo reconstruir cómo se conectan los 4 repositorios ni cómo GitHub Actions los matricula.`);
  } else if (scenarioId === 'sim-track') {
    answerText =
      (switches.graphAudit && switches.parser
        ? `Avance real verificado: 68%. Fuentes en DEV: 2/4 (faltan T_OFICINAS_MAESTRO para Sprint 2 y ajustes_finmes.csv bloqueado). DEFECTO CRÍTICO detectado: repo-03 implementa exclude_status:["C"] pero OMITE el filtro COD_SUC != "999" exigido en el .dsx y el transcript (inflaría ~4% el saldo hacia UC-089).`
        : !switches.parser
        ? `Avance estimado erróneo (~85%): el sistema solo vio las reglas del PDF (RN-01 y RN-02) y cree que repo-03 está completo. NO detectó el defecto crítico COD_SUC != "999" ni la falta de ajustes_finmes.csv.`
        : `Se ven fragmentos de DEV y del .dsx, pero sin el Grafo de Auditoría no hay una matriz sistemática de cobertura ni conteo fiable del porcentaje del track.`);
  } else {
    answerText =
      (switches.parser
        ? `Contradicciones detectadas: el PDF del PO omite tanto ajustes_finmes.csv como la exclusión COD_SUC != "999", y el Excel de Juan aún marca ajustes como carga manual por correo. `
        : `No se detectaron contradicciones claras con el PDF porque el Excel irregular y el .dsx no están estructurados. `) +
      (switches.multiRepo
        ? `Cambios exactos multi-repo: (1) repo-01/envs/dev/uc042_cartera.tf: autorizar secreto SFTP; (2) repo-02/configs/uc042/: crear ing_ajustes_sftp.yaml (se matricula vía register-ingestion.yml); (3) repo-03/configs/uc042/trf_mora_ponderada.yaml: añadir input ajustes + filtro COD_SUC != "999"; (4) repo-04/dags/uc042_cartera_mensual.yaml: encadenar la nueva ingesta sin renombrar MORA_PONDERADA.`
        : `No se puede generar un plan quirúrgico por repositorio porque la resolución Multi-Repo + CI/CD está desactivada.`);
  }

  return {
    score: Math.min(100, score),
    promptSections,
    findings,
    blindSpots,
    answerText,
    topChunks: search.topResults
  };
}
