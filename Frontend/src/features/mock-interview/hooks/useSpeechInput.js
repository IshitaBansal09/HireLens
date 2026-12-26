import { useCallback, useEffect, useRef, useState } from "react"

// Web Speech API: Chrome/Edge/Safari expose it (Chrome with the webkit prefix), Firefox doesn't
const SpeechRecognition = typeof window !== "undefined"
    ? (window.SpeechRecognition || window.webkitSpeechRecognition)
    : undefined

const ERROR_MESSAGES = {
    "not-allowed": "Microphone access was blocked. Allow it in your browser to answer by voice.",
    "service-not-allowed": "Microphone access was blocked. Allow it in your browser to answer by voice.",
    "audio-capture": "No microphone was found.",
    "network": "Voice input needs an internet connection.",
}

/**
 * Speech-to-text for answers. Final text is passed to onFinalText (the page appends it to the
 * answer box, so it stays editable); interim text is returned for a live preview.
 * Audio never reaches HireLens, only the recognized text.
 */
export const useSpeechInput = (onFinalText) => {
    const [listening, setListening] = useState(false)
    const [interim, setInterim] = useState("")
    const [error, setError] = useState(null)
    const recognitionRef = useRef(null)
    // keep the latest callback without restarting recognition when it changes
    const onFinalRef = useRef(onFinalText)
    useEffect(() => { onFinalRef.current = onFinalText }, [onFinalText])

    const stop = useCallback(() => {
        recognitionRef.current?.stop()
    }, [])

    const start = useCallback(() => {
        if (!SpeechRecognition || recognitionRef.current) return
        setError(null)

        const recognition = new SpeechRecognition()
        recognition.continuous = true
        recognition.interimResults = true
        recognition.lang = "en-US"

        recognition.onresult = (event) => {
            let interimText = ""
            for (let i = event.resultIndex; i < event.results.length; i++) {
                const result = event.results[i]
                if (result.isFinal) onFinalRef.current?.(result[0].transcript.trim())
                else interimText += result[0].transcript
            }
            setInterim(interimText)
        }
        recognition.onerror = (event) => {
            // "no-speech" and "aborted" are normal (silence, or we stopped it)
            if (event.error !== "no-speech" && event.error !== "aborted") {
                setError(ERROR_MESSAGES[event.error] || "Voice input stopped unexpectedly. Please try again.")
            }
        }
        recognition.onend = () => {
            recognitionRef.current = null
            setListening(false)
            setInterim("")
        }

        recognitionRef.current = recognition
        recognition.start()
        setListening(true)
    }, [])

    // never leave the microphone on after leaving the page
    useEffect(() => () => recognitionRef.current?.abort(), [])

    return { supported: !!SpeechRecognition, listening, interim, error, start, stop }
}
