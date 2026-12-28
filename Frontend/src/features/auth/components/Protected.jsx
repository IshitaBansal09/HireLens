import { useAuth } from "../hooks/useAuth"
import { Navigate } from "react-router"

import React from 'react'

const Protected = ({children}) => {
    const { loading, user} = useAuth()

    if(loading) {
        return (
            <main className='analyzing'>
                <div className='analyzing__dial'>
                    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><circle cx="24" cy="24" r="20" /><path d="M24 4 L24 24 L41.3 14 M41.3 14 L24 24 L41.3 34 M41.3 34 L24 24 L24 44 M24 44 L24 24 L6.7 34 M6.7 34 L24 24 L6.7 14 M6.7 14 L24 24 L24 4" /></svg>
                </div>
                <h1>Checking your session…</h1>
            </main>
        )
    }

    if(!user){
        // user doesn't exist, means user is not logged in yet
        return <Navigate to={'/login'} />
    }

    return children
}

export default Protected
