// API Layer
import axios from "axios"  
import { API_BASE_URL } from "../../../shared/apiBaseUrl.js"

const api = axios.create({
    baseURL: API_BASE_URL,
    withCredentials: true
})

export async function register({username, email, password}){

    try{

        const response = await api.post("/api/auth/register", {
        username, email, password
        })

        return response.data

    } catch(err){

        return { error: err.response?.data?.message || "Registration failed. Please try again." }

    }
}

export async function login({email, password}){

    try{

        const response = await api.post("/api/auth/login", {
        email, password
        })

        return response.data

    } catch(err){

        return { error: err.response?.data?.message || "Login failed. Please try again." }

    }
}

export async function logout(){

    try{

        const response = await api.get("/api/auth/logout")

        return response.data

    } catch(err){

        console.log(err)

    }
}

export async function getMe(){

    try{

        const response = await api.get("/api/auth/get-me")

        return response.data

    } catch(err){

        console.log(err)

    }
}