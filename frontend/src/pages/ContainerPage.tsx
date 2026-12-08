import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  Plus,
  Pencil,
  Trash2,
  ArrowUpRight,
  Route,
  StickyNote,
  Layers,
} from "lucide-react";
import { api, patch, post, remove } from "../services/api";
import type { Container, Item } from "../services/types";
import { useApp } from "../context/AppContext";
import { ErrorBox, Spinner, Modal, Empty } from "../components/UI";
import { safeUrl, searchLink, dateLabel } from "../utils/format";
function ItemContent({ item }: { item: Item }) {
  const c = item.content || {};
  if (item.kind === "comparison") {
    const sources = Array.isArray(c.sources)
      ? (c.sources as Record<string, unknown>[])
      : [];
    return (
      <>
        <p>{String(c.method || "Saved comparison")}</p>
        {sources.map((s, i) => (
          <div className="saved-comparison" key={i}>
            <strong>{String(s.title || "Source")}</strong>
            <p>{String(s.main_claims || "")}</p>
            <small>
              {String(s.date || "")} · {String(s.type || "")}
            </small>
          </div>
        ))}
        <p>{String(c.contradictions || "")}</p>
      </>
    );
  }
  if (item.kind === "query")
    return (
      <Link
        className="text-link"
        to={searchLink(
          String(c.query || item.title),
          String(c.mode || "ai"),
          String(c.focus || "web"),
        )}
      >
        Run search <ArrowUpRight size={16} />
      </Link>
    );
  return (
    <>
      {c.is_demo === true && <span className="badge">DEMO SOURCE</span>}
      <p className="note-content">{String(c.text || c.description || "")}</p>
      {Array.isArray(c.points) &&
        (c.points as { text: string }[]).map((p, i) => <p key={i}>{p.text}</p>)}
      {c.label != null && <small>{String(c.label)}</small>}
      {safeUrl(c.url) && (
        <a
          className="text-link"
          href={safeUrl(c.url)}
          target="_blank"
          rel="noreferrer"
        >
          Open saved link <ArrowUpRight size={16} />
        </a>
      )}
      {Array.isArray(c.sources) && (
        <details>
          <summary>Supporting sources</summary>
          {(c.sources as Record<string, unknown>[]).map((s, i) => (
            <p key={i}>
              <a href={safeUrl(s.url)} target="_blank" rel="noreferrer">
                {String(s.title || "Source")}
              </a>
            </p>
          ))}
        </details>
      )}
    </>
  );
}
export default function ContainerPage({
  journey = false,
}: {
  journey?: boolean;
}) {
  const { id } = useParams(),
    { notify } = useApp(),
    path = "/" + (journey ? "journeys" : "workspaces") + "/" + id;
  const [data, setData] = useState<Container | null>(null),
    [error, setError] = useState(""),
    [revision, setRevision] = useState(0),
    [dialog, setDialog] = useState<"rename" | "add" | null>(null),
    [name, setName] = useState(""),
    [text, setText] = useState(""),
    [parent, setParent] = useState(""),
    [kind, setKind] = useState("note"),
    [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [deleting, setDeleting] = useState<number | null>(null);
  useEffect(() => {
    let active = true;
    setData(null);
    api<Container>(path)
      .then((r) => {
        if (active) {
          setData(r);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [path, revision]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      if (dialog === "rename") await patch(path, { name });
      else if (journey)
        await post(path + "/items", {
          query: name,
          mode: "ai",
          focus: "web",
          parent_id: parent ? Number(parent) : null,
        });
      else
        await post(path + "/items", {
          kind,
          title: name,
          content:
            kind === "link"
              ? { url, description: text }
              : kind === "query"
                ? { query: name, mode: "ai", focus: "web" }
                : { text },
        });
      setDialog(null);
      setRevision((x) => x + 1);
      notify("Saved.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function deleteItem() {
    try {
      await remove(path + "/items/" + deleting);
      setDeleting(null);
      setRevision((x) => x + 1);
    } catch (e) {
      notify((e as Error).message);
    }
  }
  function depth(item: Item) {
    let d = 0,
      p = item.parent_id;
    const seen = new Set<number>();
    while (p && d < 6 && !seen.has(p)) {
      seen.add(p);
      d++;
      p = data?.items.find((x) => x.id === p)?.parent_id;
    }
    return d;
  }
  return (
    <div className="container-page">
      <Link className="back-link" to={journey ? "/journeys" : "/dashboard"}>
        <ArrowLeft size={16} />
        Back to {journey ? "journeys" : "workspace"}
      </Link>
      {error ? (
        <ErrorBox message={error} retry={() => setRevision((x) => x + 1)} />
      ) : !data ? (
        <Spinner />
      ) : (
        <>
          <div className="page-heading">
            <div>
              <span className="eyebrow">
                {journey ? "SEARCH JOURNEY" : "RESEARCH WORKSPACE"}
              </span>
              <h1>{data.name}</h1>
              <p className="muted">
                {data.items.length}{" "}
                {journey ? "steps in your curiosity" : "collected ideas"} ·
                Created {dateLabel(data.created_at)}
              </p>
            </div>
            <div className="dialog-actions">
              <button
                className="button"
                onClick={() => {
                  setName(data.name);
                  setDialog("rename");
                }}
              >
                <Pencil size={16} />
                Rename
              </button>
              <button
                className="button primary"
                onClick={() => {
                  setName("");
                  setText("");
                  setUrl("");
                  setParent("");
                  setDialog("add");
                }}
              >
                <Plus size={17} />
                {journey ? "Add a search" : "Add an item"}
              </button>
            </div>
          </div>
          {!data.items.length ? (
            <Empty
              title={
                journey
                  ? "Every journey begins with a question."
                  : "An open space for your next idea."
              }
            >
              <p>
                {journey
                  ? "Add your first search, then branch into related questions."
                  : "Add a note, or save links and AI answers from a search."}
              </p>
              <Link to="/" className="button">
                Explore SAM-XR <ArrowUpRight size={16} />
              </Link>
            </Empty>
          ) : (
            <div className={journey ? "journey-list" : "workspace-grid"}>
              {data.items.map((item, i) => (
                <article
                  key={item.id}
                  className={journey ? "journey-step" : "workspace-item panel"}
                  style={
                    journey
                      ? ({ "--depth": depth(item) } as React.CSSProperties)
                      : undefined
                  }
                >
                  {journey ? (
                    <>
                      <div className="journey-number">
                        {String(i + 1).padStart(2, "0")}
                      </div>
                      <div className="journey-content">
                        <small>
                          {item.parent_id
                            ? "Branches from: " +
                              (data.items.find((x) => x.id === item.parent_id)
                                ?.query || "removed step")
                            : "Starting point"}
                        </small>
                        <h2>
                          <Link
                            to={searchLink(item.query!, item.mode, item.focus)}
                          >
                            {item.query}
                            <ArrowUpRight size={18} />
                          </Link>
                        </h2>
                        <button
                          className="text-button"
                          onClick={() => {
                            setName("");
                            setParent(String(item.id));
                            setDialog("add");
                          }}
                        >
                          Continue this branch <Plus size={14} />
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="workspace-item-type">
                        <StickyNote size={16} />
                        {item.kind?.replace("_", " ")}
                      </div>
                      <h2>{item.title}</h2>
                      <ItemContent item={item} />
                    </>
                  )}
                  <button
                    className="icon-button item-delete"
                    onClick={() => setDeleting(item.id)}
                    aria-label={"Remove " + (item.query || item.title)}
                  >
                    <Trash2 size={16} />
                  </button>
                </article>
              ))}
            </div>
          )}
        </>
      )}
      {dialog && (
        <Modal
          title={
            dialog === "rename"
              ? "Rename"
              : journey
                ? "Add a search"
                : "Add to workspace"
          }
          onClose={() => setDialog(null)}
        >
          <form onSubmit={submit} className="stack">
            {dialog === "add" && !journey && (
              <label>
                Item type
                <select value={kind} onChange={(e) => setKind(e.target.value)}>
                  <option value="note">User note</option>
                  <option value="link">Saved link</option>
                  <option value="query">Search query</option>
                </select>
              </label>
            )}
            <label>
              {dialog === "rename"
                ? "Name"
                : journey
                  ? "Search query"
                  : "Title"}
              <input
                required
                maxLength={dialog === "rename" ? 120 : 500}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </label>
            {dialog === "add" && journey && (
              <label>
                Branch from
                <select
                  value={parent}
                  onChange={(e) => setParent(e.target.value)}
                >
                  <option value="">New starting point</option>
                  {data?.items.map((i) => (
                    <option key={i.id} value={i.id}>
                      {i.query}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {dialog === "add" && !journey && kind === "link" && (
              <label>
                Link URL
                <input
                  type="url"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  required
                  maxLength={2048}
                  placeholder="https://"
                />
              </label>
            )}
            {dialog === "add" && !journey && kind !== "query" && (
              <label>
                {kind === "note" ? "Note" : "Description"}
                <textarea
                  rows={6}
                  value={text}
                  maxLength={15000}
                  onChange={(e) => setText(e.target.value)}
                  required={kind === "note"}
                />
              </label>
            )}
            <button className="button primary" disabled={busy || !name.trim()}>
              {busy ? "Saving…" : "Save"}
            </button>
          </form>
        </Modal>
      )}
      {deleting && (
        <Modal title="Remove this item?" onClose={() => setDeleting(null)}>
          <p>
            {journey
              ? "Child branches will become starting points."
              : "This item will be permanently removed."}
          </p>
          <div className="dialog-actions">
            <button className="button" onClick={() => setDeleting(null)}>
              Cancel
            </button>
            <button className="button danger" onClick={deleteItem}>
              Remove
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
