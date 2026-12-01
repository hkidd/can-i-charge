'use client'

import { useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import Header from '@/components/Header'

export default function SupportPage() {
    const [feedbackEmail, setFeedbackEmail] = useState('')
    const [feedbackMessage, setFeedbackMessage] = useState('')
    const [feedbackSubmitting, setFeedbackSubmitting] = useState(false)
    const [feedbackSuccess, setFeedbackSuccess] = useState(false)
    const [feedbackError, setFeedbackError] = useState('')

    const handleFeedbackSubmit = async (e: React.FormEvent) => {
        e.preventDefault()
        setFeedbackSubmitting(true)
        setFeedbackError('')
        setFeedbackSuccess(false)

        try {
            const response = await fetch('/api/feedback', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    email: feedbackEmail,
                    message: feedbackMessage
                })
            })

            const data = await response.json()
            if (!response.ok) throw new Error(data.error || 'Failed to submit')

            setFeedbackSuccess(true)
            setFeedbackEmail('')
            setFeedbackMessage('')
        } catch (err) {
            setFeedbackError(
                err instanceof Error ? err.message : 'Failed to submit feedback'
            )
        } finally {
            setFeedbackSubmitting(false)
        }
    }

    const fieldStyle =
        'mt-2 block w-full rounded-md border border-stone-500 bg-brand-panel px-4 py-3 text-base'

    return (
        <div className='scrollable-page brand-page'>
            <Header currentPage='support' />
            <main className='mx-auto max-w-5xl px-6 pb-20 pt-28 md:pt-36'>
                <h1 className='text-4xl font-semibold tracking-tight sm:text-6xl'>
                    Support the project
                </h1>
                <div className='mt-8 grid gap-10 border-t border-stone-600 pt-8 md:grid-cols-2 md:gap-16'>
                    <section aria-label='About the project'>
                        <p className='max-w-md text-lg leading-relaxed'>
                            I’m Harrison. I built Can I Charge? to see where EV
                            drivers still have a hard time finding a public
                            charger.
                        </p>
                        <p className='mt-4 max-w-md leading-relaxed text-stone-300'>
                            I maintain the map myself. If it’s been useful to
                            you, a coffee helps cover hosting and data costs.
                        </p>
                        <a
                            href='https://buymeacoffee.com/harrisonkidd'
                            target='_blank'
                            rel='noopener noreferrer'
                            className='mt-5 inline-flex items-center gap-2 rounded-md border border-stone-500 px-4 py-2.5 font-semibold text-brand-accent hover:border-brand-accent active:translate-y-px'
                        >
                            Buy me a coffee{' '}
                            <ArrowUpRight aria-hidden='true' size={16} />
                        </a>
                        <div className='mt-8 border-t border-stone-600 pt-5'>
                            <h2 className='font-semibold'>
                                Thinking About Ordering a Rivian?
                            </h2>
                            <p className='mt-2 max-w-md text-sm leading-relaxed text-stone-300'>
                                If you use my referral when ordering a new
                                Rivian, we can both earn rewards!
                            </p>
                            <a
                                href='https://rivian.com/configurations/list?reprCode=HARRISON19045910'
                                target='_blank'
                                rel='noopener noreferrer'
                                className='mt-3 inline-flex items-center gap-1.5 text-sm text-brand-accent underline underline-offset-4'
                            >
                                Rivian referral link{' '}
                                <ArrowUpRight aria-hidden='true' size={15} />
                            </a>
                        </div>
                    </section>
                    <section id='feedback' className='scroll-mt-24'>
                        <h2 className='text-2xl font-semibold'>
                            Send me a note
                        </h2>
                        <p className='mt-2 text-stone-300'>
                            Found a station that’s missing or a score that looks
                            off? Include the place name so I can look it up.
                        </p>
                        <form
                            onSubmit={handleFeedbackSubmit}
                            className='mt-5 space-y-4'
                        >
                            <label className='block text-sm'>
                                Message
                                <textarea
                                    className={fieldStyle}
                                    rows={4}
                                    maxLength={5000}
                                    required
                                    value={feedbackMessage}
                                    onChange={(e) => {
                                        setFeedbackSuccess(false)
                                        setFeedbackMessage(e.target.value)
                                    }}
                                />
                            </label>
                            <label className='block text-sm'>
                                Email{' '}
                                <span className='text-stone-400'>
                                    (optional, for a reply)
                                </span>
                                <input
                                    className={fieldStyle}
                                    type='email'
                                    autoComplete='email'
                                    value={feedbackEmail}
                                    onChange={(e) =>
                                        setFeedbackEmail(e.target.value)
                                    }
                                />
                            </label>
                            <button
                                type='submit'
                                disabled={
                                    feedbackSubmitting ||
                                    !feedbackMessage.trim()
                                }
                                className='rounded-md bg-brand-accent px-5 py-2.5 font-semibold text-brand-ink hover:bg-amber-200 active:translate-y-px disabled:opacity-50'
                            >
                                {feedbackSubmitting
                                    ? 'Sending…'
                                    : 'Send message'}
                            </button>
                            {feedbackSuccess && (
                                <p role='status'>
                                    Thanks for the note. I’ve received your
                                    message.
                                </p>
                            )}
                            {feedbackError && (
                                <p role='alert' className='text-red-300'>
                                    {feedbackError}
                                </p>
                            )}
                        </form>
                    </section>
                </div>
            </main>
        </div>
    )
}
