// State layer
import {createContext, useEffect, useState} from 'react'
import { getMe } from './services/auth.api'


export const AuthContext = createContext()

export const AuthProvider = ({children}) => {

const [user, setUser] = useState(null)
// true only while the initial "am I logged in?" check is running
const [loading, setLoading] = useState(true)

// check the session once when the app starts. This lives in the provider (not in useAuth)
// so it runs a single time, instead of once per component that uses the hook, and a slow
// response can't overwrite a user who has just logged in
useEffect(() => {
    let cancelled = false
    getMe()
        .then((data) => {
            if (!cancelled) setUser((current) => current ?? data?.user ?? null)
        })
        .finally(() => {
            if (!cancelled) setLoading(false)
        })
    return () => { cancelled = true }
}, [])

return (
    <AuthContext.Provider value = {{user, setUser, loading, setLoading}}>
        {children}
    </AuthContext.Provider>
)

}
