# Entrega de prueba — Mobile V2

Fecha: 23 de octubre de 2026. Versión: `2.0.0-preview.1`.

## Resultado y alcance

APK Android independiente, identificador `com.sdigitalcore.mobilev2`, con firma de prueba. Incluye ARM64 y x86_64, Android API 24 o superior. No necesita Metro para ejecutarse. No utiliza Expo/EAS ni requiere contratar un servicio nuevo.

El modo demo permite explorar las cinco pestañas, buscar equipos ficticios, revisar un equipo QC, adjuntar fotos y conservar borradores locales. El modo conectado reutiliza el login actual, la búsqueda IMEI y la consulta de notificaciones. Los otros módulos abren SDigitalCore Web en el navegador, que conserva su propia sesión. Las mutaciones de negocio reales y las notificaciones push nativas quedan pendientes de fases posteriores.

## Evidencia de validación

| Comprobación | Resultado |
| --- | --- |
| TypeScript móvil, ESLint móvil | Correctos |
| Jest | 2 suites y 5 pruebas correctas |
| Compilación web `npm run build` | Correcta |
| Compilación Android release local | Correcta |
| Firma APK v2 y arquitecturas | Verificadas con apksigner y aapt2 |
| Instalación y arranque Android 16, emulador Pixel 6 | Correctos |
| Navegación, búsqueda demo y ceros iniciales del IMEI | Verificados en la interfaz nativa |
| QC: rechazo de defecto sin observaciones | Alerta nativa verificada |
| Galería, guardado de notas y foto | Verificados |
| Cierre forzado, reapertura y restauración de borrador/foto | Verificados; también conservados al actualizar la APK |
| Captura con cámara | Permiso solicitado, captura y adjunto verificados con cámara simulada en la APK final |
| Tema oscuro | Verificado visualmente |
| Escáner local con QR ficticio | Lectura de cámara simulada, retorno `000000000000001` y resultado iPhone 13 correctos |
| Auth.js con credenciales ficticias inválidas | Rechazo correcto mostrado; contraseña no persistida |
| Cuenta válida, permisos de distintos roles y resultados reales | Pendientes de prueba del usuario en su teléfono |

Las capturas de estas pruebas están en `artifacts/mobile-v2/qa/`. La prueba de cámara usa una escena simulada; no accede a una cámara física de la PC.

## Seguridad y convivencia

- Cookies cifradas mediante Android Keystore; contraseña utilizada únicamente durante el login HTTPS.
- Destino API fijo en el host existente, sin secretos de servidor ni acceso directo a base de datos.
- Sin migraciones, despliegues, cambios de endpoints ni operaciones de negocio reales durante la validación.
- Aplicación web y Tauri conservadas. El archivo de penalizaciones QC que ya tenía cambios locales no fue modificado por esta entrega.
- La prueba de almacén existente `scripts/warehouse-request-approval.test.mjs` conserva un fallo previo por una extracción desactualizada de la acción; no se declara que toda la suite web pase.

## Instalación

Descarga `artifacts/mobile-v2/SDigitalCore-MobileV2-2.0.0-preview.1.apk`. La página local `http://10.0.0.228:8876` ofrece descarga y QR mientras el servidor de esta sesión siga abierto y el teléfono esté conectado a la misma red Wi-Fi. La APK instalada funciona sin la PC encendida. Si cambia la IP de la PC, vuelve a iniciar `node apps/mobile/scripts/serve-preview.cjs <IPv4-local> 8876` para regenerar el QR.

SHA-256 de esta entrega:

```text
dc7ad318e43bff6885d976a8caf8588b9579fbc29aa9e0fc0364dd45cf6bd999
```

El archivo `.apk.sha256` contiguo se regenera automáticamente al compilar.

## Siguiente prueba en el teléfono

1. Abre **SDigitalCore V2** y entra a **Explorar modo demo**.
2. Busca `000000000000001`; revisa el equipo desde Trabajo y guarda un borrador con una foto.
3. Cierra y abre la app para comprobar el borrador; prueba los temas desde Más.
4. Sal de la demo, elige **Conectar mi cuenta** e introduce tus credenciales habituales directamente en el teléfono.
5. Consulta un IMEI conocido, contrasta el resultado con la web y cierra sesión.

Esta entrega habilita la prueba inicial. La equivalencia completa de todos los módulos exige implementar sus pantallas nativas y validar cada flujo por rol antes de sustituir el uso de la aplicación anterior.

## Registro de entrega

- Fase completada: primera APK de prueba con demo y acceso al servidor existente; migración completa pendiente.
- Archivos creados: proyecto `apps/mobile`, puente Android, pantallas, pruebas, scripts y documentación.
- Archivos raíz modificados: `.gitignore`, `package.json`, `tsconfig.json`, `eslint.config.mjs`, para comandos y aislamiento de la aplicación móvil.
- Migraciones generadas y variables nuevas del servidor: ninguna.
- Rutas o acciones nuevas del servidor: ninguna.
- Permisos: autenticación y permisos de negocio existentes; permisos Android de red, cámara y vibración. Las operaciones nativas QC de esta entrega usan solamente datos demo.
- Verificación: `npm run mobile:v2:check`, `npm run mobile:v2:test`, `npm --prefix apps/mobile run lint`, `npm run mobile:v2:build`, `npm run build` y pruebas nativas descritas arriba.
- Pendientes: cuenta válida en teléfono físico, equivalencia por rol, pantallas restantes, mutaciones reales, push, firma de producción y pruebas en otros dispositivos.
