import { createContext, useState } from "react"

export const MockInterviewContext = createContext()

export const MockInterviewProvider = ({children}) => {
    // the session open on the mock interview page
    const [session, setSession] = useState(null)
    // sessions listed on a report page, kept with the report id they belong to
    const [reportSessions, setReportSessions] = useState({ reportId: null, sessions: [] })
    // true while a request that changes the session (answer, skip, finish) is running
    const [busy, setBusy] = useState(false)

    return (
        <MockInterviewContext.Provider value={{session, setSession, reportSessions, setReportSessions, busy, setBusy}}>
            {children}
        </MockInterviewContext.Provider>
    )
}
