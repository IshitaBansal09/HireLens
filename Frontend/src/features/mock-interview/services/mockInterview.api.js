import axios from 'axios';
import { API_BASE_URL } from "../../../shared/apiBaseUrl.js"

const api = axios.create({
    baseURL : API_BASE_URL,
    withCredentials: true,
})

/**
 * @description start a mock interview from an interview report
 */
export const startMockInterview = async ({ reportId, questionCount }) => {
    const response = await api.post("/api/mock-interview/", { reportId, questionCount })
    return response.data
}

/**
 * @description get one mock interview session
 */
export const getMockInterview = async (sessionId) => {
    const response = await api.get(`/api/mock-interview/${sessionId}`)
    return response.data
}

/**
 * @description list the mock interviews of one report (summary fields only)
 */
export const getMockInterviewsForReport = async (reportId) => {
    const response = await api.get(`/api/mock-interview/report/${reportId}`)
    return response.data
}

/**
 * @description answer the current question, or skip it with { skip: true }.
 * turnIndex is the number of turns the client has seen; it stops the same answer being sent twice
 */
export const answerMockInterview = async (sessionId, { answer, skip = false, turnIndex }) => {
    const response = await api.post(`/api/mock-interview/${sessionId}/answer`, { answer, skip, turnIndex })
    return response.data
}

/**
 * @description end the mock interview and get its summary
 */
export const finishMockInterview = async (sessionId) => {
    const response = await api.post(`/api/mock-interview/${sessionId}/finish`)
    return response.data
}
