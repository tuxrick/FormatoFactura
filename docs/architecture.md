# Arquitectura

FormatoFactura recibe el XML de una factura (CFDI), lee sus datos y genera el
documento con el formato que exige cada dependencia de gobierno.

Este documento define cómo se organiza el código y qué reglas debe cumplir todo
cambio. Las reglas de dependencias no son una convención: `npm run lint` falla
si se rompen.

## Patrón

**Monolito modular con arquitectura hexagonal (puertos y adaptadores) en cada
módulo.**

- **Monolito modular:** una sola aplicación Next.js desplegada en Vercel,
  dividida en módulos de negocio independientes. Cada módulo se puede entender,
  probar y cambiar sin leer los demás.
- **Hexagonal:** dentro de cada módulo, las reglas de negocio no conocen a
  Next.js, React, Vercel ni ningún proveedor. Todo lo externo (almacenamiento,
  IA, base de datos) entra por una interfaz (puerto) y se implementa en un
  adaptador intercambiable.

Por qué este patrón y no otro:

- El proyecto depende de piezas que van a cambiar o convivir: el lector del
  CFDI, el catálogo (hoy un JSON en disco, después quizá una base de datos),
  el dibujo del PDF y, más adelante, otras fuentes como el ZIP. Con puertos,
  cambiar o agregar una es escribir un adaptador, sin tocar reglas de negocio
  ni pantallas.
- Las reglas (qué archivo se acepta, cómo se valida una factura, qué campos
  exige cada formato) son lo más valioso y lo que más conviene probar. Al ser
  TypeScript puro se prueban sin navegador ni servidor.
- Un monolito basta para el volumen esperado y evita el costo operativo de
  microservicios. Si un módulo necesitara separarse, su API pública ya marca
  la frontera.

## Estructura de carpetas

```
src/
  app/                    Rutas de Next.js. Solo enrutan y traducen HTTP.
    api/documents/...     Route handlers: delegan en el módulo.
    layout.tsx, page.tsx
  modules/
    documents/            Un módulo de negocio.
      domain/             Reglas y tipos del negocio. TypeScript puro.
      application/        Casos de uso y puertos (interfaces).
        ports/
      infrastructure/     Adaptadores: implementan los puertos.
      presentation/       Componentes, hooks y textos de la interfaz.
      composition/        Raíz de composición del navegador.
      testing/            Dobles de prueba del módulo.
      index.ts            API pública para páginas y navegador.
      server.ts           API pública para servidor y raíz de composición.
  shared/                 Código sin negocio, usable por cualquier módulo.
    ui/                   Componentes genéricos.
    lib/                  Utilidades (formato de números, etc.).
    testing/              Utilidades genéricas para pruebas.
docs/                     Documentación.
```

## Capas de un módulo

| Capa | Contiene | Puede importar |
| --- | --- | --- |
| `domain` | Reglas, tipos y errores del negocio | Nada (ni frameworks ni otras capas) |
| `application` | Casos de uso y puertos | `domain` |
| `infrastructure` | Adaptadores de los puertos (disco, HTTP, PDF, base de datos) | `application`, `domain`, librerías externas |
| `presentation` | Componentes React, hooks, textos | `application` (puertos y tipos), `domain`, `shared` |
| `composition`, `index.ts`, `server.ts` | Eligen los adaptadores y los entregan | Todas las capas del módulo |

### Regla de dependencia

Las dependencias apuntan en un solo sentido, hacia el dominio:

```
presentation ──┐
               ├──> application ──> domain
infrastructure ┘
```

- `presentation` e `infrastructure` no se conocen entre sí. La presentación
  recibe el adaptador ya construido (por props), tipado con el puerto.
- Solo la raíz de composición (`composition/`, `server.ts`) sabe qué adaptador
  concreto se usa. Cambiar de proveedor se hace en ese único lugar.

### Regla entre módulos

Cada módulo tiene una sola puerta de entrada:

- `@/modules/<nombre>` para páginas y código de navegador.
- `@/modules/<nombre>/server` para route handlers y código de servidor.

Nadie importa archivos internos de otro módulo. Dentro de un módulo se usan
rutas relativas; el alias `@/` queda para `shared` y para la API pública de
otros módulos.

