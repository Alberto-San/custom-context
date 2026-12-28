// Escenario sustancioso: UC-042 Migración de Conciliación y Consolidación de Cartera Comercial
// Contiene los artefactos reales simulados de ambos mundos:
// 1) Mundo Documental Heterogéneo (PDFs, Excels no estándar, Transcripts, Diagrama, .dsx, Notas)
// 2) Mundo Implementación Multi-Repositorio DEV (Infra, Ingesta Config+CICD, Transformación Config+CICD, Orquestación+Tablas)

export const SCENARIO_META = {
  id: 'UC-042',
  name: 'Conciliación y Consolidación de Cartera Comercial',
  domain: 'Migración de Datos Empresariales (Legacy → Plataforma Cloud Framework)',
  trackStatus: 'En Desarrollo (DEV) — 68% Cobertura Real Verificada',
  summary:
    'Caso de uso real de migración donde el conocimiento vive fragmentado entre documentos informales sin estándar (PDF del PO, Excels proactivos, transcripts, diagramas, exportación .dsx legacy y notas de analista) y una implementación en DEV distribuida en 4 repositorios declarativos gobernados por CI/CD.'
};

export const RAW_ARTIFACTS = [
  // ==================== MUNDO DOCUMENTAL HETEROGÉNEO ====================
  {
    id: 'doc-pdf-negocio',
    world: 'documental',
    category: 'PDF de Negocio (PO)',
    filename: '01_Negocio_UC042_CarteraComercial.pdf',
    format: 'PDF',
    owner: 'Product Owner (Negocio)',
    date: '2026-02-10',
    standard: 'Parcial (incompleto)',
    badgeColor: 'amber',
    summary:
      'Documento funcional base entregado al PO. Define objetivos de negocio, 3 fuentes de alto nivel y 2 reglas principales, pero omite ajustes manuales y filtros operativos heredados.',
    hiddenPitfalls: [
      'Solo menciona 3 fuentes; omite el archivo manual ajustes_finmes.csv.',
      'Usa lenguaje de negocio ("cuentas castigadas") sin dar códigos técnicos.',
      'No menciona el filtro de sucursales piloto (COD_SUC != 999) que sí existe en el job legacy.'
    ],
    contentType: 'document',
    content: `=== PÁGINA 1: DEFINICIÓN FUNCIONAL — CASO DE USO UC-042 ===
Título: Conciliación y Consolidación Mensual de Cartera Comercial
Responsable Funcional: Gerencia de Operaciones Comerciales

1. OBJETIVO DE NEGOCIO
Migrar el proceso mensual de consolidación de cartera comercial desde el motor ETL heredado hacia la plataforma analítica cloud, asegurando trazabilidad de saldos vigentes y cálculo de mora ponderada para reportes regulatorios y de riesgos.

2. FUENTES DE INFORMACIÓN IDENTIFICADAS (ALTO NIVEL)
- Sistema Core de Créditos: Saldos diarios de cierre de mes por obligación.
- Archivo del Regulador: Tabla mensual de tasas de referencia vigentes.
- Catálogo de Oficinas: Jerarquía comercial y regional de sucursales.

=== PÁGINA 2: REGLAS DE NEGOCIO PRINCIPALES ===
RN-01 (Exclusión de Cartera Castigada):
  Toda obligación marcada como "castigada" debe excluirse del saldo consolidado activo.

RN-02 (Cálculo de Mora Ponderada):
  La mora ponderada se calcula multiplicando el saldo capital vigente por los días de mora ajustados según la tasa de referencia del regulador, dividido entre el saldo total del segmento.

RN-03 (Entrega a Consumidores):
  El resultado consolidado debe quedar disponible el día hábil 2 de cada mes para el equipo de Riesgos.`
  },
  {
    id: 'doc-excel-fuentes',
    world: 'documental',
    category: 'Excel Proactivo (No Estándar)',
    filename: '02_Fuentes_Proactivo_Juan.xlsx',
    format: 'XLSX',
    owner: 'Juan P. (Soporte TI)',
    date: '2026-02-18',
    standard: 'Sin estándar (celdas combinadas y notas libres)',
    badgeColor: 'amber',
    summary:
      'Hoja creada voluntariamente por un ingeniero de soporte con URLs, usuarios técnicos, tablas reales y observaciones informales en una columna "Ojo / Comentarios".',
    hiddenPitfalls: [
      'Estructura irregular: encabezados en fila 3, celdas combinadas y comentarios fuera de esquema.',
      'Revela la 4ta fuente crítica (ajustes_finmes.csv) solo dentro de una nota informal.',
      'Contiene anclas técnicas exactas (T_CRED_SALDOS, svc_cartera_ro) que conectan con los repositorios.'
    ],
    contentType: 'spreadsheet',
    sheets: [
      {
        name: 'Conexiones_v2 (revisado)',
        note: 'Nota en celda A1: "Hola equipo, les armé esto rápido con lo que encontré en prod para que no pierdan tiempo"',
        headers: ['Fuente (como le dicen)', 'Ruta / Host / BD', 'Tabla o Archivo Real', 'Usuario Técnico', 'Ojo / Comentarios'],
        rows: [
          ['Core Créditos', 'jdbc:oracle://db-core-prod:1521/CRED', 'T_CRED_SALDOS', 'svc_cartera_ro', 'Corte a las 23:30 último día del mes'],
          ['Tasas Regulador', 'sftp://sftp-reg.corp/in/tasas/', 'tasas_ref_YYYYMM.txt', 'sftp_reg_read', 'Separado por pipe "|", sin header en fila 1'],
          ['Catálogo Oficinas', 'jdbc:oracle://db-core-prod:1521/CRED', 'T_OFICINAS_MAESTRO', 'svc_cartera_ro', 'Casi no cambia, pero tiene bandera de regional'],
          ['Ajustes Fin de Mes', 'Correo -> /landing/manual/', 'ajustes_finmes.csv', 'N/A (carga manual)', 'OJO: Esto NO está en el PDF del PO pero sin esto no cuadra contra contabilidad!']
        ]
      }
    ]
  },
  {
    id: 'doc-transcript',
    world: 'documental',
    category: 'Transcript de Reunión',
    filename: '03_Transcript_Discovery_14Mar.txt',
    format: 'TXT',
    owner: 'Grabación Discovery UC-042',
    date: '2026-03-14',
    standard: 'Conversación no estructurada',
    badgeColor: 'amber',
    summary:
      'Transcripción de sesión de entendimiento entre Negocio, Operaciones Legacy y Equipo de Migración. Revela reglas implícitas y dependencias aguas abajo.',
    hiddenPitfalls: [
      'Decisiones críticas enterradas entre conversación informal.',
      'Confirma que COD_SUC != "999" (sucursales piloto) es obligatorio o se infla la cartera.',
      'Revela que el caso de uso UC-089 (Riesgo Provisiones) consume DM_CARTERA_CONSOLIDADA.'
    ],
    contentType: 'transcript',
    content: `[00:11:04] Ana (PO): Entonces, con las tres fuentes del PDF y el Excel que pasó Juan ya podríamos cerrar el alcance de DEV, ¿cierto?
[00:11:22] Carlos (Ops Legacy): Eh, cuidado Ana. En el job de DataStage hay un filtro que pusimos hace tres años y nunca se actualizó en los manuales: excluimos siempre la sucursal '999' porque son pruebas piloto de banca digital. Si no ponen COD_SUC != '999' les va a duplicar casi un 4% del saldo.
[00:12:05] María (Analista Migración): ¡Qué buen dato Carlos! Lo anoto en mi Excel de validación. ¿Y qué pasa con los ajustes manuales de fin de mes?
[00:12:28] Ana (PO): Contabilidad insiste en que siguen enviando ajustes_finmes.csv, aunque en el MVP de DEV todavía no hemos definido si se ingesta automático o se queda para Fase 2.
[00:14:10] Luis (Riesgos): Solo les recuerdo que nuestro proceso UC-089 de Provisiones lee directamente la tabla DM_CARTERA_CONSOLIDADA y además ustedes cruzan contra REF_CALENDARIO_CONTABLE para el cierre hábil. No nos cambien el nombre de la columna MORA_PONDERADA.`
  },
  {
    id: 'doc-diagrama-asis',
    world: 'documental',
    category: 'Diagrama Arquitectura As-Is',
    filename: '04_Arquitectura_AsIs_Legacy.svg',
    format: 'IMG / SVG',
    owner: 'Arquitectura Empresarial',
    date: '2026-01-25',
    standard: 'Diagrama visual estático',
    badgeColor: 'amber',
    summary:
      'Imagen de la arquitectura actual (As-Is) reportada por el área heredada. Muestra flujo visual desde fuentes hasta el motor ETL Software X (DataStage) y consumo.',
    hiddenPitfalls: [
      'Información puramente visual (cajas y flechas): un buscador de texto plano no ve relaciones.',
      'Muestra el nombre técnico del job legacy: EXT_CARTERA_MENSUAL.'
    ],
    contentType: 'diagram-asis'
  },
  {
    id: 'doc-dsx-legacy',
    world: 'documental',
    category: 'Job Legacy Exportado (.dsx)',
    filename: '05_Job_Legacy_EXT_CARTERA_MENSUAL.dsx',
    format: 'DSX',
    owner: 'Extracción Software X (DataStage)',
    date: '2026-03-02',
    standard: 'DSL propietario legacy',
    badgeColor: 'amber',
    summary:
      'Exportación del proceso real ejecutado hoy en el software ETL heredado. Contiene la verdad técnica de filtros, joins y fórmula exacta de mora ponderada.',
    hiddenPitfalls: [
      'Sintaxis DSL verbosa y propietaria: un chunking normal rompe la relación entre Stage, Link y Derivación.',
      'Contiene la fórmula exacta de MORA_PONDERADA y el filtro real EST_CTA <> "C" AND COD_SUC <> "999".'
    ],
    contentType: 'code',
    language: 'dsx',
    content: `BEGIN HEADER
   CharacterSet "UTF-8"
   ExportingTool "SoftwareX-ETL Designer"
   ToolVersion "11.7"
END HEADER
BEGIN DSJOB
   Identifier "EXT_CARTERA_MENSUAL"
   BEGIN DSRECORD
      Identifier "V0S1"
      OLEType "COracleConnectorPX"
      Name "OCI_Read_Saldos"
      SQLQuery "SELECT ID_OBLIGACION, COD_SUC, EST_CTA, SALDO_CAP, DIAS_MORA, SEG_ID FROM T_CRED_SALDOS WHERE FECHA_CORTE = #pFechaCorte#"
   END DSRECORD
   BEGIN DSRECORD
      Identifier "V0S2"
      OLEType "CTransformerStage"
      Name "XFM_Reglas_Mora"
      Constraint "LinkSaldos.EST_CTA <> 'C' And LinkSaldos.COD_SUC <> '999'"
      Derivation_MORA_PONDERADA "(LinkSaldos.SALDO_CAP * LinkSaldos.DIAS_MORA * LkpTasas.FACTOR_REG) / SegTot.TOTAL_SALDO_SEG"
   END DSRECORD
   BEGIN DSRECORD
      Identifier "V0S3"
      OLEType "CPxLookup"
      Name "LKP_Tasas_Oficinas"
      LookupSources "tasas_ref_YYYYMM.txt; T_OFICINAS_MAESTRO; ajustes_finmes.csv"
   END DSRECORD
   BEGIN DSRECORD
      Identifier "V0S4"
      OLEType "CDbTarget"
      Name "TGT_DM_CARTERA"
      TargetTable "DM_CARTERA_CONSOLIDADA"
   END DSRECORD
END DSJOB`
  },
  {
    id: 'doc-analista-notas',
    world: 'documental',
    category: 'Notas + Excel Validación Analista',
    filename: '06_Analisis_y_Matriz_Maria.xlsx / .md',
    format: 'MD + XLSX',
    owner: 'María G. (Analista Migración)',
    date: '2026-03-22',
    standard: 'Hecho a su manera (sin plantilla)',
    badgeColor: 'amber',
    summary:
      'Análisis manual hecho por la analista que leyó el .dsx y los documentos, proponiendo mapeo hacia la nube y enviándolo al validador destino.',
    hiddenPitfalls: [
      'Mezcla decisiones confirmadas con supuestos pendientes ("Por confirmar con destino").',
      'Advierte que T_OFICINAS_MAESTRO y ajustes_finmes.csv quedaron para Sprint 2, pero nadie lo registró en un tracker formal.'
    ],
    contentType: 'document',
    content: `=== NOTAS PERSONALES DE MIGRACIÓN — MARÍA (UC-042) ===
Enviado a: Roberto (Validador Destino) — Asunto: "RV: Validación mapeo Cartera Comercial v3 final_ok"

Resumen de mi análisis manual del .dsx:
1. Para Sprint 1 en DEV propuse migrar primero T_CRED_SALDOS y tasas_ref_YYYYMM.txt usando el framework corporativo.
2. Mapeo validado por Roberto:
   - EST_CTA <> 'C'  ==>  en config del framework poner exclude_status: ["C"]
   - MORA_PONDERADA  ==>  mantener fórmula ponderada y mismo nombre de columna por dependencia de Riesgos (UC-089).
3. PENDIENTES / RIESGOS ANOTADOS EN MI EXCEL:
   - [PENDIENTE] Ingesta de T_OFICINAS_MAESTRO (no alcanzo en Sprint 1).
   - [BLOQUEADO] ajustes_finmes.csv: destino aún no confirma si llega por SFTP o bucket manual.
   - [ATENCIÓN] Revisar que DEV incluya exclusión COD_SUC != '999' (se lo pasé por chat al dev, confirmar si quedó en el PR).`
  },
  {
    id: 'doc-pdf-tobe',
    world: 'documental',
    category: 'PDF Arquitectura To-Be Cloud',
    filename: '07_Arquitectura_ToBe_DEV_UC042.pdf',
    format: 'PDF',
    owner: 'Arquitecto de Solución',
    date: '2026-03-28',
    standard: 'Guía de referencia técnica',
    badgeColor: 'amber',
    summary:
      'Describe cómo el framework custom separa la solución en 4 repositorios independientes donde los archivos declarativos se registran vía GitHub Actions al hacer merge.',
    hiddenPitfalls: [
      'Explica la convención indirecta del framework: sin entender el flujo CI/CD, leer un solo repositorio no explica cómo corre el proceso.'
    ],
    contentType: 'document',
    content: `=== ARQUITECTURA TO-BE EN DEV — FRAMEWORK CORPORATIVO ===
Patrón Config-Driven Multi-Repositorio para UC-042:

1. repo-01-cloud-infra: Provisiona recursos parametrizados (zona raw, esquema curated, identidad de ejecución) y publica sus identificadores en el registro de infraestructura.
2. repo-02-ingestion-config: Contiene archivos YAML de ingesta. No contiene motores ejecutables; al hacer merge a rama 'dev', GitHub Actions matricula la configuración en el Control Plane del servicio de ingesta.
3. repo-03-transform-config: Define reglas declarativas y plantillas SQL parametrizadas que un workflow CI/CD despliega en el motor de transformación.
4. repo-04-etl-orchestration: Declara el DAG lógico que encadena ingesta -> transformación -> publicación en DM_CARTERA_CONSOLIDADA y registra linaje de tablas.`
  },

  // ==================== MUNDO REPOSITORIOS CLOUD DEV ====================
  {
    id: 'repo-01-infra',
    world: 'codigo',
    category: 'Repo 1: Infraestructura Cloud',
    filename: 'repo-01-cloud-infra / envs/dev/uc042_cartera.tf',
    format: 'HCL / IaC',
    owner: 'Equipo Platform / Infra',
    date: '2026-04-02',
    standard: 'IaC Parametrizado (DEV)',
    badgeColor: 'cyan',
    summary:
      'Crea el bucket raw, el esquema curated y los permisos IAM parametrizados para UC-042, exportando claves simbólicas que consumen los otros repositorios.',
    hiddenPitfalls: [
      'Define el ancla "dev_raw_cartera_uc042" que luego referencian los YAML del repo-02.',
      'Solo autoriza secretos de Oracle y SFTP regulador (no crea carpeta/permisos para ajustes manuales).'
    ],
    contentType: 'code',
    language: 'hcl',
    content: `# repo-01-cloud-infra :: envs/dev/uc042_cartera.tf
module "uc042_data_zone" {
  source           = "../../modules/data_zone"
  use_case_id      = "UC-042"
  environment      = "dev"
  raw_bucket_key   = "dev_raw_cartera_uc042"
  curated_schema   = "curated_cartera_dev"
  serving_table    = "DM_CARTERA_CONSOLIDADA"

  authorized_secret_refs = [
    "secret://dev/oracle/svc_cartera_ro",
    "secret://dev/sftp/sftp_reg_read"
  ]

  tags = {
    track      = "migracion-cartera"
    owner_repo = "repo-01-cloud-infra"
  }
}`
  },
  {
    id: 'repo-02-ingesta',
    world: 'codigo',
    category: 'Repo 2: Config Ingesta + CI/CD',
    filename: 'repo-02-ingestion-config / configs/uc042/*.yaml + workflow',
    format: 'YAML + GHA',
    owner: 'Equipo Ingeniería de Datos',
    date: '2026-04-06',
    standard: 'Config-Driven Framework',
    badgeColor: 'cyan',
    summary:
      'Declara 2 ingestas parametrizadas (Saldos Oracle y Tasas SFTP) e incluye el GitHub Action que las matricula en el servicio cloud al hacer merge.',
    hiddenPitfalls: [
      'NO contiene el código del motor de ingesta, solo parámetros inyectados por CI/CD.',
      'BRECHA REAL: Solo matricula T_CRED_SALDOS y tasas_ref; faltan T_OFICINAS_MAESTRO y ajustes_finmes.csv.'
    ],
    contentType: 'code',
    language: 'yaml',
    content: `# repo-02-ingestion-config :: configs/uc042/ing_saldos_core.yaml
ingestion_id: "ing_uc042_saldos_core"
use_case: "UC-042"
source:
  connector: "oracle_jdbc_v2"
  secret_ref: "secret://dev/oracle/svc_cartera_ro"
  table: "T_CRED_SALDOS"
  watermark_column: "FECHA_CORTE"
target:
  infra_bucket_ref: "\${infra.dev_raw_cartera_uc042}"
  path: "/raw/saldos_core/"
---
# repo-02-ingestion-config :: configs/uc042/ing_tasas_sftp.yaml
ingestion_id: "ing_uc042_tasas_sftp"
use_case: "UC-042"
source:
  connector: "sftp_delimited"
  secret_ref: "secret://dev/sftp/sftp_reg_read"
  file_pattern: "tasas_ref_*.txt"
  delimiter: "|"
  has_header: false
target:
  infra_bucket_ref: "\${infra.dev_raw_cartera_uc042}"
  path: "/raw/tasas_reg/"
---
# repo-02-ingestion-config :: .github/workflows/register-ingestion.yml
on:
  push:
    branches: [dev]
    paths: ["configs/**/*.yaml"]
jobs:
  register_framework_configs:
    steps:
      - name: Matricular configuraciones en Control Plane de Ingesta
        run: framework-cli register-ingestion --env dev --config-dir configs/uc042/`
  },
  {
    id: 'repo-03-transform',
    world: 'codigo',
    category: 'Repo 3: Config Transformación + CI/CD',
    filename: 'repo-03-transform-config / configs/uc042/trf_mora_ponderada.yaml',
    format: 'YAML + SQL + GHA',
    owner: 'Equipo Ingeniería de Datos',
    date: '2026-04-09',
    standard: 'Config-Driven Framework',
    badgeColor: 'cyan',
    summary:
      'Configura las reglas de transformación y la fórmula SQL de mora ponderada que se despliega vía CI/CD al motor de transformación.',
    hiddenPitfalls: [
      'Implementa exclude_status: ["C"] y la fórmula MORA_PONDERADA correctamente.',
      'DEFECTO CRÍTICO DETECTABLE: Omite el filtro COD_SUC != "999" exigido por el .dsx y el transcript.'
    ],
    contentType: 'code',
    language: 'yaml',
    content: `# repo-03-transform-config :: configs/uc042/trf_mora_ponderada.yaml
transform_id: "trf_uc042_mora_ponderada"
use_case: "UC-042"
inputs:
  saldos: "\${infra.dev_raw_cartera_uc042}/raw/saldos_core/"
  tasas:  "\${infra.dev_raw_cartera_uc042}/raw/tasas_reg/"
  calendario_ref: "table://shared.REF_CALENDARIO_CONTABLE"
business_rules:
  exclude_status: ["C"]          # RN-01: Cuentas castigadas
  # NOTA: No existe filtro para COD_SUC != '999' !
metrics:
  - name: "MORA_PONDERADA"
    expression: "(SALDO_CAP * DIAS_MORA * FACTOR_REG) / SUM(SALDO_CAP) OVER (PARTITION BY SEG_ID)"
output:
  schema_ref: "\${infra.curated_cartera_dev}"
  table: "DM_CARTERA_CONSOLIDADA"
---
# .github/workflows/deploy-transform.yml -> Ejecuta:
# framework-cli deploy-transform --env dev --spec configs/uc042/trf_mora_ponderada.yaml`
  },
  {
    id: 'repo-04-orchestration',
    world: 'codigo',
    category: 'Repo 4: Orquestación ETL y Linaje',
    filename: 'repo-04-etl-orchestration / dags/uc042_cartera_mensual.yaml',
    format: 'YAML + Lineage',
    owner: 'Equipo DataOps',
    date: '2026-04-11',
    standard: 'Declarative DAG + Tablas',
    badgeColor: 'cyan',
    summary:
      'Encadena las ingestas del repo-02 y la transformación del repo-03, y registra explícitamente qué tablas consume y publica para otros casos de uso.',
    hiddenPitfalls: [
      'Une explícitamente los IDs declarados en repo-02 y repo-03 en una sola ejecución.',
      'Declara el contrato de salida DM_CARTERA_CONSOLIDADA consumido por UC-089.'
    ],
    contentType: 'code',
    language: 'yaml',
    content: `# repo-04-etl-orchestration :: dags/uc042_cartera_mensual.yaml
pipeline_id: "dag_uc042_cartera_mensual"
use_case: "UC-042"
schedule: "0 6 2 * *"   # Día 2 de cada mes a las 06:00
tasks:
  - id: "step_ing_saldos"
    invoke_registered: "ing_uc042_saldos_core"      # Desde repo-02
  - id: "step_ing_tasas"
    invoke_registered: "ing_uc042_tasas_sftp"       # Desde repo-02
  - id: "step_transform_mora"
    depends_on: ["step_ing_saldos", "step_ing_tasas"]
    invoke_registered: "trf_uc042_mora_ponderada"   # Desde repo-03
table_lineage:
  consumes_shared_tables:
    - "shared.REF_CALENDARIO_CONTABLE"
  produces_serving_tables:
    - name: "DM_CARTERA_CONSOLIDADA"
      known_consumers: ["UC-089_Riesgo_Provisiones"]`
  }
];
