import { useRef, useState, type CSSProperties } from "react";
import {
  Zap,
  BookOpen,
  CheckCheck,
  ChevronRight,
  ArrowRight,
  Plus,
  X,
  CalendarDays,
  SquarePen,
  Search,
  Flag,
  RotateCcw,
  Copy,
  Download,
  TriangleAlert,
  Link2,
} from "lucide-react";
import {
  stats,
  blocked,
  rice,
  release,
  statuses,
  type Story,
  type Workspace,
} from "../lib/planner";
import { Avatar, download } from "./ui";
import { Landscape } from "./landscape";

export type Actions = {
  edit: (s: Story) => void;
  create: (status?: number) => void;
  change: (s: Story) => void;
  move: (s: Story, status: number) => void;
  pick: (s: Story) => void;
  settings: () => void;
};
type Props = { data: Workspace; actions: Actions };
export function warnings(data: Workspace, a: Actions) {
  const { points, waiting, stories } = stats(data);
  return [
    ...(points > data.capacity
      ? [
          {
            text: points - data.capacity + " points over capacity",
            icon: TriangleAlert,
            open: a.settings,
          },
        ]
      : []),
    ...waiting.map((s) => ({
      text: "SP-" + s.id + " depends on SP-" + s.dependency,
      icon: Link2,
      open: () => a.edit(s),
    })),
    ...stories
      .filter((s) => s.risk && s.status !== 2)
      .map((s) => ({
        text: "SP-" + s.id + " · " + s.risk,
        icon: TriangleAlert,
        open: () => a.edit(s),
      })),
    ...stories
      .filter((s) => !s.owner && s.status !== 2)
      .map((s) => ({ text: "SP-" + s.id + " needs an owner", icon: Flag, open: () => a.edit(s) })),
  ];
}
export function Alerts({ items }: { items: ReturnType<typeof warnings> }) {
  return items.length ? (
    items.map(({ text, icon: Icon, open }) => (
      <button key={text} className="warning" onClick={open}>
        <Icon size={17} />
        <span>{text}</span>
        <ChevronRight size={15} />
      </button>
    ))
  ) : (
    <p>No open risks or blockers.</p>
  );
}
function date(day: string, year: boolean) {
  return new Date(day + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: year ? "numeric" : undefined,
  });
}
export function Overview({
  data,
  actions,
  go,
  risks,
  today,
}: Props & { go: (i: number, filter?: string) => void; risks: () => void; today: string }) {
  const { points, done, percent, stories, counts } = stats(data);
  const alerts = warnings(data, actions);
  const angle = 360 / (stories.length || 1);
  const phase = today < data.start ? "Planned" : today > data.end ? "Ended" : "Active";
  return (
    <>
      <section className="hero">
        <Landscape />
        <div className="heroText">
          <div className="row">
            <h2>{data.sprint}</h2>
            <span className={"active " + (phase !== "Active" ? "s0" : "")}>
              <i className={"dot " + (phase === "Active" ? "green" : "")} />
              {phase}
            </span>
            <button className="square" aria-label="Edit sprint" onClick={actions.settings}>
              <SquarePen />
            </button>
          </div>
          <div className="date">
            <CalendarDays size={16} />
            {date(data.start, data.start.slice(0, 4) !== data.end.slice(0, 4))} –{" "}
            {date(data.end, true)}
          </div>
          <p>{data.goal}</p>
          <div className="progress">
            <div className="row">
              <b>
                {done} of {points} points completed
              </b>
              <div className="grow" />
              <strong>{percent}%</strong>
            </div>
            <div
              className="track"
              role="progressbar"
              aria-label="Sprint completion"
              aria-valuenow={percent}
            >
              <div style={{ width: percent + "%" }} />
            </div>
          </div>
        </div>
      </section>
      <div className="dashboard">
        <section className="card">
          <div className="cardTop">
            <h3>Sprint stories</h3>
            <span className="counter">{stories.length}</span>
            <div className="grow" />
            <button className="link" onClick={() => go(2)}>
              View board <ArrowRight size={14} />
            </button>
          </div>
          <Table data={data} items={stories} actions={actions} />
        </section>
        <div className="side">
          <section className="card">
            <div className="cardTop">
              <h3>Story status</h3>
            </div>
            <div className="ringbox">
              <div
                className="ring"
                style={
                  {
                    "--a": counts[2] * angle + "deg",
                    "--b": (counts[2] + counts[1]) * angle + "deg",
                  } as CSSProperties
                }
              >
                <div>
                  <strong>{stories.length}</strong>
                  <small>Stories</small>
                </div>
              </div>
              <div className="legend">
                {[2, 1, 0].map((i) => (
                  <button key={i} className="legendrow" onClick={() => go(1, "s" + i)}>
                    <i className={"dot d" + i} />
                    {statuses[i]}
                    <b>{counts[i]}</b>
                  </button>
                ))}
              </div>
            </div>
          </section>
          <section className="card attention">
            <div className="cardTop">
              <h3>Needs attention</h3>
              <span className="counter">{alerts.length}</span>
              {alerts.length > 2 && (
                <button className="link tw-ml-auto" onClick={risks}>
                  View all
                </button>
              )}
            </div>
            <Alerts items={alerts.slice(0, 2)} />
          </section>
        </div>
      </div>
    </>
  );
}
function Table({
  data,
  items,
  actions: a,
  full = false,
}: Props & { items: Story[]; full?: boolean }) {
  if (!items.length)
    return (
      <div className="empty">
        No matching stories.
        <button className="link" onClick={() => a.create()}>
          <Plus size={16} />
          Add a story
        </button>
      </div>
    );
  return (
    <div className={"grid " + (full ? "full" : "")}>
      <div className="tr th">
        <span>Story</span>
        <span>Status</span>
        <span>Points</span>
        <span>Owner</span>
        {full && (
          <>
            <span>RICE</span>
            <span>Sprint</span>
          </>
        )}
      </div>
      {items.map((s) => {
        const Icon = [BookOpen, Zap, CheckCheck][s.id % 3];
        return (
          <div className="tr" key={s.id}>
            <button className="story" data-act={"edit:" + s.id} onClick={() => a.edit(s)}>
              <span className={"issueicon type" + (s.id % 3)}>
                <Icon size={15} />
              </span>
              <span>
                {s.title}
                <small>
                  SP-{s.id}
                  {blocked(s, data.stories) && <em> · Blocked</em>}
                </small>
              </span>
            </button>
            <button
              className={"pill s" + s.status}
              data-act={"move:" + s.id}
              aria-label={"Move SP-" + s.id + " · " + statuses[s.status]}
              onClick={() => a.pick(s)}
            >
              <i className={"dot d" + s.status} />
              {statuses[s.status]}
            </button>
            <span className="points">{s.points}</span>
            <Avatar id={s.owner} />
            {full && (
              <>
                <b>{+rice(s).toFixed(1)}</b>
                <button
                  className="link"
                  data-act={"scope:" + s.id}
                  onClick={() => a.change({ ...s, scope: !s.scope })}
                >
                  {s.scope ? (
                    <>
                      <X size={15} />
                      Remove
                    </>
                  ) : (
                    <>
                      <Plus size={15} />
                      Add
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        );
      })}
    </div>
  );
}
export function Backlog({ data, actions, initialFilter }: Props & { initialFilter: string }) {
  const [query, search] = useState(""),
    [filter, setFilter] = useState(initialFilter),
    [sort, setSort] = useState("rice");
  const items = data.stories.filter(
    (s) =>
      (filter === "all" ||
        (filter === "in"
          ? s.scope
          : filter === "out"
          ? !s.scope
          : filter.startsWith("s")
          ? s.scope && s.status === +filter.slice(1)
          : s.status === +filter)) &&
      ("SP-" + s.id + " " + s.title + " " + s.description)
        .toLowerCase()
        .includes(query.trim().toLowerCase())
  );
  items.sort((a, b) =>
    sort === "rice" ? rice(b) - rice(a) : sort === "points" ? b.points - a.points : b.id - a.id
  );
  return (
    <>
      <section className="card">
        <div className="tools">
          <label className="search">
            <Search size={16} />
            <input
              id="search"
              placeholder="Search stories"
              aria-label="Search stories"
              value={query}
              onChange={(e) => search(e.target.value)}
            />
          </label>
          <select
            aria-label="Filter stories"
            name="filter"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="all">All stories</option>
            <option value="in">In sprint</option>
            <option value="out">Unscheduled</option>
            {statuses.map((s, i) => (
              <option key={i} value={i}>
                {s}
              </option>
            ))}
            {statuses.map((s, i) => (
              <option key={i} value={"s" + i}>
                Sprint · {s}
              </option>
            ))}
          </select>
          <select
            aria-label="Sort stories"
            name="sort"
            value={sort}
            onChange={(e) => setSort(e.target.value)}
          >
            <option value="rice">RICE score</option>
            <option value="new">Newest first</option>
            <option value="points">Story points</option>
          </select>
        </div>
        <div id="rows">
          <Table items={items} data={data} actions={actions} full />
        </div>
      </section>
      <p className="hint">
        RICE = Reach × Impact × Confidence ÷ Effort. Open a story to edit its estimates.
      </p>
    </>
  );
}
export function Board({ data, actions, goal }: Props & { goal: () => void }) {
  const { stories, counts, points } = stats(data),
    drag = useRef<Story | null>(null);
  return (
    <>
      <div className="boardInfo">
        <b className="tw-break-all">{data.sprint}</b> ·{" "}
        <span className={points > data.capacity ? "risk" : ""}>
          {points} of {data.capacity} points planned
        </span>
        <button data-act="plan:goal" className="link" onClick={goal}>
          <Flag size={15} />
          Draft goal
        </button>
      </div>
      <p className="goal">{data.goal}</p>
      <div className="board">
        {statuses.map((status, i) => (
          <section
            key={status}
            className="lane"
            data-lane={i}
            onDragOver={(e) => {
              if (drag.current) e.preventDefault();
            }}
            onDrop={(e) => {
              e.preventDefault();
              if (drag.current) actions.move(drag.current, i);
              drag.current = null;
            }}
          >
            <h3>
              <i className={"dot d" + i} />
              {status}
              <span className="counter">{counts[i]}</span>
            </h3>
            {stories
              .filter((s) => s.status === i)
              .map((s) => (
                <article
                  key={s.id}
                  data-id={s.id}
                  draggable
                  onDragStart={(e) => {
                    drag.current = s;
                    e.dataTransfer.setData("text/plain", "SP-" + s.id);
                  }}
                  onDragEnd={() => (drag.current = null)}
                >
                  <div className="row">
                    <small>SP-{s.id}</small>
                    <div className="grow" />
                    <Avatar id={s.owner} />
                  </div>
                  <button className="storyName" onClick={() => actions.edit(s)}>
                    {s.title}
                  </button>
                  {blocked(s, data.stories) && <p className="risk">Waiting on SP-{s.dependency}</p>}
                  <div className="row">
                    <select
                      name={"move:" + s.id}
                      aria-label={"Move SP-" + s.id}
                      value={i}
                      onChange={(e) => actions.move(s, +e.target.value)}
                    >
                      {statuses.map((t, j) => (
                        <option key={j} value={j}>
                          {t}
                        </option>
                      ))}
                    </select>
                    <div className="grow" />
                    <b>{s.points} pt</b>
                  </div>
                </article>
              ))}
            <button className="ghost" onClick={() => actions.create(i)}>
              <Plus size={16} />
              Add story
            </button>
          </section>
        ))}
      </div>
    </>
  );
}
export function Notes({
  data,
  update,
  notify,
  rebuild,
}: {
  data: Workspace;
  update: (s: string) => void;
  notify: (s: string) => void;
  rebuild: () => void;
}) {
  const ref = useRef<HTMLTextAreaElement>(null);
  const [draft, setDraft] = useState(data.notes || release(data));
  return (
    <section className="card notes">
      <div className="cardTop">
        <h3 className="tw-break-all">{data.sprint}</h3>
        <div className="grow" />
        <button className="ghost" onClick={rebuild}>
          <RotateCcw size={16} />
          Rebuild
        </button>
        <button
          className="outline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(draft);
              notify("Notes copied");
            } catch {
              ref.current?.select();
              notify("Copy the selected text.");
            }
          }}
        >
          <Copy size={16} />
          Copy
        </button>
      </div>
      <textarea
        ref={ref}
        aria-label="Release notes"
        id="notes"
        maxLength={10000}
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          update(e.target.value);
        }}
      />
      <div className="tools">
        <small>
          {data.notes
            ? "Edited draft"
            : "Draft from " + stats(data).counts[2] + " completed stories"}
        </small>
        <div className="grow" />
        <button className="outline" onClick={() => download("Release-notes.txt", draft)}>
          <Download size={16} />
          Download notes
        </button>
      </div>
    </section>
  );
}
