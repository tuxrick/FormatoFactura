# FormatoFactura

Aplicación web para subir el XML de una factura (CFDI) y obtenerla en el
formato que exige cada dependencia de gobierno. Hecha con Next.js y pensada para
desplegarse en Vercel.

## Estado

Implementado: página que recibe el XML del CFDI, muestra cada dato antes y
después, deja elegir el contrato, capturar los datos de la estimación y lo
que falta, y genera el PDF; lectura del XML; diseño por empresa y reglas por
dependencia; generación desde la terminal. Las facturas no se guardan.
Pendiente: aceptar el ZIP e inicio de sesión.

## Usar la página

Con `npm run dev`, abre <http://localhost:3000> y elige el XML timbrado. La
página muestra:

- La empresa (sale del RFC emisor del XML, no se cambia) y el contrato, que
  sí se puede cambiar entre los de esa empresa con ese cliente. Si el
  contrato que menciona el CFDI no está en el catálogo, la página lo toma del
  CFDI (número, obra y periodo, que se pueden corregir) y pide elegir la
  dependencia entre las de ese cliente. Si la dependencia tampoco está, hay
  que darla de alta en el catálogo.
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
| `CATALOG_DIR` | ruta | Carpeta del catálogo de empresas y dependencias. Tiene prioridad sobre Blob. |
| `BLOB_READ_WRITE_TOKEN` | token | Almacén privado de Vercel Blob con el catálogo. Vercel la define al conectar el almacén al proyecto. Sin ella ni `CATALOG_DIR` se usa `.catalog`. |
| `VERCEL_OIDC_TOKEN` + `BLOB_STORE_ID` | token e id | Otra forma de llegar al mismo almacén; es lo que trae `vercel env pull`, porque el token de arriba es secreto y no se descarga. Tienen prioridad sobre `BLOB_READ_WRITE_TOKEN`. |

## Catálogo en producción (Vercel)

El catálogo real nunca va al repositorio: en Vercel vive en un almacén
**privado** de Vercel Blob.

1. En el proyecto de Vercel: Storage → Create → Blob, acceso **Private**, y
   marca «Add a read-write token env var» y conéctalo al proyecto (crea
   `BLOB_READ_WRITE_TOKEN` y `BLOB_STORE_ID` en Production y Preview).
2. Trae las credenciales a tu máquina:
   `vercel env pull .env.local --environment=production`. El token de
   lectura y escritura llega como `[SENSITIVE]`; se usan `VERCEL_OIDC_TOKEN`
   y `BLOB_STORE_ID`. El token OIDC caduca en unas horas: si la subida falla
   por eso, vuelve a hacer este paso.
3. Sube el catálogo: `npm run catalog:upload` (por omisión `.catalog`; otra
   carpeta con `--from`). Revisa el catálogo antes de subirlo y no reemplaza
   nada si tiene errores.
4. Vuelve a desplegar solo la primera vez, para que tome la variable. Después
   basta con repetir el paso 3 cada vez que cambie el catálogo.

## Arquitectura

Monolito modular con arquitectura hexagonal en cada módulo. Antes de escribir
código, lee [docs/architecture.md](docs/architecture.md): define las capas, las
reglas de dependencia, cómo se prueba cada capa y cómo agregar un módulo.

Toda funcionalidad se entrega con sus pruebas unitarias, junto al archivo que
prueban (`*.test.ts`).
