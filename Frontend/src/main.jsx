import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App.jsx'
import "./style.scss"
import { warmUpServer } from "./shared/apiClient.js"

// start waking the (free-tier) backend before anything else needs it
warmUpServer()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
