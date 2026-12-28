// Tracks whether the backend looks like it is waking up, so the app can say so instead of
// sitting on a spinner. The backend runs on Render's free tier, which sleeps after about
// 15 minutes without traffic; the first request after that can take up to a minute.
//
// "Waking up" = a request has been waiting longer than SLOW_AFTER_MS and the server has not
// answered anything recently. Once any response arrives the server is known to be awake, so a
// long AI request a minute later (report generation takes ~30 s) does not show the message.

const SLOW_AFTER_MS = 4000
// a little under Render's 15-minute idle limit
const AWAKE_FOR_MS = 14 * 60 * 1000

let pending = 0
let lastResponseAt = 0
let slowTimer = null
let waking = false
const listeners = new Set()

function setWaking(next) {
    if (waking === next) return
    waking = next
    listeners.forEach((listener) => listener())
}

const recentlyAwake = () => Date.now() - lastResponseAt < AWAKE_FOR_MS

export function requestStarted() {
    pending += 1
    if (pending === 1 && !recentlyAwake()) {
        clearTimeout(slowTimer)
        slowTimer = setTimeout(() => {
            if (pending > 0 && !recentlyAwake()) setWaking(true)
        }, SLOW_AFTER_MS)
    }
}

// called for every finished request; gotResponse is false for network errors (no answer at all)
export function requestFinished(gotResponse) {
    pending = Math.max(0, pending - 1)
    if (gotResponse) {
        lastResponseAt = Date.now()
        setWaking(false)
    }
    if (pending === 0) {
        clearTimeout(slowTimer)
        setWaking(false)
    }
}

// for useSyncExternalStore
export const subscribe = (listener) => {
    listeners.add(listener)
    return () => listeners.delete(listener)
}
export const isServerWaking = () => waking
