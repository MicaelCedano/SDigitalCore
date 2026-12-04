# Detalle QC desde búsqueda IMEI — 2.0.0-preview.3

## Entrega

Al buscar un IMEI revisado, la tarjeta muestra quién revisó el equipo y un resumen de la nota. Al abrirlo aparecen el revisor, fecha/hora en República Dominicana, observaciones funcionales y físicas completas, grado y salud de batería si existen. Las notas ausentes se identifican expresamente, sin inventar contenido. Se conserva el resultado de revisión y lote.

El campo `qcReview` es opcional para mantener compatibilidad con clientes anteriores. Un registro QC con `null` no tiene una revisión completada en ese resultado; un campo ausente indica una respuesta del servidor anterior y la app ofrece consultar el registro web. No confunde una respuesta antigua con una nota vacía.

Se conserva la selección existente de inspecciones COMPLETED sin correcciones posteriores y la deduplicación por dispositivo. El bloque corresponde a la inspección que produjo ese resultado; no se reescribe el historial ni se cambia la atribución de penalizaciones.

## Archivos y alcance

- API: `app/api/search/imei/route.ts` selecciona y serializa los campos ya existentes; sin endpoints nuevos ni escrituras.
- Móvil: tipos y validación del contrato, `QcReviewDetails`, tarjetas y detalle de búsqueda, datos demo y versión Android 3.
- Pruebas: `scripts/imei-search-qc-details.test.mjs`, contratos móviles y render de datos QC.
- Base de datos: sin migraciones, cambios de esquema ni mutaciones.
- Seguridad: sesión activa y módulo QC/ADMIN existentes; la respuesta no añade identificadores privados ni credenciales.
- Compatibilidad: mismo identificador/firma, instalación encima de la APK anterior; mantiene el ajuste de enfoque de preview.2.

## Probar

1. Instala la APK `2.0.0-preview.3` sin desinstalar la anterior.
2. En demo, busca `000000000000004` y abre el Samsung A17 ficticio.
3. Comprueba revisor de ejemplo, nota de pantalla con rayas y marca en la carcasa.
4. Busca también un borrador demo propio para comprobar sus observaciones guardadas.
5. Con tu cuenta, busca un IMEI revisado y contrasta revisor/notas con Equipos revisados en la web. Esta prueba requiere el cambio API publicado y tus credenciales en el teléfono.

## Verificación

Comandos: `node scripts/imei-search-qc-details.test.mjs`, `npm run mobile:v2:check`, `npm run mobile:v2:test`, `npm --prefix apps/mobile run lint`, `npm run build`, `npm run mobile:v2:build`.

El test de ruta ejecuta el handler real con adaptadores de sesión y base de datos simulados: verifica acceso 401, ausencia de consultas sin permiso QC, conservación del texto original, campos opcionales y batería cero. No consulta ni modifica una base de datos.

La prueba con una cuenta válida queda para el teléfono del usuario. La suite general conserva el fallo previo de almacén documentado en `QA.md`.

## Resultado de esta entrega

- TypeScript y ESLint móviles correctos; 3 suites Jest con 8 pruebas correctas.
- Handler API: pruebas de autorización y respuesta correctas; ESLint de la ruta correcto.
- Compilaciones web y Android correctas. APK v2 firmada, `versionCode=3`, ARM64 y x86_64.
- Instalación como actualización en emulador Android 16 correcta. Búsqueda `000000000000004`: tarjeta con revisor/nota y detalle con ambas observaciones, fecha local, grado y batería verificados visualmente.
- Borrador previamente guardado: la búsqueda mostró su nota original `Pantalla de prueba` y el revisor demo. Sin errores ReactNativeJS/AndroidRuntime durante esta prueba.
- API publicada mediante el commit `b0cb045704d64ee50338d92082ab676af7cad762`, que modifica únicamente la ruta de búsqueda. El estado Vercel asociado a ese commit pasó a `success`. El conector Vercel no tenía acceso directo al equipo; la confirmación de despliegue se obtuvo del estado de GitHub.
- Comprobación pública posterior: login HTTP 200; búsqueda anónima redirige al login (307). No se prueba con una cuenta real ni se leen registros reales para esta validación.
- Descarga local HTTP 200, página preview.3 y hash servido coincidente con la APK.
- SHA-256: `b8939411eb6a325c403ec212017c24ebc12771ceb20accb2f7fd28b0befd36bb`.
- Capturas: `artifacts/mobile-v2/qa/qc-search-preview3.png`, `qc-detail-preview3.png`, `qc-draft-search-preview3.png`.
