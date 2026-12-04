package com.sdigitalcore.mobilev2

import android.app.Activity
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.ImageDecoder
import android.util.Base64
import java.io.ByteArrayOutputStream
import java.util.UUID
import android.content.Intent
import android.net.Uri
import android.provider.MediaStore
import android.os.Build
import android.view.HapticFeedbackConstants
import androidx.core.content.FileProvider
import com.facebook.react.bridge.*
import com.journeyapps.barcodescanner.ScanOptions
import org.json.JSONObject
import java.io.File
import java.net.HttpCookie
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder
import java.util.concurrent.Executors

class CoreNative(private val context: ReactApplicationContext) : ReactContextBaseJavaModule(context) {
    private val origin = "https://sdigitalcore.vercel.app"
    private val executor = Executors.newSingleThreadExecutor()
    private val vault = SessionVault(context)
    private val cookies = linkedMapOf<String, String>()
    private val preferences = context.getSharedPreferences("core_preview", 0)
    private var photoPromise: Promise? = null
    private var scanPromise: Promise? = null
    private var cameraUri: Uri? = null

    init {
        try {
            val saved = JSONObject(vault.read() ?: "{}")
            saved.keys().forEach { cookies[it] = saved.getString(it) }
        } catch (_: Exception) { vault.clear() }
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
    private fun encode(value: String) = URLEncoder.encode(value, "UTF-8")
    private fun clearSession() { cookies.clear(); vault.clear() }

    private class HttpError(val code: String, message: String) : IllegalStateException(message)

    private fun request(path: String, form: Map<String, String>? = null, json: String? = null): JSONObject {
        // Callers cannot supply hosts or arbitrary URLs. Credentials are sent only to the existing Core host.
        require(path.startsWith("/api/") && !path.contains("://"))
        val connection = URL(origin + path).openConnection() as HttpURLConnection
        try {
            connection.connectTimeout = 20000
            connection.readTimeout = 30000
            connection.instanceFollowRedirects = false
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("Cache-Control", "no-store")
            connection.setRequestProperty("User-Agent", "SDigitalCore-MobileV2/2.0.0-preview.8")
            if (cookies.isNotEmpty()) connection.setRequestProperty("Cookie", cookies.entries.joinToString("; ") { "${it.key}=${it.value}" })
            if (form != null) {
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/x-www-form-urlencoded")
                connection.setRequestProperty("Origin", origin)
                connection.setRequestProperty("X-Auth-Return-Redirect", "1")
                connection.outputStream.use { it.write(form.entries.joinToString("&") { entry -> "${encode(entry.key)}=${encode(entry.value)}" }.toByteArray(Charsets.UTF_8)) }
            }
            if (json != null) {
                connection.requestMethod = "POST"
                connection.doOutput = true
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Origin", origin)
                connection.setRequestProperty("X-SDigitalCore-Client", "mobile-v2")
                connection.outputStream.use { it.write(json.toByteArray(Charsets.UTF_8)) }
            }
            val status = connection.responseCode
            connection.headerFields.forEach { (name, values) ->
                if (name?.equals("Set-Cookie", ignoreCase = true) == true) values.forEach { value ->
                    HttpCookie.parse(value).forEach { cookie ->
                        if (cookie.name.startsWith("authjs.") || cookie.name.startsWith("__Secure-authjs.") || cookie.name.startsWith("__Host-authjs.")) {
                            if (cookie.maxAge == 0L) cookies.remove(cookie.name) else cookies[cookie.name] = cookie.value
                        }
                    }
                }
            }
            if (cookies.isNotEmpty()) vault.write(JSONObject(cookies as Map<*, *>).toString()) else vault.clear()
            if (status == 401 || status in 300..399) { clearSession(); throw HttpError("CORE_AUTH", "Tu sesión venció. Vuelve a iniciar sesión.") }
            if (status == 403) throw HttpError("CORE_FORBIDDEN", "Tu cuenta no tiene permiso para esta operación. Actualiza tus permisos.")
            val stream = if (status >= 400) connection.errorStream else connection.inputStream
            val body = stream?.bufferedReader(Charsets.UTF_8)?.use { it.readText() } ?: "{}"
            if (!connection.contentType.orEmpty().contains("application/json")) throw IllegalStateException("El servidor no devolvió una respuesta válida. Inténtalo más tarde.")
            val result = JSONObject(body)
            if (status >= 400) throw HttpError(if (status == 409) "CORE_CONFLICT" else if (status == 400) "CORE_INVALID" else "CORE_REQUEST", result.optString("error", "No se pudo completar la consulta."))
            return result
        } finally { connection.disconnect() }
    }

    private fun run(promise: Promise, work: () -> Any?) {
        executor.execute {
            try { promise.resolve(work()) }
            catch (error: Exception) {
                val message = if (error is IllegalStateException || error is IllegalArgumentException) error.message else "No se pudo conectar. Revisa tu conexión e inténtalo de nuevo."
                promise.reject(if (error is HttpError) error.code else "CORE_REQUEST", message)
            }
        }
    }

    @ReactMethod fun getSession(promise: Promise) = run(promise) {
        if (cookies.keys.none { it.contains("session-token") }) null else {
            val result = request("/api/auth/session")
            if (result.optJSONObject("user")?.optString("id").isNullOrBlank()) { clearSession(); null } else result.toString()
        }
    }

    @ReactMethod fun login(username: String, password: String, promise: Promise) = run(promise) {
        require(username.trim().isNotEmpty() && password.length >= 6) { "Escribe tu usuario y contraseña." }
        clearSession()
        try {
            val csrf = request("/api/auth/csrf").getString("csrfToken")
            val result = request("/api/auth/callback/credentials", mapOf("username" to username.trim(), "password" to password, "csrfToken" to csrf, "callbackUrl" to "$origin/dashboard"))
            if (result.optString("url").contains("error=")) throw IllegalStateException("Usuario o contraseña incorrectos.")
            val session = request("/api/auth/session")
            if (session.optJSONObject("user")?.optString("id").isNullOrBlank()) throw IllegalStateException("No se pudo iniciar sesión. Verifica tus credenciales.")
            session.toString()
        } catch (error: Exception) { clearSession(); throw error }
    }

    @ReactMethod fun logout(promise: Promise) = run(promise) {
        try {
            if (cookies.isNotEmpty()) {
                val csrf = request("/api/auth/csrf").getString("csrfToken")
                request("/api/auth/signout", mapOf("csrfToken" to csrf, "callbackUrl" to "$origin/login"))
            }
        } catch (_: Exception) { /* Local logout must also succeed when offline. */ }
        finally { clearSession() }
        null
    }

    @ReactMethod fun searchImei(query: String, page: Double, promise: Promise) = run(promise) {
        require(query.length in 3..80 && Regex("^[a-zA-Z0-9][a-zA-Z0-9._/-]*$").matches(query)) { "Escribe al menos 3 caracteres válidos." }
        request("/api/search/imei?q=${encode(query)}&page=${page.toInt().coerceIn(1, 1000)}&pageSize=8").toString()
    }

    @ReactMethod fun notifications(promise: Promise) = run(promise) { request("/api/dashboard/notifications").toString() }

    @ReactMethod fun workspace(module: String, query: String, page: Double, promise: Promise) = run(promise) {
        require(module in setOf("", "qc", "almacen", "recibos", "garantias", "reparaciones", "desbloqueos", "centro-trabajo", "facturas", "wallet", "configuracion")) { "Módulo no disponible." }
        require(query.length <= 80) { "La búsqueda no puede exceder 80 caracteres." }
        val parameters = if (module.isEmpty()) "" else "?module=${encode(module)}&q=${encode(query)}&page=${page.toInt().coerceIn(1, 1000)}"
        request("/api/mobile/workspace$parameters").toString()
    }

    @ReactMethod fun newCommandId(promise: Promise) { promise.resolve(UUID.randomUUID().toString()) }

    @ReactMethod fun qcList(query: String, page: Double, promise: Promise) = run(promise) {
        require(query.length <= 80)
        request("/api/mobile/qc?q=${encode(query)}&page=${page.toInt().coerceIn(1, 1000)}").toString()
    }

    @ReactMethod fun qcDetail(deviceId: String, promise: Promise) = run(promise) {
        require(deviceId.length in 1..100)
        request("/api/mobile/qc?deviceId=${encode(deviceId)}").toString()
    }

    @ReactMethod fun saveQcReview(payload: String, promise: Promise) = run(promise) {
        require(payload.length <= 8192)
        request("/api/mobile/qc/review", json = JSONObject(payload).toString()).toString()
    }

    @ReactMethod fun warehouseOverview(promise: Promise) = run(promise) {
        request("/api/mobile/warehouse/overview").toString()
    }

    @ReactMethod fun warehouseSubmit(endpoint: String, payload: String, promise: Promise) = run(promise) {
        require(endpoint in setOf("movement", "receipt", "stock-count")) { "Operación no disponible." }
        require(payload.length <= 65536) { "Carga demasiado grande." }
        request("/api/mobile/warehouse/$endpoint", json = JSONObject(payload).toString()).toString()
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

    @ReactMethod fun uploadQcPhoto(deviceId: String, commandId: String, uri: String, promise: Promise) = run(promise) {
        require(deviceId.length in 1..100)
        UUID.fromString(commandId)
        val body = JSONObject().put("deviceId", deviceId).put("commandId", commandId).put("base64", Base64.encodeToString(photoBytes(uri), Base64.NO_WRAP))
        request("/api/mobile/qc/photo", json = body.toString()).toString()
    }

    @ReactMethod fun getPreferences(promise: Promise) { promise.resolve(preferences.getString("preview", "{}")) }
    @ReactMethod fun setPreferences(value: String, promise: Promise) {
        try {
            require(value.length <= 100000)
            val parsed = JSONObject(value)
            require(parsed.keys().asSequence().all { it in setOf("theme", "drafts", "warehouse", "recents") })
            check(preferences.edit().putString("preview", parsed.toString()).commit()) { "No se pudo guardar el borrador local." }
            promise.resolve(null)
        } catch (_: Exception) { promise.reject("PREFERENCES", "No se pudo guardar el borrador local.") }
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
