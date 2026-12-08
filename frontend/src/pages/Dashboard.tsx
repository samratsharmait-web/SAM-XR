import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Plus,
  ArrowUpRight,
  Clock,
  Bookmark,
  Route,
  Layers,
  Trash2,
  Star,
  Search,
} from "lucide-react";
import { api, post, remove } from "../services/api";
import type { Item } from "../services/types";
import { useApp } from "../context/AppContext";
import { ErrorBox, Spinner, Modal, Empty } from "../components/UI";
import { dateLabel, safeUrl, searchLink } from "../utils/format";
export default function Dashboard({
  section = "all",
}: {
  section?: "all" | "journeys" | "saved";
}) {
  const { user, notify } = useApp(),
    navigate = useNavigate();
  const [data, setData] = useState<Record<string, Item[]>>({}),
    [usage, setUsage] = useState<Record<string, number>>({}),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(true),
    [revision, setRevision] = useState(0),
    [create, setCreate] = useState<"journeys" | "workspaces" | null>(null),
    [name, setName] = useState(""),
    [saving, setSaving] = useState(false),
    [confirm, setConfirm] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    setBusy(true);
    Promise.all([
      api<Item[]>("/history"),
      api<Item[]>("/saved-searches"),
      api<Item[]>("/favorites"),
      api<Item[]>("/journeys"),
      api<Item[]>("/workspaces"),
      api<Record<string, number>>("/usage"),
    ])
      .then(([history, saved, favorites, journeys, workspaces, counts]) => {
        if (active) {
          setData({ history, saved, favorites, journeys, workspaces });
          setUsage(counts);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      })
      .finally(() => {
        if (active) setBusy(false);
      });
    return () => {
      active = false;
    };
  }, [revision]);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const item = await post<Item>("/" + create, { name });
      navigate(
        "/" +
          (create === "journeys" ? "journeys" : "workspaces") +
          "/" +
          item.id,
      );
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setSaving(false);
    }
  }
  async function deleteItem() {
    if (!confirm) return;
    try {
      await remove(confirm);
      setConfirm(null);
      setRevision((x) => x + 1);
      notify("Removed.");
    } catch (e) {
      notify((e as Error).message);
    }
  }
  const title =
    section === "journeys"
      ? "Keep the thread."
      : section === "saved"
        ? "Worth coming back to."
        : `Your space, ${user?.name.split(" ")[0]}.`;
  function list(key: string, title: string, Icon: typeof Clock) {
    return (
      <section className="dashboard-section panel">
        <div className="section-heading">
          <h2>
            <Icon size={19} />
            {title}
          </h2>
          <span>{usage[key] || 0} total</span>
        </div>
        {data[key]?.length ? (
          data[key].map((i) => (
            <div className="memory-row" key={i.id}>
              <Link to={searchLink(i.query!, i.mode, i.focus)}>
                <strong>{i.query}</strong>
                <span>
                  {i.mode} · {dateLabel(i.created_at)}
                </span>
              </Link>
              {key !== "history" && (
                <button
                  className="icon-button"
                  aria-label={"Delete " + i.query}
                  onClick={() => setConfirm("/saved-searches/" + i.id)}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          ))
        ) : (
          <Empty
            title={
              key === "history"
                ? "No recent searches yet."
                : "Nothing saved yet."
            }
          >
            <Link to="/">
              Start exploring <ArrowUpRight size={15} />
            </Link>
          </Empty>
        )}
        {key === "history" && !!data.history?.length && (
          <button
            className="text-button"
            onClick={() => setConfirm("/history")}
          >
            Clear search history
          </button>
        )}
      </section>
    );
  }
  return (
    <div className="dashboard-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">PERSONAL WORKSPACE</div>
          <h1>{title}</h1>
          <p className="muted">
            A home for questions, connections, and ideas in progress.
          </p>
        </div>
        <button
          className="button primary"
          onClick={() => {
            setName("");
            setCreate(section === "journeys" ? "journeys" : "workspaces");
          }}
        >
          <Plus size={18} />
          {section === "journeys" ? "New journey" : "New workspace"}
        </button>
      </div>
      {busy ? (
        <Spinner />
      ) : error ? (
        <ErrorBox message={error} retry={() => setRevision((x) => x + 1)} />
      ) : (
        <>
          {section === "all" && (
            <div className="stats-row">
              {[
                ["history", "Searches"],
                ["saved", "Saved searches"],
                ["favorites", "Favorites"],
                ["journeys", "Journeys"],
              ].map(([k, l]) => (
                <div className="stat-card" key={k}>
                  <span>{l}</span>
                  <strong>{usage[k] || 0}</strong>
                  <span>In your workspace</span>
                </div>
              ))}
            </div>
          )}
          {section !== "saved" && (
            <>
              {(section === "all"
                ? ["workspaces", "journeys"]
                : ["journeys"]
              ).map((key) => (
                <section key={key} className="container-section">
                  <div className="section-heading">
                    <h2>
                      {key === "workspaces" ? (
                        <Layers size={20} />
                      ) : (
                        <Route size={20} />
                      )}{" "}
                      {key === "workspaces"
                        ? "Research workspaces"
                        : "Search journeys"}
                    </h2>
                    <button
                      className="text-button"
                      onClick={() => {
                        setName("");
                        setCreate(key as "workspaces" | "journeys");
                      }}
                    >
                      Create new <Plus size={15} />
                    </button>
                  </div>
                  <div className="container-grid">
                    {data[key]?.map((i) => (
                      <div className="container-card panel" key={i.id}>
                        <Link to={"/" + key + "/" + i.id}>
                          <span className="container-icon">
                            {key === "workspaces" ? (
                              <Layers size={22} />
                            ) : (
                              <Route size={22} />
                            )}
                          </span>
                          <h3>{i.name}</h3>
                          <p>Created {dateLabel(i.created_at)}</p>
                          <span className="text-link">
                            Open{" "}
                            {key === "workspaces" ? "workspace" : "journey"}{" "}
                            <ArrowUpRight size={17} />
                          </span>
                        </Link>
                        <button
                          className="icon-button container-delete"
                          aria-label={"Delete " + i.name}
                          onClick={() => setConfirm("/" + key + "/" + i.id)}
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    ))}
                    <button
                      className="create-card"
                      onClick={() => {
                        setName("");
                        setCreate(key as "workspaces" | "journeys");
                      }}
                    >
                      <Plus size={25} />
                      <strong>
                        {key === "workspaces"
                          ? "Make space for an idea"
                          : "Start a new journey"}
                      </strong>
                      <span>
                        {key === "workspaces"
                          ? "Collect sources, notes, and comparisons."
                          : "Follow a question wherever it leads."}
                      </span>
                    </button>
                  </div>
                </section>
              ))}
            </>
          )}
          {section !== "journeys" && (
            <div className="dashboard-columns">
              {section === "all" && list("history", "Recent searches", Clock)}
              {list("saved", "Saved searches", Bookmark)}
              <section className="dashboard-section panel">
                <div className="section-heading">
                  <h2>
                    <Star size={19} />
                    Favorites
                  </h2>
                  <span>{usage.favorites || 0} total</span>
                </div>
                {data.favorites?.length ? (
                  data.favorites.map((i) => (
                    <div className="memory-row" key={i.id}>
                      <a href={safeUrl(i.url)} target="_blank" rel="noreferrer">
                        <strong>
                          {i.title}
                          <ArrowUpRight size={14} />
                        </strong>
                        <span>{i.url}</span>
                      </a>
                      <button
                        className="icon-button"
                        aria-label={"Delete " + i.title}
                        onClick={() => setConfirm("/favorites/" + i.id)}
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  ))
                ) : (
                  <Empty title="Keep a useful source.">
                    <p>Tap the bookmark on a search result.</p>
                  </Empty>
                )}
              </section>
            </div>
          )}
          <p className="fine-print">
            Lists display the latest 100 items; usage counts include all items.
            The API supports pagination.
          </p>
        </>
      )}
      {create && (
        <Modal
          title={
            create === "journeys" ? "Start a journey" : "Create a workspace"
          }
          onClose={() => setCreate(null)}
        >
          <form onSubmit={submit} className="stack">
            <label>
              Name
              <input
                autoFocus
                required
                maxLength={120}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Career possibilities"
              />
            </label>
            <button
              className="button primary"
              disabled={saving || !name.trim()}
            >
              {saving ? "Creating…" : "Create"}
            </button>
          </form>
        </Modal>
      )}
      {confirm && (
        <Modal
          title={
            confirm === "/history"
              ? "Clear your search history?"
              : "Remove this item?"
          }
          onClose={() => setConfirm(null)}
        >
          <p>
            This removes it permanently from your account.
            {confirm === "/history"
              ? " Your saved searches and favorites will remain."
              : ""}
          </p>
          <div className="dialog-actions">
            <button className="button" onClick={() => setConfirm(null)}>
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
