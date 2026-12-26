import { useContext } from "react"
import { MockInterviewContext } from "../mockInterview.context.jsx"
import {
    startMockInterview,
    getMockInterview,
    getMockInterviewsForReport,
    answerMockInterview,
    finishMockInterview
} from "../services/mockInterview.api"

const messageOf = (err, fallback) => err.response?.data?.message || fallback

// every action resolves to { data } on success or { error, status } with a message to show; never throws
export const useMockInterview = () => {
    const context = useContext(MockInterviewContext)
    if (!context) {
        throw new Error("useMockInterview must be used within a MockInterviewProvider")
    }
    const { session, setSession, reportSessions, setReportSessions, busy, setBusy } = context

    const startSession = async (reportId, questionCount) => {
        try {
            const { session } = await startMockInterview({ reportId, questionCount })
            setSession(session)
            return { data: session }
        } catch (err) {
            return { error: messageOf(err, "Couldn't start the mock interview. Please try again."), status: err.response?.status }
        }
    }

    const loadSession = async (sessionId) => {
        try {
            const { session } = await getMockInterview(sessionId)
            setSession(session)
            return { data: session }
        } catch (err) {
            const status = err.response?.status
            const error = status === 404
                ? "This mock interview doesn't exist, or it belongs to another account."
                : messageOf(err, "Couldn't load this mock interview. Please try again.")
            return { error, status }
        }
    }

    const loadSessionsForReport = async (reportId) => {
        try {
            const { sessions } = await getMockInterviewsForReport(reportId)
            setReportSessions({ reportId, sessions: Array.isArray(sessions) ? sessions : [] })
            return { data: sessions }
        } catch (err) {
            return { error: messageOf(err, "Couldn't load your mock interviews."), status: err.response?.status }
        }
    }

    // shared by answer / skip / finish: one change at a time, and on a 409 (already answered,
    // changed in another tab) reload the session so the page shows the true state
    const mutate = async (sessionId, request, fallback) => {
        setBusy(true)
        try {
            const data = await request()
            setSession(data.session)
            return { data }
        } catch (err) {
            const status = err.response?.status
            if (status === 409) await loadSession(sessionId)
            return { error: messageOf(err, fallback), status }
        } finally {
            setBusy(false)
        }
    }

    const submitAnswer = (sessionId, answer, turnIndex) =>
        mutate(sessionId, () => answerMockInterview(sessionId, { answer, turnIndex }), "Couldn't evaluate your answer. Please try again.")

    const skipQuestion = (sessionId, turnIndex) =>
        mutate(sessionId, () => answerMockInterview(sessionId, { skip: true, turnIndex }), "Couldn't skip this question. Please try again.")

    const finishSession = (sessionId) =>
        mutate(sessionId, () => finishMockInterview(sessionId), "Couldn't finish the interview. Please try again.")

    return { session, reportSessions, busy, startSession, loadSession, loadSessionsForReport, submitAnswer, skipQuestion, finishSession }
}
