// Hook Layer
import { useContext, useState } from "react";
import { AuthContext } from "../auth.context";
import { login, register, logout } from "../services/auth.api";


export const useAuth = () => {
    const context = useContext(AuthContext)
    const {user, setUser, loading} = context
    const [error, setError] = useState(null)
    // true while a login/register request from this form is in flight. Kept separate from the
    // shared `loading` flag so the form isn't shown as "Logging in…" during the initial session check
    const [submitting, setSubmitting] = useState(false)

    const handleLogin = async ({email, password}) => {
        setSubmitting(true)
        setError(null)
        try{
            const data = await login({email, password})
            if(data?.user){
                setUser(data.user)
                return true
            }
            setError(data?.error || "Login failed")
            return false
        } finally{
            setSubmitting(false)
        }
    }

    const handleRegister = async ({username, email, password}) => {
        setSubmitting(true)
        setError(null)
        try{
            const data = await register({username, email, password})
            if(data?.user){
                setUser(data.user)
                return true
            }
            setError(data?.error || "Registration failed")
            return false
        } finally{
            setSubmitting(false)
        }
    }

    const handleLogout = async () => {
        // logout() never throws (the API layer catches errors); clear the user either way
        await logout()
        setUser(null)
    }

    return {user, loading, submitting, error, handleRegister, handleLogin, handleLogout}
}