### Reglas de `app/` y `shared/`

- `app/` no contiene lógica de negocio. Una página renderiza una pantalla del
  módulo; un route handler lee la petición, llama al módulo y convierte el
  resultado en una respuesta HTTP.
- `shared/` no importa módulos ni rutas. Si algo de `shared` necesita conocer
  el negocio, pertenece a un módulo.

## Cómo se hace cumplir

`eslint.config.mjs` define estas reglas con `no-restricted-imports`, por capa.
Un import prohibido hace fallar `npm run lint` con un mensaje que explica la
regla. Casos cubiertos:

- `domain` importando otra capa o un framework.
- `application` importando `infrastructure`, `presentation` o un framework.
- `presentation` importando `infrastructure` (y viceversa).
- `app/` u otro módulo importando archivos internos de un módulo.
- `shared/` importando módulos o rutas.

## El módulo `documents` como ejemplo

Es el que mejor muestra el patrón, porque tiene puertos de los dos lados:

- **Servidor.** El caso de uso `createInvoiceDocument` recibe tres puertos
  (`InvoiceReader`, `InvoiceFormatter`, `PdfRenderer`). No sabe que detrás
  están los módulos `extraction` y `formats` ni `@react-pdf/renderer`: eso lo
  decide `server.ts`, su raíz de composición.
- **Navegador.** La pantalla de revisión recibe por props un
  `DocumentService` (el puerto) y una función para guardar el archivo. La
  implementación HTTP (`HttpDocumentService`) la elige
  `composition/invoice-review-page.tsx`. En las pruebas se pasa un doble y la
  pantalla se prueba sin servidor.

El detalle de sus archivos está en la sección "El módulo `documents`".

Los motivos de falla viajan como códigos (`"unknown-company"`), no como
texto. El texto en español vive solo en `presentation/`.

## Convenciones

- **Idioma:** código, nombres de archivo e identificadores en inglés. Textos
  para el usuario, documentación y mensajes de log en español.
- **Nombres de archivo:** `kebab-case.ts`; componentes React en `PascalCase.tsx`.
- **Estilos:** los colores y radios se definen una vez en `src/app/globals.css`.
  Los estilos propios de una pantalla van en un CSS module junto a su componente.
- **Configuración:** las variables de entorno se leen solo en la raíz de
  composición, nunca en dominio, aplicación o presentación.
- **Fechas:** las fechas sin hora viajan como texto `AAAA-MM-DD`
  (`src/shared/lib/dates.ts`) para que nunca cambien de día por zona horaria.
- **Errores esperados** (archivo rechazado) se devuelven como resultado
  (`{ ok: false, reason }`), no como excepción.
- **Dinero:** los importes son enteros en centavos (`Cents`, en
  `src/shared/lib/money.ts`), nunca decimales. Se convierten desde texto con
  `parseAmountToCents` y se muestran con `formatCents`.
- **Datos de prueba:** siempre ficticios. Las facturas reales del cliente
  contienen datos fiscales y bancarios y no se copian al repositorio.

## Pruebas

Toda funcionalidad se entrega con sus pruebas unitarias, en el mismo cambio.
Un cambio sin pruebas no está terminado.

- **Herramientas:** Vitest, con Testing Library para componentes y hooks.
- **Ubicación:** cada prueba vive junto al archivo que prueba, con el mismo
  nombre y el sufijo `.test.ts` o `.test.tsx`.
- **Idioma:** las descripciones (`describe`, `it`) van en español y dicen el
  comportamiento esperado, no el nombre de la función.
- **Entorno:** el entorno por defecto simula el navegador (jsdom). Las pruebas
  de código de servidor empiezan con `// @vitest-environment node`.

Qué se prueba en cada capa y con qué se sustituyen sus dependencias:

