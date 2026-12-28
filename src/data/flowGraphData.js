// Catálogo de Metadatos en BD Operacional (Tabla 1: catalog_files — SOLO parámetros propios del archivo)
// Desacoplado 100% de los flujos aguas abajo: el Flujo 1 solo escribe identidad, huella, versión, staging_uri y status.
// El avance individual de los Pasos 2, 3, 4 y 5 vive separado en la tabla operativa flow_runs (Tabla 2).

export const METADATA_CATALOG_DOCS = [
  {
    _id: 'doc-pdf-negocio',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'PDF',
    source_path: '/Migracion_Cartera/UC-042/01_Negocio/01_Negocio_UC042_CarteraComercial.pdf',
    staging_uri: null,
    checksum: 'sha256:9f84c2',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'doc-excel-fuentes',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'EXCEL',
    source_path: '/Migracion_Cartera/UC-042/01_Negocio/02_Fuentes_Proactivo_Juan.xlsx',
    staging_uri: 'staging://uc042/doc-excel-fuentes/v2/02_Fuentes_Juan.xlsx',
    checksum: 'sha256:41b0de',
    version: 2,
    status: 'PENDING',
    last_seen_at: '2026-12-21T11:42:00Z'
  },
  {
    _id: 'doc-transcript',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'TRANSCRIPT',
    source_path: '/Migracion_Cartera/UC-042/01_Negocio/03_Transcript_Discovery_14Mar.txt',
    staging_uri: null,
    checksum: 'sha256:7c22aa',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'doc-diagrama-asis',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'SVG',
    source_path: '/Migracion_Cartera/UC-042/02_Legacy/04_Arquitectura_AsIs_Legacy.svg',
    staging_uri: null,
    checksum: 'sha256:5e18f0',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'doc-dsx-legacy',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'DSX',
    source_path: '/Migracion_Cartera/UC-042/02_Legacy/05_Job_Legacy_EXT_CARTERA_MENSUAL.dsx',
    staging_uri: null,
    checksum: 'sha256:aa19e7',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'doc-analista-notas',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'EXCEL',
    source_path: '/Migracion_Cartera/UC-042/03_Analisis/06_Analisis_y_Matriz_Maria.xlsx',
    staging_uri: null,
    checksum: 'sha256:88f10c',
    version: 3,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'repo-01-infra',
    caso_uso: 'UC-042',
    origen: 'Carpeta Código',
    tipo: 'TERRAFORM',
    source_path: 'repos/repo-01-cloud-infra/envs/dev/uc042_cartera.tf',
    staging_uri: 'file://repos/repo-01-cloud-infra/envs/dev/uc042_cartera.tf',
    checksum: 'sha256:3f8a1c',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'repo-02-ingesta',
    caso_uso: 'UC-042',
    origen: 'Carpeta Código',
    tipo: 'YAML',
    source_path: 'repos/repo-02-ingestion-config/configs/uc042/ing_saldos_core.yaml',
    staging_uri: 'file://repos/repo-02-ingestion-config/configs/uc042/ing_saldos_core.yaml',
    checksum: 'sha256:a7c91f',
    version: 2,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'repo-03-transform',
    caso_uso: 'UC-042',
    origen: 'Carpeta Código',
    tipo: 'YAML',
    source_path: 'repos/repo-03-transform-config/configs/uc042/trf_mora_ponderada.yaml',
    staging_uri: 'file://repos/repo-03-transform-config/configs/uc042/trf_mora_ponderada.yaml',
    checksum: 'sha256:9b20e4',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'repo-04-orchestration',
    caso_uso: 'UC-042',
    origen: 'Carpeta Código',
    tipo: 'YAML',
    source_path: 'repos/repo-04-etl-orchestration/dags/uc042_cartera_mensual.yaml',
    staging_uri: 'file://repos/repo-04-etl-orchestration/dags/uc042_cartera_mensual.yaml',
    checksum: 'sha256:6d31ab',
    version: 1,
    status: 'INDEXED',
    last_seen_at: '2026-12-21T10:00:00Z'
  },
  {
    _id: 'doc-borrador-v0',
    caso_uso: 'UC-042',
    origen: 'SharePoint',
    tipo: 'PDF',
    source_path: '/Migracion_Cartera/UC-042/01_Negocio/00_Borrador_Descartado.pdf',
    staging_uri: null,
    checksum: 'sha256:00de12',
    version: 1,
    status: 'DELETED',
    last_seen_at: '2026-12-10T09:00:00Z'
  }
];

// Tabla 2 separada (flow_runs): escrita SOLO por los Pasos 2, 3, 4 y 5, y consultada por el Paso 6.
// El Flujo 1 nunca conoce ni escribe esta tabla!
export const FLOW_RUN_CHECKPOINTS = [
  { file_id: 'doc-excel-fuentes', version: 2, step: 'step_2_sql', result: 'OK', tables_created: ['tbl_fuentes_proactivo_juan (4 filas)', 'tbl_fuentes_juan_notas (2 filas)'], updated_at: '2026-12-21T11:42:10Z' },
  { file_id: 'doc-excel-fuentes', version: 2, step: 'step_3_parent', result: 'OK', updated_at: '2026-12-21T11:42:14Z' },
  { file_id: 'doc-excel-fuentes', version: 2, step: 'step_4_dual', result: 'FAILED', error: 'Timeout servicio embeddings', updated_at: '2026-12-21T11:42:18Z' },
  { file_id: 'doc-excel-fuentes', version: 2, step: 'step_5_graph', result: 'OK', updated_at: '2026-12-21T11:42:25Z' },
  { file_id: 'doc-pdf-negocio', version: 1, step: 'step_3_parent', result: 'OK', updated_at: '2026-12-21T10:00:02Z' },
  { file_id: 'doc-pdf-negocio', version: 1, step: 'step_4_dual', result: 'OK', updated_at: '2026-12-21T10:00:06Z' },
  { file_id: 'doc-pdf-negocio', version: 1, step: 'step_5_graph', result: 'OK', updated_at: '2026-12-21T10:00:09Z' },
  { file_id: 'repo-01-infra', version: 1, step: 'step_3_parent', result: 'OK', updated_at: '2026-12-21T10:00:12Z' },
  { file_id: 'repo-01-infra', version: 1, step: 'step_4_dual', result: 'OK', updated_at: '2026-12-21T10:00:15Z' },
  { file_id: 'repo-01-infra', version: 1, step: 'step_5_graph', result: 'OK', updated_at: '2026-12-21T10:00:19Z' }
];
