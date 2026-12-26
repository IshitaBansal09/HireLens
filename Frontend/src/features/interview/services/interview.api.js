import axios from 'axios';
import { API_BASE_URL } from "../../../shared/apiBaseUrl.js"

const api = axios.create({
    baseURL : API_BASE_URL,
    withCredentials: true,
})



/**
 * @description generate new interview report on the basis of user self description, resume pdf and job description
 */
export const generateInterviewReport = async ({jobDescription, selfDescription, resumeFile}) => {

    const formData = new FormData()
    formData.append("jobDescription", jobDescription)
    formData.append("selfDescription", selfDescription)
    formData.append("resume", resumeFile)

    const response = await api.post("/api/interview/", formData, {
        headers: {
            "Content-Type": "multipart/form-data"
        }
    })

    return response.data
}

/**
 * @description get interview report by interviewId
 */
export const getInterviewReportById = async (interviewId) => {
    const response = await api.get(`/api/interview/report/${interviewId}`)

    return response.data
}

/**
 * @description get all interview reports of logged in user
 */
export const getAllInterviewReports = async () => {
    const response = await api.get("/api/interview/")

    return response.data
}

/**
 * @description service to generate resume pdf based on user self description, resume content and job description
 */
export const generateResumePdf = async ({ interviewReportId, regenerate = false }) => {
    const response = await api.get(`/api/interview/resume/pdf/${interviewReportId}`, {
        params : regenerate ? { regenerate : true } : undefined,
        responseType : "blob"
    })

    return response.data
}