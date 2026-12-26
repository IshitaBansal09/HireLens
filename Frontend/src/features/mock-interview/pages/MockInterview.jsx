import React, { useCallback, useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import '../../interview/style/interview.scss'
import '../style/mock-interview.scss'
import { useMockInterview } from '../hooks/useMockInterview.js'
import { useSpeechInput } from '../hooks/useSpeechInput.js'
import { Brand } from '../../../shared/Brand'
import ScoreDial from '../../../shared/ScoreDial'

// keep in step with MAX_ANSWER_CHARS in Backend/src/controllers/mockInterview.controller.js
const MAX_ANSWER_CHARS = 4000

const TYPE_LABEL = { technical: 'Technical', behavioral: 'Behavioral' }

const tierOf = (score) => (score >= 8 ? 'high' : score >= 5 ? 'mid' : 'low')

// ── Sub-components ────────────────────────────────────────────────────────────
const ScoreBars = ({ scores }) => (
    <div className='mock-scores'>
        {[['Clarity', scores.clarity], ['Correctness', scores.correctness], ['Structure', scores.structure]].map(([label, value]) => (
            <div key={label} className={`mock-score mock-score--${tierOf(value)}`}>
                <div className='mock-score__head'>
                    <span>{label}</span>
                    <span className='mock-score__value'>{value}<small>/10</small></span>
                </div>
                <div className='mock-score__track'><div className='mock-score__fill' style={{ width: `${value * 10}%` }} /></div>
            </div>
        ))}
    </div>
)

const QuestionTag = ({ kind, type }) => (
    <span className={`mock-tag ${kind === 'follow_up' ? 'mock-tag--follow' : ''}`}>
        {kind === 'follow_up' ? 'Follow-up' : TYPE_LABEL[type]}
    </span>
)

const Feedback = ({ turn }) => (
    <div className='mock-feedback'>
        {turn.skipped ? (
            <p className='mock-feedback__text'>You skipped this question. It counts as 0 in your overall score.</p>
        ) : (
            <>
                <ScoreBars scores={turn.scores} />
                <p className='mock-feedback__text'>{turn.feedback}</p>
                {turn.missedPoints.length > 0 && (
                    <div className='mock-feedback__missed'>
                        <span className='eyebrow'>Points to add</span>
                        <ul>{turn.missedPoints.map((point, i) => <li key={i}>{point}</li>)}</ul>
                    </div>
                )}
            </>
        )}
    </div>
)

const TurnReview = ({ turn, index, modelAnswer, type }) => {
    const [open, setOpen] = useState(false)
    return (
        <div className={`q-card ${open ? 'q-card--open' : ''}`}>
            <button className='q-card__header' onClick={() => setOpen(o => !o)}>
                <span className='q-card__index'>{String(index + 1).padStart(2, '0')}</span>
                <p className='q-card__question'>{turn.question}</p>
                <span className={`mock-review__score mock-review__score--${tierOf(turn.score)}`}>
                    {turn.skipped ? 'Skipped' : `${turn.score}/10`}
                </span>
            </button>
            {open && (
                <div className='q-card__body'>
                    <div><QuestionTag kind={turn.kind} type={type} /></div>
                    {!turn.skipped && (
                        <div className='q-card__section'>
                            <span className='q-card__tag q-card__tag--intention'>Your answer</span>
                            <p className='mock-review__answer'>{turn.answer}</p>
                        </div>
                    )}
                    <Feedback turn={turn} />
                    {turn.kind === 'main' && modelAnswer && (
                        <div className='q-card__section'>
                            <span className='q-card__tag q-card__tag--answer'>Model answer from your report</span>
                            <p>{modelAnswer}</p>
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}

const Summary = ({ session, onBack }) => {
    const { summary } = session
    return (
        <div className='mock-summary rise'>
            <div className='mock-summary__top card'>
                <ScoreDial score={summary.overallScore} size={176} label="/ 100" />
                <div className='mock-summary__text'>
                    <span className='eyebrow'>Overall score</span>
                    <p className='mock-summary__verdict'>{summary.verdict}</p>
                    <button className='button primary-button' onClick={onBack}>Back to report</button>
                </div>
            </div>

            <div className='mock-summary__lists'>
                {summary.strengths.length > 0 && (
                    <div className='card mock-summary__list mock-summary__list--good'>
                        <span className='eyebrow'>Strengths</span>
                        <ul>{summary.strengths.map((s, i) => <li key={i}>{s}</li>)}</ul>
                    </div>
                )}
                <div className='card mock-summary__list mock-summary__list--work'>
                    <span className='eyebrow'>Work on next</span>
                    <ul>{summary.improvements.map((s, i) => <li key={i}>{s}</li>)}</ul>
                </div>
            </div>

            {session.turns.length > 0 && (
                <>
                    <div className='content-header'>
                        <h2>Answer review</h2>
                        <span className='content-header__count'>{session.turns.length} answers</span>
                    </div>
                    <div className='q-list'>
                        {session.turns.map((turn, i) => (
                            <TurnReview
                                key={i}
                                turn={turn}
                                index={i}
                                type={session.questions[turn.questionIndex]?.type}
                                modelAnswer={session.questions[turn.questionIndex]?.modelAnswer}
                            />
                        ))}
                    </div>
                </>
            )}
        </div>
    )
}

// ── Main Component ────────────────────────────────────────────────────────────
const MockInterview = () => {
    const { interviewId, sessionId } = useParams()
    const navigate = useNavigate()
    const { session, busy, loadSession, submitAnswer, skipQuestion, finishSession } = useMockInterview()

    const [answer, setAnswer] = useState('')
    // the turn just evaluated: its feedback stays on screen until the user continues
    const [lastTurn, setLastTurn] = useState(null)
    const [actionError, setActionError] = useState(null)
    // the error is stored with the id it belongs to, so opening another session never shows a stale error
    const [failedLoad, setFailedLoad] = useState({ id: null, message: null })
    const loadError = failedLoad.id === sessionId ? failedLoad.message : null

    const appendSpeech = useCallback((text) => {
        if (!text) return
        setAnswer(prev => (prev.trim() ? `${prev.trimEnd()} ${text}` : text).slice(0, MAX_ANSWER_CHARS))
    }, [])
    const speech = useSpeechInput(appendSpeech)

    useEffect(() => {
        let cancelled = false
        loadSession(sessionId).then(({ error }) => {
            if (!cancelled && error) setFailedLoad({ id: sessionId, message: error })
        })
        return () => { cancelled = true }
    }, [sessionId])

    const backToReport = () => navigate(`/interview/${interviewId}`)

    if (loadError) {
        return (
            <main className='analyzing'>
                <h1>Mock interview not available</h1>
                <p>{loadError}</p>
                <button className='button primary-button' onClick={backToReport}>Back to report</button>
            </main>
        )
    }

    // also wait while the context still holds a different (previously opened) session
    if (!session || session._id !== sessionId) {
        return (
            <main className='analyzing'>
                <div className='analyzing__dial'>
                    <svg viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round"><circle cx="24" cy="24" r="20" /><path d="M24 4 L24 24 L41.3 14 M41.3 14 L24 24 L41.3 34 M41.3 34 L24 24 L24 44 M24 44 L24 24 L6.7 34 M6.7 34 L24 24 L6.7 14 M6.7 14 L24 24 L24 4" /></svg>
                </div>
                <h1>Loading your mock interview…</h1>
            </main>
        )
    }

    const total = session.questions.length
    const current = session.currentQuestion
    const turnIndex = session.turns.length

    const run = async (action) => {
        speech.stop()
        setActionError(null)
        const { data, error } = await action()
        if (error) {
            setActionError(error)
            return
        }
        if (data.turn) {
            setLastTurn(data.turn)
            setAnswer('')
        }
    }

    const onSubmit = (e) => {
        e?.preventDefault()
        if (!answer.trim() || busy) return
        run(() => submitAnswer(sessionId, answer, turnIndex))
    }
    const onSkip = () => run(() => skipQuestion(sessionId, turnIndex))
    const onFinish = () => {
        if (!window.confirm('End the interview now? Questions you have not answered will not be scored.')) return
        run(() => finishSession(sessionId))
    }
    const onContinue = () => {
        setLastTurn(null)
        setActionError(null)
    }

    const onKeyDown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) onSubmit(e)
    }

    // progress counts finished main questions
    const doneCount = session.status === 'completed' ? total : session.currentIndex
    const showSummary = session.status === 'completed' && !lastTurn

    return (
        <div className='mock-page'>
            <header className='topbar'>
                <Brand />
                <button className='button ghost-button topbar__logout' onClick={backToReport}>
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '0.4rem' }}><path d="M19 12H5M12 19l-7-7 7-7" /></svg>
                    Back to report
                </button>
            </header>

            <div className='mock-shell rise'>
                <div className='report-head'>
                    <span className='eyebrow'>{showSummary ? 'Mock interview results' : 'Mock interview'}</span>
                    <h1>{session.title || 'Mock interview'}</h1>
                </div>

                {!showSummary && (
                    <div className='mock-progress'>
                        <div className='mock-progress__label'>
                            <span>{lastTurn ? 'Feedback' : `Question ${Math.min(doneCount + 1, total)} of ${total}`}</span>
                            <span>{doneCount}/{total} done</span>
                        </div>
                        <div className='mock-progress__track'><div className='mock-progress__fill' style={{ width: `${(doneCount / total) * 100}%` }} /></div>
                    </div>
                )}

                {showSummary && <Summary session={session} onBack={backToReport} />}

                {lastTurn && (
                    <div className='card mock-card rise'>
                        <QuestionTag kind={lastTurn.kind} type={session.questions[lastTurn.questionIndex]?.type} />
                        <p className='mock-card__question'>{lastTurn.question}</p>
                        <Feedback turn={lastTurn} />
                        <div className='mock-card__actions'>
                            <button className='button primary-button' onClick={onContinue}>
                                {session.status === 'completed' ? 'See summary' : current?.kind === 'follow_up' ? 'Answer follow-up' : 'Next question'}
                            </button>
                        </div>
                    </div>
                )}

                {!lastTurn && !showSummary && current && (
                    <form className='card mock-card' onSubmit={onSubmit} key={turnIndex}>
                        <QuestionTag kind={current.kind} type={current.type} />
                        <p className='mock-card__question'>{current.text}</p>

                        <div className='mock-answer'>
                            <textarea
                                className='mock-answer__box'
                                placeholder={speech.supported ? 'Type your answer, or use the mic to speak it…' : 'Type your answer…'}
                                value={answer}
                                onChange={(e) => setAnswer(e.target.value)}
                                onKeyDown={onKeyDown}
                                maxLength={MAX_ANSWER_CHARS}
                                disabled={busy}
                                autoFocus
                            />
                            {speech.interim && <p className='mock-answer__interim'>{speech.interim}</p>}
                            <div className='mock-answer__meta'>
                                {speech.supported && (
                                    <button
                                        type='button'
                                        className={`mock-mic ${speech.listening ? 'mock-mic--on' : ''}`}
                                        onClick={speech.listening ? speech.stop : speech.start}
                                        disabled={busy}
                                        aria-pressed={speech.listening}
                                    >
                                        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="9" y="2" width="6" height="12" rx="3" /><path d="M5 10a7 7 0 0 0 14 0" /><path d="M12 17v5" /></svg>
                                        {speech.listening ? 'Listening… tap to stop' : 'Answer by voice'}
                                    </button>
                                )}
                                <span className='mock-answer__count'>{answer.length}/{MAX_ANSWER_CHARS}</span>
                            </div>
                            {speech.error && <p className='mock-answer__hint'>{speech.error}</p>}
                        </div>

                        {actionError && (
                            <div className='notice notice--error' role='alert'><span>{actionError}</span></div>
                        )}

                        <div className='mock-card__actions'>
                            <button type='submit' className='button primary-button' disabled={busy || !answer.trim()}>
                                {busy ? 'Evaluating your answer…' : 'Submit answer'}
                            </button>
                            <button type='button' className='button ghost-button' onClick={onSkip} disabled={busy}>Skip</button>
                            <button type='button' className='mock-card__end' onClick={onFinish} disabled={busy}>End interview</button>
                        </div>
                        <p className='mock-card__tip'>Tip: Ctrl + Enter submits. {current.type === 'behavioral' && current.kind === 'main' ? 'Use STAR: Situation, Task, Action, Result.' : ''}</p>
                    </form>
                )}
            </div>
        </div>
    )
}

export default MockInterview
