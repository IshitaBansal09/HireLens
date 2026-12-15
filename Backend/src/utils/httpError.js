// httpError => creates an error that the global error handler sends to the client
// with the given status code and message (instead of a generic 500)
function httpError(status, message) {
    const err = new Error(message)
    err.status = status
    err.expose = true
    return err
}

module.exports = httpError
