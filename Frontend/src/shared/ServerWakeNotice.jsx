import React, { useSyncExternalStore } from "react"
import { subscribe, isServerWaking } from "./serverStatus.js"

// shown on every page while the free-tier backend is waking up (see serverStatus.js)
const ServerWakeNotice = () => {
    const waking = useSyncExternalStore(subscribe, isServerWaking)
    if (!waking) return null

    return (
        <div className="wake-notice" role="status" aria-live="polite">
            <span className="wake-notice__spinner" aria-hidden="true" />
            <div>
                <p className="wake-notice__title">Waking up the server…</p>
                <p className="wake-notice__text">It sleeps when nobody has used it for a while, so the first request can take up to a minute. Hang tight, this only happens once.</p>
            </div>
        </div>
    )
}

export default ServerWakeNotice
