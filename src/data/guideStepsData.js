// Guía paso a paso escrita en lenguaje claro para audiencias de Ingeniería de Datos
// (Sin jerga académica innecesaria, con árboles reales de SharePoint + GitHub e instrucciones claras en cada experimento)

export const SOURCE_TREES = {
  sharepoint: {
    rootLabel: 'SharePoint / Migracion_Cartera / UC-042/',
    subtitle: 'Documentación de negocio, archivos informales del equipo y exportación legacy',
    folders: [
      {
        name: '01_Negocio_y_Discovery/',
        files: [
          { id: 'doc-pdf-negocio', routeId: 'route-pdf', name: '01_Negocio_UC042_CarteraComercial.pdf', note: 'PDF base del PO (incompleto)' },
          { id: 'doc-excel-fuentes', routeId: 'route-excel', name: '02_Fuentes_Proactivo_Juan.xlsx', note: 'Excel armado por Soporte TI sin plantilla' },
          { id: 'doc-transcript', routeId: 'route-transcript', name: '03_Transcript_Discovery_14Mar.txt', note: 'Grabación de reunión con Negocio y Ops' }
        ]
      },
      {
        name: '02_Sistema_Actual_Legacy/',
        files: [
          { id: 'doc-diagrama-asis', routeId: 'route-diagram', name: '04_Arquitectura_AsIs_Legacy.svg', note: 'Diagrama de cómo funciona hoy' },
          { id: 'doc-dsx-legacy', routeId: 'route-dsx', name: '05_Job_Legacy_EXT_CARTERA_MENSUAL.dsx', note: 'Exportación real del job ETL actual' }
        ]
      },
      {
        name: '03_Analisis_Migracion/',
        files: [
          { id: 'doc-analista-notas', routeId: 'route-transcript', name: '06_Analisis_y_Matriz_Maria.xlsx', note: 'Notas y mapeo manual de la analista' },
          { id: 'doc-pdf-tobe', routeId: 'route-pdf', name: '07_Arquitectura_ToBe_DEV_UC042.pdf', note: 'Guía del framework en la nube' }
        ]
      }
    ]
  },
  github: {
    rootLabel: 'GitHub Organization / plataforma-datos-dev/',
    subtitle: '4 repositorios separados en rama dev (infra, configuraciones parametrizadas y CI/CD)',
    repos: [
      {
        name: 'repo-01-cloud-infra (Terraform / IaC)',
        files: [
          { id: 'repo-01-infra', routeId: 'route-repos', name: 'envs/dev/uc042_cartera.tf', note: 'Crea buckets, esquemas y permisos de secretos' }
        ]
      },
      {
        name: 'repo-02-ingestion-config (Config + CI/CD)',
        files: [
          { id: 'repo-02-ingesta', routeId: 'route-repos', name: 'configs/uc042/ing_saldos_core.yaml', note: 'Configura ingesta de T_CRED_SALDOS' },
          { id: 'repo-02-ingesta', routeId: 'route-repos', name: 'configs/uc042/ing_tasas_sftp.yaml', note: 'Configura ingesta SFTP del regulador' },
          { id: 'repo-02-ingesta', routeId: 'route-repos', name: '.github/workflows/register-ingestion.yml', note: 'CI/CD que matricula los YAML al hacer merge' }
        ]
      },
      {
        name: 'repo-03-transform-config (Reglas + CI/CD)',
        files: [
          { id: 'repo-03-transform', routeId: 'route-repos', name: 'configs/uc042/trf_mora_ponderada.yaml', note: 'Reglas de negocio y fórmula SQL en DEV' },
          { id: 'repo-03-transform', routeId: 'route-repos', name: '.github/workflows/deploy-transform.yml', note: 'CI/CD que despliega la transformación' }
        ]
      },
      {
        name: 'repo-04-etl-orchestration (DAGs y Tablas)',
        files: [
          { id: 'repo-04-orchestration', routeId: 'route-repos', name: 'dags/uc042_cartera_mensual.yaml', note: 'Encadena los pasos y declara tablas consumidas/creadas' }
        ]
      }
    ]
  }
};