| Capa | Qué se prueba | Dependencias |
| --- | --- | --- |
| `domain` | Cada regla, con sus casos límite | Ninguna |
| `application` | Cada caso de uso: camino correcto, rechazos y errores | Puertos sustituidos por dobles en memoria |
| `infrastructure` | Que cada adaptador cumple su puerto | El recurso real si es local (carpeta temporal); la librería externa simulada si es un servicio |
| `presentation` | Lo que el usuario ve y puede hacer | Un doble del puerto, nunca un adaptador real |
| `composition`, `server.ts` | Que se elige el adaptador correcto | Variables de entorno simuladas |
| `app/` | La traducción HTTP: códigos de estado y cuerpo | La API pública del módulo simulada |

Los dobles de prueba reutilizables de un módulo van en su carpeta `testing/`
(por ejemplo `FakePdfRenderer`); los genéricos, en `src/shared/testing/`.

### Cómo se hace cumplir

`npm run test:coverage` falla si la cobertura baja de 90 % en líneas,
funciones y sentencias, o de 85 % en ramas. `npm run check` ejecuta linter,
tipos y pruebas con cobertura; debe pasar antes de cada commit.

Las únicas exclusiones de cobertura son los archivos de puertos (solo tipos) y
`src/app/layout.tsx` (sin lógica propia). Agregar otra exclusión requiere
justificarla en `vitest.config.mts`.

## Cómo agregar un módulo

1. Crear `src/modules/<nombre>/` con las carpetas `domain`, `application/ports`,
   `infrastructure`, `presentation` (si tiene interfaz) y `composition`.
2. Escribir primero el dominio y el caso de uso, con sus puertos.
3. Implementar los adaptadores en `infrastructure`.
4. Exponer lo necesario en `index.ts` (navegador) y `server.ts` (servidor).
5. Conectar las rutas en `src/app/`, sin lógica de negocio.
6. Escribir las pruebas de cada capa junto a su archivo (ver "Pruebas").
7. Ejecutar `npm run check` y agregar el módulo a la tabla de abajo.

## Módulos

| Módulo | Estado | Responsabilidad |
| --- | --- | --- |
| `extraction` | Implementado | Leer los datos de la factura desde el XML del CFDI y calcular el desglose de la estimación |
| `formats` | Implementado | Catálogo de empresas, dependencias y contratos; aplica el diseño de la empresa y las reglas de la dependencia; vista previa antes y después |
| `documents` | Implementado (página y terminal) | Revisar y generar el PDF final; orquesta `extraction` → `formats` → PDF |
| `auth` | Previsto | Inicio de sesión y permisos |

### Decisiones de producto que guían los módulos

- **Diseño por empresa.** Cada empresa emisora conserva su propio diseño
  (logotipo, colores, encabezado, datos bancarios, firmantes). No hay una
  plantilla única: cada empresa tiene en el catálogo su `layout`, uno de los
  diseños de página (`band`, `classic`, `form`, `ledger`, `minimal`,
  `rounded`, `frame`), además de sus colores y logotipo. Cada diseño cambia el
  encabezado y también el cuerpo (tipo de letra, títulos de sección, recuadros
  y renglón del total), así dos empresas no se ven iguales aunque compartan
  color. Los rasgos de cada diseño están en
  `documents/infrastructure/react-pdf/theme.ts` (`LAYOUT_TOKENS`) y su
  encabezado en `headers.tsx`.
- **Reglas por dependencia.** Lo que cambia según la dependencia receptora es
  el contenido: nombre completo del receptor, deducciones, número de firmas y
  tablas adicionales (por ejemplo la clave presupuestal).
- **Las facturas no se guardan.** Por ahora el sistema solo procesa: recibe
  el archivo, aplica el formato y entrega el PDF para descargar, todo en
  memoria durante la petición. No se guarda ni el archivo subido ni el PDF
  generado. La página principal ya trabaja así: el navegador lee el XML y lo
  manda en el cuerpo de cada petición, y el PDF vuelve como descarga. Por
  eso el proyecto no tiene almacenamiento de archivos (el antiguo módulo
  `uploads`, con disco local y Vercel Blob, se retiró).
- **La fuente de datos es el XML del CFDI,** que viene en el ZIP del sistema
  de facturación junto con el PDF genérico. El PDF no se interpreta.
