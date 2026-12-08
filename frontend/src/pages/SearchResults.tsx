import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  Bookmark,
  Columns2,
  Network,
  List,
  ArrowUpRight,
  Plus,
  ShieldCheck,
  Globe,
  Image,
  Route,
  Check,
  Link2,
} from "lucide-react";
import SearchBox from "../components/SearchBox";
import SearchMap from "../components/SearchMap";
import AIAnswer from "../components/AIAnswer";
import SaveDialog from "../components/SaveDialog";
import { ErrorBox, Spinner, Empty, Modal } from "../components/UI";
import { api, post } from "../services/api";
import type { SearchData, Result, Comparison } from "../services/types";
import { useApp } from "../context/AppContext";
import {
  modes,
  focuses,
  searchLink,
  dateLabel,
  safeUrl,
} from "../utils/format";
export default function SearchResults() {
  const [params] = useSearchParams(),
    navigate = useNavigate(),
    { user, notify } = useApp();
  const q = params.get("q") || "",
    mode = params.get("mode") || "ai",
    focus = params.get("focus") || "web";
  const [data, setData] = useState<SearchData | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [refresh, setRefresh] = useState(0),
    [view, setView] = useState("list"),
    [selected, setSelected] = useState<string[]>([]),
    [comparison, setComparison] = useState<Comparison | null>(null),
    [comparing, setComparing] = useState(false),
    [saved, setSaved] = useState<string[]>([]),
    [save, setSave] = useState<{
      target: "workspaces" | "journeys";
      payload: unknown;
    } | null>(null);
  useEffect(() => {
    const c = new AbortController();
    setLoading(true);
    setData(null);
    setError("");
    setSelected([]);
    setComparison(null);
    setSaved([]);
    api<SearchData>("/search?" + new URLSearchParams({ q, mode, focus }), {
      signal: c.signal,
    })
      .then(setData)
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message);
      })
      .finally(() => {
        if (!c.signal.aborted) setLoading(false);
      });
    return () => c.abort();
  }, [q, mode, focus, refresh, user?.id]);
  function requireUser() {
    if (user) return true;
    notify("Sign in to save your research.");
    navigate("/login", { state: { from: searchLink(q, mode, focus) } });
    return false;
  }
  function openSave(target: "workspaces" | "journeys", payload: unknown) {
    if (requireUser()) setSave({ target, payload });
  }
  async function favorite(r: Result) {
    if (!requireUser()) return;
    try {
      await post("/favorites", {
        title: r.title,
        url: r.url,
        description: r.description,
      });
      setSaved((v) => [...v, r.id]);
      notify("Added to favorites.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  async function saveQuery() {
    if (!requireUser()) return;
    try {
      await post("/saved-searches", { query: q, mode, focus });
      notify("Search saved.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  function toggle(id: string) {
    setSelected((v) =>
      v.includes(id)
        ? v.filter((i) => i !== id)
        : v.length < 5
          ? [...v, id]
          : v,
    );
  }
  async function compare() {
    if (!data) return;
    setComparing(true);
    try {
      setComparison(
        await post<Comparison>("/search/compare", {
          context_id: data.context_id,
          result_ids: selected,
        }),
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setComparing(false);
    }
  }
  return (
    <div className="results-page">
      <SearchBox compact initial={q} initialMode={mode} focus={focus} />
      <div className="mode-tabs" aria-label="Search modes">
        {modes.map(([id, label]) => (
          <Link
            className={id === mode ? "active" : ""}
            key={id}
            to={searchLink(q, id, focus)}
          >
            {label}
          </Link>
        ))}
      </div>
      {loading ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} retry={() => setRefresh((x) => x + 1)} />
      ) : (
        data && (
          <>
            <div className="results-top">
              <div>
                <div className="eyebrow">
                  {mode === "research"
                    ? "DEEP RESEARCH"
                    : mode === "code"
                      ? "DEVELOPER SEARCH"
                      : mode === "news"
                        ? "NEWS SEARCH"
                        : "YOUR SEARCH"}
                </div>
                <h1>{q}</h1>
              </div>
              <div className="results-actions">
                <button className="button small" onClick={saveQuery}>
                  <Bookmark size={16} />
                  Save search
                </button>
                <button
                  className="icon-button bordered"
                  aria-label="Add search to journey"
                  onClick={() =>
                    openSave("journeys", { query: q, mode, focus })
                  }
                >
                  <Route size={19} />
                </button>
                <button
                  className="icon-button bordered"
                  aria-label="Save query to workspace"
                  onClick={() =>
                    openSave("workspaces", {
                      kind: "query",
                      title: q,
                      content: { query: q, mode, focus },
                    })
                  }
                >
                  <Plus size={19} />
                </button>
              </div>
            </div>
            <div className="notice">
              <span className="badge">
                {data.is_demo ? "DEMO" : "PROVIDER RESULTS"}
              </span>
              {data.notice}
            </div>
            {mode === "local" && (
              <p className="muted">
                Places currently uses web results. Include a city in your query;
                maps, distance, and opening hours require a local data
                integration.
              </p>
            )}
            {mode === "shopping" && (
              <p className="muted">
                Product discovery uses web results. Live price comparison and
                inventory are not integrated.
              </p>
            )}
            {mode === "research" && (
              <div className="research-outline">
                <span>01 / Define the question</span>
                <span>02 / Inspect the evidence</span>
                <span>03 / Compare perspectives</span>
                <span>04 / Save your findings</span>
              </div>
            )}
            <div className="results-layout">
              <div className="results-main">
                <div className="result-controls">
                  <label>
                    <Globe size={16} />
                    <select
                      value={focus}
                      onChange={(e) =>
                        navigate(searchLink(q, mode, e.target.value))
                      }
                      aria-label="Focus sources"
                    >
                      {focuses.map(([id, label]) => (
                        <option key={id} value={id}>
                          {label}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="segmented">
                    <button
                      className={view === "list" ? "active" : ""}
                      onClick={() => setView("list")}
                    >
                      <List size={16} />
                      Results
                    </button>
                    <button
                      className={view === "map" ? "active" : ""}
                      onClick={() => setView("map")}
                    >
                      <Network size={16} />
                      Map
                    </button>
                  </div>
                </div>
                {view === "map" && mode !== "images" ? (
                  <SearchMap query={q} branches={data.map} />
                ) : mode === "images" ? (
                  <>
                    <Empty title="A new way to look is coming.">
                      <p>
                        Image search needs an image provider integration. No
                        images have been retrieved.
                      </p>
                    </Empty>
                    <div
                      className="image-placeholders"
                      aria-label="Image grid placeholder"
                    >
                      {[0, 1, 2, 3, 4, 5].map((i) => (
                        <div key={i}>
                          <Image size={28} />
                          <span>Image API placeholder</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : data.results.length === 0 ? (
                  <Empty title="No sources found">
                    <p>Try a broader query or change your source filter.</p>
                  </Empty>
                ) : (
                  <>
                    <div className="result-count">
                      {data.results.length}{" "}
                      {data.is_demo ? "illustrative source cards" : "sources"}
                      <span>Select 2–5 to compare</span>
                    </div>
                    {data.results.map((r, i) => (
                      <article
                        className={`result-card ${mode === "code" ? "code-result" : ""}`}
                        id={"source-" + r.id}
                        key={r.id}
                      >
                        <div className="result-source">
                          <div className="source-identity">
                            <span className="source-icon">
                              {r.is_demo
                                ? String(i + 1).padStart(2, "0")
                                : r.domain[0].toUpperCase()}
                            </span>
                            <div>
                              <span>
                                {r.is_demo ? "Illustrative source" : r.domain}
                              </span>
                              <small>
                                {r.source_type}{" "}
                                {r.official ? "· Government domain" : ""}
                              </small>
                            </div>
                          </div>
                          <label className="compare-check">
                            <input
                              type="checkbox"
                              checked={selected.includes(r.id)}
                              disabled={
                                selected.length === 5 &&
                                !selected.includes(r.id)
                              }
                              onChange={() => toggle(r.id)}
                              aria-label={"Compare " + r.title}
                            />
                            <span>Compare</span>
                          </label>
                        </div>
                        <h2>
                          {r.is_demo ? (
                            r.title
                          ) : (
                            <a
                              href={safeUrl(r.url)}
                              target="_blank"
                              rel="noreferrer"
                            >
                              {r.title}
                              <ArrowUpRight size={17} />
                            </a>
                          )}
                        </h2>
                        <p>{r.description}</p>
                        <div className="result-footer">
                          <span>
                            {dateLabel(r.published_at)}
                            <span className="meta-dot">·</span>
                            {r.relevance}
                          </span>
                          <div>
                            {r.is_demo ? (
                              <button
                                className="icon-button"
                                aria-label="About this demo source"
                                onClick={() =>
                                  notify(
                                    "This card is a fixture on example.com, not a real retrieved source.",
                                  )
                                }
                              >
                                <Link2 size={16} />
                              </button>
                            ) : (
                              <a
                                className="icon-button"
                                href={safeUrl(r.url)}
                                target="_blank"
                                rel="noreferrer"
                                aria-label={"Open " + r.title}
                              >
                                <ArrowUpRight size={17} />
                              </a>
                            )}
                            <button
                              className="icon-button"
                              onClick={() => favorite(r)}
                              disabled={saved.includes(r.id)}
                              aria-label={"Favorite " + r.title}
                            >
                              {saved.includes(r.id) ? (
                                <Check size={17} />
                              ) : (
                                <Bookmark size={17} />
                              )}
                            </button>
                            <button
                              className="icon-button"
                              aria-label={"Save to workspace " + r.title}
                              onClick={() =>
                                openSave("workspaces", {
                                  kind: "link",
                                  title: r.title,
                                  content: {
                                    url: r.url,
                                    description: r.description,
                                    is_demo: r.is_demo,
                                  },
                                })
                              }
                            >
                              <Plus size={18} />
                            </button>
                          </div>
                        </div>
                      </article>
                    ))}
                  </>
                )}
                {selected.length > 0 && (
                  <div className="compare-bar">
                    <span>{selected.length} / 5 sources selected</span>
                    <button
                      className="button primary small"
                      disabled={selected.length < 2 || comparing}
                      onClick={compare}
                    >
                      <Columns2 size={16} />
                      {comparing ? "Comparing…" : "Compare sources"}
                    </button>
                    <button
                      className="icon-button"
                      onClick={() => setSelected([])}
                      aria-label="Clear selected sources"
                    >
                      ×
                    </button>
                  </div>
                )}
                <section className="next-questions">
                  <h2>Follow the next thread</h2>
                  {data.suggestions.map((s) => (
                    <Link to={searchLink(s, mode, focus)} key={s}>
                      {s}
                      <ArrowUpRight size={17} />
                    </Link>
                  ))}
                </section>
              </div>
              <aside className="research-side">
                {mode !== "quick" && mode !== "images" && (
                  <AIAnswer
                    key={data.context_id}
                    data={data}
                    onSave={(a) =>
                      openSave("workspaces", {
                        kind: "ai_note",
                        title: q + " — " + a.lens,
                        content: {
                          text: a.text,
                          points: a.points,
                          source_ids: a.source_ids,
                          sources: data.results.filter((r) =>
                            a.source_ids.includes(r.id),
                          ),
                          label: a.label,
                        },
                      })
                    }
                  />
                )}
                <section className="confidence panel">
                  <h2>
                    <ShieldCheck size={19} />
                    Source Confidence
                  </h2>
                  <p>Evidence quality, not absolute truth.</p>
                  <div className="confidence-grid">
                    <div>
                      <strong>{data.confidence.source_count}</strong>
                      <span>Retrieved sources</span>
                    </div>
                    <div>
                      <strong>{data.confidence.unique_domains}</strong>
                      <span>Unique domains</span>
                    </div>
                    <div>
                      <strong>{data.confidence.dated_sources}</strong>
                      <span>Dated sources</span>
                    </div>
                    <div>
                      <strong>{data.confidence.official_sources}</strong>
                      <span>Gov. domains</span>
                    </div>
                  </div>
                  <p className="fine-print">{data.confidence.conflicts}</p>
                  <p className="fine-print">
                    Latest supplied date:{" "}
                    {dateLabel(data.confidence.latest_publication)}
                  </p>
                  <details>
                    <summary>How to read this panel</summary>
                    <p className="fine-print">
                      {data.confidence.note}
                      {data.is_demo
                        ? " Demo cards are excluded from evidence counts."
                        : ""}
                    </p>
                  </details>
                </section>
              </aside>
            </div>
          </>
        )
      )}
      {comparison && (
        <Modal title="Source Compare" onClose={() => setComparison(null)}>
          <p className="muted">{comparison.method}</p>
          <div className="comparison-grid">
            {comparison.sources.map((s) => (
              <article key={s.id}>
                <span className="badge">{s.type}</span>
                <h3>{s.title}</h3>
                <small>{s.date}</small>
                <h4>Main claims / excerpt</h4>
                <p>{s.main_claims}</p>
                <h4>Key facts</h4>
                <p>{s.key_facts}</p>
                <h4>Distinct terms</h4>
                <p>
                  {s.distinct_terms.join(", ") ||
                    "No distinct terms in these excerpts."}
                </p>
              </article>
            ))}
          </div>
          <div className="compare-findings">
            <h3>Similarities</h3>
            <p>
              {comparison.similarities.length
                ? "Shared terms: " + comparison.similarities.join(", ")
                : "No shared significant terms found."}
            </p>
            <h3>Differences</h3>
            <p>{comparison.differences}</p>
            <h3>Possible contradictions</h3>
            <p>{comparison.contradictions}</p>
          </div>
          <button
            className="button primary"
            onClick={() => {
              setComparison(null);
              openSave("workspaces", {
                kind: "comparison",
                title: q + " — source comparison",
                content: comparison,
              });
            }}
          >
            Save comparison
          </button>
        </Modal>
      )}
      {save && <SaveDialog {...save} onClose={() => setSave(null)} />}
    </div>
  );
}
