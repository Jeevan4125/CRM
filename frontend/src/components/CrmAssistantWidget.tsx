import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { BookOpen, Bot, Check, ChevronDown, MessageCircle, Plus, Send, Sparkles, Square, X } from 'lucide-react';
import { findAssistantAnswer, type AssistantAnswer } from '../lib/assistantKnowledge';
import './CrmAssistantWidget.css';

type ChatMessage = {
  id: number;
  role: 'assistant' | 'user';
  text: string;
  source?: string;
  href?: string;
};

const suggestedQuestions = [
  'How do I create a lead?',
  'How do roles and access work?',
  'Can I import spreadsheet data?',
];

const thoughtSteps = [
  'Reading your question',
  'Searching Enzo CRM guides',
  'Preparing a source-based answer',
];

function AssistantStrands() {
  return (
    <svg className="crm-assistant-strands" viewBox="0 0 96 96" aria-hidden="true">
      <defs>
        <linearGradient id="crm-assistant-strand" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="var(--assistant-strand-start)" />
          <stop offset=".48" stopColor="var(--assistant-strand-middle)" />
          <stop offset="1" stopColor="var(--assistant-strand-end)" />
        </linearGradient>
      </defs>
      <path d="M-10 48C12 15 26 15 48 48s36 33 58 0" />
      <path d="M-10 48C12 81 26 81 48 48s36-33 58 0" />
      <path d="M-6 34C17 8 32 21 49 49s31 39 53 13" />
      <path d="M-6 62C17 88 32 75 49 47s31-39 53-13" />
      <path d="M-6 48c18-16 32-16 54 0s35 16 54 0" />
    </svg>
  );
}