export const GUIDE_CHAPTERS = [
  {
    id: 'step-1',
    num: 1,
    part: 'design',
    partLabel: 'Parte I · Cómo preparar el conocimiento (Diseño)',
    shortTitle: 'De dónde viene todo y cómo entra',
    title: 'Paso 1. De dónde viene la información y por qué no todo puede leerse igual',
    lead:
      'En un proyecto real de migración, el conocimiento no vive en una sola carpeta ordenada: tienes archivos de negocio en SharePoint (PDFs, Excels hechos sin plantilla, transcripts, diagramas y jobs legacy .dsx) y, al mismo tiempo, varios repositorios en GitHub con Terraform, archivos de configuración y pipelines de CI/CD. Si metes todo por el mismo lector de texto plano, pierdes tablas, flechas y relaciones entre repos. Por eso el primer paso es separar los archivos por tipo apenas entran.',
    blueprint: {
      input: 'Dos mundos reales: una carpeta de SharePoint con documentos y exportaciones de negocio + 4 repositorios en GitHub (Terraform, YAML de ingesta, reglas de transformación, DAGs y GitHub Actions).',
      implement: 'Un paso de entrada sencillo que hace 3 cosas: (1) revisa si el archivo cambió desde la última vez para no reprocesarlo todo, (2) anota quién lo creó, cuándo y qué tan oficial es, y (3) lo envía al lector adecuado según su tipo.',
      output: 'Cada archivo queda registrado con su "ficha de origen" (autor, fecha, carpeta o repositorio y nivel de confianza) y encaminado a su lector especializado.'
    },
    howToTry: [
      'Haz clic en distintos archivos del árbol de SharePoint (izquierda) y de los 4 repositorios de GitHub (derecha).',
      'Observa debajo por qué cada archivo toma una ruta diferente y qué datos básicos se anotan antes de leer su contenido.',
      'Si quieres ver el contenido real de cualquier archivo, pulsa "Ver contenido real del archivo".'
    ],
    checklist: [
      'No mezcles todos los archivos en una sola lectura genérica: un Excel con celdas combinadas, un diagrama y un repositorio con GitHub Actions requieren lectores distintos.',
      'Anota siempre de dónde viene cada archivo (carpeta de SharePoint o repositorio/rama/commit de GitHub) y qué tan confiable es: el código en DEV y el job .dsx productivo mandan sobre un PDF preliminar.',
      'Guarda una marca de versión (como un checksum del archivo) para que, cuando se actualice un solo archivo mañana, solo vuelvas a leer ese y no todo el proyecto.'
    ]
  },
  {
    id: 'step-2',
    num: 2,
    part: 'design',
    partLabel: 'Parte I · Cómo preparar el conocimiento (Diseño)',
    shortTitle: 'Limpiar y traducir cada formato',
    title: 'Paso 2. Limpiar cada formato para rescatar la información escondida',
    lead:
      'Una vez que cada archivo llega a su lector correspondiente, lo traducimos a una versión limpia y estructurada. Aquí es donde rescatamos los detalles que normalmente se pierden: una nota escrita en una celda suelta del Excel de Juan, un filtro escondido dentro del archivo .dsx o el hecho de que un archivo YAML en GitHub no corre solo, sino que un pipeline de GitHub Actions lo registra en el framework.',
    blueprint: {
      input: 'El archivo original junto con la ficha de origen que creamos en el Paso 1.',
      implement: 'Un traductor simple por tipo de archivo: uno para Excels desordenados, uno para el archivo .dsx, uno para diagramas, uno para transcripts de reuniones y uno para repositorios con CI/CD.',
      output: 'Información limpia y ordenada: tablas listas para consultar, reglas del .dsx separadas una por una, decisiones de reuniones y contratos claros de cada repositorio.'
    },
    howToTry: [
      'Alterna entre los 5 botones de arriba (Excel de Juan, Job .dsx, Repo + GitHub Actions, Transcript y Diagrama).',
      'Compara la columna izquierda ("Cómo llega el archivo") contra la columna derecha ("Cómo queda después de limpiarlo").',
      'Fíjate en el Excel de Juan: el lector separa la nota de la fila 1, detecta los títulos reales en la fila 3 y rescata la alerta de ajustes_finmes.csv.'
    ],
    checklist: [
      'En Excels hechos "a mano": busca en qué fila empiezan realmente los títulos de columna, separa las notas sueltas y conserva la tabla como datos estructurados (no la conviertas en un bloque desordenado de texto).',
      'En jobs legacy (.dsx): lee bloque por bloque (origen, transformación, lookup, destino) para conservar intactos los filtros (EST_CTA <> C y COD_SUC <> 999) y las fórmulas.',
      'En repositorios con framework parametrizado: lee siempre el YAML junto con su archivo de GitHub Actions para saber qué servicio activa esa configuración cuando hay un merge.'
    ]
  },
  {
    id: 'step-3',
    num: 3,
    part: 'design',
    partLabel: 'Parte I · Cómo preparar el conocimiento (Diseño)',
    shortTitle: 'Partir sin romper y dar contexto',
    title: 'Paso 3. Cómo partir los textos sin romper reglas y añadir contexto de negocio',
    lead:
      'Los modelos de IA y los buscadores trabajan dividiendo documentos largos en fragmentos manejables (chunks). Pero hay dos trampas clásicas: si cortas a ciegas cada N caracteres, partes una fórmula o un bloque YAML por la mitad; y si guardas un fragmento de código aislado (como exclude_status: ["C"]), nadie sabrá al buscar "cuentas castigadas" que ese código responde a esa regla. La solución es respetar los bloques lógicos y pegarles arriba una breve etiqueta de contexto.',
    blueprint: {
      input: 'Los textos, bloques de .dsx y archivos de repositorios ya limpios del Paso 2 (las tablas de Excel van aparte, directo a base tabular).',
      implement: 'Un divisor que corta por secciones o bloques completos (nunca a mitad de una regla) + una etiqueta corta arriba de cada bloque que explica de qué archivo viene y qué hace en lenguaje de negocio.',
      output: 'Fragmentos íntegros y autoexplicativos, listos para guardarse en los buscadores del siguiente paso.'
    },
    howToTry: [
      'Deja seleccionado el archivo .dsx y el modo "Tamaño Fijo". Arrastra el slider de Tamaño hacia la izquierda (ej. 160c) y mira las alertas rojas cuando parte una expresión crítica.',
      'Ahora haz clic en "+ Contexto de negocio" y mira cómo desaparecen las alertas y aparece la etiqueta morada explicando el bloque en lenguaje claro.',
      'Cambia el archivo a "Repo 3: Config Transformación" para ver cómo la etiqueta une "cuentas castigadas" con exclude_status: ["C"].'
    ],
    checklist: [
      'Nunca cortes código, configuraciones YAML ni archivos .dsx cada X caracteres fijos: corta siempre por bloques lógicos completos.',
      'Agrega a cada fragmento un encabezado corto de 2 líneas diciendo a qué caso de uso pertenece, de qué archivo sale y qué hace en palabras simples.',
      'Esta etiqueta de contexto es el truco principal para que una pregunta escrita en lenguaje de negocio encuentre archivos técnicos en GitHub.'
    ]
  },
  {
    id: 'step-4',
    num: 4,
    part: 'design',
    partLabel: 'Parte I · Cómo preparar el conocimiento (Diseño)',
    shortTitle: 'Cómo y dónde se guarda todo',
    title: 'Paso 4. Cómo se almacena la información (por qué usamos 4 lugares distintos)',
    lead:
      'Aquí respondemos una pregunta clave: ¿cómo se guarda realmente toda esta información? Si guardas todo solo en una base de vectores (embeddings), fallarás buscando códigos exactos como COD_SUC o consultando filas de un Excel. En ingeniería de datos ya sabemos que no se usa la misma base para todo: aquí guardamos la información en 4 lugares sincronizados, cada uno excelente para un tipo de búsqueda.',
    blueprint: {
      input: 'Los fragmentos con contexto (Paso 3), las tablas limpias de los Excels (Paso 2) y la copia actualizada de los 4 repositorios de GitHub.',
      implement: '4 lugares de almacenamiento conectados por el mismo nombre de archivo: (1) Buscador por significado (vectores), (2) Buscador por palabra exacta (BM25), (3) Base de tablas para los Excels (SQL) y (4) Copia navegable de los repos de GitHub.',
      output: 'Una base de conocimiento ordenada donde puedes buscar por concepto, por nombre exacto de tabla, con SQL sobre Excels o leyendo el código directo de GitHub.'
    },
    howToTry: [
      'Recorre las 4 pestañas de arriba una por una para ver cómo queda guardada la misma información en cada lugar.',
      'En la pestaña 1 (Buscador por significado), pulsa "Contexto de negocio: ON / OFF" y mira cómo los puntos azules de los repositorios se acercan o se alejan de la pregunta.',
      'En la pestaña 3 (Tablas SQL) filtra las fuentes del Excel; y en la pestaña 4 (Repos GitHub) prueba buscar "COD_SUC" para comprobar que da 0 resultados en DEV.'
    ],
    checklist: [
      'Buscador por significado (Vectores): sirve cuando negocio y código usan palabras distintas ("cuentas castigadas" ↔ exclude_status: ["C"]).',
      'Buscador por palabra exacta (BM25): actúa como un buscador preciso para nombres técnicos exactos como T_CRED_SALDOS, MORA_PONDERADA o UC-089.',
      'Tablas limpias (SQL): los Excels y CSVs se guardan como tablas reales para filtrarlos sin inventar datos.',
      'Copia viva de repositorios GitHub: conserva los archivos intactos para parseo AST en Paso 5A y lectura completa de módulos sin fragmentar.'
    ]
  },
  {
    id: 'step-5',
    num: 5,
    part: 'design',
    partLabel: 'Parte I · Cómo preparar el conocimiento (Diseño)',
    shortTitle: 'Cómo se cruzan Docs y Código',
    title: 'Paso 5. ¿Y qué pasa después de guardar? Cómo se hace el cruce (Match) entre documentos y repos',
    lead:
      'Guardar los archivos es solo la mitad del trabajo. Para saber con certeza que un caso de uso del PDF se implementó en tales archivos de 4 repositorios distintos —y descubrir qué falta—, corremos un proceso de cruce en 4 fases, de lo más seguro y exacto a lo más analítico.',
    blueprint: {
      input: 'Las piezas extraídas de SharePoint (fuentes, reglas, tablas) y de los 4 repositorios de GitHub (recursos Terraform, YAMLs, CI/CD y DAGs).',
      implement: 'Un proceso de cruce en 4 pasos ordenados: (A) unir lo que comparte nombre exacto, (B) seguir las referencias entre los 4 repos de GitHub, (C) cruzar reglas de negocio con código y verificarlas, y (D) restar lo que falta en DEV.',
      output: 'Una tabla verificada de relaciones entre negocio, legacy y código DEV, más una lista concreta de faltantes y defectos.'
    },
    howToTry: [
      'Pulsa "Ejecutar siguiente fase →" paso a paso (de la Fase A hasta la Fase D).',
      'Observa cómo en la Fase B se conectan automáticamente repo-01 → repo-02 → repo-03 → repo-04 siguiendo variables como ${infra.dev_raw_cartera_uc042}.',
      'Llega hasta la Fase D para ver cómo el cruce detecta automáticamente que en DEV falta el filtro COD_SUC != "999" y 2 fuentes de ingesta.'
    ],
    checklist: [
      'Empieza siempre por cruces exactos (nombres de tablas, usuarios técnicos, IDs de caso de uso): son rápidos y casi nunca se equivocan.',
      'En frameworks repartidos en varios repositorios, rastrea las referencias entre archivos (nombres de buckets creados en Terraform usados luego en YAML de ingesta y llamados desde el DAG).',
      'Cuando cruces una frase de negocio con código por significado, haz que el sistema lea el archivo real para confirmarlo antes de darlo por válido.',
      'Por último, compara la lista completa de fuentes y reglas pedidas contra lo que existe en DEV: de ahí salen las alertas de avance real.'
    ]
  },
  {
    id: 'step-6',
    num: 6,
    part: 'design',
    partLabel: 'Parte I · Cómo preparar el conocimiento (Diseño)',
    shortTitle: 'El mapa vivo y sus actualizaciones',
    title: 'Paso 6. Guardar los cruces en un mapa conectado y mantenerlo al día sin reprocesar todo',
    lead:
      'En lugar de volver a hacer todos estos cruces cada vez que alguien hace una pregunta, guardamos el resultado del Paso 5 como un mapa conectado (un grafo de relaciones) junto con un resumen del estado del caso de uso. Cuando mañana un desarrollador hace un merge en GitHub, solo se actualiza esa pequeña parte del mapa.',
    blueprint: {
      input: 'Las relaciones verificadas y las alertas detectadas en el Paso 5.',
      implement: 'Un mapa de nodos y conexiones (documentos ↔ reglas ↔ repositorios ↔ tablas) conectado a eventos de GitHub y SharePoint para actualizar solo lo que cambia.',
      output: 'Un mapa siempre vigente que permite saltar desde un documento de negocio hasta el repositorio exacto en segundos.'
    },
    howToTry: [
      'Arrastra cualquier caja del mapa con el mouse para explorar sus conexiones y haz clic en un nodo para leer su detalle.',
      'Prueba cambiar entre "Solo búsqueda básica (0 saltos)" y "Con mapa conectado (2 saltos)" y pulsa "▶ Animar recorrido" para ver cuánta información extra descubre el mapa.',
      'Ahora pulsa "⚡ Simular merge en repo-03 (+COD_SUC!=999)" arriba y observa cómo la caja roja de defecto cambia a verde y la cobertura sube del 68% al 84% al instante.'
    ],
    checklist: [
      'Cada flecha del mapa guarda exactamente en qué archivo y línea se encontró la prueba, para que nadie tenga que confiar a ciegas.',
      'Conecta un aviso automático en GitHub (cuando alguien hace merge a dev): solo se relee ese archivo modificado y se recalculan las alertas de UC-042.',
      'Esto evita que la base de conocimiento quede desactualizada a las dos semanas, que es el motivo por el cual suelen morir las wikis manuales.'
    ]
  },
  {
    id: 'step-7',
    num: 7,
    part: 'consumption',
    partLabel: 'Parte II · Cómo lo usa el equipo (Consumo)',
    shortTitle: 'Cómo responde el asistente paso a paso',
    title: 'Paso 7. El momento del consumo: cómo se combinan documentos y código para responder una pregunta',
    lead:
      'Ahora pasamos al lado del usuario final: una persona nueva haciendo onboarding, un PO revisando el avance del track o un arquitecto haciendo una pregunta que mezcla negocio y código. Mira en cámara lenta los 5 pasos internos que ejecuta el asistente desde que recibe la pregunta hasta que entrega una respuesta con enlaces exactos.',
    blueprint: {
      input: 'Una pregunta del equipo (de Onboarding, de Estado del Track o una pregunta cruzada entre SharePoint y GitHub).',
      implement: 'Un coordinador en 5 pasos: entiende qué se pide → reparte búsquedas en paralelo a los 4 almacenes y al mapa → compara contradicciones → arma el contexto exacto → redacta la respuesta con citas clicables.',
      output: 'Una respuesta clara que une negocio y código, señala contradicciones (ej. PDF vs .dsx vs DEV) y enlaza a cada archivo original.'
    },
    howToTry: [
      'Elige uno de los 3 frentes de consumo (Onboarding, Validación de Track o Pregunta Híbrida) — o edita la pregunta tú mismo.',
      'Pulsa "Avanzar paso (1/5) →" uno por uno para ver en cámara lenta qué hace el sistema en cada etapa interna.',
      'Al llegar al paso 5, haz clic en cualquiera de las citas (📄) para abrir y verificar el archivo real de SharePoint o GitHub.'
    ],
    checklist: [
      'Para personas nuevas (Onboarding): ofrece preguntas guiadas listas para usar que explican el negocio y arman el rompecabezas de los 4 repositorios.',
      'Para validar avance (Track): cruza el mapa vivo con una búsqueda directa en los repos de GitHub para confirmar qué falta realmente.',
      'Para preguntas mixtas: busca en paralelo en ambos mundos y pídele explícitamente al modelo que avise si un documento contradice al código desplegado.'
    ]
  },
  {
    id: 'step-8',
    num: 8,
    part: 'consumption',
    partLabel: 'Parte II · Cómo lo usa el equipo (Consumo)',
    shortTitle: 'Qué pasa si quitas piezas del diseño',
    title: 'Paso 8. ¿Dónde está el valor del diseño? Prueba a apagar piezas y mira qué se rompe en consumo',
    lead:
      'Muchas veces se intenta resolver todo poniendo un modelo de IA potente al final, sin cuidar cómo se preparó y guardó la información atrás. En este último experimento puedes apagar cualquiera de las piezas de Diseño (Pasos 1 al 6) y comprobar al instante cómo se degrada la respuesta para el usuario.',
    blueprint: {
      input: 'Los 5 bloques principales de Diseño (encendidos o apagados) y una pregunta de cualquiera de los 3 frentes de consumo.',
      implement: 'Un conjunto de preguntas de prueba reales de tu equipo para medir que cada mejora en la preparación de datos realmente mejore las respuestas.',
      output: 'Evidencia clara de por qué el 80% del éxito está en cómo preparas y conectas los datos antes de que el usuario pregunte.'
    },
    howToTry: [
      'En el diagrama animado de abajo, haz clic directamente sobre el primer bloque "Parsers (.dsx/XLS/SVG)" para apagarlo.',
      'Mira cómo el cable se corta, el indicador de precisión cae y la respuesta deja de ver el filtro COD_SUC != "999" y el archivo ajustes_finmes.csv.',
      'Prueba también el botón rápido "Solo Vector Clásico" (todo apagado) frente a "Todo ON (100%)" cambiando entre los 3 frentes de consumo.'
    ],
    checklist: [
      'Apagar los lectores de Excel y .dsx hace que el sistema crea que solo existen 3 fuentes y reporte un avance falso (~85% en vez del 68% real).',
      'Apagar el cruce Multi-Repo impide explicar cómo se combinan Terraform, los YAML y GitHub Actions.',
      'Antes de llevar tu solución a producción, guarda 15 preguntas difíciles de tu equipo y úsalas como pruebas automáticas cada vez que ajustes el diseño.'
    ]
  }
];

