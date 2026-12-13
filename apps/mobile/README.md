# SDigitalCore Mobile V2 — APK de prueba

Aplicación Android independiente en React Native y TypeScript. No utiliza Expo, EAS, WebView ni suscripciones nuevas. Convive con SDigitalCore Web/Tauri.

## Qué incluye esta versión

- Entrada con elección de modo demo o cuenta real.
- Cinco pestañas: Inicio, Trabajo, Buscar, Wallet y Más.
- Temas claro, oscuro y del sistema, conservados en el teléfono.
- Demo: equipos ficticios, búsqueda, detalle, revisión QC, observaciones, fotos de cámara/galería, borradores locales y vista de wallet de ejemplo.
- Cuenta real: login de Auth.js existente, restauración de sesión, búsqueda IMEI paginada, detalle y consulta de notificaciones existentes.
- En `2.0.0-preview.3`, los resultados QC incluyen el revisor y un resumen de observaciones. El detalle muestra notas funcionales/físicas completas, fecha, grado y salud de batería cuando están registrados. El servidor debe entregar el nuevo campo opcional `qcReview`.
- Escaneo de códigos de barras y QR con ZXing incluido en la APK, permiso de cámara e indicación háptica. Funciona sin Google Play Services ni descarga de modelos; conserva la entrada manual.
- Desde `2.0.0-preview.2`, el lector solicita enfoque continuo y medición central. Las cámaras sin enfoque continuo utilizan la alternativa compatible de ZXing. Instala la actualización sobre V2 para conservar sus datos.
- En `2.0.0-preview.4` se retiró Lista de precios del catálogo móvil, junto con su retiro en la web. Los precios de mercancía y las facturas se conservan.
- En `2.0.0-preview.5`, los diez accesos del catálogo tienen listas y detalles nativos: QC, Almacén, Recibos, Garantías, Reparaciones, Desbloqueos, Centro de trabajo, Facturas/conduces, Wallet y Sucursales. Incluyen búsqueda con cámara o teclado, paginación, actualización manual, estados de carga/error y ejemplos demo.
- La cuenta conectada obtiene el catálogo autorizado del servidor. Los técnicos conservan el alcance de sus trabajos/solicitudes; Wallet muestra solamente las cuentas del usuario conectado. La administración de usuarios y los formularios distintos de esta primera revisión QC continúan en Web.
- En `2.0.0-preview.6`, el primer flujo operativo de QC incluye equipos asignados, escaneo/búsqueda, checklist compartido con Web, resultado, grado, batería, observaciones, hasta cuatro fotos nuevas por revisión e historial con revisor original. Las rutas nuevas ya se publicaron en la entrega autorizada `6473a4f`; la prueba de guardado y cámara en teléfono sigue pendiente.
- Acceso al sistema actual mediante el navegador para los módulos aún no migrados. El navegador conserva su propia sesión.

La APK **no reemplaza todas las funciones del sistema**. Esta entrega prepara la revisión QC real, pero no incorpora asignaciones, creación/aprobación de lotes, envíos para pago, retiros ni movimientos reales de otros módulos. Esas operaciones continúan en Web. La API de QC de preview.6 fue publicada con autorización de Micael. Las notificaciones se consultan dentro de la aplicación; el registro y recepción de push nativo quedan para una fase posterior.

## Seguridad y conexión

El único servidor de la APK es `https://sdigitalcore.vercel.app`. El cliente reutiliza el flujo CSRF/cookies de Auth.js; no incorpora un actor ADMIN fijo, tokens de integración, claves Supabase ni acceso directo a base de datos. Las cookies de sesión se almacenan cifradas con AES-GCM y una clave no exportable de Android Keystore. La contraseña no se persiste.

El modo demo no realiza búsquedas ni login contra producción. Sus borradores se guardan en almacenamiento privado del teléfono. Cámara/galería solo adjuntan evidencia local de ejemplo y no suben fotos. La sesión de la cuenta real usa las mismas reglas actuales del servidor; las consultas IMEI vuelven a comprobar usuario activo y módulos autorizados.

La consulta `GET /api/mobile/workspace` reutiliza los lectores de negocio y valida sesión activa y permiso en cada petición. No se agregan variables, migraciones ni escrituras de base de datos. La consulta móvil de Wallet desactiva el aprovisionamiento automático; Centro de trabajo desactiva su sincronización de fondo. La búsqueda existente `/api/search/imei` conserva `qcReview` y la distinción entre revisor QC y verificación administrativa.

## Instalar y probar

