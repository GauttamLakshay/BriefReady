import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import type { ReviewRequest } from '../contracts'
import { requestSchema } from '../contracts'
import type { Controller, Local } from './session'
import { Icon } from './Icon'
import request from './art/request.webp'
import crane from './art/crane.webp'

const sample = 'I need a bakery website where people can order online. Can we launch soon?'
export function Request({
  value,
  change,
  analyze,
}: {
  value: string
  change: (s: string) => void
  analyze: () => string | undefined
}) {
  const [error, setError] = useState('')
  const input = useRef<HTMLTextAreaElement>(null)
  const count = Array.from(value).length
  function update(text: string) {
    change(text)
    setError('')
  }
  function replace(text: string) {
    if (value && text !== value && !confirm('Replace the text in the request field?')) return
    update(text)
    input.current?.focus()
  }
  async function paste() {
    try {
      const text = await navigator.clipboard.readText()
      if (!text) throw new Error()
      if (input.current && input.current.value === value) replace(text)
    } catch {
      setError('Paste directly into the request field.')
      input.current?.focus()
    }
  }
  function submit() {
    const message = analyze()
    if (message) {
      setError(message)
      input.current?.focus()
    }
  }
  return (
    <section className="request">
      <h1>
        <img src={request} alt="What did the client send?" />
      </h1>
      <p>Turn a rough request into a clear project brief.</p>
      <img className="crane" src={crane} alt="" />
      <div className="composer paper">
        <textarea
          aria-label="Client request"
          aria-describedby="request-status count privacy"
          ref={input}
          value={value}
          placeholder="Paste a client email, message, or rough notes..."
          onChange={(e) => update(e.target.value)}
        />
        <div className="actions">
          <button onClick={paste}>
            <Icon name="paste" />
            Paste
          </button>
          <i />
          <button aria-label="Use an example" onClick={() => replace(sample)}>
            <Icon name="file" />
            Try an example
          </button>
          <button className="primary" onClick={submit}>
            Analyze request
            <Icon name="arrow" />
          </button>
        </div>
      </div>
      <footer>
        <span title="Your draft clears on refresh.">
          <Icon name="shield" />
          Local analysis
        </span>
        <span id="request-status" role="status">
          {count > 6000 ? 'Limit the request to 6,000 characters.' : error}
        </span>
        <span id="count">{count.toLocaleString('en-US')} / 6,000</span>
      </footer>
      <span id="privacy" hidden>
        Your draft stays in this tab and clears on refresh.
      </span>
    </section>
  )
}

export function Dialog({
  title,
  close,
  children,
}: {
  title: string
  close: () => void
  children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current!
    d.showModal()
    return () => d.close()
  }, [])
  return (
    <dialog aria-label={title} ref={ref} onCancel={close}>
      <button className="dismiss" aria-label="Close" onClick={close}>
        <Icon name="close" />
      </button>
      <h2>{title}</h2>
      {children}
    </dialog>
  )
}
export function Copy({
  label,
  text,
  primary = false,
}: {
  label: string
  text: string
  primary?: boolean
}) {
  const [fallback, setFallback] = useState(false)
  const [copied, setCopied] = useState('')
  useEffect(() => {
    if (copied) {
      const timer = setTimeout(() => setCopied(''), 1500)
      return () => clearTimeout(timer)
    }
  }, [copied])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setCopied(text)
    } catch {
      setFallback(true)
    }
  }
  return (
    <>
      <button
        className={primary ? 'primary copy' : 'copy'}
        disabled={!text.trim()}
        onClick={copy}
        aria-label={label}
      >
        <Icon name={primary ? 'copy' : 'question'} />
        <span aria-live="polite">{copied && copied === text ? 'Copied' : label}</span>
      </button>
      {!text.trim() && <span className="hint">Nothing to copy yet.</span>}
      {fallback && (
        <Dialog title="Copy manually" close={() => setFallback(false)}>
          <p>Select the text below and copy it manually.</p>
          <textarea readOnly aria-label="Text to copy" value={text} onFocus={(e) => e.target.select()} />
        </Dialog>
      )}
    </>
  )
}

export function Consent({
  local,
  controller,
  close,
}: {
  local: Local
  controller: Controller
  close: () => void
}) {
  const [clauses, edit] = useState(local.masked ?? [])
  const [consent, agree] = useState(false)
  const [requestId] = useState(() => crypto.randomUUID())
  const request: ReviewRequest = {
    version: 1,
    requestId,
    revision: local.doc.revision,
    consent: true,
    clauses,
  }
  const payload = JSON.stringify(request)
  const valid =
    requestSchema.safeParse(request).success && new TextEncoder().encode(payload).length <= 40960
  return (
    <Dialog title="Review masked text" close={close}>
      <p>
        Only this preview goes to Cloudflare Workers AI. Masking may miss private details. Redact them
        before sending.
      </p>
      {clauses.map((c, i) => (
        <label key={c.id}>
          {c.id}
          {c.headingId ? ' · Heading ' + c.headingId : ''}
          <textarea
            value={c.text}
            onChange={(e) => {
              agree(false)
              edit(clauses.map((row, j) => (j === i ? { ...row, text: e.target.value } : row)))
            }}
          />
        </label>
      ))}
      <details>
        <summary>Exact request</summary>
        <pre>{payload}</pre>
      </details>
      {!valid && <p role="alert">Check for empty clauses or an oversized request.</p>}
      <label>
        <input type="checkbox" checked={consent} onChange={(e) => agree(e.target.checked)} /> I approve
        sending this masked preview.
      </label>
      <div className="toolbar">
        <button onClick={close}>Stay local</button>
        <button
          className="primary"
          disabled={!valid || !consent}
          onClick={() => {
            void controller.send(request)
            close()
          }}
        >
          Send preview
        </button>
      </div>
    </Dialog>
  )
}
