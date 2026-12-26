const express = require("express")
const authMiddleware = require("../middlewares/auth.middleware")
const mockInterviewController = require("../controllers/mockInterview.controller")

const mockInterviewRouter = express.Router()

// every mock interview route needs a logged-in user
mockInterviewRouter.use(authMiddleware.authUser)

/**
 * @route POST /api/mock-interview/
 * @description start a mock interview from an interview report. Body: { reportId, questionCount? }
 * @access private
 */
mockInterviewRouter.post("/", mockInterviewController.startMockInterviewController)

/**
 * @route GET /api/mock-interview/report/:reportId
 * @description list the user's mock interviews for a report (summary fields only)
 * @access private
 */
mockInterviewRouter.get("/report/:reportId", mockInterviewController.getMockInterviewsForReportController)

/**
 * @route GET /api/mock-interview/:sessionId
 * @description get one mock interview session
 * @access private
 */
mockInterviewRouter.get("/:sessionId", mockInterviewController.getMockInterviewController)

/**
 * @route POST /api/mock-interview/:sessionId/answer
 * @description answer or skip the current question. Body: { answer, turnIndex } or { skip: true, turnIndex }
 * @access private
 */
mockInterviewRouter.post("/:sessionId/answer", mockInterviewController.answerMockInterviewController)

/**
 * @route POST /api/mock-interview/:sessionId/finish
 * @description end the mock interview and write its summary
 * @access private
 */
mockInterviewRouter.post("/:sessionId/finish", mockInterviewController.finishMockInterviewController)

module.exports = mockInterviewRouter
