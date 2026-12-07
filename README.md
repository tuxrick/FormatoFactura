# FormatoFactura

Aplicación web para subir facturas (PDF o imagen) y obtenerlas en el formato
que exige cada dependencia de gobierno. Hecha con Next.js y pensada para
desplegarse en Vercel.

## Estado

Implementado: página para arrastrar y subir archivos, con validación de formato
y tamaño; lectura de los datos de la factura desde el XML del CFDI (todavía sin
conectar a la página). Pendiente: aceptar el ZIP o XML en la subida, diseño
por empresa y reglas por dependencia, generación del documento e inicio de
sesión.

## Desarrollo

```bash
npm install
npm run dev
```

La aplicación queda en http://localhost:3000. En desarrollo los archivos
subidos se guardan en la carpeta `.uploads/`.

| Comando | Qué hace |
| --- | --- |
| `npm run dev` | Servidor de desarrollo |
| `npm run build` | Compilación de producción |
| `npm run lint` | Linter, incluidas las reglas de arquitectura |
| `npm run typecheck` | Verificación de tipos |
| `npm test` | Pruebas unitarias |
| `npm run test:watch` | Pruebas en modo observación |
| `npm run test:coverage` | Pruebas con cobertura; falla bajo el mínimo |
| `npm run check` | Linter, tipos y pruebas con cobertura. Ejecutar antes de cada commit |

## Configuración

| Variable | Valor | Uso |
| --- | --- | --- |
| `NEXT_PUBLIC_UPLOAD_DRIVER` | `blob` | Sube los archivos directo a Vercel Blob. Necesario en Vercel. Sin definir, se usa el disco local. |
| `BLOB_READ_WRITE_TOKEN` | (lo define Vercel) | Credencial del almacén de Vercel Blob. |

## Arquitectura

Monolito modular con arquitectura hexagonal en cada módulo. Antes de escribir
código, lee [docs/architecture.md](docs/architecture.md): define las capas, las
reglas de dependencia, cómo se prueba cada capa y cómo agregar un módulo.

Toda funcionalidad se entrega con sus pruebas unitarias, junto al archivo que
prueban (`*.test.ts`).