- **Datos que no están en los campos del XML** (número y periodo de la
  estimación, frente facturado, sanción) se capturan por factura. Muchas
  empresas escriben el número, los periodos y el contrato dentro de la
  descripción del concepto; el sistema los lee de ahí como sugerencia (ver
  "Lo que dice la descripción"). La sanción nunca viene en el CFDI.

### El módulo `extraction`

| Archivo | Capa | Contenido |
| --- | --- | --- |
| `domain/invoice.ts` | Dominio | La factura leída: emisor, receptor, conceptos, impuestos, retenciones locales y timbre |
| `domain/estimate-breakdown.ts` | Dominio | Desglose que piden las dependencias: importe, impuestos, total facturado, deducciones e importe líquido |
| `application/ports/cfdi-reader.ts` | Aplicación | Puerto `CfdiReader` y los motivos por los que un documento no se puede leer |
| `domain/description-hints.ts` | Dominio | `readDescriptionHints`: número y periodo de la estimación, periodo y número del contrato, la obra y los lugares de la obra escritos en la descripción |
| `application/read-invoice.ts` | Aplicación | Caso de uso: lee la factura, calcula su desglose y lee lo que dice su descripción (`hints`) |
| `infrastructure/xml-cfdi-reader.ts` | Infraestructura | Adaptador que interpreta el XML de un CFDI 4.0 con `fast-xml-parser` |
| `server.ts` | API pública | `readInvoiceFromXml(xml)` |
| `testing/cfdi-fixtures.ts` | Pruebas | Constructor de CFDI ficticios |

Lee facturas de ingreso y notas de crédito de CFDI 4.0 timbrados, con el
complemento de impuestos locales. Rechaza con un motivo (`malformed-xml`,
`not-cfdi`, `unsupported-version`, `unsupported-kind`, `not-stamped`,
`incomplete`) todo lo demás, incluido cualquier XML con `DOCTYPE`.

**Amortización del anticipo.** Cuando la estimación descuenta parte del
anticipo, el CFDI lo registra como su `Descuento` y cobra el IVA solo sobre
lo que queda. El desglose lo separa como hacen las dependencias: importe de
la estimación con su IVA completo (subtotal 1), la amortización con su IVA
(subtotal 2) y el total facturado como la diferencia, que es lo que dice
haber recibido la descripción. El IVA de la estimación es el del CFDI más el
de la amortización, para que las cifras cuadren al centavo con el total del
CFDI.

El desglose marca `matchesInvoiceTotal: false` cuando el importe líquido
calculado no coincide con el total del CFDI, para que la interfaz pueda
avisarlo en lugar de generar un documento con cifras que no cuadran.

**Lo que dice la descripción.** Cada empresa redacta el concepto a su
manera, así que lo que se lee ahí es una sugerencia que la persona confirma,
nunca un dato seguro. Formas que se reconocen (sacadas de facturas reales):

- Número: `ESTIMACIÓN No. 02 (DOS)`, `ESTIMACIÓN NO. 01`, `ESTIMACION No. 2`,
  `ESTIM. 01`, `ESTIMACIÓN 01`.
- Fechas: `28/10/2026`, `01-NOV-26`, `16/SEPTIEMBRE/2026`,
  `01 DE NOVIEMBRE DE 2026`, `18 DE DICIEMBRE DEL 2026` y el inicio sin año
  (`16 DE NOVIEMBRE AL 30 DE NOVIEMBRE 2026`), aun con saltos de línea.
- Cada periodo `… AL …` se clasifica por la etiqueta más cercana antes de él:
  `ESTIMACIÓN` o `EJECUCIÓN` → estimación; `CONTRATO` o `CONTRACTUAL` →
  contrato; `CONVENIO` → se ignora.
- Contrato: `CONTRATO No. AAO-…`, `CONTRATO NO: …`, `CONTRATO LP-…`.
- Obra: lo que sigue a `RELATIVO A`, `REFERENTE A`, `CON RELACIÓN A LA` o
  `DE LA OBRA`, sin las comillas de los extremos, hasta el periodo o
  `BAJO EL CONTRATO`. Si la descripción no la presenta así, no se adivina.
- Lugares de la obra: códigos como `10-200 NOMBRE` hasta la siguiente coma.
  El frente facturado suele ser uno de ellos.

