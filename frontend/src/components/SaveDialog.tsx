import { FormEvent, useEffect, useState } from "react";
import { Modal, ErrorBox } from "./UI";
import { api, post } from "../services/api";
import type { Item } from "../services/types";
import { useApp } from "../context/AppContext";
export default function SaveDialog({
  target,
  payload,
  onClose,
}: {
  target: "workspaces" | "journeys";
  payload: unknown;
  onClose: () => void;
}) {
  const [items, setItems] = useState<Item[]>([]),
    [selected, setSelected] = useState(""),
    [name, setName] = useState(""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  const { notify } = useApp();
  useEffect(() => {
    api<Item[]>("/" + target)
      .then((r) => {
        setItems(r);
        if (r.length) setSelected(String(r[0].id));
      })
      .catch((e) => setError(e.message));
  }, [target]);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      let id = selected;
      if (name.trim()) {
        const row = await post<Item>("/" + target, { name: name.trim() });
        id = String(row.id);
      }
      if (!id) throw Error("Choose a destination or enter a new name.");
      await post(`/${target}/${id}/items`, payload);
      notify(
        "Saved to your " + (target === "journeys" ? "journey." : "workspace."),
      );
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={"Save to a " + (target === "journeys" ? "journey" : "workspace")}
      onClose={onClose}
    >
      <form onSubmit={submit} className="stack">
        {error && <ErrorBox message={error} />}
        <label>
          Choose a destination
          <select
            value={selected}
            onChange={(e) => setSelected(e.target.value)}
          >
            <option value="">Select…</option>
            {items.map((i) => (
              <option key={i.id} value={i.id}>
                {i.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Or create a new one
          <input
            value={name}
            maxLength={120}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. My next big idea"
          />
        </label>
        <button className="button primary" disabled={busy}>
          {busy ? "Saving…" : "Save"}
        </button>
      </form>
    </Modal>
  );
}
