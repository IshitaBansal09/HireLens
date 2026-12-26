import {createBrowserRouter} from "react-router";
import Login from "./features/auth/pages/Login.jsx";
import Register from "./features/auth/pages/Register.jsx";
import Protected from "./features/auth/components/Protected.jsx";
import Home from "./features/interview/pages/Home.jsx";
import Interview from "./features/interview/pages/Interview.jsx";
import MockInterview from "./features/mock-interview/pages/MockInterview.jsx";

export const router = createBrowserRouter([
    {
        path : "/login",
        element : <Login />
    },
    {
        path : "/register",
        element : <Register />      
    },
    {
        path : "/",
        // now, we want home page to be protected(means user can only acces this after user has logged in)
        element : <Protected><Home /></Protected>
    },
    {
        path : "/interview/:interviewId",
        element : <Protected><Interview /></Protected>
    },
    {
        path : "/interview/:interviewId/mock/:sessionId",
        element : <Protected><MockInterview /></Protected>
    }
])