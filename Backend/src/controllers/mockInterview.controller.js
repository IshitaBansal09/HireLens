const mongoose = require("mongoose")
const interviewReportModel = require("../models/interviewReport.model")
const mockInterviewModel = require("../models/mockInterview.model")
const { evaluateAnswer, summarizeMockInterview } = require("../services/ai.service")
const httpError = require("../utils/httpError")

// design: docs/mock-interview/implementation.md (section 4)

const DEFAULT_QUESTION_COUNT = 5
const MAX_QUESTION_COUNT = 10
const MAX_ANSWER_CHARS = 4000

// a malformed id can never match => answer 404 instead of letting mongoose throw a CastError (500)
function assertValidId(id, message){
    if(!mongoose.isValidObjectId(id)){
        throw httpError(404, message)
    }
}

async function findOwnSession(req){
    const {sessionId} = req.params
    assertValidId(sessionId, "Mock interview not found")
    const session = await mockInterviewModel.findOne({_id: sessionId, user: req.user.id})
    if(!session){
        throw httpError(404, "Mock interview not found")
    }
    return session
}

// Fisher–Yates, so repeat sessions on the same report get a different set and order
function shuffle(list){
    const copy = [...list]
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]]
    }
    return copy
}

// roughly 60% technical / 40% behavioral; if one kind runs short, the other fills the gap
function pickQuestions(report, count){
    const technical = shuffle(report.technicalQuestions.map(q => ({ type: "technical", question: q.question, intention: q.intention, modelAnswer: q.answer })))
    const behavioral = shuffle(report.behavioralQuestions.map(q => ({ type: "behavioral", question: q.question, intention: q.intention, modelAnswer: q.answer })))

    const total = Math.min(count, technical.length + behavioral.length)
    let technicalCount = Math.min(technical.length, Math.ceil(total * 0.6))
    const behavioralCount = Math.min(behavioral.length, total - technicalCount)
    technicalCount = total - behavioralCount

    // technical first, then behavioral, like a typical interview
    return [...technical.slice(0, technicalCount), ...behavioral.slice(0, behavioralCount)]
}

const round1 = (n) => Math.round(n * 10) / 10

function scoreOf(scores){
    return round1((scores.clarity + scores.correctness + scores.structure) / 3)
}

// the overall score is computed here, not by the AI, so it is consistent and can be checked
function overallScoreOf(turns){
    if (!turns.length) return 0
    const mean = turns.reduce((sum, turn) => sum + turn.score, 0) / turns.length
    return Math.round(mean * 10)
}

async function completeSession(session, log){
    const answered = session.turns.filter(turn => !turn.skipped)
    const overallScore = overallScoreOf(session.turns)

    if (!answered.length) {
        session.summary = {
            overallScore: 0,
            verdict: "You didn't answer any questions this time. Start a new session and give each question a try, even a short answer gets useful feedback.",
            strengths: [],
            improvements: ["Answer the questions, even briefly, to get feedback"]
        }
    } else {
        log.info({ sessionId: session._id, turns: session.turns.length }, "Requesting mock interview summary from AI service")
        const { verdict, strengths, improvements } = await summarizeMockInterview({ title: session.title, turns: session.turns })
        session.summary = { overallScore, verdict, strengths, improvements }
    }

    session.status = "completed"
    session.pendingFollowUp = null
}

/**
 * @description start a mock interview from one of the user's interview reports
 */
async function startMockInterviewController(req, res){
    const { reportId, questionCount } = req.body ?? {}
    assertValidId(reportId, "Interview report not found")

    const report = await interviewReportModel.findOne({_id: reportId, user: req.user.id})
        .select("title technicalQuestions behavioralQuestions")
    if(!report){
        throw httpError(404, "Interview report not found")
    }

    let count = DEFAULT_QUESTION_COUNT
    if (questionCount !== undefined) {
        count = Number(questionCount)
        if (!Number.isInteger(count) || count < 1 || count > MAX_QUESTION_COUNT) {
            throw httpError(400, `Question count must be a whole number from 1 to ${MAX_QUESTION_COUNT}`)
        }
    }

    const questions = pickQuestions(report, count)
    if (!questions.length) {
        throw httpError(400, "This report has no questions to practice")
    }

    const session = await mockInterviewModel.create({
        user: req.user.id,
        report: report._id,
        title: report.title,
        questions
    })

    req.log.info({ sessionId: session._id, reportId, questionCount: questions.length }, "Mock interview started")

    res.status(201).json({
        message: "Mock interview started",
        session
    })
}

/**
 * @description get one mock interview session
 */
async function getMockInterviewController(req, res){
    const session = await findOwnSession(req)
    res.status(200).json({
        message: "Mock interview fetched successfully",
        session
    })
}

