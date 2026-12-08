import { useEffect, useState } from "react";
import { Sparkles, Bookmark, Send, ChevronDown } from "lucide-react";
import { api, post } from "../services/api";
import type { Answer, SearchData } from "../services/types";
import { lenses } from "../utils/format";
import { ErrorBox, Spinner } from "./UI";
export default function AIAnswer({
  data,
  onSave,
}: {
  data: SearchData;
  onSave: (a: Answer) => void;
}) {
  const [lens, setLens] = useState(
      data.mode === "research"
        ? "Expert Explanation"
        : data.mode === "code"
          ? "Technical Explanation"
          : lenses[0],
    ),
    [answer, setAnswer] = useState<Answer | null>(null),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [question, setQuestion] = useState(""),
    [chat, setChat] = useState<{ q: string; a: Answer }[]>([]),
    [asking, setAsking] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    setBusy(true);
    setError("");
    api<Answer>("/ai/answer", {
      method: "POST",
      body: JSON.stringify({ context_id: data.context_id, lens }),
      signal: controller.signal,
    })
      .then(setAnswer)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!controller.signal.aborted) setBusy(false);
      });
    return () => controller.abort();
  }, [data.context_id, lens]);
  async function ask(e: React.FormEvent) {
    e.preventDefault();
    if (!question.trim() || asking) return;
    setAsking(true);
    setError("");
    try {
      const a = await post<Answer>("/ai/answer", {
        context_id: data.context_id,
        lens,
        question: question.trim(),
      });
      setChat((v) => [...v, { q: question.trim(), a }]);
      setQuestion("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setAsking(false);
    }
  }
  return (
    <section className="ai-panel panel">
      <div className="ai-heading">
        <div>
          <span className="ai-symbol">
            <Sparkles size={20} />
          </span>
          <h2>SAM-XR Answer</h2>
        </div>
        <span className="ai-label">{data.is_demo ? "DEMO" : "SYNTHESIS"}</span>
      </div>
      <label className="lens-control">
        <span>SAM-XR Lens</span>
        <select
          value={lens}
          onChange={(e) => setLens(e.target.value)}
          aria-label="SAM-XR Lens"
        >
          {lenses.map((l) => (
            <option key={l}>{l}</option>
          ))}
        </select>
      </label>
      {error && <ErrorBox message={error} />}
      <details open className="answer-details">
        <summary>
          View answer <ChevronDown size={16} />
        </summary>
        {busy ? (
          <Spinner />
        ) : (
          answer && (
            <>
              <p className="answer-text">{answer.text}</p>
              {answer.points.length > 0 && (
                <div className="answer-points">
                  {answer.points.map((p, i) => (
                    <div key={i}>
                      <span>{String(i + 1).padStart(2, "0")}</span>
                      <p>
                        {p.text}{" "}
                        {p.source_ids.map((id) => (
                          <a
                            className="citation"
                            key={id}
                            href={"#source-" + id}
                          >
                            [{id}]
                          </a>
                        ))}
                      </p>
                    </div>
                  ))}
                </div>
              )}
              <div className="source-pills">
                {answer.source_ids.map((id) => (
                  <a href={"#source-" + id} key={id}>
                    Source {id}
                  </a>
                ))}
              </div>
              <div className="answer-footer">
                <span>{answer.label}</span>
                <button
                  className="icon-button"
                  onClick={() => onSave(answer)}
                  aria-label="Save AI note"
                >
                  <Bookmark size={17} />
                </button>
              </div>
            </>
          )
        )}
      </details>
      <div className="ask-nail">
        <h3>Keep the conversation going</h3>
        {chat.map((c, i) => (
          <div className="chat-turn" key={i}>
            <strong>{c.q}</strong>
            <p>{c.a.text}</p>
          </div>
        ))}
        <form onSubmit={ask}>
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask SAM-XR a follow-up…"
            aria-label="Follow-up question"
            maxLength={1000}
            required
          />
          <button
            className="icon-button"
            disabled={asking || !question.trim()}
            aria-label="Send follow-up"
          >
            <Send size={18} />
          </button>
        </form>
        <span className="fine-print">
          Temporary context · expires after 30 minutes
        </span>
      </div>
    </section>
  );
}
