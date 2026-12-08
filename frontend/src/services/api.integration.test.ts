import { describe, it, expect, vi } from "vitest";
const enabled = !!import.meta.env.VITE_INTEGRATION;
describe.skipIf(!enabled)("React API client → running FastAPI server", () => {
  it("registers, searches, saves, persists a workspace, and revokes login", async () => {
    const memory = new Map<string, string>();
    vi.stubGlobal("sessionStorage", {
      getItem: (k: string) => memory.get(k) || null,
      setItem: (k: string, v: string) => memory.set(k, v),
      removeItem: (k: string) => memory.delete(k),
    });
    vi.stubGlobal("window", new EventTarget());
    const { api, post, setToken, remove } = await import("./api");
    const email = `integration-${Date.now()}@example.com`;
    const registration = await post<{
      access_token: string;
      user: { name: string };
    }>("/auth/register", {
      name: "Client Integration",
      email,
      password: "test-fixture-only-123",
    });
    expect(registration.user.name).toBe("Client Integration");
    setToken(registration.access_token);
    const search = await api<{ context_id: string; is_demo: boolean }>(
      "/search?q=FastAPI&mode=ai&focus=web",
    );
    expect(search.is_demo).toBe(true);
    const answer = await post<{ is_mock: boolean }>("/ai/answer", {
      context_id: search.context_id,
    });
    expect(answer.is_mock).toBe(true);
    const saved = await post<{ id: number }>("/saved-searches", {
      query: "FastAPI",
      mode: "ai",
      focus: "web",
    });
    expect((await api<unknown[]>("/saved-searches")).length).toBe(1);
    const workspace = await post<{ id: number }>("/workspaces", {
      name: "Integration workspace",
    });
    await post(`/workspaces/${workspace.id}/items`, {
      kind: "note",
      title: "Finding",
      content: { text: "A note through the real frontend API client" },
    });
    const stored = await api<{ items: { content: { text: string } }[] }>(
      `/workspaces/${workspace.id}`,
    );
    expect(stored.items[0].content.text).toContain("real frontend API client");
    await remove(`/saved-searches/${saved.id}`);
    await post("/auth/logout", {});
    await expect(api("/auth/profile")).rejects.toThrow(
      "Session is invalid or expired",
    );
  }, 15000);
});
