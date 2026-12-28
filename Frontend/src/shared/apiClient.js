import axios from "axios"
import { API_BASE_URL } from "./apiBaseUrl.js"
import { requestStarted, requestFinished } from "./serverStatus.js"

// the one axios client every feature uses: same base URL, cookies on every request, and
// request tracking for the "waking up the server" notice
export const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true,
})

api.interceptors.request.use((config) => {
    requestStarted()
    return config
})

api.interceptors.response.use(
    (response) => {
        requestFinished(true)
        return response
    },
    (error) => {
        // an HTTP error (401, 500, ...) still means the server is up and answering
        requestFinished(Boolean(error.response))
        return Promise.reject(error)
    }
)

// Render starts the backend on the first request it gets after sleeping. Ping it as soon as
// the app loads, so it wakes up while the user is still reading the page or typing a password.
export function warmUpServer() {
    api.get("/api/health").catch(() => {})
}
