package com.sdigitalcore.mobilev2

import android.os.Bundle
import android.view.View
import androidx.core.view.ViewCompat
import androidx.core.view.WindowInsetsCompat
import com.journeyapps.barcodescanner.CaptureActivity
import com.journeyapps.barcodescanner.DecoratedBarcodeView

/** A bundled portrait scanner: no cloud service, account or model download is needed. */
class CoreScanActivity : CaptureActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        // CaptureActivity initializes settings from the Intent in super.onCreate().
        // Configure afterwards, before onResume opens the camera, or they get replaced.
        val scanner = findViewById<DecoratedBarcodeView>(com.google.zxing.client.android.R.id.zxing_barcode_scanner)
        val settings = scanner.cameraSettings
        settings.setAutoFocusEnabled(true)
        settings.setContinuousFocusEnabled(true)
        settings.setMeteringEnabled(true)
        // ZXing checks supported focus modes and falls back to AUTO when necessary.
        scanner.cameraSettings = settings
        // Android 16 enforces edge-to-edge. Keep the scanner hint clear of system bars.
        val content = findViewById<View>(android.R.id.content)
        ViewCompat.setOnApplyWindowInsetsListener(content) { view, windowInsets ->
            val bars = windowInsets.getInsets(WindowInsetsCompat.Type.systemBars())
            view.setPadding(bars.left, bars.top, bars.right, bars.bottom)
            windowInsets
        }
        ViewCompat.requestApplyInsets(content)
    }
}
