import { useEffect } from "react"

/** Keeps the screen on for as long as `on` is true. A phone nobody touches goes dark within a minute, long before the landing. */
export function useAwake(on: boolean) {
    useEffect(() => {
        if (!on || !("wakeLock" in navigator)) return
        const listening = new AbortController()
        let lock: WakeLockSentinel | null = null
        // A browser may refuse, to save the battery for one. Then the screen goes dark as usual.
        const ask = async () => {
            if (document.hidden) return
            lock = await navigator.wakeLock.request("screen").catch(() => null)
            if (listening.signal.aborted) void lock?.release()
        }
        void ask()
        // The browser lets go of it whenever the page is out of sight.
        document.addEventListener("visibilitychange", ask, listening)
        return () => {
            listening.abort()
            void lock?.release()
        }
    }, [on])
}
