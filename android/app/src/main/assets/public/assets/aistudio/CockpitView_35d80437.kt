package com.ishmin.cockpit

import android.annotation.SuppressLint
import android.content.Context
import android.graphics.Color
import android.util.AttributeSet
import android.webkit.WebView
import android.webkit.WebViewClient
import org.json.JSONObject

/**
 * Shows an Ishmin cockpit template and lets the vehicle side drive it.
 *
 * Copy the "webview" folder from the zip to: app/src/main/assets/cockpit/
 *
 * Usage:
 *   val cockpit = CockpitView(context)
 *   cockpit.load(CockpitView.Template.LIME_PULSE)
 *   cockpit.update(mapOf("gear" to "D", "speed" to 48, "battery" to 70))
 */
class CockpitView @JvmOverloads constructor(
    context: Context, attrs: AttributeSet? = null
) : WebView(context, attrs) {

    enum class Template(val id: String, val file: String) {
        LIME_PULSE("Main", "1-lime-pulse.html"),
        HORIZON("Horizon", "2-horizon.html"),
        GLASS("Glass", "3-glass.html"),
        SPRINT("Sprint", "4-sprint.html"),
        RANGOLI("Rangoli", "5-rangoli.html"),
    }

    private var ready = false
    private val pending = JSONObject()
    private var pendingTemplate: Template? = null

    init {
        @SuppressLint("SetJavaScriptEnabled")
        settings.javaScriptEnabled = true
        settings.allowFileAccess = true          // assets only; no network needed
        setBackgroundColor(Color.BLACK)
        isFocusable = false                      // non-touch display
        webViewClient = object : WebViewClient() {
            override fun onPageFinished(view: WebView?, url: String?) {
                ready = true
                pendingTemplate?.let { switchTo(it); pendingTemplate = null }
                if (pending.length() > 0) {
                    push(pending)
                    pending.keys().asSequence().toList().forEach { pending.remove(it) }
                }
            }
        }
    }

    /** Load one template on its own. */
    fun load(template: Template) {
        ready = false
        loadUrl("file:///android_asset/cockpit/${template.file}")
    }

    /** Load all five in one page, so the driver can switch theme instantly with [switchTo]. */
    fun loadAll(start: Template = Template.LIME_PULSE) {
        ready = false
        loadUrl("file:///android_asset/cockpit/cockpit-all.html")
        pendingTemplate = start
    }


    /** Only for loadAll(): change template without reloading. Current vehicle data is kept. */
    fun switchTo(template: Template) {
        evaluateJavascript("Cockpit.setTemplate('${template.id}')", null)
    }

    /**
     * Send any changed values. Keys:
     * dark (Boolean), console ("Battery"|"Energy"|"Media"), gear ("P"|"N"|"D"|"R"),
     * speed (0-120), battery (0-100), belt (Boolean),
     * indicator ("Off"|"Left"|"Right"|"Hazard"), highBeam (Boolean), bulbCheck (Boolean)
     */
    fun update(values: Map<String, Any>) {
        val json = JSONObject(values)
        if (!ready) {
            values.forEach { (k, v) -> pending.put(k, v) }
            return
        }
        push(json)
    }

    private fun push(json: JSONObject) {
        // JSON is passed as a string so quotes are always safe
        evaluateJavascript("Cockpit.set(${JSONObject.quote(json.toString())})", null)
    }
}