// Rutas de Ingesta del Paso 1 explicadas en lenguaje sencillo
export const INGESTION_ROUTES = [
  {
    id: 'route-pdf',
    title: 'Documentos PDF (Negocio / Arquitectura)',
    nature: 'Documento con secciones y texto',
    artifactId: 'doc-pdf-negocio',
    authority: 'Referencia de negocio (puede estar incompleta)',
    detector: 'Reconoce que es un PDF y revisa si trae texto seleccionable o páginas con gráficos/tablas.',
    extractor: 'Lector de PDF que respeta títulos, párrafos y tablas sin mezclar columnas.',
    storesTarget: 'Buscador por significado + Buscador por palabra exacta',
    plainExplanation:
      'Cuando entra un PDF de SharePoint, no lo pegamos como un solo bloque de texto: respetamos sus títulos y reglas (RN-01, RN-02) y anotamos que proviene del PO, sabiendo que puede no tener los últimos detalles técnicos.',
    manifestSample: `{
  "archivo": "01_Negocio_UC042_CarteraComercial.pdf",
  "origen": "SharePoint / 01_Negocio_y_Discovery/",
  "tipo_asignado": "PDF_DOCUMENTO",
  "autor_y_fecha": "PO Negocio · 2026-02-10",
  "nivel_confianza": "referencia_funcional_base",
  "cambio_detectado": true,
  "enviar_a": "lector_pdf_estructurado"
}`
  },
  {
    id: 'route-excel',
    title: 'Excels hechos a mano (Sin plantilla)',
    nature: 'Hoja de cálculo irregular',
    artifactId: 'doc-excel-fuentes',
    authority: 'Dato técnico informal (muy valioso por nombres de tablas y URLs)',
    detector: 'Revisa las hojas del Excel y nota que hay celdas combinadas en la fila 1, títulos recién en la fila 3 y notas escritas en la última columna.',
    extractor: 'Lector especial de Excels: separa las notas libres, encuentra los títulos reales y convierte la tabla a filas limpias.',
    storesTarget: 'Base de Tablas (SQL) + Resumen en buscadores',
    plainExplanation:
      'Los Excels que alguien arma de buena voluntad rara vez siguen un estándar. En vez de leerlos como texto plano (que destruye qué valor pertenece a cada columna), los limpiamos para guardarlos como una tabla real consultable con SQL y rescatamos las advertencias escritas en columnas como "Ojo / Comentarios".',
    manifestSample: `{
  "archivo": "02_Fuentes_Proactivo_Juan.xlsx",
  "origen": "SharePoint / 01_Negocio_y_Discovery/",
  "tipo_asignado": "EXCEL_NO_ESTANDAR",
  "hallazgos_estructura": ["nota_combinada_fila_1", "titulos_en_fila_3", "columna_comentarios_libres"],
  "autor_y_fecha": "Juan P. (Soporte TI) · 2026-02-18",
  "enviar_a": "limpiador_excel_tabular"
}`
  },
  {
    id: 'route-transcript',
    title: 'Transcripts de reuniones y notas manuales',
    nature: 'Texto conversacional o notas libres',
    artifactId: 'doc-transcript',
    authority: 'Acuerdos, reglas ocultas y pendientes',
    detector: 'Detecta marcas de tiempo [00:11:22] y nombres de participantes, o notas de texto/Excel informal de la analista.',
    extractor: 'Lector de reuniones y notas: separa quién dijo qué y extrae acuerdos, reglas ocultas y bloqueos.',
    storesTarget: 'Buscador por significado + Alertas en el Mapa',
    plainExplanation:
      'En las reuniones salen verdades que nunca llegan al PDF (como la regla de excluir la sucursal 999). Este lector limpia las muletillas, conserva quién lo dijo y en qué minuto, y etiqueta si se trata de una regla obligatoria, una duda abierta o una dependencia con otro equipo.',
    manifestSample: `{
  "archivo": "03_Transcript_Discovery_14Mar.txt",
  "origen": "SharePoint / 01_Negocio_y_Discovery/",
  "tipo_asignado": "TRANSCRIPT_REUNION",
  "participantes": ["Ana (PO)", "Carlos (Ops)", "María", "Luis (Riesgos)"],
  "enviar_a": "extractor_acuerdos_y_reglas"
}`
  },
  {
    id: 'route-diagram',
    title: 'Diagramas e imágenes de arquitectura',
    nature: 'Imagen / Diagrama visual',
    artifactId: 'doc-diagrama-asis',
    authority: 'Mapa visual de referencia',
    detector: 'Reconoce que es una imagen o SVG con cajas y flechas en lugar de párrafos de texto.',
    extractor: 'Lector visual de diagramas: traduce cada caja y cada flecha (A → B) a una lista clara de conexiones.',
    storesTarget: 'Conexiones del Mapa + Descripción en buscadores',
    plainExplanation:
      'Un buscador de texto normal queda completamente ciego ante una imagen o un diagrama. Este lector identifica qué sistemas aparecen dibujados y hacia dónde apuntan las flechas para convertir el dibujo en conexiones reales.',
    manifestSample: `{
  "archivo": "04_Arquitectura_AsIs_Legacy.svg",
  "origen": "SharePoint / 02_Sistema_Actual_Legacy/",
  "tipo_asignado": "DIAGRAMA_VISUAL",
  "elementos_detectados": "5 cajas de sistemas · 4 flechas de flujo",
  "enviar_a": "lector_visual_diagramas"
}`
  },
  {
    id: 'route-dsx',
    title: 'Jobs ETL Legacy exportados (.dsx)',
    nature: 'Código técnico exportado de Software X',
    artifactId: 'doc-dsx-legacy',
    authority: 'Verdad operativa actual (alta prioridad)',
    detector: 'Reconoce la estructura interna del archivo exportado (BEGIN DSJOB / BEGIN DSRECORD).',
    extractor: 'Lector específico de jobs .dsx: separa cada paso del job (lectura, filtros, lookups, fórmulas y tabla destino).',
    storesTarget: 'Buscador exacto + Reglas Legacy en el Mapa',
    plainExplanation:
      'El archivo .dsx suele ser la única fuente que dice exactamente qué corre hoy en producción. Al leerlo con un lector dedicado en vez de como texto suelto, extraemos sin errores sus 4 fuentes reales, sus filtros exactos y la fórmula de mora ponderada.',
    manifestSample: `{
  "archivo": "05_Job_Legacy_EXT_CARTERA_MENSUAL.dsx",
  "origen": "SharePoint / 02_Sistema_Actual_Legacy/",
  "tipo_asignado": "JOB_ETL_LEGACY_DSX",
  "job_detectado": "EXT_CARTERA_MENSUAL",
  "nivel_confianza": "verdad_productiva_actual",
  "enviar_a": "lector_bloques_dsx"
}`
  },
  {
    id: 'route-repos',
    title: 'Repositorios de GitHub (Infra, Configs y CI/CD)',
    nature: 'Código declarativo repartido en 4 repositorios',
    artifactId: 'repo-02-ingesta',
    authority: 'Verdad desplegada en DEV (alta prioridad)',
    detector: 'Lee cada repositorio de GitHub en rama dev y distingue Terraform (.tf), configuraciones (.yaml/.sql) y pipelines de GitHub Actions (.github/workflows).',
    extractor: 'Lector de repositorios + CI/CD: lee los parámetros de cada archivo y los une con el workflow que los activa al hacer merge.',
    storesTarget: 'Copia viva de GitHub + Buscadores + Conexiones Multi-Repo',
    plainExplanation:
      'Como usamos un framework parametrizado, la lógica completa está partida en 4 repositorios de GitHub. Este lector guarda la rama y el commit exacto, extrae las variables que conectan un repo con otro (como ${infra.dev_raw_cartera_uc042}) y enlaza cada YAML con el GitHub Action que lo matricula.',
    manifestSample: `{
  "repositorio": "repo-02-ingestion-config",
  "rama_y_commit": "dev @ a7c91f4",
  "archivos_leidos": [
    "configs/uc042/ing_saldos_core.yaml",
    "configs/uc042/ing_tasas_sftp.yaml",
    ".github/workflows/register-ingestion.yml"
  ],
  "nivel_confianza": "verdad_desplegada_dev",
  "enviar_a": "lector_codigo_y_cicd"
}`
  }
];

