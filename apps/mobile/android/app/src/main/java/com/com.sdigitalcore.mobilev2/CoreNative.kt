package com.sdigitalcore.mobilev2

import android.app.Activity
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.net.Uri
import android.os.Build
import android.provider.MediaStore
import android.provider.Settings
import android.util.Base64
import android.view.HapticFeedbackConstants
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import com.journeyapps.barcodescanner.ScanOptions
import java.io.ByteArrayOutputStream
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.UUID
import java.util.concurrent.Executors

/** Lo que solo puede hacer Android: cámara, widget, versión e instalación. */
class CoreNative(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val executor = Executors.newSingleThreadExecutor()
    private val preferences = context.getSharedPreferences("core_preview", 0)
    private var photoPromise: Promise? = null
    private var scanPromise: Promise? = null
    private var cameraUri: Uri? = null

    init {
        context.addActivityEventListener(object : BaseActivityEventListener() {
            override fun onActivityResult(activity: Activity, requestCode: Int, resultCode: Int, data: Intent?) {
                if (requestCode == 7103) {
                    val pending = scanPromise
                    scanPromise = null
                    val value = if (resultCode == Activity.RESULT_OK) data?.getStringExtra("SCAN_RESULT") else null
                    if (value != null) activity.window.decorView.performHapticFeedback(if (Build.VERSION.SDK_INT >= 30) HapticFeedbackConstants.CONFIRM else HapticFeedbackConstants.KEYBOARD_TAP)
                    pending?.resolve(value)
                    return
                }
                if (requestCode != 7101 && requestCode != 7102) return
                val promise = photoPromise ?: return
                photoPromise = null
                if (resultCode != Activity.RESULT_OK) { promise.resolve(null); return }
                val uri = if (requestCode == 7102) cameraUri else data?.data
                if (uri != null && requestCode == 7101) {
                    try { context.contentResolver.takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION) }
                    catch (_: Exception) { /* Some providers only grant access for this app session. */ }
                }
                promise.resolve(uri?.toString())
            }
        })
    }

    override fun getName() = "CoreNative"

    private fun run(promise: Promise, work: () -> Any?) {
        executor.execute {
            try { promise.resolve(work()) }
            catch (error: Exception) {
                val message = if (error is IllegalStateException || error is IllegalArgumentException) error.message else "No se pudo completar la operación. Revisa tu conexión."
                promise.reject("CORE_REQUEST", message)
            }
        }
    }

    @ReactMethod fun newCommandId(promise: Promise) { promise.resolve(UUID.randomUUID().toString()) }

    @ReactMethod fun getTheme(promise: Promise) { promise.resolve(preferences.getString("theme", "system")) }

    @ReactMethod fun setTheme(value: String, promise: Promise) {
        preferences.edit().putString("theme", if (value in setOf("light", "dark")) value else "system").apply()
        promise.resolve(null)
    }

    /** Token vacío = sesión cerrada: se borra lo guardado y se detiene la revisión. */
    @ReactMethod fun setWidgetToken(token: String, promise: Promise) = run(promise) {
        val vault = SessionVault(context)
        if (token.isEmpty()) {
            vault.clear()
            WidgetStore.clear(context)
            PendingWorker.stop(context)
            PendingWidget.render(context)
        } else {
            if (vault.read() != token) {
                WidgetStore.clear(context)
                PendingWorker.stop(context)
                vault.write(token)
            }
            PendingWorker.schedule(context)
            PendingWorker.now(context)
        }
        null
    }

    @ReactMethod fun refreshWidget(promise: Promise) = run(promise) { PendingWorker.now(context); null }

    @ReactMethod fun appVersion(promise: Promise) = run(promise) {
        val info = context.packageManager.getPackageInfo(context.packageName, 0)
        @Suppress("DEPRECATION")
        val code = if (Build.VERSION.SDK_INT >= 28) info.longVersionCode.toInt() else info.versionCode
        Arguments.createMap().apply { putInt("versionCode", code); putString("versionName", info.versionName) }
    }

    /** Destino del aviso o notificación con la que se abrió la app, una sola vez. */
    @ReactMethod fun consumeTarget(promise: Promise) {
        val intent = context.currentActivity?.intent
        val kind = intent?.getStringExtra("pendingKind")
        val id = intent?.getStringExtra("pendingId")
        if (intent == null || kind == null || id == null) return promise.resolve(null)
        intent.removeExtra("pendingKind")
        intent.removeExtra("pendingId")
        promise.resolve(Arguments.createMap().apply { putString("kind", kind); putString("id", id) })
    }

    /** Descarga el APK publicado, comprueba su huella y abre el instalador. */
    @ReactMethod fun installUpdate(url: String, sha256: String?, promise: Promise) = run(promise) {
        require(url.startsWith("https://github.com/MicaelCedano/SDigitalCore/releases/download/", ignoreCase = true)) { "La descarga no es de SDigitalCore." }
        val activity = context.currentActivity ?: throw IllegalStateException("Abre la aplicación para actualizar.")
        if (Build.VERSION.SDK_INT >= 26 && !context.packageManager.canRequestPackageInstalls()) {
            activity.startActivity(Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:${context.packageName}")))
            throw IllegalStateException("Permite instalar aplicaciones desde SDigitalCore y vuelve a tocar Descargar.")
        }
        val directory = File(context.cacheDir, "update").apply { mkdirs() }
        val file = File(directory, "sdigitalcore.apk")
        val digest = MessageDigest.getInstance("SHA-256")
        val connection = URL(url).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 20000
            connection.readTimeout = 60000
            check(connection.responseCode == 200) { "No se pudo descargar la versión nueva." }
            connection.inputStream.use { input ->
                file.outputStream().use { output ->
                    val buffer = ByteArray(64 * 1024)
                    var total = 0L
                    while (true) {
                        val count = input.read(buffer)
                        if (count < 0) break
                        total += count
                        check(total <= 250L * 1024 * 1024) { "La descarga es demasiado grande." }
                        digest.update(buffer, 0, count)
                        output.write(buffer, 0, count)
                    }
                }
            }
        } finally { connection.disconnect() }
        val actual = digest.digest().joinToString("") { "%02x".format(it) }
        if (sha256 != null && !actual.equals(sha256, ignoreCase = true)) {
            file.delete()
            throw IllegalStateException("El archivo descargado no coincide. Inténtalo de nuevo.")
        }
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
        activity.startActivity(Intent(Intent.ACTION_VIEW).setDataAndType(uri, "application/vnd.android.package-archive")
            .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_ACTIVITY_NEW_TASK))
        null
    }

    private fun photoBytes(value: String): ByteArray {
        val uri = Uri.parse(value)
        require(uri.scheme == "content" || (uri.scheme == "file" && File(uri.path ?: "").canonicalPath.startsWith(context.cacheDir.canonicalPath + File.separator))) { "Selecciona una foto desde la cámara o galería." }
        val bitmap = if (Build.VERSION.SDK_INT >= 28) {
            ImageDecoder.decodeBitmap(ImageDecoder.createSource(context.contentResolver, uri)) { decoder, info, _ ->
                require(info.size.width.toLong() * info.size.height <= 40000000L) { "La foto es demasiado grande." }
                val ratio = minOf(1.0, 1600.0 / maxOf(info.size.width, info.size.height))
                decoder.setTargetSize(maxOf(1, (info.size.width * ratio).toInt()), maxOf(1, (info.size.height * ratio).toInt()))
                decoder.allocator = ImageDecoder.ALLOCATOR_SOFTWARE
            }
        } else {
            val options = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            context.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, options) }
            require(options.outWidth > 0 && options.outHeight > 0 && options.outWidth.toLong() * options.outHeight <= 40000000L) { "La foto no es válida." }
            options.inJustDecodeBounds = false
            while (maxOf(options.outWidth, options.outHeight) / options.inSampleSize > 1600) options.inSampleSize *= 2
            context.contentResolver.openInputStream(uri).use { BitmapFactory.decodeStream(it, null, options) } ?: throw IllegalArgumentException("La foto no es válida.")
        }
        return try {
            ByteArrayOutputStream().use { output ->
                check(bitmap.compress(Bitmap.CompressFormat.JPEG, 80, output))
                val bytes = output.toByteArray()
                require(bytes.size <= 1000000) { "La foto pesa demasiado. Prueba con otra imagen." }
                bytes
            }
        } finally { bitmap.recycle() }
    }

    @ReactMethod fun readPhoto(uri: String, promise: Promise) = run(promise) {
        Base64.encodeToString(photoBytes(uri), Base64.NO_WRAP)
    }

    @ReactMethod fun scan(promise: Promise) {
        val activity = context.currentActivity ?: return promise.reject("SCANNER", "Abre la aplicación para escanear.")
        if (scanPromise != null) return promise.reject("SCANNER", "Ya hay un escáner abierto.")
        activity.runOnUiThread {
            try {
                val options = ScanOptions().setCaptureActivity(CoreScanActivity::class.java)
                    .setBeepEnabled(false).setOrientationLocked(false)
                    .setPrompt("Centra el código de barras o QR del IMEI. Usa volumen arriba para activar la linterna.")
                scanPromise = promise
                activity.startActivityForResult(options.createScanIntent(activity), 7103)
            } catch (_: Exception) {
                scanPromise = null
                promise.reject("SCANNER", "No se pudo abrir el escáner. Puedes escribir el IMEI manualmente.")
            }
        }
    }

    @ReactMethod fun pickPhoto(camera: Boolean, promise: Promise) {
        val activity = context.currentActivity ?: return promise.reject("PHOTO", "Abre la aplicación para adjuntar una foto.")
        if (photoPromise != null) return promise.reject("PHOTO", "Ya hay una selección de foto abierta.")
        activity.runOnUiThread {
            try {
                val intent = if (camera) {
                    val directory = File(context.cacheDir, "evidence").apply { mkdirs() }
                    val file = File.createTempFile("qc-", ".jpg", directory)
                    cameraUri = FileProvider.getUriForFile(context, "${context.packageName}.files", file)
                    Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, cameraUri)
                        .addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION or Intent.FLAG_GRANT_READ_URI_PERMISSION)
                } else Intent(Intent.ACTION_OPEN_DOCUMENT).apply {
                    type = "image/*"
                    addCategory(Intent.CATEGORY_OPENABLE)
                    addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION or Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION)
                }
                photoPromise = promise
                activity.startActivityForResult(intent, if (camera) 7102 else 7101)
            } catch (_: Exception) { photoPromise = null; promise.reject("PHOTO", "No se pudo abrir la cámara o galería de este dispositivo.") }
        }
    }

    override fun invalidate() { executor.shutdown(); super.invalidate() }
}
