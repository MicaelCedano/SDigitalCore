# SDigitalCore Administración (Android)

App nativa en React Native + Expo (módulos) y TypeScript. Habla solo con
`/api/movil/*` del sistema web, con token Bearer.

## Qué hace

- Entrar con el usuario de la web; cada rol ve lo que permite la web.
- Inicio con la gráfica de pagos por autorizar y el resumen.
- Pendientes con detalle y fotos; aprobar o rechazar. Los pagos piden
  confirmación y huella, uno por uno.
- Buscar IMEI, consultar secciones y revisar equipos de QC.
- Widget, avisos, modo oscuro, tabletas y plegables.

## Desarrollo

Node 22, Java 17 y Android SDK 37.

```bash
npm ci
npm run typecheck && npm run lint && npm test
cd android && ./gradlew assembleRelease
```

La dirección del servidor está en `src/config.ts` (y en `PendingWorker.kt`).

## Publicar

El workflow `Android` compila el APK en cada PR (firma de prueba) y, al llegar a
`main`, lo publica en GitHub Releases como `android-v<número>` si existen los
secretos de firma. La app compara ese número y ofrece actualizar. Link fijo:
`https://sdigitalcore.vercel.app/api/movil/descargar`.

| Secreto | Para qué |
| --- | --- |
| `ANDROID_KEYSTORE_BASE64` | Llave de firma (.jks) en base64 |
| `ANDROID_KEYSTORE_PASSWORD` | Clave de la llave |
| `ANDROID_KEY_ALIAS` | Alias (`sdigitalcore`) |
| `GOOGLE_SERVICES_JSON` | Opcional: contenido de `google-services.json` |

`scripts/setup-signing.ps1` crea la llave y guarda los tres primeros. Haz una
copia de la llave: sin ella no se puede actualizar la app instalada.

## Avisos

Sin configurar nada, el teléfono revisa los pendientes cada 15 minutos
aproximadamente. Para que lleguen al momento hace falta `GOOGLE_SERVICES_JSON`
(app `com.sdigitalcore.mobilev2` en el proyecto Firebase existente) y la cuenta
de servicio en las variables de entorno del servidor.

## iPhone

La interfaz y la API son compartidas. Faltan las partes nativas: cámara,
widget, revisión periódica y actualización.
