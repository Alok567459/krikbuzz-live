import { useRef, useState } from 'react';
import { askMatchQuestion } from '../../services/api.js';
import { Badge } from '../ui/Badge.jsx';
import { Button } from '../ui/Button.jsx';
import { Card } from '../ui/Card.jsx';

const SUGGESTED_QUESTIONS = [
  'What is the current score?',
  'How many wickets have fallen?',
  'What is the current run rate?',
  'How many runs were scored in the last over?',
  'How many sixes have been hit?',
  'Which innings is currently active?',
  'Who is the top scorer?',
];

export function AskMatchPanel({ matchId }) {
  const [question, setQuestion] = useState('');
  const [lastQuestion, setLastQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [speakAnswer, setSpeakAnswer] = useState(false);

  const recognitionRef = useRef(null);
  const SpeechRecognitionImpl =
    typeof window !== 'undefined'
      ? window.SpeechRecognition || window.webkitSpeechRecognition
      : null;
  const speechSynthesisSupported =
    typeof window !== 'undefined' && 'speechSynthesis' in window;

  async function submitQuestion(qText) {
    const trimmed = qText.trim();
    if (!trimmed || !matchId) return;

    setLoading(true);
    setError('');
    setLastQuestion(trimmed);

    try {
      const data = await askMatchQuestion(matchId, trimmed);
      const reply = data.answer ?? '';
      setAnswer(reply);

      if (speakAnswer && speechSynthesisSupported && reply) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(reply);
        window.speechSynthesis.speak(utterance);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to get match answer');
      setAnswer('');
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    submitQuestion(question);
  }

  function handleVoiceInput() {
    if (!SpeechRecognitionImpl) return;

    if (isListening && recognitionRef.current) {
      recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const recognition = new SpeechRecognitionImpl();
    recognition.lang = 'en-US';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim() || '';
      if (transcript) {
        setQuestion(transcript);
        submitQuestion(transcript);
      }
    };

    recognition.onerror = () => {
      setError('Voice recognition failed or microphone permission denied.');
      setIsListening(false);
    };

    recognition.onend = () => {
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    setError('');
    setIsListening(true);
    recognition.start();
  }

  return (
    <Card className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h3 className="text-base font-semibold text-white">Ask the Match (AI)</h3>
          <p className="text-xs text-slate-400">
            Grounded strictly in live PostgreSQL match records — never invents stats.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {speechSynthesisSupported ? (
            <label className="flex cursor-pointer items-center gap-1.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={speakAnswer}
                onChange={(e) => setSpeakAnswer(e.target.checked)}
                className="rounded border-slate-700 bg-slate-950"
              />
              Speak Answer
            </label>
          ) : null}
          <Badge variant="success">Grounded AI</Badge>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex flex-col gap-2 sm:flex-row">
        <input
          type="text"
          maxLength={300}
          aria-label="Ask a cricket question"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          placeholder="Ask about score, wickets, run rate, last over..."
          className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white placeholder-slate-500 focus:border-emerald-500 focus:outline-none"
        />
        {SpeechRecognitionImpl ? (
          <Button
            type="button"
            variant="secondary"
            onClick={handleVoiceInput}
            aria-label={isListening ? 'Stop voice input' : 'Ask using voice'}
          >
            {isListening ? 'Listening...' : 'Voice Ask'}
          </Button>
        ) : null}
        <Button type="submit" disabled={loading || !question.trim()}>
          {loading ? 'Analyzing...' : 'Ask AI'}
        </Button>
      </form>

      <div>
        <p className="mb-2 text-xs font-medium uppercase tracking-wider text-slate-400">
          Suggested Questions
        </p>
        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => {
                setQuestion(q);
                submitQuestion(q);
              }}
              className="rounded-full border border-slate-700 bg-slate-950/70 px-3 py-1 text-xs text-slate-300 transition-colors hover:border-emerald-500/50 hover:text-emerald-300 disabled:opacity-50"
            >
              {q}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="rounded-lg border border-slate-800 bg-slate-950/60 p-4 text-xs text-slate-300">
          Querying match database and generating grounded answer...
        </div>
      ) : error ? (
        <div
          role="alert"
          className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-3 text-xs text-rose-300"
        >
          {error}
        </div>
      ) : answer ? (
        <div className="space-y-1.5 rounded-lg border border-emerald-500/30 bg-slate-950/70 p-4">
          <p className="text-xs font-medium text-emerald-400">Q: {lastQuestion}</p>
          <p className="text-sm text-slate-100">{answer}</p>
        </div>
      ) : (
        <div className="rounded-lg border border-dashed border-slate-800 p-4 text-center text-xs text-slate-500">
          Ask a question by typing or using Voice Ask above to inspect live match statistics.
        </div>
      )}
    </Card>
  );
}
