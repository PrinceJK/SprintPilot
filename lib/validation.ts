import type { Workspace } from "./planner";
const text = (value: unknown, limit: number, required = false) =>
  typeof value === "string" && value.length <= limit && (!required || !!value.trim());
const between = (n: number, min: number, max: number, step = 1) =>
  Number.isFinite(n) && n >= min && n <= max && Math.abs(n / step - Math.round(n / step)) < 1e-7;
function date(value: string) {
  return (
    typeof value === "string" &&
    /^\d{4}-\d\d-\d\d$/.test(value) &&
    Number.isFinite(Date.parse(value)) &&
    new Date(value).toISOString().startsWith(value)
  );
}
export function imported(raw: unknown): Workspace {
  const d = raw as Workspace;
  if (
    !d ||
    !Array.isArray(d.stories) ||
    d.stories.length > 2000 ||
    !text(d.project, 36, true) ||
    !text(d.sprint, 30, true) ||
    !text(d.goal, 140, true) ||
    !text(d.notes, 10000) ||
    !date(d.start) ||
    !date(d.end) ||
    d.start > d.end ||
    !between(d.capacity, 1, 999) ||
    !between(d.next, 1, Number.MAX_SAFE_INTEGER - 1)
  )
    throw Error("Invalid workspace");
  const links = new Map<number, number>();
  for (const s of d.stories) {
    if (
      !s ||
      !between(s.id, 1, d.next - 1) ||
      links.has(s.id) ||
      !text(s.title, 140, true) ||
      ![s.description, s.criteria, s.risk].every((v) => text(v, 3000)) ||
      typeof s.scope !== "boolean" ||
      !between(s.status, 0, 2) ||
      !between(s.owner, 0, 4) ||
      !between(s.points, 1, 100) ||
      !between(s.reach, 0, 1e9) ||
      !between(s.impact, 0.25, 3, 0.25) ||
      !between(s.confidence, 0, 100) ||
      !between(s.effort, 0.1, 10000, 0.1) ||
      !between(s.dependency, 0, d.next - 1)
    )
      throw Error("Invalid story");
    links.set(s.id, s.dependency);
  }
  const checked = new Set<number>();
  for (const id of links.keys()) {
    const path = new Set<number>();
    let cursor = id;
    while (cursor && !checked.has(cursor)) {
      if (path.has(cursor) || !links.has(cursor)) throw Error("Invalid dependency");
      path.add(cursor);
      cursor = links.get(cursor)!;
    }
    path.forEach((key) => checked.add(key));
  }
  return d;
}
