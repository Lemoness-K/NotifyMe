package app.notifyme.client

import android.Manifest
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.Settings
import androidx.core.app.ActivityCompat
import androidx.credentials.CredentialManager
import androidx.credentials.GetCredentialRequest
import androidx.webkit.WebViewFeature
import app.notifyme.schedule.ScheduleEntry
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.android.libraries.identity.googleid.GetGoogleIdOption
import com.google.android.libraries.identity.googleid.GoogleIdTokenCredential
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.concurrent.atomic.AtomicReference
import org.json.JSONObject

@CapacitorPlugin(name = "NotifyDevice")
class NotifyDevicePlugin : Plugin() {
    private val jobs = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private val schedule get() = DeviceSchedule.get(context)
    private var signingIn = false
    private val pendingReminder = AtomicReference<String?>()
    private var stopAuth: (() -> Unit)? = null
    private var stopProvider: (() -> Unit)? = null

    override fun load() {
        stopAuth = NativeAuthLifecycle.process.observe { snapshot ->
            activity.runOnUiThread { notifyListeners("authChanged", JSObject().put("auth", authPayload(snapshot))) }
        }
        stopProvider = NativeApi(context).observeProvider()
    }

    private fun authPayload(auth: AuthSnapshot) = JSObject().apply {
        put("epoch", auth.epoch); put("generation", auth.generation.toString()); put("revision", auth.revision.toString()); put("active", auth.active)
    }
    private fun readAuth(value: JSONObject?): AuthSnapshot? = value?.let {
        val epoch = it.getString("epoch")
        require(epoch.matches(Regex("[A-Za-z0-9-]{1,128}")))
        AuthSnapshot(epoch, it.getString("generation").toLong(), it.getString("revision").toLong(), it.getBoolean("active"))
    }
    private fun authResult(auth: AuthSnapshot, signedIn: Boolean, restoreAllowed: Boolean = signedIn) = JSObject().apply {
        put("auth", authPayload(auth)); put("authRef", auth.reference); put("generation", auth.generation.toString())
        put("signedIn", signedIn); put("restoreAllowed", restoreAllowed)
    }

    override fun shouldOverrideLoad(url: Uri): Boolean? {
        if (local(url)) return null
        if (url.scheme == "https" && url.host != null) {
            runCatching { activity.startActivity(Intent(Intent.ACTION_VIEW, url).addCategory(Intent.CATEGORY_BROWSABLE)) }
        }
        return true
    }

    private fun local(url: Uri): Boolean = url.scheme == "https" && url.encodedAuthority == "localhost"

