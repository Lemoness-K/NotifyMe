package app.notifyme.client

import java.io.IOException
import java.util.concurrent.ConcurrentLinkedQueue
import java.util.concurrent.CopyOnWriteArrayList
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

// active는 이 프로세스의 차단 해제 상태다. Firebase 사용자나 지속 cookie의 유효성을 뜻하지 않는다.
internal data class AuthSnapshot(val epoch: String, val generation: Long, val revision: Long, val active: Boolean) {
    val reference: String get() = "$epoch:$revision"
}

internal class NativeAuthLifecycle {
    val mutationLock = Any()
    private val epoch = java.util.UUID.randomUUID().toString()
    private data class State(val generation: Long, val blocked: Boolean, val revision: Long)
    private val state = AtomicReference(State(0, false, 0))
    private fun State.snapshot() = AuthSnapshot(epoch, generation, revision, !blocked)
    fun snapshot(): AuthSnapshot = state.get().snapshot()
    fun publishIfCurrent(reference: String): AuthSnapshot? {
        while (true) {
            val previous = state.get()
            if (previous.blocked || previous.snapshot().reference != reference) return null
            val next = previous.copy(revision = previous.revision + 1)
            if (state.compareAndSet(previous, next)) { publish(next); return next.snapshot() }
        }
    }
    private class Observation(val callback: (AuthSnapshot) -> Unit) {
        val closed = AtomicBoolean(false)
        private val seen = AtomicLong(-1)
        fun deliver(value: AuthSnapshot) {
            if (closed.get()) return
            while (true) {
                val previous = seen.get()
                if (value.revision <= previous) return
                if (seen.compareAndSet(previous, value.revision)) break
            }
            if (!closed.get()) try { callback(value) }
            catch (_: Exception) { System.err.println("Notify Me auth observer delivery failed") }
        }
    }
    private val observers = CopyOnWriteArrayList<Observation>()
    private val pending = ConcurrentLinkedQueue<AuthSnapshot>()
    private fun publish(value: State) { pending.add(value.snapshot()); publishPending() }
    // 외부 코드가 mutationLock을 잡은 채 재진입했다면, 그 코드도 잠금 해제 후 이 경계를 호출한다.
    // 콜백은 인증 잠금을 보유한 스레드에서 호출하지 않는다. IPC 소비자는 revision으로 지연 이벤트도 거른다.
    fun publishPending() {
        if (Thread.holdsLock(mutationLock)) return
        while (true) {
            val next = pending.poll() ?: return
            observers.forEach { it.deliver(next) }
        }
    }
    fun observe(listener: (AuthSnapshot) -> Unit): () -> Unit {
        val observation = Observation(listener)
        observers.add(observation)
        pending.add(snapshot())
        publishPending()
        return { observation.closed.set(true); observers.remove(observation) }
    }
    fun begin(): Long = advance(null)!!
    fun beginIfCurrent(reference: String): Long? = advance(reference)
    private fun advance(reference: String?): Long? {
        while (true) {
            val previous = state.get()
            if (reference != null && previous.snapshot().reference != reference) return null
            val next = State(previous.generation + 1, true, previous.revision + 1)
            if (state.compareAndSet(previous, next)) { publish(next); return next.generation }
        }
    }
    fun capture(): Long = state.get().generation
    fun current(stamp: Long): Boolean = state.get().generation == stamp
    fun <T> captureFor(stamp: Long, read: () -> T): T? = try {
        synchronized(mutationLock) {
            if (!current(stamp)) return@synchronized null
            val value = read()
            if (current(stamp)) value else null
        }
    } finally { publishPending() }
    fun active(stamp: Long = capture()): Boolean = state.get().let { it.generation == stamp && !it.blocked }
    fun consume(stamp: Long, monitor: Any, action: () -> Unit): Boolean = synchronized(monitor) {
        if (!active(stamp)) return@synchronized false
        action()
        true
    }
    fun persist(stamp: Long, write: () -> Boolean): Boolean = try {
        synchronized(mutationLock) {
            if (!current(stamp)) return@synchronized false
            if (!write()) return@synchronized false
            val previous = state.get()
            if (previous.generation != stamp) return@synchronized false
            if (!previous.blocked) return@synchronized true
            val next = State(stamp, false, previous.revision + 1)
            state.compareAndSet(previous, next).also { if (it) publish(next) }
        }
    } finally { publishPending() }
    fun cleanup(stamp: Long, marker: () -> Boolean, cookie: () -> Boolean,
                provider: () -> Unit, scope: () -> Unit): Cleanup {
      try {
        while (true) {
            val previous = state.get()
            if (previous.generation != stamp) return Cleanup(false, false, false, false)
            if (previous.blocked) break
            val next = State(stamp, true, previous.revision + 1)
            if (state.compareAndSet(previous, next)) { publish(next); break }
        }
        fun attempt(action: () -> Boolean): Boolean = try { action() } catch (_: Exception) { false }
        val marked = attempt(marker)
        val credentials = synchronized(mutationLock) {
            if (!current(stamp)) return@synchronized Pair(false, false)
            val removed = attempt(cookie)
            val signedOut = if (current(stamp)) attempt { provider(); true } else false
            Pair(removed, signedOut)
        }
        // Scope code takes the scheduler monitor and rechecks its supplied generation guard there.
        // Never hold the credential lock while waiting for that monitor.
        val clearedScope = if (current(stamp)) attempt { scope(); true } else false
        return Cleanup(marked, credentials.first, credentials.second, clearedScope)
      } finally { publishPending() }
    }
    data class Cleanup(val marker: Boolean, val cookie: Boolean, val provider: Boolean, val scope: Boolean) {
        val durable: Boolean get() = marker || cookie
    }
    companion object { val process = NativeAuthLifecycle() }
}

internal class NativeAuthBudget(private val clock: () -> Long = { System.nanoTime() / 1_000_000 }, timeoutMs: Long = 15_000) {
    private val deadline = clock() + timeoutMs
    fun remaining(): Long = (deadline - clock()).also { if (it <= 0) throw IOException("Authentication deadline exceeded") }
}
