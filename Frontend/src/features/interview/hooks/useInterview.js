import {getAllInterviewReports, generateInterviewReport, getInterviewReportById, generateResumePdf} from "../services/interview.api"
import {useContext, useEffect} from "react"
import {InterviewContext} from "../interview.context.jsx"
import {useParams} from "react-router"

export const useInterview = () => {

    const context = useContext(InterviewContext)
    const {interviewId} = useParams()

    if(!context){
        throw new Error("useInterview must be used within an InterviewProvider")
    }

    const {loading, setLoading, report, setReport, reports, setReports, error, setError} = context

    const generateReport = async ({jobDescription, selfDescription, resumeFile}) => {
        setLoading(true)
        setError(null)
        try{
            const response = await generateInterviewReport({jobDescription, selfDescription, resumeFile})
            setReport(response.interviewReport)
            return response.interviewReport
        } catch (err) {
            setError(err.response?.data?.message || "Something went wrong generating your report. Please try again.")
            return null
        } finally {
            setLoading(false)
        }
    }

    // resolves to { report } on success or { error } with a message to show; never throws
    const getReportById = async (interviewId) => {
        setLoading(true)
        try{
            const response = await getInterviewReportById(interviewId)
            setReport(response.interviewReport)
            return { report: response.interviewReport }
        } catch (err) {
            console.error(err)
            const message = err.response?.status === 404
                ? "This report doesn't exist, or it belongs to another account."
                : err.response?.data?.message || "Couldn't load this report. Please try again."
            return { error: message }
        } finally {
            setLoading(false)
        }
    }

    const getReports = async () => {
        setLoading(true)
        try{
            const response = await getAllInterviewReports()
            // never store undefined: the home page reads reports.length
            setReports(Array.isArray(response?.interviewReports) ? response.interviewReports : [])
            return response.interviewReports
        } catch (error) {
            console.log(error)
        } finally {
            setLoading(false)
        }
    }  

    // downloads the tailored resume. Deliberately does NOT touch the shared `loading` flag, so the
    // report page stays visible while the PDF is generated (the page shows its own button state).
    // resolves to null on success, or an error message to show
    const getResumePdf = async (interviewReportId, { regenerate = false } = {}) => {
        try {
            const blob = await generateResumePdf({ interviewReportId, regenerate });

            const url = window.URL.createObjectURL(
                new Blob([blob], { type: "application/pdf" })
            );
            const link = document.createElement("a");
            link.href = url;
            link.setAttribute("download", `resume_${interviewReportId}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            // give the browser a moment to start the download before freeing the blob
            setTimeout(() => window.URL.revokeObjectURL(url), 1000);
            return null;
        } catch (err) {
            console.error(err);
            // the request used responseType "blob", so an error body arrives as a Blob of JSON
            let message = "Couldn't generate your resume. Please try again.";
            try {
                const body = JSON.parse(await err.response?.data?.text());
                if (body?.message) message = body.message;
            } catch {
                // keep the generic message
            }
            return message;
        }
    }

    // the report list is loaded here for the home page; a single report is loaded by the
    // Interview page itself (so it can show its own error state and isn't fetched twice)
    useEffect(() => {
        if(!interviewId){
            getReports()
        }
    }, [interviewId])
    
    return {loading, error, report, reports, generateReport, getReportById, getReports, getResumePdf}
}