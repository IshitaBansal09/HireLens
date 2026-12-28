const express = require("express")
const cookieParser = require("cookie-parser")
const cors = require("cors")
const requestLogger = require("./middlewares/logger.middleware")
const errorHandler = require("./middlewares/error.middleware")


const app = express()

// request logging must come first so every request (and its response) is logged
app.use(requestLogger)

app.use(express.json())
app.use(cookieParser())
app.use(cors({
    origin: ["http://localhost:5173", "http://localhost:5180", "https://hirelens-v2.vercel.app"],  // frontend ke url ko allow krna hoga, taki frontend se backend ko access kr paye
    credentials: true
}))

// cheap "are you up?" route: the frontend pings it on load to wake the free-tier server
// early, and it can be used as Render's health check path
app.get("/api/health", (req, res) => {
    res.status(200).json({ status: "ok" })
})

// require all the routes here
const authRouter = require("./routes/auth.routes")
const interviewRouter = require("./routes/interview.routes")
const mockInterviewRouter = require("./routes/mockInterview.routes")

// using all the routes here
app.use("/api/auth", authRouter)  // /api/auth is the prefix, and this needs to be used, whenever we want to access any api
app.use("/api/interview", interviewRouter)
app.use("/api/mock-interview", mockInterviewRouter)

// global error handler => must be registered last, after all routes
app.use(errorHandler)

module.exports = app