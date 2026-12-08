export const modes = [
  ["quick", "Quick"],
  ["ai", "AI"],
  ["research", "Deep Research"],
  ["academic", "Academic"],
  ["code", "Code"],
  ["news", "News"],
  ["images", "Images"],
  ["shopping", "Shopping"],
  ["local", "Places"],
];
export const focuses = [
  ["web", "All sources"],
  ["academic", "Academic"],
  ["documentation", "Documentation"],
  ["news", "News"],
  ["forums", "Forums"],
  ["government", "Government"],
  ["papers", "Research papers"],
  ["videos", "Videos"],
  ["shopping", "Shopping"],
];
export const lenses = [
  "Quick Answer",
  "Beginner Explanation",
  "Expert Explanation",
  "Technical Explanation",
  "Pros and Cons",
  "Historical Context",
  "Future Outlook",
];
export function searchLink(q: string, mode = "ai", focus = "web") {
  return `/search?${new URLSearchParams({ q, mode, focus })}`;
}
export function safeUrl(url: unknown) {
  if (typeof url !== "string") return undefined;
  try {
    const u = new URL(url);
    return ["https:", "http:"].includes(u.protocol) ? u.href : undefined;
  } catch {
    return undefined;
  }
}
export function dateLabel(value?: string | null) {
  if (!value) return "Date not supplied";
  const d = new Date(value);
  return Number.isNaN(d.getTime())
    ? "Date not supplied"
    : d.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      });
}
