import { describe, it, expect } from "vitest";
import { safeUrl, searchLink, dateLabel } from "./format";
describe("External links", () => {
  it("rejects executable and malformed URLs", () => {
    for (const u of [
      "javascript:alert(1)",
      "data:text/html,bad",
      "//evil.com",
      "not a url",
      null,
    ])
      expect(safeUrl(u)).toBeUndefined();
  });
  it("accepts HTTP links", () =>
    expect(safeUrl("https://example.com/source")).toBe(
      "https://example.com/source",
    ));
});
describe("Search navigation", () => {
  it("round-trips punctuation and unicode without changing parameters", () => {
    const s = searchLink("C++ & नेपाली?", "code", "documentation");
    const p = new URL(s, "https://nail.example").searchParams;
    expect(p.get("q")).toBe("C++ & नेपाली?");
    expect(p.get("mode")).toBe("code");
    expect(p.get("focus")).toBe("documentation");
  });
  it("does not invent dates", () => {
    expect(dateLabel(null)).toBe("Date not supplied");
    expect(dateLabel("not a date")).toBe("Date not supplied");
  });
});