Ni el frente facturado como tal ni la sanción aparecen en ningún CFDI de
ejemplo: el frente se elige entre los lugares y la sanción se captura.

### El módulo `formats`

| Archivo | Capa | Contenido |
| --- | --- | --- |
| `domain/catalog.ts` | Dominio | Empresa (con su diseño), dependencia (con sus reglas) y contrato |
| `domain/estimate-request.ts` | Dominio | Lo que se captura por factura: contrato (del catálogo o descrito, `UnlistedContract`), número y periodo de la estimación, frente, sanción, clave presupuestal y datos que completan el catálogo |
| `domain/budget-key.ts` | Dominio | `isValidBudgetKey`: la clave presupuestal va en renglones (uno por partida); cada renglón trae un valor por columna, el primero completo y los siguientes pueden dejar vacío lo que se repite |
| `domain/estimate-number.ts` | Dominio | El número de estimación como se escribe: solo dígitos (`7`, se imprime `07 (SIETE)`) o con el prefijo de la dependencia (`ED-07`, se imprime tal cual) |
| `domain/missing-data.ts` | Dominio | `COMPLETABLE_FIELDS` y `completeData`: qué datos pueden faltar en el catálogo, con qué se completan y de dónde salió cada uno |
| `domain/invoice-preview.ts` | Dominio | `composeInvoicePreview`: cada dato como lo trae el CFDI (antes) y como lo imprimirá la factura (después), con su estado: listo, capturado o falta |
| `domain/formatted-invoice.ts` | Dominio | `composeFormattedInvoice`: el documento con todo redactado y con formato; el QR del SAT |
| `domain/sat-catalogs.ts` | Dominio | Descripción de las claves del SAT (régimen, forma y método de pago, uso CFDI) |
| `application/ports/catalog-repository.ts` | Aplicación | Puerto `CatalogRepository` |
| `application/format-invoice.ts` | Aplicación | Caso de uso: busca contrato, empresa y dependencia, valida que correspondan al CFDI y compone el documento |
| `application/preview-invoice.ts` | Aplicación | Caso de uso: la vista previa con la empresa del CFDI, sus contratos con ese cliente, el que se usa (o uno fuera del catálogo tomado del CFDI), las dependencias de ese cliente y lo que aún impide generar |
| `infrastructure/json-catalog-repository.ts` | Infraestructura | `CatalogRepository` sobre `catalog.json` y logotipos, vengan de donde vengan; `copyCatalog` lo revisa y lo copia a otro lugar |
| `infrastructure/catalog-files.ts` | Infraestructura | `CatalogFiles`: de dónde se leen los archivos del catálogo; `DirectoryCatalogFiles` para una carpeta |
| `infrastructure/blob-catalog-files.ts` | Infraestructura | `BlobCatalogFiles`: el almacén privado de Vercel Blob (`catalog/`), para producción |
| `presentation/cli/upload-catalog-command.ts` | Presentación | Comando `catalog:upload`: sube el catálogo a Blob |
| `infrastructure/estimate-request-parser.ts`, `json-schemas.ts` | Infraestructura | Validación con `zod` del catálogo y de la solicitud |
| `index.ts` / `server.ts` | API pública | Tipos y `COMPLETABLE_FIELDS` / `formatInvoice`, `previewInvoice`, `parseEstimateRequest`, `parseEstimateDraft`, `catalogSource`, `catalogFolder`, `uploadCatalogFromCommandLine` |

**Diseño por empresa.** Cada empresa elige una disposición (`band`: banda de
color con título y logotipo; `classic`: logotipo a la izquierda y recuadro de
título) y la personaliza con su color principal, colores de acento y
logotipo. Una disposición nueva se agrega como un encabezado más en
`documents/infrastructure/react-pdf/headers.tsx` y un valor más en
`LayoutName`.

**Reglas por dependencia.** Cada dependencia define el nombre completo del
receptor, quién paga, su domicilio, el encabezado de la firma del
contratista, sus firmas (un contrato puede reemplazarlas), si siempre lista
la sanción y las columnas de la clave presupuestal.