1. Instala `artifacts/mobile-v2/SDigitalCore-MobileV2-2.0.0-preview.6.apk` en un Android ARM64 o emulador x86_64, permitiendo la instalación desde la aplicación utilizada para abrir el archivo cuando Android lo solicite.
2. Busca **SDigitalCore V2**. Su identificador es `com.sdigitalcore.mobilev2`, diferente de la aplicación anterior.
3. Elige **Explorar modo demo**. En Trabajo abre un equipo, cambia el resultado, escribe observaciones, adjunta una foto y guarda el borrador.
4. Cierra y vuelve a abrir la aplicación, entra a la demo y verifica el borrador. Prueba los temas desde Más.
5. En Buscar utiliza `000000000000001`, `000000000000002` o `000000000000003`, que son identificadores ficticios. El `000000000000004` muestra una revisión ficticia completada con revisor y ambas observaciones. Los borradores demo guardados también muestran sus notas al buscarlos.
6. Sal del modo demo y elige **Conectar mi cuenta**. Introduce tus credenciales habituales en el teléfono, consulta un IMEI conocido y verifica el resultado.
7. Cierra sesión y vuelve a abrir para comprobar que no se restauran datos de la cuenta anterior.
8. En **Más**, abre cada módulo autorizado, busca un registro y toca su tarjeta. Desde **Trabajo** se accede a los módulos operativos y desde **Wallet** a tus cuentas y movimientos. Desliza una lista hacia abajo para actualizarla.

Los límites de los lectores existentes se indican en cada pantalla: por ejemplo, 100 productos/documentos recientes o 200 solicitudes de desbloqueo. Garantías pagina su búsqueda completa. Estas listas todavía no sustituyen el archivo completo de todos los módulos.

Android mínimo: API 24. La APK se firma con una clave **de prueba** y contiene el JavaScript compilado; no necesita Metro ni la PC encendida. La firma definitiva, los dispositivos adicionales y la distribución de producción son entregas posteriores.

## Desarrollo y compilación local

Desde la raíz del repositorio:

```powershell
npm.cmd --prefix apps/mobile ci
npm.cmd run mobile:v2:check
npm.cmd run mobile:v2:test
npm.cmd --prefix apps/mobile run lint
npm.cmd run mobile:v2:build
```

Requisitos: Node compatible con React Native 0.88, JDK 17, Android Platform 36, Build Tools 36.0.0, NDK 27.1.12297006 y CMake 3.22.1. La compilación usa Gradle 9.4.1, descarga sus dependencias y no utiliza un servicio de compilación remoto. Platform 36 es suficiente para consumir React Native, cuyo AAR declara `minCompileSdk=34`.

El script detecta el SDK local en `.android-mobile/sdk` o `ANDROID_HOME` y guarda la caché Gradle en `.gradle-mobile`. Ambos directorios están ignorados por Git. Usa una unidad temporal libre R–Z solo para las rutas de caché/SDK y la libera al terminar; conserva el proyecto en su ruta física para Metro. El tamaño de ruta de objetos C++ se ajusta para Windows/OneDrive.

Para incluir el emulador x86_64 además de teléfonos ARM64:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File apps/mobile/scripts/build-android.ps1 -Architectures arm64-v8a,x86_64
```

La aplicación móvil tiene dependencias y lockfile propios. No se ha convertido la web en un workspace ni cambiado su versión de React. TypeScript y ESLint de la web excluyen `apps/mobile` para mantener separados los entornos.

## Pruebas y límites

Las pruebas automatizadas cubren contratos, tratamiento de IMEI como texto, enlaces restringidos al host de Core, restauración de borradores válidos y entrada a la demo sin login ni consultas reales. La validación con una cuenta real debe hacerse en el teléfono con las credenciales del usuario; no se incluyen credenciales de prueba en la APK.

La auditoría previa detectó una prueba de almacén desactualizada en `scripts/warehouse-request-approval.test.mjs`. Esta APK no cambia esa lógica ni su prueba. El build web se ejecuta como comprobación de convivencia.

## Entrega preview.5 — 23 de octubre de 2026

- Fase: consulta nativa de los diez módulos del catálogo, con detalle y búsqueda. La equivalencia de formularios y mutaciones sigue pendiente.
- Archivos: contrato y adaptadores `lib/mobile/workspace-*`, ruta `app/api/mobile/workspace`, pantallas y servicios en `apps/mobile/src`, puente Android y pruebas. Los lectores de Wallet/Centro de trabajo incorporan opciones sin escrituras; el lector de productos admite un límite opcional sin cambiar la web.
- Permisos: sesión activa y permisos actuales por módulo. Reparaciones/desbloqueos reutilizan el alcance por técnico; Wallet reutiliza el usuario de la sesión. El filtro de tareas conserva el alcance del actor al combinarlo con los estados visibles.
- Ruta añadida: `GET /api/mobile/workspace`. Variables nuevas y migraciones: ninguna.
- Verificación: 4 suites y 12 pruebas Jest; TypeScript móvil y web; pruebas de API/adaptadores y regresiones de búsqueda QC/navegación; `npm run build -- --webpack`; compilación Android release y firma APK v2. ESLint móvil sin errores, con una advertencia previa del icono de las pestañas.
- Producción: el catálogo y los diez módulos respondieron con una sesión ADMIN existente. Las pruebas de aislamiento de roles y errores usan adaptadores simulados; no equivalen a diez cuentas físicas probadas.
- Android: actualización instalada en emulador Android 16, `versionCode=5`, conservando la instalación anterior. La aprobación de control visual del emulador venció: no se declara verificado el recorrido visual de preview.5 ni una cuenta real dentro de Android. Los componentes y sus interacciones se probaron con Jest.
- API inicial publicada: `5eece7d01bb4167360a9486fca33b14b942647f9`. Ajuste de búsqueda de documentos: `90af5a5b0b14b9b23ab490e236e52dc36f4d41c4`.
- APK: ARM64/x86_64, 45,725,665 bytes. SHA-256: `a29ac5012b6a27510ef819ca4e613685dc7f0d0a8aa5028e85196118fec8216e`.
- Descarga local HTTP 200 y hash comprobados en `http://10.0.0.228:8876/`, mientras la PC y el servidor estén activos. La aplicación instalada consulta directamente el servidor habitual.