/**
 * @description list the user's mock interviews for one report (summary fields only)
 */
async function getMockInterviewsForReportController(req, res){
    const { reportId } = req.params
    assertValidId(reportId, "Interview report not found")

    // aggregate (not find) so the question count for "2 of 5" progress is computed in the
    // database, without sending every question and answer back
    const sessions = await mockInterviewModel.aggregate([
        { $match: { user: new mongoose.Types.ObjectId(String(req.user.id)), report: new mongoose.Types.ObjectId(String(reportId)) } },
        { $sort: { createdAt: -1 } },
        { $project: {
            status: 1,
            currentIndex: 1,
            createdAt: 1,
            updatedAt: 1,
            overallScore: { $ifNull: ["$summary.overallScore", null] },
            questionCount: { $size: "$questions" }
        } }
    ])

    res.status(200).json({
        message: "Mock interviews fetched successfully",
        sessions
    })
}

/**
 * @description submit (or skip) the answer to the current question; returns the evaluated
 * turn and the updated session (next question, follow-up, or completed with a summary)
 */
async function answerMockInterviewController(req, res){
    const { answer, skip, turnIndex } = req.body ?? {}
    const session = await findOwnSession(req)

    if (session.status === "completed") {
        throw httpError(409, "This mock interview is already finished")
    }
    // guards against the same answer being sent twice (double click, stale tab) before
    // spending an AI call on it; the schema's optimistic concurrency covers true races
    if (turnIndex !== session.turns.length) {
        throw httpError(409, "This question was already answered. Reloading the interview.")
    }

    const current = session.getCurrentQuestion()
    if (!current) {
        throw httpError(409, "There is no question waiting for an answer")
    }

    const text = typeof answer === "string" ? answer.trim() : ""
    if (!skip) {
        if (!text) throw httpError(400, "Please write or say an answer, or skip the question")
        if (text.length > MAX_ANSWER_CHARS) throw httpError(400, `Answers can be at most ${MAX_ANSWER_CHARS} characters`)
    }

    const main = session.questions[current.index]
    let turn
    let followUpQuestion = ""

    if (skip) {
        turn = {
            questionIndex: current.index,
            kind: current.kind,
            question: current.text,
            answer: "",
            skipped: true,
            scores: { clarity: 0, correctness: 0, structure: 0 },
            score: 0,
            feedback: "Skipped.",
            missedPoints: []
        }
    } else {
        req.log.info({ sessionId: session._id, turnIndex, kind: current.kind, answerLength: text.length }, "Requesting answer evaluation from AI service")
        const report = await interviewReportModel.findOne({ _id: session.report, user: req.user.id }).select("jobDescription").lean()
        const evaluation = await evaluateAnswer({
            jobDescription: report?.jobDescription,
            question: current.text,
            kind: current.kind,
            type: main.type,
            intention: main.intention,
            modelAnswer: main.modelAnswer,
            answer: text
        })
        const scores = { clarity: evaluation.clarity, correctness: evaluation.correctness, structure: evaluation.structure }
        turn = {
            questionIndex: current.index,
            kind: current.kind,
            question: current.text,
            answer: text,
            skipped: false,
            scores,
            score: scoreOf(scores),
            feedback: evaluation.feedback,
            missedPoints: evaluation.missedPoints
        }
        // follow-ups never get their own follow-up => a session has at most 2 turns per question
        if (current.kind === "main") followUpQuestion = evaluation.followUpQuestion.trim()
    }

    session.turns.push(turn)

    if (followUpQuestion) {
        session.pendingFollowUp = followUpQuestion
    } else {
        session.pendingFollowUp = null
        session.currentIndex = current.index + 1
    }

    if (session.currentIndex >= session.questions.length) {
        await completeSession(session, req.log)
    }

    await session.save()

    req.log.info({ sessionId: session._id, turnIndex, skipped: !!skip, score: turn.score, followUp: !!followUpQuestion, status: session.status }, "Mock interview answer recorded")

    res.status(200).json({
        message: "Answer recorded",
        session,
        turn: session.turns[session.turns.length - 1]
    })
}

/**
 * @description end the mock interview (early or after the last question) and write the summary
 */
async function finishMockInterviewController(req, res){
    const session = await findOwnSession(req)

    // finishing twice is harmless: return the existing summary
    if (session.status !== "completed") {
        await completeSession(session, req.log)
        await session.save()
        req.log.info({ sessionId: session._id, overallScore: session.summary.overallScore }, "Mock interview finished")
    }

    res.status(200).json({
        message: "Mock interview finished",
        session
    })
}

module.exports = {
    startMockInterviewController,
    getMockInterviewController,
    getMockInterviewsForReportController,
    answerMockInterviewController,
    finishMockInterviewController
}