**Validaciones.** Un documento no se genera si el contrato no existe, si
pertenece a otra empresa o si su dependencia no es el receptor del CFDI. Así
nunca sale una factura con el diseño de otra empresa o las firmas de otra
dependencia.

**Contratos que no están en el catálogo.** Las empresas firman contratos
nuevos todo el tiempo, y casi todo lo del contrato ya lo dice el CFDI. Una
solicitud nombra un contrato del catálogo (`contractId`) o describe uno que
no está (`unlistedContract`: número, obra, periodo, importe contratado
opcional y la dependencia), nunca los dos. El contrato descrito es de la
empresa emisora y no tiene firmas propias. La dependencia sí debe estar en
el catálogo y ser del receptor del CFDI, porque su nombre completo,
domicilio, firmas y clave presupuestal no se pueden adivinar: el CFDI solo
trae el RFC, y uno como el del Gobierno de la Ciudad de México lo comparten
muchas dependencias. Una dependencia nueva se da de alta una vez y sirve
para todas las empresas. Como varias dependencias imprimen el mismo nombre
(por ejemplo, dos direcciones generales del Gobierno de la Ciudad de
México), cada una puede tener una `label` con la que se elige en la página
y que nunca se imprime. En el catálogo, la obra y el periodo de un contrato
son opcionales: hay dependencias que no los imprimen.

**Representante que firma.** El nombre del representante legal y su cargo
(`issuer.representative`, `issuer.representativeTitle`) no vienen en el CFDI
y pueden cambiar de una factura a otra, así que lo del catálogo es solo una
sugerencia: la página los muestra prellenados y editables, y lo capturado
manda sobre el catálogo. Si el catálogo no trae cargo, se sugiere
"REPRESENTANTE LEGAL".

**Datos que faltan.** El domicilio de la empresa, su banco y CLABE, su
representante legal, el domicilio de la dependencia y el número de contrato
pueden no estar en el catálogo (`null`). Cada uno tiene una clave
(`issuer.address`, `issuer.bank`, `issuer.clabe`, `issuer.representative`,
`recipient.address`, `contract.number`) y se puede completar por factura en
`supplements` de la solicitud. El catálogo manda; si no lo tiene, se usa lo
capturado; si tampoco, el dato **no se imprime** (no hay textos de relleno
en el PDF) y el documento lo informa en `missing`. Así quien genera la
factura puede pedir esos datos antes o avisar después de entregarla.

**Vista previa y cambio de contrato.** Antes de generar, la página muestra
cada dato antes y después. La empresa no se elige: sale del RFC emisor del
CFDI, así nunca se aplica el diseño de otra empresa. Lo que se puede cambiar
es el contrato: uno de esa empresa con el receptor del CFDI u "Otro contrato
(no está en el catálogo)". La vista previa se muestra aunque la solicitud
esté incompleta (`EstimateDraft`, con el contrato aún sin elegir o a medio
describir) y lista en `blockers` lo que falta para poder generar: el número
de estimación, la clave presupuestal, la dependencia (`missing-agency`) o el
número, la obra y el periodo del contrato descrito (`incomplete-contract`).
Con lo que dice la descripción (`detected`) elige el contrato que menciona
el CFDI cuando nadie eligió otro; si ese contrato no está en el catálogo,
**no lo cambia por otro**: lo propone con los datos del CFDI y deja la
dependencia por elegir. Sin dependencia elegida, la vista previa usa el
nombre del receptor del CFDI y no se puede generar. Si la persona elige un
contrato del catálogo distinto del mencionado, o el periodo no coincide,
avisa. La pantalla llena con eso los campos vacíos.

**Dónde vive el catálogo.** El repositorio es público y el catálogo real
contiene cuentas bancarias, firmantes y logotipos de los clientes, así que
**nunca se versiona**. En el repositorio solo está `catalog.example/`,
ficticio, que también usan las pruebas. `catalogSource()` elige de dónde se
lee, en este orden:

