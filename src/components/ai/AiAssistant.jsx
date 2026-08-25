import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from '../../hooks/useAuth.js'
import { sendChatMessage, AiChatError, isSendableText } from '../../lib/aiChatClient.js'
import { saveAiExchange } from '../../lib/aiChatStore.js'
import { AI_PANEL_ID, onAiAssistantCloseRequest, hapticLight, hapticMedium } from '../../lib/native.js'
import { CloseIcon, MessageCircleIcon, PlusIcon, SendIcon } from '../icons.jsx'
import styles from './AiAssistant.module.css'

const MAX_MESSAGE_CHARS = 4000

const WELCOME =
  'Hi! I am Hub Assist, your study companion. Ask me about universities, TVET colleges, admission requirements or study tips.'

const SUGGESTIONS = [
  'Which universities are listed here?',
  'What are the requirements to study medicine?',
  'Give me tips to prepare for the entrance exam.',
]

let messageIdCounter = 0
function nextMessageId() {
  messageIdCounter += 1
  return messageIdCounter
}

export default function AiAssistant() {
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState(null)

  const launcherRef = useRef(null)
  const panelRef = useRef(null)
  const inputRef = useRef(null)
  const listRef = useRef(null)
  const conversationIdRef = useRef(null)

  const canSend = !sending && isSendableText(input)

  // Keep the newest message in view.
  useEffect(() => {
    if (!open) return undefined
    const list = listRef.current
    if (!list) return undefined
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    list.scrollTo({ top: list.scrollHeight, behavior: reduceMotion ? 'auto' : 'smooth' })
  }, [messages, sending, open])

  const closePanel = useCallback(() => {
    setOpen(false)
    setError(null)
    launcherRef.current?.focus()
  }, [])

  // Escape closes the panel when focus is inside it; the native back button
  // dispatches a close request from src/lib/native.js.
  useEffect(() => {
    if (!open) return undefined
    function handleKeyDown(event) {
      if (event.key === 'Escape' && panelRef.current?.contains(event.target)) {
        event.stopPropagation()
        closePanel()
      }
    }
    document.addEventListener('keydown', handleKeyDown)
    const unsubscribe = onAiAssistantCloseRequest(closePanel)
    return () => {
      document.removeEventListener('keydown', handleKeyDown)
      unsubscribe()
    }
  }, [open, closePanel])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const startNewConversation = useCallback(() => {
    setMessages([])
    setInput('')
    setError(null)
    setSending(false)
    conversationIdRef.current = null
    inputRef.current?.focus()
  }, [])

  const sendMessage = useCallback(
    async (rawText) => {
      const text = rawText.trim()
      if (!text || sending) return
      hapticMedium()

      setError(null)
      setInput('')
      const history = [...messages, { id: nextMessageId(), role: 'user', content: text }]
      setMessages(history)
      setSending(true)

      try {
        const reply = await sendChatMessage({ messages: history })
        setMessages((current) => [...current, { id: nextMessageId(), role: 'assistant', content: reply }])
        setSending(false)

        if (user) {
          saveAiExchange({
            userId: user.id,
            conversationId: conversationIdRef.current,
            userText: text,
            assistantText: reply,
          }).then((id) => {
            if (id) conversationIdRef.current = id
          })
        }
      } catch (caught) {
        setSending(false)
        const message =
          caught instanceof AiChatError
            ? caught.message
            : 'Something went wrong while contacting the assistant. Please try again.'
        setError(message)
        inputRef.current?.focus()
      }
    },
    [messages, sending, user],
  )

  function handleInputKeyDown(event) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault()
      if (canSend) sendMessage(input)
    }
  }

  function handleSuggestion(suggestion) {
    if (!sending) sendMessage(suggestion)
  }

  const showWelcome = messages.length === 0 && !sending
  const headerStatus = useMemo(
    () => (user ? 'Signed in - chats are saved to your account' : 'Guest mode - history stays in this window'),
    [user],
  )

  return (
    <>
      <button
        type="button"
        ref={launcherRef}
        className={styles.launcher}
        onClick={() => { hapticLight(); setOpen((current) => !current) }}
        aria-expanded={open}
        aria-controls="ai-assistant-panel"
        aria-label={open ? 'Close AI assistant' : 'Open AI assistant'}
      >
        {open ? <CloseIcon /> : <MessageCircleIcon />}
      </button>

      {open && (
        <section
          id={AI_PANEL_ID}
          ref={panelRef}
          className={styles.panel}
          role="dialog"
          aria-modal="false"
          aria-label="AI study assistant"
        >
          <header className={styles.header}>
            <div className={styles.headerText}>
              <h2 className={styles.title}>Hub Assist</h2>
              <p className={styles.status}>{headerStatus}</p>
            </div>
            <div className={styles.headerActions}>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={startNewConversation}
                disabled={messages.length === 0 && !error}
                aria-label="Start a new conversation"
                title="New conversation"
              >
                <PlusIcon size={18} />
              </button>
              <button
                type="button"
                className={styles.iconBtn}
                onClick={closePanel}
                aria-label="Close AI assistant"
                title="Close"
              >
                <CloseIcon size={18} />
              </button>
            </div>
          </header>

          <div className={styles.messages} ref={listRef} role="log" aria-live="polite" aria-label="Chat messages">
            {showWelcome ? (
              <div>
                <ChatBubble role="assistant" content={WELCOME} />
                <div className={styles.suggestions} role="group" aria-label="Suggested questions">
                  {SUGGESTIONS.map((suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      className={styles.suggestion}
                      onClick={() => handleSuggestion(suggestion)}
                      disabled={sending}
                    >
                      {suggestion}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((message) => <ChatBubble key={message.id} role={message.role} content={message.content} />)
            )}

            {sending && (
              <ChatBubble role="assistant">
                <span className={styles.typing} aria-label="Assistant is typing">
                  <span />
                  <span />
                  <span />
                </span>
              </ChatBubble>
            )}

            {error && (
              <div className={styles.errorBanner} role="alert">
                {error}
              </div>
            )}
          </div>

          <form
            className={styles.composer}
            onSubmit={(event) => {
              event.preventDefault()
              if (canSend) sendMessage(input)
            }}
          >
            <label className={styles.visuallyHiddenLabel} htmlFor="ai-chat-input">
              Type your message to the AI assistant
            </label>
            <textarea
              id="ai-chat-input"
              ref={inputRef}
              className={styles.input}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Ask about institutions, admissions or studying..."
              rows={1}
              maxLength={MAX_MESSAGE_CHARS}
              disabled={sending}
            />
            <button
              type="submit"
              className={styles.sendBtn}
              disabled={!canSend}
              aria-label="Send message"
              title="Send (Enter)"
            >
              <SendIcon size={18} />
            </button>
          </form>
          <p className={styles.hint}>Enter to send - Shift+Enter for a new line</p>
        </section>
      )}
    </>
  )
}

function ChatBubble({ role, content, children }) {
  const isUser = role === 'user'
  return (
    <div className={`${styles.bubbleRow} ${isUser ? styles.rowUser : styles.rowAssistant}`}>
      <div className={`${styles.bubble} ${isUser ? styles.bubbleUser : styles.bubbleAssistant}`}>
        {content ?? children}
      </div>
    </div>
  )
}
