# FormatoFactura

Aplicación web para subir el XML de una factura (CFDI) y obtenerla en el
formato que exige cada dependencia de gobierno. Hecha con Next.js y pensada para
desplegarse en Vercel.

## Estado

Implementado: página que recibe el XML del CFDI, muestra cada dato antes y
después, deja elegir el contrato, capturar los datos de la estimación y lo
que falta, y genera el PDF; lectura del XML; diseño por empresa y reglas por
dependencia; generación desde la terminal. Las facturas no se guardan.
Pendiente: aceptar el ZIP, catálogo en producción e inicio de sesión.

## Usar la página

Con `npm run dev`, abre <http://localhost:3000> y elige el XML timbrado. La
página muestra:

- La empresa (sale del RFC emisor del XML, no se cambia) y el contrato, que
  sí se puede cambiar entre los de esa empresa con ese cliente.
- Los datos de la estimación: número, periodo, frente, sanción y clave
  presupuestal si la dependencia la pide. El número y el periodo se llenan
  solos cuando la descripción del CFDI los trae (marcados "Detectado en el
  CFDI"), y el frente ofrece como opciones los lugares de la obra que
  menciona. La sanción siempre se captura.
- Una tabla con cada dato como viene en el CFDI y como quedará en la
  factura, marcado como Listo, Capturado o Falta. Lo que falta en el
  catálogo se puede escribir ahí mismo.
- El botón **Generar PDF**, que descarga el archivo y dice qué no incluye.

El XML se procesa en memoria; ni él ni el PDF se guardan. Para probar con el
catálogo ficticio: `CATALOG_DIR=catalog.example npm run dev` y el XML
`catalog.example/invoices/sample-invoice.xml`.

## Generar un PDF desde la terminal

```bash
npm run document:render -- --xml catalog.example/invoices/sample-invoice.xml --request catalog.example/requests/sample-estimate.json --catalog catalog.example
```

El PDF queda en `.output/`. Sin `--catalog` se usa el catálogo real de
`.catalog/` (o `CATALOG_DIR`), que no se versiona porque contiene datos de
los clientes. `catalog.example/` muestra el formato del catálogo y de una
solicitud.

Si al catálogo le falta un dato (domicilio, banco, CLABE, representante
legal, número de contrato), el PDF se genera sin él, nunca con texto de
relleno, y el comando lista lo que falta. Para incluirlo se agrega en la
solicitud:

```json
"supplements": { "issuer.address": "CALLE 1, C.P. 01000", "contract.number": "OP-001-2026" }
```

Con `--check` solo se revisa la factura y se listan los datos faltantes, sin
generar el PDF.

## Desarrollo

```bash
npm install
npm run dev
```

La aplicación queda en http://localhost:3000.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm run lint` | Linter, incluidas las reglas de arquitectura |
| `npm run typecheck` | Verificación de tipos |
| `npm test` | Pruebas unitarias |
| `npm run test:watch` | Pruebas en modo observación |
| `npm run test:coverage` | Pruebas con cobertura; falla bajo el mínimo |
| `npm run document:render -- --xml <xml> --request <json>` | Genera el PDF con formato de un CFDI |
| `npm run check` | Linter, tipos y pruebas con cobertura. Ejecutar antes de cada commit |

## Configuración

| Variable | Valor | Uso |
| --- | --- | --- |
| `CATALOG_DIR` | ruta | Carpeta del catálogo de empresas y dependencias. Por omisión `.catalog`. |

## Arquitectura

Monolito modular con arquitectura hexagonal en cada módulo. Antes de escribir
código, lee [docs/architecture.md](docs/architecture.md): define las capas, las
reglas de dependencia, cómo se prueba cada capa y cómo agregar un módulo.

Toda funcionalidad se entrega con sus pruebas unitarias, junto al archivo que
prueban (`*.test.ts`).