function AssistantThinking({ step, elapsed }: { step: number; elapsed: number }) {
  const [detailsOpen, setDetailsOpen] = useState(true);

  return (
    <div className="crm-assistant-thinking" aria-live="polite">
      <button
        type="button"
        className="crm-assistant-thinking-head"
        aria-expanded={detailsOpen}
        onClick={() => setDetailsOpen((open) => !open)}
      >
        <Sparkles size={15} className="crm-assistant-thinking-sparkle" aria-hidden="true" />
        <span>Thinking through your question</span>
        <span className="crm-assistant-thinking-time">{(elapsed / 1000).toFixed(1)}s</span>
        <ChevronDown size={14} className={detailsOpen ? 'is-expanded' : ''} aria-hidden="true" />
      </button>
      {detailsOpen && (
        <ol className="crm-assistant-thinking-steps">
          {thoughtSteps.map((label, index) => (
            <li key={label} className={index < step ? 'is-done' : index === step ? 'is-active' : ''}>
              <span className="crm-assistant-step-mark" aria-hidden="true">
                {index < step ? <Check size={11} /> : <i />}
              </span>
              {label}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}

export function CrmAssistantWidget() {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState('');
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [activeStep, setActiveStep] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 0,
      role: 'assistant',
      text: 'Hi! I can help you find information about Enzo CRM features, modules, account setup, access, and published guides. I search the site content locally and can’t see private workspace records.',
    },
  ]);
  const nextId = useRef(1);
  const pendingAnswer = useRef<AssistantAnswer | null>(null);
  const responseTimer = useRef<number | null>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const messageListRef = useRef<HTMLDivElement>(null);
  const widgetRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus({ preventScroll: true });
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handleOutsidePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !widgetRef.current?.contains(event.target)) {
        setOpen(false);
        setSourcesOpen(false);
      }
    };

    document.addEventListener('pointerdown', handleOutsidePointerDown);
    return () => document.removeEventListener('pointerdown', handleOutsidePointerDown);
  }, [open]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) return;
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 110)}px`;
    input.style.overflowY = input.scrollHeight > 110 ? 'auto' : 'hidden';
  }, [draft, open]);

  useEffect(() => {
    if (!busy) return;
    const startedAt = performance.now();
    const interval = window.setInterval(() => {
      setElapsed(performance.now() - startedAt);
      setActiveStep((current) => Math.min(thoughtSteps.length - 1, current + 1));
    }, 350);
    return () => window.clearInterval(interval);
  }, [busy]);

  useEffect(() => {
    if (!messageListRef.current) return;
    messageListRef.current.scrollTop = messageListRef.current.scrollHeight;
  }, [messages, busy, open]);

  useEffect(() => () => {
    if (responseTimer.current !== null) window.clearTimeout(responseTimer.current);
  }, []);

  const submitQuestion = (question: string) => {
    const text = question.trim();
    if (!text || busy) return;

    setMessages((current) => [...current, { id: nextId.current++, role: 'user', text }]);
    setDraft('');
    setSourcesOpen(false);
    pendingAnswer.current = findAssistantAnswer(text);
    setBusy(true);
    setActiveStep(0);
    setElapsed(0);
    responseTimer.current = window.setTimeout(() => {
      const answer = pendingAnswer.current;
      if (!answer) return;
      setMessages((current) => [
        ...current,
        {
          id: nextId.current++,
          role: 'assistant',
          text: answer.text,
          source: answer.source,
          href: answer.href,
        },
      ]);
      pendingAnswer.current = null;
      responseTimer.current = null;
      setBusy(false);
    }, 1050);
  };

  const stopAnswer = () => {
    if (responseTimer.current !== null) window.clearTimeout(responseTimer.current);
    responseTimer.current = null;
    pendingAnswer.current = null;
    setBusy(false);
    setMessages((current) => [
      ...current,
      {
        id: nextId.current++,
        role: 'assistant',
        text: 'I stopped looking that up. Ask another question whenever you’re ready.',
      },
    ]);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    submitQuestion(draft);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (event.key === 'Escape' && sourcesOpen) {
      setSourcesOpen(false);
      return;
    }
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submitQuestion(draft);
    }
  };

  return (
    <div ref={widgetRef} className={`crm-assistant-widget ${open ? 'is-open' : ''}`}>
      {open && (
        <section className="crm-assistant-panel" aria-label="Enzo CRM assistant">
          <header className="crm-assistant-header">
            <div className="crm-assistant-mark">
              <AssistantStrands />
              <Bot size={19} aria-hidden="true" />
            </div>
            <div className="crm-assistant-heading">
              <strong>Ask Enzo</strong>
              <span>Answers from Enzo CRM guides</span>
            </div>
            <button type="button" className="crm-assistant-close" onClick={() => setOpen(false)} aria-label="Close assistant">
              <X size={18} />
            </button>
          </header>

          <div className="crm-assistant-messages" ref={messageListRef} role="log" aria-live="polite" aria-relevant="additions">
            {messages.map((message) => (
              <article className={`crm-assistant-message is-${message.role}`} key={message.id}>
                <p>{message.text}</p>
                {message.source && (
                  <div className="crm-assistant-source">
                    <span>Source: {message.source}</span>
                    {message.href && <a href={message.href} target="_blank" rel="noopener noreferrer">Open guide</a>}
                  </div>
                )}
              </article>
            ))}

            {messages.length === 1 && !busy && (
              <div className="crm-assistant-suggestions" aria-label="Suggested questions">
                {suggestedQuestions.map((question) => (
                  <button type="button" key={question} onClick={() => submitQuestion(question)}>{question}</button>
                ))}
              </div>
            )}

            {busy && <AssistantThinking step={activeStep} elapsed={elapsed} />}
          </div>

          <div className="crm-assistant-disclaimer">
            Answers use published CRM help content, not live workspace data.
          </div>
          <form className={`crm-assistant-composer ${draft.trim() ? 'has-draft' : ''}`} onSubmit={handleSubmit}>
            <textarea
              ref={inputRef}
              value={draft}
              rows={1}
              maxLength={1000}
              placeholder="Ask Enzo anything..."
              aria-label="Ask the Enzo CRM assistant"
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={handleKeyDown}
            />
            <div className="crm-assistant-composer-bar">
              <button
                type="button"
                className="crm-assistant-source-toggle"
                aria-label="View assistant sources"
                aria-expanded={sourcesOpen}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => setSourcesOpen((current) => !current)}
              >
                <Plus size={16} aria-hidden="true" />
              </button>
              <span className="crm-assistant-composer-hint">Enzo CRM guides · Shift + Enter for a new line</span>
              <button
                type="button"
                className="crm-assistant-send"
                disabled={!draft.trim() && !busy}
                aria-label={busy ? 'Stop answering' : 'Send question'}
                onMouseDown={(event) => event.preventDefault()}
                onClick={busy ? stopAnswer : () => submitQuestion(draft)}
              >
                {busy ? <Square size={13} aria-hidden="true" /> : <Send size={16} aria-hidden="true" />}
              </button>
            </div>
            {sourcesOpen && (
              <div className="crm-assistant-source-menu" role="dialog" aria-label="Assistant sources">
                <div className="crm-assistant-source-option">
                  <BookOpen size={16} aria-hidden="true" />
                  <span>
                    <strong>Published CRM guides</strong>
                    <small>Website and module documentation</small>
                  </span>
                  <Check size={15} aria-label="Selected" />
                </div>
                <p>This assistant can’t search the web, read uploads, or access live workspace records.</p>
                <a href="/resources/faq" target="_blank" rel="noopener noreferrer" onClick={() => setSourcesOpen(false)}>Browse help guides</a>
              </div>
            )}
          </form>
        </section>
      )}

      <button
        type="button"
        className={`crm-assistant-launcher ${open ? 'is-open' : ''}`}
        data-tour-target="assistant"
        aria-label={open ? 'Close Enzo assistant' : 'Open Enzo assistant'}
        aria-expanded={open}
        onClick={() => setOpen((current) => !current)}
      >
        {open ? <X size={21} aria-hidden="true" /> : <><AssistantStrands /><MessageCircle size={21} aria-hidden="true" /></>}
      </button>
    </div>
  );
}