// Casos de Normalización del Paso 2
export const NORMALIZATION_CASES = [
  {
    id: 'norm-excel',
    label: 'Excel de Juan (sin plantilla)',
    artifactId: 'doc-excel-fuentes',
    rules: [
      'Separa el mensaje informal de la celda A1 como una nota general de la hoja.',
      'Detecta automáticamente que los títulos de columna reales empiezan en la fila 3.',
      'Convierte las 4 filas en registros limpios listos para consultar con SQL.',
      'Rescata la advertencia de la columna "Ojo / Comentarios" sobre ajustes_finmes.csv para que no se pierda.'
    ],
    normalizedJson: `{
  "tabla_limpia": "tbl_fuentes_proactivo_juan",
  "nota_de_hoja": "Listado armado por Soporte TI desde producción",
  "filas_guardadas_en_sql": [
    { "nombre": "Core Créditos", "tabla_real": "T_CRED_SALDOS", "usuario": "svc_cartera_ro" },
    { "nombre": "Tasas Regulador", "archivo": "tasas_ref_YYYYMM.txt", "usuario": "sftp_reg_read", "separador": "|" },
    { "nombre": "Catálogo Oficinas", "tabla_real": "T_OFICINAS_MAESTRO", "usuario": "svc_cartera_ro" },
    { "nombre": "Ajustes Fin de Mes", "archivo": "ajustes_finmes.csv", "canal": "correo -> /landing/manual/" }
  ],
  "alertas_rescatadas": [
    "ajustes_finmes.csv NO está en el PDF del PO pero sin esto no cuadra contra contabilidad."
  ]
}`
  },
  {
    id: 'norm-dsx',
    label: 'Job Legacy (.dsx)',
    artifactId: 'doc-dsx-legacy',
    rules: [
      'Lee cada paso interno del job (Origen Oracle, Transformación, Lookups y Destino) sin mezclarlos.',
      'Separa los dos filtros obligatorios (EST_CTA <> C y COD_SUC <> 999) para poder verificarlos uno por uno contra DEV.',
      'Conserva completa la fórmula de MORA_PONDERADA y la tabla destino DM_CARTERA_CONSOLIDADA.'
    ],
    normalizedJson: `{
  "job_legacy": "EXT_CARTERA_MENSUAL",
  "fuentes_que_lee": ["T_CRED_SALDOS", "tasas_ref_YYYYMM.txt", "T_OFICINAS_MAESTRO", "ajustes_finmes.csv"],
  "filtros_obligatorios": [
    "EST_CTA <> 'C'  (excluir castigadas)",
    "COD_SUC <> '999' (excluir sucursales piloto)"
  ],
  "formula_mora": "(SALDO_CAP * DIAS_MORA * FACTOR_REG) / TOTAL_SALDO_SEG",
  "tabla_destino": "DM_CARTERA_CONSOLIDADA"
}`
  },
  {
    id: 'norm-repos',
    label: 'Repo GitHub + CI/CD',
    artifactId: 'repo-02-ingesta',
    rules: [
      'Extrae de cada archivo YAML qué tabla o archivo lee, qué secreto usa y en qué bucket destino escribe.',
      'Lee .github/workflows/register-ingestion.yml y conecta estos YAML con el comando que los matricula al hacer merge a dev.',
      'Deja marcada la referencia ${infra.dev_raw_cartera_uc042} para unirla con repo-01 (Terraform) en el Paso 5.'
    ],
    normalizedJson: `{
  "repositorio": "repo-02-ingestion-config",
  "como_se_activa": {
    "workflow_github": ".github/workflows/register-ingestion.yml",
    "cuando_corre": "al hacer merge a la rama dev tocando configs/**/*.yaml",
    "que_hace": "ejecuta framework-cli register-ingestion para matricular los parámetros"
  },
  "ingestas_declaradas": [
    { "id": "ing_uc042_saldos_core", "tabla": "T_CRED_SALDOS", "destino": "\${infra.dev_raw_cartera_uc042}" },
    { "id": "ing_uc042_tasas_sftp", "archivo": "tasas_ref_*.txt", "destino": "\${infra.dev_raw_cartera_uc042}" }
  ]
}`
  },
  {
    id: 'norm-transcript',
    label: 'Transcript de Reunión',
    artifactId: 'doc-transcript',
    rules: [
      'Limpia el texto informal de la reunión y agrupa por cada participante con su minuto exacto.',
      'Extrae únicamente los datos útiles: reglas ocultas, acuerdos pendientes y qué otros equipos consumen la tabla.'
    ],
    normalizedJson: `{
  "reunion": "Discovery UC-042 (14 de marzo)",
  "hallazgos_extraidos": [
    { "minuto": "00:11:22", "quien": "Carlos (Ops)", "tipo": "REGLA_OCULTA", "dato": "Hay que filtrar COD_SUC != '999' o el saldo se infla ~4%." },
    { "minuto": "00:12:28", "quien": "Ana (PO)", "tipo": "PENDIENTE", "dato": "ajustes_finmes.csv sigue vigente pero falta definir si entra en DEV o Fase 2." },
    { "minuto": "00:14:10", "quien": "Luis (Riesgos)", "tipo": "DEPENDENCIA", "dato": "UC-089 lee DM_CARTERA_CONSOLIDADA (no renombrar MORA_PONDERADA)." }
  ]
}`
  },
  {
    id: 'norm-diagram',
    label: 'Diagrama Visual As-Is',
    artifactId: 'doc-diagrama-asis',
    rules: [
      'Identifica los sistemas dibujados en las cajas y lee sus etiquetas.',
      'Convierte cada flecha del dibujo en una relación clara "Origen → Destino", conservando que el archivo manual llega por una ruta frágil.'
    ],
    normalizedJson: `{
  "diagrama": "04_Arquitectura_AsIs_Legacy.svg",
  "flujos_identificados": [
    "Core Oracle (T_CRED_SALDOS, T_OFICINAS_MAESTRO)  -->  Job EXT_CARTERA_MENSUAL.dsx",
    "SFTP Regulador (tasas_ref_YYYYMM.txt)            -->  Job EXT_CARTERA_MENSUAL.dsx",
    "Correo manual (ajustes_finmes.csv) [frágil]      -->  Job EXT_CARTERA_MENSUAL.dsx",
    "Job EXT_CARTERA_MENSUAL.dsx                      -->  DM_CARTERA_CONSOLIDADA --> Riesgos (UC-089)"
  ]
}`
  }
];

