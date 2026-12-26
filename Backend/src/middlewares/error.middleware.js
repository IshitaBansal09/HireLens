const multer = require("multer")
const logger = require("../config/logger")

// turns known error types into the right HTTP status + a message that is safe to show the user.
// returns null for unexpected errors, which become a generic 500
function toClientError(err) {
    // errors created with httpError() => status and message are meant for the client
    if (err.expose && err.status >= 400 && err.status < 600) {
        return { status: err.status, message: err.message }
    }
    // upload errors from multer (file too large, unexpected field, ...)
    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            return { status: 413, message: "Resume file is too large. Please upload a PDF under 3 MB." }
        }
        return { status: 400, message: "Invalid file upload." }
    }
    // unique index violation, e.g. two registrations with the same email at the same moment
    if (err.code === 11000) {
        return { status: 400, message: "An account with these details already exists." }
    }
    // optimistic concurrency: the document changed since it was loaded (e.g. two answers
    // submitted to the same mock interview at once)
    if (err.name === "VersionError") {
        return { status: 409, message: "This was changed by another request. Please reload and try again." }
    }
    // malformed JSON in the request body
    if (err.type === "entity.parse.failed") {
        return { status: 400, message: "Invalid JSON in request body." }
    }
    return null
}

// global error handler => Express 5 automatically forwards rejected promises from
// async route handlers here, so any unexpected error ends up being logged (with the
// full stack via the "err" serializer) instead of silently crashing or being swallowed
function errorHandler(err, req, res, next) {
    // prefer the per-request child logger (has reqId/method/url), fall back to base logger
    const log = req.log || logger
    const clientError = toClientError(err)

    if (clientError && clientError.status < 500) {
        log.warn({ err: { type: err.name, message: err.message } }, "request rejected")
    } else {
        log.error({ err }, "unhandled error while processing request")
    }

    // if headers were already sent, delegate to Express's default handler
    if (res.headersSent) {
        return next(err)
    }

    if (clientError) {
        return res.status(clientError.status).json({ message: clientError.message })
    }

    res.status(500).json({
        message: "Internal server error"
    })
}

module.exports = errorHandler
