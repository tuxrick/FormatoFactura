# Arquitectura

FormatoFactura recibe facturas (PDF o imagen), extrae sus datos y genera el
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

- El proyecto depende de servicios que van a cambiar o convivir: almacenamiento
  local y Vercel Blob hoy; después un proveedor de extracción con IA, una base
  de datos y una plantilla por dependencia de gobierno. Con puertos, cambiar o
  agregar uno es escribir un adaptador, sin tocar reglas de negocio ni pantallas.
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
    api/uploads/...       Route handlers: delegan en el módulo.
    layout.tsx, page.tsx
  modules/
    uploads/              Un módulo de negocio.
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
| `infrastructure` | Adaptadores de los puertos (disco, Vercel Blob, IA, base de datos) | `application`, `domain`, librerías externas |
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

## El módulo `uploads` como ejemplo

Recibe los archivos de factura y los guarda.

| Archivo | Capa | Responsabilidad |
| --- | --- | --- |
| `domain/invoice-file-policy.ts` | Dominio | Formatos y tamaño aceptados; decide si un archivo se rechaza y por qué |
| `domain/upload-failure.ts` | Dominio | Motivos por los que una subida puede fallar |
| `application/ports/file-storage.ts` | Puerto (servidor) | Dónde se guardan los archivos |
| `application/ports/file-uploader.ts` | Puerto (navegador) | Cómo viaja un archivo hasta el almacenamiento |
| `application/store-invoice-file.ts` | Caso de uso | Valida con la política y guarda |
| `infrastructure/local-disk-file-storage.ts` | Adaptador | Guarda en `.uploads/` (desarrollo) |
| `infrastructure/local-route-file-uploader.ts` | Adaptador | Envía el archivo a la ruta local (desarrollo) |
| `infrastructure/vercel-blob-file-uploader.ts` | Adaptador | Sube directo del navegador a Vercel Blob (producción) |
| `infrastructure/vercel-blob-direct-upload.ts` | Adaptador | Emite el permiso de subida directa (producción) |
| `presentation/` | Presentación | Pantalla, zona de arrastre, lista y textos |
| `composition/upload-invoices-screen.tsx` | Composición | Elige el adaptador de subida del navegador |
| `server.ts` | Composición | Elige el almacenamiento del servidor |

Dos decisiones propias de este módulo:

- **Dos puertos de subida.** En Vercel las funciones no aceptan cuerpos de más
  de 4.5 MB, así que en producción el archivo va del navegador al almacenamiento
  sin pasar por el servidor. Por eso existe un puerto en el navegador
  (`FileUploader`) además del puerto del servidor (`FileStorage`).
- **Excepción documentada.** `vercel-blob-direct-upload.ts` recibe la petición
  HTTP completa porque el protocolo de Vercel Blob está definido a ese nivel.
  No tiene puerto propio; aplica la política del dominio al emitir el permiso.

Los motivos de rechazo viajan como códigos (`"too-large"`), no como texto. El
texto en español vive solo en `presentation/messages.ts`.

## Convenciones

- **Idioma:** código, nombres de archivo e identificadores en inglés. Textos
  para el usuario, documentación y mensajes de log en español.
- **Nombres de archivo:** `kebab-case.ts`; componentes React en `PascalCase.tsx`.
- **Estilos:** los colores y radios se definen una vez en `src/app/globals.css`.
  Los estilos propios de una pantalla van en un CSS module junto a su componente.
- **Configuración:** las variables de entorno se leen solo en la raíz de
  composición, nunca en dominio, aplicación o presentación.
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
(por ejemplo `FakeFileUploader`); los genéricos, en `src/shared/testing/`.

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
| `uploads` | Implementado | Recibir y guardar los archivos de factura |
| `extraction` | Implementado (sin conectar a la interfaz) | Leer los datos de la factura desde el XML del CFDI y calcular el desglose de la estimación |
| `formats` | Previsto | Diseño de cada empresa, reglas de cada dependencia y catálogos de empresas, dependencias y contratos |
| `documents` | Previsto | Generar el PDF final con el diseño de la empresa |
| `auth` | Previsto | Inicio de sesión y permisos |

### Decisiones de producto que guían los módulos

- **Diseño por empresa.** Cada empresa emisora conserva su propio diseño
  (logotipo, colores, encabezado, datos bancarios, firmantes). No hay una
  plantilla única; `formats` guardará un diseño por empresa.
- **Reglas por dependencia.** Lo que cambia según la dependencia receptora es
  el contenido: nombre completo del receptor, deducciones, número de firmas y
  tablas adicionales (por ejemplo la clave presupuestal).
- **La fuente de datos es el XML del CFDI,** que viene en el ZIP del sistema
  de facturación junto con el PDF genérico. El PDF no se interpreta.
- **Datos que no están en el XML** (frente facturado, periodo de la
  estimación, importe contratado, sanciones) se capturarán por factura o
  saldrán de los catálogos.

### El módulo `extraction`

| Archivo | Capa | Contenido |
| --- | --- | --- |
| `domain/invoice.ts` | Dominio | La factura leída: emisor, receptor, conceptos, impuestos, retenciones locales y timbre |
| `domain/estimate-breakdown.ts` | Dominio | Desglose que piden las dependencias: importe, impuestos, total facturado, deducciones e importe líquido |
| `application/ports/cfdi-reader.ts` | Aplicación | Puerto `CfdiReader` y los motivos por los que un documento no se puede leer |
| `application/read-invoice.ts` | Aplicación | Caso de uso: lee la factura y calcula su desglose |
| `infrastructure/xml-cfdi-reader.ts` | Infraestructura | Adaptador que interpreta el XML de un CFDI 4.0 con `fast-xml-parser` |
| `server.ts` | API pública | `readInvoiceFromXml(xml)` |
| `testing/cfdi-fixtures.ts` | Pruebas | Constructor de CFDI ficticios |

Lee facturas de ingreso y notas de crédito de CFDI 4.0 timbrados, con el
complemento de impuestos locales. Rechaza con un motivo (`malformed-xml`,
`not-cfdi`, `unsupported-version`, `unsupported-kind`, `not-stamped`,
`incomplete`) todo lo demás, incluido cualquier XML con `DOCTYPE`.

El desglose marca `matchesInvoiceTotal: false` cuando el importe líquido
calculado no coincide con el total del CFDI, para que la interfaz pueda
avisarlo en lugar de generar un documento con cifras que no cuadran.

## Pendientes conocidos

- Las pruebas son unitarias. No hay pruebas de extremo a extremo en un
  navegador real ni integración continua que ejecute `npm run check` en cada
  push.
- `extraction` aún no está conectado: la página de subida solo acepta PDF e
  imágenes; falta aceptar el ZIP o el XML y mostrar los datos leídos.
- La ruta de subida directa a Vercel Blob no exige sesión y no se ha probado
  contra un almacén real.