## Entrega candidata preview.6 — QC operativo

- Estado: backend publicado y consultas reales verificadas; APK compilada. Guardado y cámara en teléfono pendientes.
- Rutas nuevas: `GET /api/mobile/qc`, `POST /api/mobile/qc/review` y `POST /api/mobile/qc/photo`.
- Reutilización: la revisión Web y móvil usan `reviewDeviceAction` y el mismo servicio transaccional. Las fotos usan `uploadDevicePhotosAction`, con verificación real del contenido de imagen en servidor. Auth.js, Prisma, almacenamiento y permisos existentes permanecen.
- Protección: usuario activo, asignación/ADMIN, checklist requerido para resultado funcional, control de versión del equipo y UUID estable por envío. Correcciones conservan las inspecciones anteriores; reingresos comienzan sin revisión del lote actual. Inspección, contadores y auditoría se guardan en una transacción con bloqueo del lote/equipo. No se paga ni se aprueba automáticamente.
- Fotos: compresión Android antes de enviar; JPEG/PNG/WebP verificados y normalizados en servidor. Una revisión ya confirmada no se repite cuando falla una foto. Cada foto tiene un identificador estable. Las credenciales de Storage/Drive permanecen en servidor.
- Modo demo: no accede a las rutas reales de QC, incluso si se intenta abrir esa pantalla. Los borradores reales no se persisten localmente en esta fase.
- Variables de entorno nuevas: ninguna. Migraciones: ninguna. No se han realizado escrituras de prueba contra producción.
- Validación: 5 suites/20 pruebas móviles; TypeScript móvil y Web; ESLint móvil sin errores y con una advertencia previa; pruebas aisladas de comandos, permisos, reintentos, fotos y adaptadores QC; regresiones IMEI/navegación/catálogo. Build Web `npm run build -- --webpack` correcto; build Android release correcto.
- HTTP local: `/login` devuelve 200; las tres rutas nuevas devuelven JSON 401 y `private, no-store` sin sesión.
- Android: instalación con `adb install -r` aceptada; paquete independiente `com.sdigitalcore.mobilev2`, versión 6, SDK mínimo 24. No equivale a una prueba visual del formulario ni a un guardado real desde un teléfono.
- Publicación autorizada y ejecutada: `6473a4f0507fbd30ab84f02a81cd354312b87224`. Pendiente: prueba visual en Samsung A17 y prueba de guardado real autorizada. No se declara equivalencia completa del módulo QC.
- Informe y comandos: `docs/mobile-v2-qc-piloto-2026-10-23.md`.

## Entrega preview.8 — 17 de noviembre de 2026

- **Compartir ficha:** el detalle del equipo (demo y cuenta real) tiene el botón **Compartir ficha**. Abre el menú de compartir de Android con un resumen en español listo para WhatsApp: equipo, IMEI, estado, documento, origen, fecha y, si existe, la revisión QC (revisor, fecha, grado, batería y observaciones). Los campos vacíos se omiten. Usa la API `Share` incluida en React Native; no agrega dependencias.
- **Búsquedas recientes:** Buscar muestra los últimos 8 IMEI consultados, del más nuevo al más viejo. Se guardan al pulsar buscar en el teclado, al escanear o al abrir un resultado. Tocar uno lo busca de nuevo y **Borrar** vacía la lista.
- Las recientes de la demo y de la cuenta real se guardan por separado en las preferencias privadas del teléfono. Las de la cuenta real llevan el id del usuario, no se muestran a otra cuenta y se borran al cerrar sesión.
- Android: se permite la clave `recents` en las preferencias locales (`CoreNative.kt`). `versionCode=8`.
- Servidor, API, variables y base de datos: sin cambios.
- Pruebas: `__tests__/ShareRecents.test.tsx` cubre el texto compartido, el orden y límite de recientes, la separación demo/cuenta y el borrado al cerrar sesión.