1. La carpeta de `CATALOG_DIR`, si está definida.
2. El almacén **privado** de Vercel Blob (carpeta `catalog/`) si hay
   credenciales (`blobCredentials()`): `VERCEL_OIDC_TOKEN` con
   `BLOB_STORE_ID`, como las trae `vercel env pull`, o si no
   `BLOB_READ_WRITE_TOKEN`, como lo tiene el despliegue. Los archivos no
   tienen URL pública; solo el servidor los lee, con esas credenciales y sin la caché
   de la CDN, de modo que un catálogo nuevo se usa sin volver a desplegar.
3. `.catalog/` del proyecto (ignorado por git), para desarrollar.

El catálogo se sube con `npm run catalog:upload`, que lo valida completo
(esquema y logotipos PNG/JPG) antes de escribir y sube `catalog.json` al
final, para que nunca apunte a un logotipo que aún no está. Los logotipos
llegan al PDF ya cargados en memoria (`CompanyLogo`), no como ruta de disco.

Si el catálogo no se puede leer, los endpoints responden 503 con un mensaje
para el usuario ("El catálogo de empresas no está disponible…") y el detalle
queda solo en el registro del servidor; cualquier otra falla inesperada
responde 500 sin detalles.

### El módulo `documents`

| Archivo | Capa | Contenido |
| --- | --- | --- |
| `domain/document-file-name.ts` | Dominio | Nombre del PDF: `RFC_SERIE-FOLIO.pdf` |
| `application/ports/` | Aplicación | `InvoiceReader`, `InvoiceFormatter`, `PdfRenderer` |
| `application/create-invoice-document.ts` | Aplicación | Casos de uso: `createInvoiceDocument` (XML + solicitud → PDF, avisos y datos faltantes, o el paso donde falló), `previewInvoiceDocument` (la vista previa antes y después) e `inspectInvoiceDocument` (solo los faltantes, para `--check`) |
| `application/http-contract.ts` | Aplicación | Rutas y encabezados que comparten el servidor y el navegador |
| `application/ports/document-service.ts` | Aplicación | Puerto del navegador: pedir la vista previa o el PDF |
| `infrastructure/http-document-service.ts`, `browser-file-saver.ts` | Infraestructura | Llamadas a `/api/documents` y descarga del PDF en el navegador |
| `presentation/http/document-handlers.ts` | Presentación | Endpoints: `POST /api/documents/preview` (JSON) y `POST /api/documents` (PDF); el XML viene en el cuerpo y nada se guarda |
| `presentation/use-invoice-review.ts`, `review-form.ts`, `review-messages.ts`, `components/` | Presentación | Pantalla de revisión: elegir XML, contrato y datos de la estimación, tabla antes/después con campos para lo que falta, y el botón Generar PDF |
| `composition/invoice-review-page.tsx`, `index.ts` | Composición | Conecta la pantalla con el adaptador HTTP; la página `/` la usa |
| `infrastructure/react-pdf-renderer.tsx`, `react-pdf/` | Infraestructura | Dibujo del PDF con `@react-pdf/renderer` (JavaScript puro, funciona en Vercel) y QR con `qrcode` |
| `presentation/failure-messages.ts` | Presentación | Motivos de falla en español |
| `presentation/missing-data-messages.ts` | Presentación | Nombre legible de cada dato faltante y el aviso de cómo agregarlo |
| `presentation/cli/render-invoice-command.ts` | Presentación | Comando `npm run document:render` (con `--check` solo revisa) |
| `server.ts` | API pública | `createInvoiceDocument`, `previewInvoiceDocument`, `inspectInvoiceDocument`, `documentHandlers`, `renderInvoiceFromCommandLine`, `MISSING_FIELD_LABELS`; conecta los módulos |

`documents` no importa a los otros módulos desde su aplicación: los recibe
como puertos y `server.ts` los conecta con `extraction/server` y
`formats/server`. Los sellos se imprimen en fuente de ancho fijo cortados por
línea y nunca se dividen palabras con guion, para que el texto fiscal se lea
exactamente como se timbró.

## Pendientes conocidos

- Las pruebas son unitarias. No hay pruebas de extremo a extremo en un
  navegador real ni integración continua que ejecute `npm run check` en cada
  push.
- La página acepta solo el XML. Falta aceptar el ZIP del sistema de
  facturación (XML + PDF) y tomar de él el XML.
- Los endpoints de `/api/documents` no exigen sesión.