    private fun safely(call: PluginCall, fence: Boolean = false, action: suspend () -> JSObject?) {
        activity.runOnUiThread {
            val source = bridge.webView.url
            if (!WebViewFeature.isFeatureSupported(WebViewFeature.WEB_MESSAGE_LISTENER) || source == null || !local(Uri.parse(source))) {
                call.reject("Bridge origin denied", "ORIGIN_DENIED")
                return@runOnUiThread
            }
            jobs.launch {
                val suppliedOrigin = runCatching { readAuth(call.getObject("auth")) }.getOrNull()
                val origin = suppliedOrigin ?: NativeAuthLifecycle.process.snapshot()
                fun reject(code: String, status: Int?, body: JSONObject?, auth: AuthSnapshot, retryAfter: String? = null) {
                    val data = JSObject().apply {
                        status?.let { put("status", it) }; body?.let { put("body", it) }
                        put("auth", authPayload(auth)); put("authRef", auth.reference); put("generation", auth.generation.toString())
                        put("retryAfter", retryAfter)
                    }
                    call.reject("Request failed", code, data)
                }
                try {
                    val payload = action()
                    activity.runOnUiThread {
                        if (fence && payload != null && payload.optString("authRef") != NativeAuthLifecycle.process.snapshot().reference) {
                            val captured = runCatching { readAuth(payload.optJSONObject("auth")) }.getOrNull() ?: origin
                            reject("AUTH_ATTEMPT_ENDED", 409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), captured)
                        } else if (payload == null) call.resolve() else call.resolve(payload)
                    }
                } catch (failure: ApiFailure) {
                    reject(failure.code, failure.status, failure.payload, if (suppliedOrigin != null) origin else failure.auth ?: origin, failure.retryAfter)
                } catch (failure: NativeOperationFailure) {
                    reject("DEVICE_UNAVAILABLE", 503, JSONObject().put("code", "DEVICE_UNAVAILABLE"), failure.auth)
                } catch (_: Exception) {
                    reject("DEVICE_UNAVAILABLE", 503, JSONObject().put("code", "DEVICE_UNAVAILABLE"), origin)
                }
            }
        }
    }

    @PluginMethod
    fun authSnapshot(call: PluginCall) = safely(call, true) {
        val snapshot = NativeApi(context).authSnapshot()
        JSObject().put("auth", authPayload(snapshot)).put("authRef", snapshot.reference)
    }

    @PluginMethod
    fun status(call: PluginCall) = safely(call, true) {
        try {
            val snapshot = schedule.api.authStatus(call.getString("authRef"))
            JSObject(schedule.identity().toString()).apply {
                val metadata = authResult(snapshot.auth, snapshot.signedIn, snapshot.restoreAllowed)
                metadata.keys().forEach { key -> put(key, metadata.get(key)) }
            }
        } catch (failure: ApiFailure) { throw failure }
        catch (_: Exception) { throw ApiFailure(503, org.json.JSONObject().put("code", "AUTH_STORAGE_BLOCKED")) }
    }

    @PluginMethod
    fun request(call: PluginCall) = safely(call, true) {
        val method = requireNotNull(call.getString("method"))
        val path = requireNotNull(call.getString("path"))
        val body = call.getObject("body")
        val key = call.getString("key")
        val revision = call.getString("revision")
        require(path.length <= 2_048 && (key == null || key.matches(Regex("[A-Za-z0-9._-]{1,128}"))))
        require(revision == null || revision.matches(Regex("[0-9]{1,10}|\"[0-9]{1,10}\"")))
        require(method != "GET" || body == null)
        val installation = path.substringBefore('?').split('/').let { segments ->
            if (segments.getOrNull(3) == "installations" && segments.getOrNull(5) == "location-exclusions") segments[4] else null
        }
        if (installation != null) require(installation == schedule.identity().getString("installationId"))
        val timeout = (call.getInt("timeoutMs") ?: 15_000).toLong().coerceIn(1, 15_000)
        val response = NativeApi(context).webRequest(method, path, body, key, revision, timeout, requireNotNull(call.getString("authRef")))
        JSObject().apply { put("status", response.status); put("body", response.payload)
            put("auth", authPayload(response.auth)); put("authRef", response.auth.reference); put("generation", response.generation.toString()) }
    }

    @PluginMethod
    fun signIn(call: PluginCall) = safely(call, true) {
        withContext(Dispatchers.Main) {
            check(!signingIn)
            signingIn = true
        }
        try {
            val api = schedule.api
            check(api.auth() != null)
            val clientId = api.clientId()
            val challenge = api.challenge(requireNotNull(call.getString("authRef"))) { schedule.clearAuthScope(it) }
            val receivedAt = android.os.SystemClock.elapsedRealtime()
            val proof = withContext(Dispatchers.Main) {
                val option = GetGoogleIdOption.Builder().setServerClientId(clientId)
                    .setFilterByAuthorizedAccounts(false).setNonce(challenge.nonce).build()
                val request = GetCredentialRequest.Builder().addCredentialOption(option).build()
                val credential = CredentialManager.create(activity).getCredential(activity, request).credential
                check(credential.type == GoogleIdTokenCredential.TYPE_GOOGLE_ID_TOKEN_CREDENTIAL)
                GoogleIdTokenCredential.createFrom(credential.data).idToken
            }
            delay((1_030 - (android.os.SystemClock.elapsedRealtime() - receivedAt)).coerceAtLeast(0))
            val invitation = call.getObject("invitation")
            if (invitation != null) {
                require(invitation.getString("code")?.matches(Regex("[A-Za-z0-9_-]{32}")) == true)
                require(invitation.getString("key")?.matches(Regex("[A-Za-z0-9._-]{1,128}")) == true)
            }
            api.signIn(challenge, proof, invitation)
            authResult(api.issuedSnapshot(challenge.stamp), true, false)
        } finally {
            withContext(Dispatchers.Main) { signingIn = false }
        }
    }

    @PluginMethod
    fun clearSession(call: PluginCall) = safely(call, true) {
        val result = NativeApi(context).clearSessionResult(requireNotNull(call.getString("authRef"))) { schedule.clearAuthScope(it) }
        if (!result.cleanup.durable) throw ApiFailure(503, JSONObject().put("code", "AUTH_STORAGE_BLOCKED"), auth = result.auth)
        authResult(result.auth, false)
    }

    @PluginMethod
    fun completeSession(call: PluginCall) = safely(call, true) {
        authResult(NativeApi(context).completeSession(requireNotNull(call.getString("authRef"))), true)
    }

    @PluginMethod
    fun endSession(call: PluginCall) = safely(call, true) {
        val result = NativeApi(context).logout(requireNotNull(call.getString("authRef"))) { schedule.clearAuthScope(it) }
        authResult(result.auth, false).apply {
            put("serverConfirmed", result.serverConfirmed)
            put("localConfirmed", result.localConfirmed)
            put("scopeCleared", result.scopeCleared)
        }
    }

    @PluginMethod
    fun takeReminder(call: PluginCall) = safely(call) {
        JSObject().apply { pendingReminder.getAndSet(null)?.let { put("reminderId", it) } }
    }

    override fun handleOnNewIntent(intent: Intent) {
        val uri = intent.data ?: return
        if (uri.scheme != "notify-detail" || uri.encodedAuthority != "local" || uri.pathSegments.size != 1) return
        val reminder = uri.lastPathSegment?.takeIf { it.matches(Regex("[A-Za-z0-9_-]{1,128}")) } ?: return
        pendingReminder.set(reminder)
        notifyListeners("reminderOpened", JSObject())
    }

    @PluginMethod
    fun bind(call: PluginCall) = safely(call, true) {
        val reference = requireNotNull(call.getString("authRef"))
        val before = schedule.api.requireReference(reference)
        applyScope(before)
        ScheduleWork.periodic(context)
        schedule.recover(ScheduleEntry.FOREGROUND)
        val status = schedule.api.authStatus(reference)
        JSObject(schedule.identity().toString()).apply {
            put("auth", authPayload(status.auth)); put("authRef", status.auth.reference); put("generation", status.auth.generation.toString())
            put("signedIn", status.signedIn); put("restoreAllowed", status.restoreAllowed)
        }
    }

    private fun applyScope(expected: AuthSnapshot) {
        val response = schedule.api.userRequest("GET", "/me", generation = expected.generation)
        if (!schedule.scope(response)) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = response.generation)
    }

    @PluginMethod
    fun locale(call: PluginCall) = safely(call) {
        call.getString("locale")?.takeIf { it == "ko" || it == "en" }?.let(schedule::locale)
        null
    }

    @PluginMethod
    fun openSettings(call: PluginCall) = safely(call) {
        withContext(Dispatchers.Main) {
            val packageUri = Uri.parse("package:${context.packageName}")
            val appDetails = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, packageUri)
            when (call.getString("kind")) {
                "notification" -> if (Build.VERSION.SDK_INT >= 33 && !schedule.os.status().getBoolean("notifications") &&
                    !context.getSharedPreferences("notify-ui", 0).getBoolean("notificationAsked", false)) {
                    context.getSharedPreferences("notify-ui", 0).edit().putBoolean("notificationAsked", true).apply()
                    ActivityCompat.requestPermissions(activity, arrayOf(Manifest.permission.POST_NOTIFICATIONS), 801)
                } else if (Build.VERSION.SDK_INT >= 26) activity.startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                    .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName)) else activity.startActivity(appDetails)
                "timeChannel", "locationChannel" -> if (Build.VERSION.SDK_INT >= 26) {
                    val channel = if (call.getString("kind") == "timeChannel") DeviceNotifications.timeChannel else DeviceNotifications.locationChannel
                    activity.startActivity(Intent(Settings.ACTION_CHANNEL_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, context.packageName).putExtra(Settings.EXTRA_CHANNEL_ID, channel))
                } else activity.startActivity(appDetails)
                "exact" -> if (Build.VERSION.SDK_INT >= 31) activity.startActivity(Intent(Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM, packageUri))
                "location" -> if (ActivityCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED &&
                    !context.getSharedPreferences("notify-ui", 0).getBoolean("locationAsked", false)) {
                    context.getSharedPreferences("notify-ui", 0).edit().putBoolean("locationAsked", true).apply()
                    ActivityCompat.requestPermissions(activity, arrayOf(Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION), 802)
                } else activity.startActivity(appDetails)
                else -> error("Unsupported setting")
            }
        }
        null
    }

    override fun handleOnResume() {
        schedule.beginForeground()
        ScheduleWork.enqueue(context, "foreground")
        notifyListeners("capabilitiesChanged", JSObject())
    }

    override fun handleOnDestroy() { stopProvider?.invoke(); stopAuth?.invoke(); jobs.cancel() }
}
