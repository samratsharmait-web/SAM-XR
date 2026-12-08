import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, Sun, Moon, Lock, UserRound, Trash2 } from "lucide-react";
import { useApp } from "../context/AppContext";
import { patch, post, remove, setToken } from "../services/api";
import type { User } from "../services/types";
import { Modal } from "../components/UI";
export default function Settings({ profile = false }: { profile?: boolean }) {
  const { user, setUser, theme, toggleTheme, notify } = useApp();
  const [name, setName] = useState(user?.name || ""),
    [remember, setRemember] = useState(user?.remember_history ?? true),
    [oldPassword, setOldPassword] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [confirm, setConfirm] = useState(false);
  useEffect(() => {
    setName(user?.name || "");
    setRemember(user?.remember_history ?? true);
  }, [user]);

  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      setUser(
        await patch<User>("/auth/profile", {
          name,
          remember_history: remember,
        }),
      );
      notify("Account preferences saved.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function changePassword(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      await post("/auth/change-password", {
        current_password: oldPassword,
        new_password: password,
      });
      setToken(null);
      setUser(null);
      setPassword("");
      setOldPassword("");
      notify("Password changed. All sessions were revoked. Sign in again.");
    } catch (e) {
      notify((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="settings-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">MAKE IT YOURS</div>
          <h1>{profile ? "Your profile." : "A little more control."}</h1>
          <p className="muted">
            Your workspace. Your preferences. Your search memory.
          </p>
        </div>
      </div>
      <section className="panel settings-card">
        <h2>
          {theme === "dark" ? <Moon size={20} /> : <Sun size={20} />}Appearance
        </h2>
        <div className="setting-row">
          <div>
            <strong>{theme === "dark" ? "Dark" : "Light"} mode</strong>
            <p>Saved only on this device.</p>
          </div>
          <button className="button" onClick={toggleTheme}>
            Switch to {theme === "dark" ? "light" : "dark"}
          </button>
        </div>
      </section>
      {user ? (
        <>
          <section className="panel settings-card">
            <h2>
              <UserRound size={20} />
              Account & search memory
            </h2>
            <form onSubmit={save} className="stack">
              <label>
                Name
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  maxLength={80}
                />
              </label>
              <label>
                Email
                <input value={user.email} disabled />
              </label>
              <div className="setting-row">
                <div>
                  <strong>Remember my searches</strong>
                  <p>
                    When off, future searches will not enter your history.
                    Existing history remains until you clear it.
                  </p>
                </div>
                <input
                  className="switch"
                  type="checkbox"
                  role="switch"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  aria-label="Remember my searches"
                />
              </div>
              <button
                className="button primary"
                disabled={busy || !name.trim()}
              >
                Save preferences
              </button>
            </form>
            <button
              className="text-button danger-text"
              onClick={() => setConfirm(true)}
            >
              <Trash2 size={16} />
              Clear all search history
            </button>
          </section>
          <section className="panel settings-card">
            <h2>
              <Lock size={20} />
              Change password
            </h2>
            <form onSubmit={changePassword} className="stack">
              <label>
                Current password
                <input
                  type="password"
                  value={oldPassword}
                  onChange={(e) => setOldPassword(e.target.value)}
                  autoComplete="current-password"
                  maxLength={128}
                  required
                />
              </label>
              <label>
                New password
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  minLength={10}
                  maxLength={128}
                  autoComplete="new-password"
                  required
                />
              </label>
              <p className="fine-print">
                At least 10 characters. Changing your password signs out all
                sessions.
              </p>
              <button className="button" disabled={busy}>
                Change password
              </button>
            </form>
          </section>
        </>
      ) : (
        <section className="panel settings-card">
          <h2>
            <UserRound size={20} />A workspace of your own
          </h2>
          <p>
            Sign in to manage search history, saved sources, and account
            settings.
          </p>
          <Link className="button primary" to="/login">
            Sign in
          </Link>
        </section>
      )}
      <section className="panel settings-card privacy-copy">
        <h2>
          <ShieldCheck size={20} />
          About your data
        </h2>
        <p>
          SAM-XR is an aggregation and intelligence layer. It does not own a
          global web index. Demo mode uses illustrative fixtures; these are
          clearly marked.
        </p>
        <p>
          For signed-in users, history is stored in the configured database when
          search memory is enabled. Favorites, saved searches, journeys, and
          workspace items are stored when you save them. They can be deleted
          from your workspace.
        </p>
        <p>
          Search context is retained temporarily for up to 30 minutes and
          includes follow-up questions. Clearing history also clears your
          signed-in temporary contexts. Device preferences and the current tab’s
          sign-in token are stored in your browser.
        </p>
        <p>
          With live providers enabled, your query is sent to the configured
          search provider. If external AI is enabled, your query, result
          snippets, and follow-up context are also sent to that AI provider.
          Their terms and retention policies apply.
        </p>
      </section>
      {confirm && (
        <Modal
          title="Clear all search history?"
          onClose={() => setConfirm(false)}
        >
          <p>
            Your saved searches and favorites remain. This cannot be undone.
          </p>
          <div className="dialog-actions">
            <button className="button" onClick={() => setConfirm(false)}>
              Cancel
            </button>
            <button
              className="button danger"
              onClick={() =>
                remove("/history")
                  .then(() => {
                    setConfirm(false);
                    notify("Search history and temporary context cleared.");
                  })
                  .catch((e) => notify(e.message))
              }
            >
              Clear history
            </button>
          </div>
        </Modal>
      )}
    </div>
  );
}