// Fases del Algoritmo de Match del Paso 5 (en palabras claras)
export const MATCH_PHASES = [
  {
    id: 'phase-a',
    phase: 'Fase A',
    title: 'Cruzar lo que tiene el mismo nombre exacto',
    method: 'Primero buscamos coincidencias 100% directas: nombres de tablas, archivos, usuarios técnicos o métricas que aparecen igual en SharePoint, en el .dsx y en GitHub.',
    confidence: 'Muy alta (0.98 – 1.00)',
    matches: [
      { left: 'Excel de Juan: T_CRED_SALDOS + svc_cartera_ro', right: 'repo-02: ing_saldos_core.yaml', rule: 'Misma tabla y mismo usuario técnico', status: 'VERIFICADO' },
      { left: 'Excel de Juan: tasas_ref_YYYYMM.txt (separado por "|")', right: 'repo-02: ing_tasas_sftp.yaml', rule: 'Mismo patrón de archivo y secreto SFTP', status: 'VERIFICADO' },
      { left: '.dsx + Reunión: DM_CARTERA_CONSOLIDADA y MORA_PONDERADA', right: 'repo-03 + repo-04', rule: 'Misma tabla destino y mismo nombre de columna', status: 'VERIFICADO' }
    ]
  },
  {
    id: 'phase-b',
    phase: 'Fase B',
    title: 'Conectar los 4 repositorios de GitHub entre sí',
    method: 'Como el framework separa infra, ingesta, transformación y orquestación, seguimos los nombres de variables compartidas y los workflows de CI/CD para reconstruir el flujo completo.',
    confidence: 'Exacta (estructural)',
    matches: [
      { left: 'repo-01 (Terraform): crea dev_raw_cartera_uc042', right: 'repo-02 y repo-03: usan ${infra.dev_raw_cartera_uc042}', rule: 'Variable compartida de infraestructura', status: 'CONECTADO' },
      { left: 'repo-02: ing_uc042_saldos_core e ing_uc042_tasas_sftp', right: 'GitHub Actions → repo-04 (DAG mensual)', rule: 'El DAG invoca exactamente los IDs matriculados por CI/CD', status: 'CONECTADO' },
      { left: 'repo-03: trf_uc042_mora_ponderada', right: 'GitHub Actions → repo-04 (step_transform_mora)', rule: 'El DAG ejecuta la transformación desplegada por repo-03', status: 'CONECTADO' }
    ]
  },
  {
    id: 'phase-c',
    phase: 'Fase C',
    title: 'Cruzar reglas escritas en negocio contra código y confirmarlas',
    method: 'Cuando negocio y código usan palabras distintas, usamos el buscador por significado (con las etiquetas de contexto del Paso 3) y luego leemos el archivo real para confirmar que realmente implementan lo mismo.',
    confidence: 'Alta (0.94 – 0.96)',
    matches: [
      { left: 'PDF del PO (RN-01): "excluir obligaciones castigadas"', right: '.dsx (EST_CTA <> C) ↔ repo-03 (exclude_status: ["C"])', rule: 'Confirmado leyendo el .dsx, las notas de María y repo-03', status: 'VERIFICADO' },
      { left: 'PDF del PO (RN-02): "mora ponderada del segmento"', right: '.dsx (V0S2) ↔ repo-03 (SUM OVER PARTITION BY SEG_ID)', rule: 'Misma fórmula verificada en ambos archivos', status: 'VERIFICADO' }
    ]
  },
  {
    id: 'phase-d',
    phase: 'Fase D',
    title: 'Comparar lo pedido vs. lo implementado en DEV (encontrar faltantes)',
    method: 'Por último, tomamos todas las fuentes y reglas encontradas en SharePoint y el .dsx, y verificamos con búsqueda directa en GitHub cuáles todavía NO existen en DEV.',
    confidence: 'Confirmado en código',
    matches: [
      { left: 'Reunión + .dsx: excluir sucursal piloto COD_SUC != "999"', right: 'repo-03: 0 apariciones de COD_SUC', rule: 'Confirmado que falta en DEV (inflaría ~4% el saldo)', status: 'DEFECTO CRÍTICO' },
      { left: 'PDF + Excel + .dsx: T_OFICINAS_MAESTRO', right: 'repo-02: sin archivo de ingesta', rule: 'Según notas de María, quedó aplazado para Sprint 2', status: 'PENDIENTE' },
      { left: 'Excel + Reunión + .dsx: ajustes_finmes.csv', right: 'repo-02: sin config | PDF PO: ni lo menciona', rule: 'Falta definir canal con el equipo destino', status: 'BLOQUEADO' }
    ]
  }
];
