package app.notifyme.client

import org.junit.Assert.*
import org.junit.Test

class NativeAuthLifecycleTest {
    @Test fun validatedPublicationAdvancesRevisionWithoutChangingCredentialIdentity() {
        val lifecycle = NativeAuthLifecycle()
        val login = lifecycle.begin()
        assertTrue(lifecycle.persist(login) { true })
        val previous = lifecycle.snapshot()
        val seen = mutableListOf<AuthSnapshot>()
        lifecycle.observe { seen += it }
        val published = lifecycle.publishIfCurrent(previous.reference)!!
        assertEquals(previous.epoch, published.epoch)
        assertEquals(previous.generation, published.generation)
        assertEquals(previous.revision + 1, published.revision)
        assertTrue(published.active)
        assertEquals(listOf(previous, published), seen)
        assertEquals(published, lifecycle.snapshot())
    }
    @Test fun anOldPublicationReferenceCannotPublishTheSameCompletionTwice() {
        val lifecycle = NativeAuthLifecycle()
        assertTrue(lifecycle.persist(lifecycle.begin()) { true })
        val reference = lifecycle.snapshot().reference
        val published = lifecycle.publishIfCurrent(reference)!!
        assertNull(lifecycle.publishIfCurrent(reference))
        assertEquals(published, lifecycle.snapshot())
    }
    @Test fun blockedOrReplacedIdentityCannotPublishAValidatedCompletion() {
        val lifecycle = NativeAuthLifecycle()
        lifecycle.begin()
        assertNull(lifecycle.publishIfCurrent(lifecycle.snapshot().reference))
        assertTrue(lifecycle.persist(lifecycle.capture()) { true })
        val old = lifecycle.snapshot()
        lifecycle.begin()
        assertNull(lifecycle.publishIfCurrent(old.reference))
        assertNull(lifecycle.publishIfCurrent("other:${lifecycle.snapshot().revision}"))
        assertFalse(lifecycle.active())
    }
    @Test fun snapshotSeparatesProcessIdentityFromGenerationAndPublicationRevision() {
        val lifecycle = NativeAuthLifecycle()
        val initial = lifecycle.snapshot()
        assertTrue(initial.epoch.isNotEmpty())
        assertNotEquals(initial.epoch, NativeAuthLifecycle().snapshot().epoch)
        val login = lifecycle.begin()
        val preparing = lifecycle.snapshot()
        assertEquals(initial.epoch, preparing.epoch)
        assertEquals(login, preparing.generation)
        assertEquals(initial.revision + 1, preparing.revision)
        assertFalse(preparing.active)
        assertTrue(lifecycle.persist(login) { true })
        val active = lifecycle.snapshot()
        assertEquals(login, active.generation)
        assertEquals(preparing.revision + 1, active.revision)
        assertTrue(active.active)
        assertEquals("${active.epoch}:${active.revision}", active.reference)
        lifecycle.cleanup(login, { true }, { true }, {}, {})
        val ended = lifecycle.snapshot()
        assertEquals(login, ended.generation)
        assertEquals(active.revision + 1, ended.revision)
        assertFalse(ended.active)
    }
    @Test fun capturedReferenceCannotStartCleanupAfterANewerLogin() {
        val lifecycle = NativeAuthLifecycle()
        val old = lifecycle.snapshot().reference
        val login = lifecycle.begin()
        assertTrue(lifecycle.persist(login) { true })
        assertNull(lifecycle.beginIfCurrent(old))
        assertTrue(lifecycle.active(login))
        assertNull(lifecycle.beginIfCurrent("other-process:${lifecycle.snapshot().revision}"))
        assertTrue(lifecycle.active(login))
        val current = lifecycle.snapshot()
        assertEquals(login + 1, lifecycle.beginIfCurrent(current.reference))
        assertFalse(lifecycle.active())
    }
    @Test fun referenceAlsoRejectsAnEarlierPublicationWithinTheSameGeneration() {
        val lifecycle = NativeAuthLifecycle()
        val login = lifecycle.begin()
        val preparing = lifecycle.snapshot()
        assertTrue(lifecycle.persist(login) { true })
        assertNull(lifecycle.beginIfCurrent(preparing.reference))
        assertTrue(lifecycle.active(login))
    }
    @Test fun observationIncludesInitialStateChangesAndCanBeRemoved() {
        val lifecycle = NativeAuthLifecycle()
        val seen = mutableListOf<AuthSnapshot>()
        val remove = lifecycle.observe { seen += it }
        assertEquals(listOf(lifecycle.snapshot()), seen)
        val login = lifecycle.begin()
        assertTrue(lifecycle.persist(login) { true })
        lifecycle.cleanup(login, { true }, { true }, {}, {})
        assertEquals(listOf(0L, 1L, 2L, 3L), seen.map { it.revision })
        assertEquals(listOf(true, false, true, false), seen.map { it.active })
        remove()
        lifecycle.begin()
        assertEquals(4, seen.size)
    }
    @Test fun duplicateStateDoesNotInvalidateAnOtherwiseCurrentReference() {
        val lifecycle = NativeAuthLifecycle()
        val login = lifecycle.begin()
        val blocked = lifecycle.snapshot()
        lifecycle.cleanup(login, { true }, { true }, {}, {})
        assertEquals(blocked, lifecycle.snapshot())
        assertTrue(lifecycle.persist(login) { true })
        val active = lifecycle.snapshot()
        assertTrue(lifecycle.persist(login) { true })
        assertEquals(active, lifecycle.snapshot())
    }
    @Test fun observerFailureCannotStopOtherObserversOrCredentialStateTransitions() {
        val lifecycle = NativeAuthLifecycle()
        lifecycle.observe { throw IllegalStateException("synthetic observer") }
        val seen = mutableListOf<AuthSnapshot>()
        lifecycle.observe { seen += it }
        val login = lifecycle.begin()
        assertTrue(lifecycle.persist(login) { true })
        assertTrue(lifecycle.active(login))
        assertEquals(listOf(0L, 1L, 2L), seen.map { it.revision })
    }
    @Test fun reentrantStateChangesAreDeliveredAfterTheCredentialLockIsReleased() {
        val lifecycle = NativeAuthLifecycle()
        val locks = mutableListOf<Boolean>()
        val seen = mutableListOf<AuthSnapshot>()
        lifecycle.observe { locks += Thread.holdsLock(lifecycle.mutationLock); seen += it }
        val login = lifecycle.begin()
        assertFalse(lifecycle.persist(login) { lifecycle.begin(); true })
        assertEquals(listOf(0L, 1L, 2L), seen.map { it.revision })
        assertTrue(locks.all { !it })
        val snapshot = lifecycle.captureFor(lifecycle.capture()) { lifecycle.begin(); "discarded" }
        assertNull(snapshot)
        assertEquals(3L, seen.last().revision)
        assertTrue(locks.all { !it })
    }
    @Test fun onlyOneConcurrentActionCanClaimTheSameReference() {
        repeat(20) {
            val lifecycle = NativeAuthLifecycle()
            val reference = lifecycle.snapshot().reference
            val ready = java.util.concurrent.CountDownLatch(8)
            val start = java.util.concurrent.CountDownLatch(1)
            val results = java.util.concurrent.ConcurrentLinkedQueue<Long>()
            val threads = List(8) {
                Thread {
                    ready.countDown()
                    start.await()
                    lifecycle.beginIfCurrent(reference)?.let { results.add(it) }
                }.also { it.start() }
            }
            assertTrue(ready.await(2, java.util.concurrent.TimeUnit.SECONDS))
            start.countDown()
            threads.forEach { it.join(2000); assertFalse(it.isAlive) }
            assertEquals(1, results.size)
            assertEquals(1L, lifecycle.capture())
        }
    }
    @Test fun anExternalCredentialLockOwnerPublishesOnlyAfterReleasingItsLock() {
        val lifecycle = NativeAuthLifecycle()
        val seen = mutableListOf<AuthSnapshot>()
        lifecycle.observe { assertFalse(Thread.holdsLock(lifecycle.mutationLock)); seen += it }
        synchronized(lifecycle.mutationLock) {
            lifecycle.begin()
            assertEquals(1, seen.size)
        }
        lifecycle.publishPending()
        assertEquals(listOf(0L, 1L), seen.map { it.revision })
    }
    @Test fun processInstancesShareOneGeneration() {
        val first = NativeAuthLifecycle.process
        val second = NativeAuthLifecycle.process
        val old = first.capture()
        second.begin()
        assertFalse(first.current(old))
        assertFalse(first.active())
    }
    @Test fun lateCredentialWritesNeverRunAfterLogout() {
        val lifecycle = NativeAuthLifecycle()
        val old = lifecycle.begin()
        lifecycle.begin()
        var wrote = false
        assertFalse(lifecycle.persist(old) { wrote = true; true })
        assertFalse(wrote)
    }
    @Test fun logoutDuringCredentialCommitCannotReactivateTheResult() {
        val lifecycle = NativeAuthLifecycle()
        val old = lifecycle.begin()
        assertFalse(lifecycle.persist(old) { lifecycle.begin(); true })
        assertFalse(lifecycle.active())
    }
    @Test fun persistentBarrierFailureDoesNotSkipCookieProviderOrScopeCleanup() {
        val lifecycle = NativeAuthLifecycle()
        val attempted = mutableListOf<String>()
        val result = lifecycle.cleanup(lifecycle.begin(),
            { attempted += "marker"; throw IllegalStateException() },
            { attempted += "cookie"; true },
            { attempted += "provider"; throw IllegalStateException() },
            { attempted += "scope" })
        assertEquals(listOf("marker", "cookie", "provider", "scope"), attempted)
        assertTrue(result.durable)
        assertFalse(result.marker)
        assertFalse(result.provider)
        assertTrue(result.scope)
    }
    @Test fun keyStoreFailureDoesNotSkipIndependentDurableMetadata() {
        val lifecycle = NativeAuthLifecycle()
        val result = lifecycle.cleanup(lifecycle.begin(), { true }, { throw IllegalStateException() }, {}, {})
        assertTrue(result.marker)
        assertTrue(result.durable)
        assertTrue(result.provider)
    }
    @Test fun providerMemoryClearAloneDoesNotClaimPersistentAndroidSignout() {
        val lifecycle = NativeAuthLifecycle()
        val result = lifecycle.cleanup(lifecycle.begin(), { false }, { false }, {}, {})
        assertTrue(result.provider)
        assertFalse(result.durable)
    }
    @Test fun allCleanupFailuresRemainIncomplete() {
        val lifecycle = NativeAuthLifecycle()
        val result = lifecycle.cleanup(lifecycle.begin(), { false }, { false }, { error("provider") }, { error("scope") })
        assertFalse(result.durable)
        assertFalse(lifecycle.active())
    }
    @Test fun oldCleanupCannotDeleteNewCredentials() {
        val lifecycle = NativeAuthLifecycle()
        val old = lifecycle.begin()
        val current = lifecycle.begin()
        assertTrue(lifecycle.persist(current) { true })
        var deleted = false
        lifecycle.cleanup(old, { false }, { deleted = true; true }, { deleted = true }, { deleted = true })
        assertFalse(deleted)
        assertTrue(lifecycle.active(current))
    }
    @Test fun providerAndHttpUseOneRemainingBudget() {
        var now = 1000L
        val budget = NativeAuthBudget({ now })
        now += 9000
        assertEquals(6000, budget.remaining())
        now += 6000
        assertThrows(java.io.IOException::class.java) { budget.remaining() }
    }
    @Test fun oldLogoutCannotCaptureNewLoginCredentials() {
        val lifecycle = NativeAuthLifecycle()
        val oldLogout = lifecycle.begin()
        val newLogin = lifecycle.begin()
        assertTrue(lifecycle.persist(newLogin) { true })
        var read = false
        val snapshot = lifecycle.captureFor(oldLogout) { read = true; "new-credential" }
        assertNull(snapshot)
        assertFalse(read)
    }
    @Test fun generationChangeDuringSnapshotDiscardsItsValue() {
        val lifecycle = NativeAuthLifecycle()
        val logout = lifecycle.begin()
        val snapshot = lifecycle.captureFor(logout) { lifecycle.begin(); "new-credential" }
        assertNull(snapshot)
    }
    @Test fun scopeCleanupDoesNotHoldTheCredentialMutationLock() {
        val lifecycle = NativeAuthLifecycle()
        val logout = lifecycle.begin()
        val acquired = java.util.concurrent.CountDownLatch(1)
        var acquiredDuringScope = false
        var other: Thread? = null
        lifecycle.cleanup(logout, { true }, { true }, {}, {
            other = Thread { synchronized(lifecycle.mutationLock) { acquired.countDown() } }.also { it.start() }
            acquiredDuringScope = acquired.await(1, java.util.concurrent.TimeUnit.SECONDS)
        })
        other!!.join(2000)
        assertTrue(acquiredDuringScope)
        assertFalse(other!!.isAlive)
    }
    @Test fun profileScopeWaiterCannotRepublishAfterLogoutScopeCleanup() {
        val lifecycle = NativeAuthLifecycle()
        val login = lifecycle.begin()
        assertTrue(lifecycle.persist(login) { true })
        val monitor = Any()
        var scope: String? = "old-user"
        val waiting = java.util.concurrent.CountDownLatch(1)
        var applied = true
        val thread: Thread
        synchronized(monitor) {
            thread = Thread { waiting.countDown(); applied = lifecycle.consume(login, monitor) { scope = "old-user" } }.also { it.start() }
            assertTrue(waiting.await(1, java.util.concurrent.TimeUnit.SECONDS))
            val logout = lifecycle.begin()
            lifecycle.cleanup(logout, { true }, { true }, {}, { scope = null })
        }
        thread.join(2000)
        assertFalse(thread.isAlive)
        assertFalse(applied)
        assertNull(scope)
    }
    @Test fun oldSyncUnauthorizedDoesNotBeginCleanupOfANewerLogin() {
        val lifecycle = NativeAuthLifecycle()
        val old = lifecycle.begin()
        assertTrue(lifecycle.persist(old) { true })
        val newer = lifecycle.begin()
        assertTrue(lifecycle.persist(newer) { true })
        var deleted = false
        val consumed = lifecycle.consume(old, Any()) {
            lifecycle.cleanup(old, { true }, { deleted = true; true }, {}, {})
        }
        assertFalse(consumed)
        assertFalse(deleted)
        assertTrue(lifecycle.active(newer))
    }
}
