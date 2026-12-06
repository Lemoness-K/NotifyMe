package app.notifyme.client

import android.content.Context
import com.google.android.gms.tasks.Tasks
import com.google.firebase.FirebaseApp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.FirebaseUser
import com.google.firebase.auth.GoogleAuthProvider
import okhttp3.CookieJar
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject
import org.json.JSONTokener
import java.io.IOException
import java.net.URI
import java.util.concurrent.TimeUnit
import java.util.concurrent.CountDownLatch
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicReference

internal class ApiFailure(val status: Int, val payload: JSONObject, val retryAfter: String? = null, val generation: Long? = null,
                          val auth: AuthSnapshot? = null) : IOException() {
    val code: String get() = payload.optString("code", "API_UNAVAILABLE")
}
internal class NativeOperationFailure(val auth: AuthSnapshot) : IOException()

internal class NativeApi(context: Context) {
    private val store = ProtectedState(context)
    private val context = context.applicationContext

    fun auth(): FirebaseAuth? = FirebaseApp.getApps(context).firstOrNull()?.let(FirebaseAuth::getInstance)
    fun authSnapshot(): AuthSnapshot { reconcileProvider(); return lifecycle.snapshot() }
    private fun invalidate(stamp: Long) {
        val current = lifecycle.snapshot()
        if (current.generation == stamp) lifecycle.beginIfCurrent(current.reference)
    }
    private fun observedProvider(uid: String?, initial: Boolean = false) {
        if (!providerKnown.getAndSet(true)) { providerIdentity.set(uid); return }
        val previous = providerIdentity.getAndSet(uid)
        if (previous == uid) return
        val expected = providerExpectation.get()
        if (expected != null && lifecycle.current(expected.generation) && expected.accepts(uid)) return
        // 최초 null 상태에는 아직 검증된 SDK 신원이 없다. 저장 사용자 초기화는 서버 /me가 확인한다.
        if (initial && previous == null) return
        val current = lifecycle.snapshot()
        lifecycle.beginIfCurrent(current.reference)
    }
    private fun reconcileProvider() { observedProvider(auth()?.currentUser?.uid) }
    fun observeProvider(): () -> Unit {
        val firebase = auth() ?: run { providerReady.countDown(); return {} }
        observedProvider(firebase.currentUser?.uid, providerReady.count > 0)
        providerObservers.incrementAndGet()
        val closed = AtomicBoolean(false)
        val observer = FirebaseAuth.AuthStateListener { current ->
            if (closed.get()) return@AuthStateListener
            observedProvider(current.currentUser?.uid, providerReady.count > 0)
            providerReady.countDown()
        }
        firebase.addAuthStateListener(observer)
        return { if (closed.compareAndSet(false, true)) { firebase.removeAuthStateListener(observer); providerObservers.decrementAndGet() } }
    }
    private fun <T> providerMutation(stamp: Long, signingIn: Boolean, send: () -> T): T {
        reconcileProvider()
        requireCurrent(stamp)
        val before = auth()?.currentUser
        val expected = ProviderExpectation(stamp, signingIn)
        val previous = providerExpectation.getAndSet(expected)
        try {
            val result = send()
            val after = auth()?.currentUser
            val matches = if (signingIn) result is FirebaseUser && after === result else after == null || after === before
            if (!matches) {
                invalidate(stamp)
                throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp)
            }
            providerIdentity.set(after?.uid)
            return result
        } catch (failure: Exception) {
            val after = auth()?.currentUser
            if (after !== before && !(after == null && !signingIn)) invalidate(stamp)
            else if (after == null && !signingIn) providerIdentity.set(null)
            throw failure
        }
        finally {
            providerExpectation.compareAndSet(expected, previous)
        }
    }
    private fun <T> stored(read: () -> T): T = try { read() } catch (failure: ApiFailure) { throw failure }
        catch (_: Exception) { throw ApiFailure(503, JSONObject().put("code", "AUTH_STORAGE_BLOCKED")) }
    private fun credentialPresent(stamp: Long, allowPending: Boolean): Boolean {
        reconcileProvider()
        return lifecycle.active(stamp) && lifecycle.captureFor(stamp) {
            val keys = stored { store.logoutKeys() }
            val pending = pendingSignIn.get()?.takeIf { it.generation == stamp }
            (keys.isEmpty() || allowPending && pending != null && keys.all { it in pending.logoutKeys }) &&
                auth()?.currentUser != null && stored { store.read("login").has("cookie") }
        } == true && lifecycle.active(stamp)
    }
    fun hasSession(): Boolean = credentialPresent(lifecycle.capture(), false) && pendingSignIn.get()?.generation != lifecycle.capture()
    fun requireReference(reference: String, active: Boolean = true): AuthSnapshot {
        reconcileProvider()
        val value = lifecycle.snapshot()
        if (value.reference != reference || active && !value.active) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = value.generation, auth = value)
        return value
    }
    data class AuthStatus(val auth: AuthSnapshot, val signedIn: Boolean, val restoreAllowed: Boolean)
    fun authStatus(reference: String? = null): AuthStatus {
        if (!providerReady.await(15, TimeUnit.SECONDS)) throw ApiFailure(503, JSONObject().put("code", "AUTH_PROVIDER_UNAVAILABLE"), auth = lifecycle.snapshot())
        reconcileProvider()
        val before = lifecycle.snapshot()
        if (reference != null) requireReference(reference, false)
        val signedIn = credentialPresent(before.generation, true)
        requireReference(before.reference, false)
        return AuthStatus(before, signedIn, signedIn && pendingSignIn.get()?.generation != before.generation)
    }
    private fun begin(reference: String?): Long {
        reconcileProvider()
        return if (reference == null) lifecycle.begin() else lifecycle.beginIfCurrent(reference)
            ?: throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), auth = lifecycle.snapshot())
    }
    private fun requireCurrent(stamp: Long, active: Boolean = false) {
        if (!lifecycle.current(stamp) || active && !lifecycle.active(stamp)) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp)
    }

    fun clientId(): String = request("GET", "/client-config", authenticated = false).body.getString("googleClientId")

    fun challenge(reference: String? = null, scope: (() -> Boolean) -> Unit = {}): Challenge {
        val stamp = begin(reference)
        val cleanup = clearAt(stamp, scope)
        if (!cleanup.durable) throw ApiFailure(503, JSONObject().put("code", "AUTH_STORAGE_BLOCKED"), generation = stamp, auth = lifecycle.snapshot())
        val logoutKeys = lifecycle.captureFor(stamp) { stored { store.logoutKeys() } }
            ?: throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp)
        requireCurrent(stamp)
        val result = request("POST", "/sessions/challenges", authenticated = false)
        requireCurrent(stamp)
        return Challenge(result.body.getString("nonce"), result.cookie(challengeCookie), stamp, logoutKeys)
    }

    fun signIn(proof: Challenge, googleToken: String, invitation: JSONObject?) = try { synchronized(lock) {
        val firebase = auth() ?: throw IOException("Firebase configuration unavailable")
        try {
            requireCurrent(proof.stamp)
            val credential = GoogleAuthProvider.getCredential(googleToken, null)
            val user = providerMutation(proof.stamp, true) { Tasks.await(firebase.signInWithCredential(credential), 15, TimeUnit.SECONDS).user } ?: throw IOException()
            requireCurrent(proof.stamp)
            val token = Tasks.await(user.getIdToken(true), 15, TimeUnit.SECONDS).token ?: throw IOException()
            requireCurrent(proof.stamp)
            if (firebase.currentUser !== user) { invalidate(proof.stamp); throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = proof.stamp) }
            if (invitation != null) request("POST", "/invitations/accept",
                JSONObject().put("code", invitation.getString("code")), invitation.getString("key"), authenticated = false, authorization = token)
            requireCurrent(proof.stamp)
            val result = request("POST", "/sessions", JSONObject().put("googleToken", googleToken),
                authenticated = false, authorization = token, cookie = "$challengeCookie=${proof.cookie}")
            requireCurrent(proof.stamp)
            if (firebase.currentUser !== user) { invalidate(proof.stamp); throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = proof.stamp) }
            if (!lifecycle.persist(proof.stamp) {
                stored {
                    store.write("login", JSONObject().put("cookie", result.cookie(sessionCookie)))
                    pendingSignIn.set(PendingSignIn(proof.stamp, proof.logoutKeys, false))
                    true
                }
            }) throw ApiFailure(401, JSONObject().put("code", "UNAUTHENTICATED"))
        } catch (failure: Exception) {
            if (lifecycle.current(proof.stamp)) clearAt(proof.stamp)
            throw failure
        }
    } } finally { lifecycle.publishPending() }

    fun issuedSnapshot(stamp: Long): AuthSnapshot = lifecycle.snapshot().also {
        if (it.generation != stamp || !it.active) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp, auth = it)
    }
    fun completeSession(reference: String): AuthSnapshot = try { synchronized(lock) {
        val before = requireReference(reference)
        val pending = pendingSignIn.get()
        if (pending == null) {
            if (!credentialPresent(before.generation, false)) throw ApiFailure(401, JSONObject().put("code", "UNAUTHENTICATED"), generation = before.generation, auth = before)
            return@synchronized before
        }
        if (pending.generation != before.generation || !pending.verified) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = before.generation, auth = before)
        if (!stored { store.completeLogin(pending.logoutKeys) }) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = before.generation, auth = before)
        val completed = lifecycle.publishIfCurrent(reference)
            ?: throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = before.generation, auth = before)
        pendingSignIn.compareAndSet(pending, null)
        completed
    } } finally { lifecycle.publishPending() }

    private fun clearAt(stamp: Long, scope: (() -> Boolean) -> Unit = {}) = lifecycle.cleanup(stamp,
        { lifecycle.captureFor(stamp) { store.markLogout() } == true }, { store.removeCredential("login") },
        { providerMutation(stamp, false) { auth()?.signOut() }; Unit }, { scope { lifecycle.current(stamp) } })

    data class ClearResult(val cleanup: NativeAuthLifecycle.Cleanup, val auth: AuthSnapshot)
    private fun ownedSnapshot(stamp: Long): AuthSnapshot = lifecycle.snapshot().also {
        if (it.generation != stamp) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp)
    }
    fun clearSessionResult(reference: String? = null, scope: (() -> Boolean) -> Unit = {}): ClearResult {
        val stamp = begin(reference)
        val origin = ownedSnapshot(stamp)
        val cleanup = clearAt(stamp, scope)
        val after = lifecycle.snapshot()
        if (after.generation != stamp) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp, auth = origin)
        return ClearResult(cleanup, after)
    }
    fun clearSession(reference: String? = null, scope: (() -> Boolean) -> Unit = {}): NativeAuthLifecycle.Cleanup = clearSessionResult(reference, scope).cleanup
    fun clearSessionAt(stamp: Long, scope: (() -> Boolean) -> Unit): NativeAuthLifecycle.Cleanup = clearAt(stamp, scope)
    fun consume(stamp: Long, monitor: Any, action: () -> Unit): Boolean = lifecycle.consume(stamp, monitor, action)
    fun generation(): Long = lifecycle.capture()
    fun isCurrent(stamp: Long): Boolean = lifecycle.active(stamp)

    data class LogoutResult(val serverConfirmed: Boolean, val localConfirmed: Boolean, val scopeCleared: Boolean, val auth: AuthSnapshot)
    private data class CredentialSnapshot(val bearer: String, val cookie: String)
    fun logout(reference: String? = null, scope: (() -> Boolean) -> Unit): LogoutResult {
        val stamp = begin(reference)
        // 종료 표식을 먼저 기록하되 challenge의 key 캡처와 같은 lock/stamp 경계로 순서를 보장한다.
        val marker = lifecycle.captureFor(stamp) { store.markLogout() } == true
        val snapshot = runCatching {
            val captured = lifecycle.captureFor(stamp) {
                requireCurrent(stamp)
                val cookie = store.read("login").optString("cookie").takeIf(String::isNotEmpty) ?: throw IOException()
                Pair(auth()?.currentUser ?: throw IOException(), cookie)
            } ?: throw IOException()
            val budget = NativeAuthBudget()
            val bearer = providerMutation(stamp, false) { Tasks.await(captured.first.getIdToken(false), budget.remaining(), TimeUnit.MILLISECONDS).token } ?: throw IOException()
            requireCurrent(stamp)
            CredentialSnapshot(bearer, captured.second)
        }.getOrNull()
        val cleanup = lifecycle.cleanup(stamp, { marker }, { store.removeCredential("login") },
            { providerMutation(stamp, false) { auth()?.signOut() }; Unit }, { scope { lifecycle.current(stamp) } })
        val confirmed = snapshot?.let { captured ->
            runCatching {
                request("DELETE", "/sessions/current", authenticated = false, authorization = captured.bearer,
                    cookie = "$sessionCookie=${captured.cookie}")
                true
            }.getOrDefault(false)
        } ?: false
        val current = lifecycle.snapshot()
        if (current.generation != stamp) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp)
        return LogoutResult(confirmed, cleanup.durable, cleanup.scope, current)
    }

    fun userRequest(method: String, path: String, body: JSONObject? = null, key: String? = null, revision: String? = null, generation: Long? = null): Reply {
        check(allows(method, path, fromWeb = false))
        return request(method, path, body, key, revision = revision, expectedGeneration = generation)
    }

    fun webRequest(method: String, path: String, body: JSONObject?, key: String?, revision: String?, timeoutMs: Long = 15_000, reference: String): Reply {
        check(allows(method, path, fromWeb = true))
        val snapshot = requireReference(reference)
        return request(method, path, body, key, revision = revision, timeoutMs = timeoutMs, expectedGeneration = snapshot.generation,
            expectedReference = reference, allowPending = method == "GET" && path == "/me", originAuth = snapshot)
    }

    private fun request(method: String, path: String, body: JSONObject? = null, key: String? = null,
                        authenticated: Boolean = true, authorization: String? = null, cookie: String? = null, revision: String? = null,
                        timeoutMs: Long = 15_000, expectedGeneration: Long? = null, expectedReference: String? = null, allowPending: Boolean = false,
                        originAuth: AuthSnapshot? = null): Reply {
        val origin = originAuth ?: lifecycle.snapshot()
        try {
            return requestAt(origin, method, path, body, key, authenticated, authorization, cookie, revision, timeoutMs, expectedGeneration, expectedReference, allowPending)
        } catch (failure: ApiFailure) {
            throw ApiFailure(failure.status, failure.payload, failure.retryAfter, failure.generation ?: origin.generation, origin)
        } catch (_: Exception) { throw NativeOperationFailure(origin) }
    }
    private fun requestAt(originAuth: AuthSnapshot, method: String, path: String, body: JSONObject?, key: String?, authenticated: Boolean,
                          authorization: String?, cookie: String?, revision: String?, timeoutMs: Long, expectedGeneration: Long?,
                          expectedReference: String?, allowPending: Boolean): Reply {
        val stamp = originAuth.generation
        if (expectedReference != null) requireReference(expectedReference)
        if (expectedGeneration != null && stamp != expectedGeneration) throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = expectedGeneration)
        val budget = NativeAuthBudget(timeoutMs = timeoutMs.coerceIn(1, 15_000))
        val origin = BuildConfig.NOTIFY_API_ORIGIN
        val target = URI(origin + "/api/v1" + path)
        if (origin.isEmpty() || target.scheme != "https" || target.host == null || target.fragment != null) throw IOException()
        val request = Request.Builder().url(target.toASCIIString()).header("Accept", "application/json").header("Origin", origin)
        if (authenticated) {
            requireCurrent(stamp, active = true)
            if (!credentialPresent(stamp, allowPending)) throw ApiFailure(401, JSONObject().put("code", "UNAUTHENTICATED"), generation = stamp)
            val session = stored { store.read("login").optString("cookie") }
            val user = auth()?.currentUser ?: throw ApiFailure(401, JSONObject().put("code", "UNAUTHENTICATED"), generation = stamp)
            val token = Tasks.await(user.getIdToken(false), budget.remaining(), TimeUnit.MILLISECONDS).token
            requireCurrent(stamp, active = true)
            if (auth()?.currentUser !== user) { invalidate(stamp); throw ApiFailure(409, JSONObject().put("code", "AUTH_ATTEMPT_ENDED"), generation = stamp) }
            if (session.isEmpty() || token == null) throw ApiFailure(401, JSONObject().put("code", "UNAUTHENTICATED"), generation = stamp)
            request.header("Cookie", "$sessionCookie=$session").header("Authorization", "Bearer $token")
        }
        authorization?.let { request.header("Authorization", "Bearer $it") }
        cookie?.let { request.header("Cookie", it) }
        key?.let { request.header("Idempotency-Key", it) }
        revision?.let { request.header("If-Match", it) }
        val requestBody = body?.toString()?.toRequestBody("application/json".toMediaType()) ?:
            if (method in listOf("POST", "PUT", "PATCH")) ByteArray(0).toRequestBody() else null
        if (authenticated) requireCurrent(stamp, active = true)
        val call = https.newCall(request.method(method, requestBody).build())
        call.timeout().timeout(budget.remaining(), TimeUnit.MILLISECONDS)
        return call.execute().use { response ->
            val raw = response.body?.charStream()?.use { reader ->
                val content = StringBuilder()
                val chunk = CharArray(4096)
                var count = reader.read(chunk)
                while (count != -1) {
                    if (content.length + count > 4_000_000) throw IOException()
                    content.append(chunk, 0, count)
                    count = reader.read(chunk)
                }
                content.toString()
            }.orEmpty()
            val payload = decode(raw)
            budget.remaining()
            if (authenticated) requireCurrent(stamp, active = true)
            if (expectedReference != null) requireReference(expectedReference)
            if (!response.isSuccessful) throw ApiFailure(response.code, payload as? JSONObject ?: JSONObject(), response.header("Retry-After"), stamp)
            if (allowPending) pendingSignIn.updateAndGet { if (it?.generation == stamp) it.copy(verified = true) else it }
            Reply(response.code, payload, response.headers.values("Set-Cookie"), stamp, originAuth)
        }
    }

    data class Challenge(val nonce: String, val cookie: String, val stamp: Long, val logoutKeys: Set<String>)
    data class Reply(val status: Int, val payload: Any, private val cookies: List<String>, val generation: Long, val auth: AuthSnapshot) {
        val body: JSONObject get() = payload as JSONObject
        fun cookie(name: String): String = cookies.asSequence().map { it.substringBefore(';') }
            .firstOrNull { it.startsWith("$name=") }?.substringAfter('=')?.takeIf { tokenPattern.matches(it) } ?: throw IOException()
    }

    companion object {
        private const val challengeCookie = "__Host-notify-login"
        private const val sessionCookie = "__Host-notify-session"
        private val lifecycle = NativeAuthLifecycle.process
        private data class PendingSignIn(val generation: Long, val logoutKeys: Set<String>, val verified: Boolean)
        private val pendingSignIn = AtomicReference<PendingSignIn?>()
        private class ProviderExpectation(val generation: Long, val signingIn: Boolean) {
            private val first = AtomicReference<String?>()
            fun accepts(uid: String?): Boolean {
                if (!signingIn) return uid == null
                if (uid == null) return false
                val previous = first.get()
                return previous == uid || previous == null && first.compareAndSet(null, uid)
            }
        }
        private val providerExpectation = AtomicReference<ProviderExpectation?>()
        private val providerIdentity = AtomicReference<String?>()
        private val providerObservers = AtomicInteger(0)
        private val providerKnown = AtomicBoolean(false)
        private val providerReady = CountDownLatch(1)
        private val lock = lifecycle.mutationLock
        private val tokenPattern = Regex("[A-Za-z0-9_-]{43}")
        // Capacitor configures a process-wide CookieHandler backed by WebView. This client never uses it.
        private val https = OkHttpClient.Builder().cookieJar(CookieJar.NO_COOKIES).followRedirects(false)
            .followSslRedirects(false).retryOnConnectionFailure(false).callTimeout(15, TimeUnit.SECONDS).build()
        private const val id = "[A-Za-z0-9_-]{1,128}"
        private val webRoutes = listOf(
            setOf("GET") to Regex("/me|/settings/catalog"),
            setOf("PATCH", "GET") to Regex("/me/settings|/households/$id/settings"),
            setOf("POST") to Regex("/invitations/accept"),
            setOf("GET", "POST") to Regex("/households/$id/invitations|/households/$id/reminders"),
            setOf("DELETE") to Regex("/households/$id/invitations/$id|/sessions/current"),
            setOf("GET", "PATCH", "DELETE") to Regex("/households/$id/reminders/$id|/households/$id/members/$id"),
            setOf("GET") to Regex("/households/$id/(members|history)|/households/$id/reminders/$id/occurrences"),
            setOf("POST") to Regex("/households/$id/reminders/$id/lifecycle|/households/$id/occurrences/$id/actions"),
            setOf("PUT") to Regex("/installations|/households/$id/installations/$id/location-exclusions/$id"),
            setOf("GET") to Regex("/households/$id/installations/$id/(sync|location-exclusions)"),
            setOf("POST") to Regex("/households/$id/installations/$id/events"),
        )

        fun allows(method: String, path: String, fromWeb: Boolean): Boolean {
            if (path.length > 2_048 || path.contains('#')) return false
            val route = path.substringBefore('?')
            // Cookie/session termination uses endSession with a captured native generation and credential snapshot.
            if (fromWeb && route == "/sessions/current") return false
            if (fromWeb && (route == "/installations" || route.endsWith("/events") || route.endsWith("/sync"))) return false
            return webRoutes.any { (verbs, pattern) -> method in verbs && pattern.matches(route) }
        }

        fun decode(raw: String): Any = if (raw.isBlank()) JSONObject() else JSONTokener(raw).nextValue()
    }
}
