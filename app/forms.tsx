import { useState, useRef } from "react";
import { Trash2, ArrowUp, Download } from "lucide-react";
import { statuses, cycle, rice, people, type Workspace, type Story } from "../lib/planner";
import { imported } from "../lib/validation";
import { Footer, download, field } from "./ui";
type FormProps = { data: Workspace; close: () => void; notify: (text: string) => void };
export function StoryForm({
  data,
  story: s,
  close,
  notify,
  save,
  remove,
}: FormProps & { story: Story; save: (s: Story) => void; remove: () => void }) {
  const [score, setScore] = useState(rice(s));
  return (
    <form
      id="story"
      onInput={(e) => {
        const f = new FormData(e.currentTarget);
        setScore(
          rice({
            reach: Number(f.get("reach")),
            impact: Number(f.get("impact")),
            confidence: Number(f.get("confidence")),
            effort: Number(f.get("effort")),
          })
        );
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget),
          num = (k: string) => Number(f.get(k));
        if (!field(f, "title")) return notify("Enter a story title.");
        if (cycle(data.stories, s.id, num("dependency")))
          return notify("This dependency creates a cycle.");
        save({
          id: s.id,
          title: field(f, "title"),
          description: field(f, "description"),
          criteria: field(f, "criteria"),
          risk: field(f, "risk"),
          points: num("points"),
          scope: f.has("scope"),
          dependency: num("dependency"),
          owner: num("owner"),
          status: num("status"),
          reach: num("reach"),
          confidence: num("confidence"),
          impact: num("impact"),
          effort: num("effort"),
        });
      }}
    >
      <label>
        Story title
        <input
          data-focus
          name="title"
          required
          maxLength={140}
          defaultValue={s.title}
          placeholder="What should change?"
        />
      </label>
      <div className="triple">
        <label>
          Status
          <select name="status" defaultValue={s.status}>
            {statuses.map((t, i) => (
              <option key={t} value={i}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Owner
          <select name="owner" defaultValue={s.owner}>
            {people.map((t, i) => (
              <option key={t} value={i}>
                {t}
              </option>
            ))}
          </select>
        </label>
        <label>
          Story points
          <input type="number" name="points" min={1} max={100} required defaultValue={s.points} />
        </label>
      </div>
      <label>
        User story
        <textarea
          name="description"
          defaultValue={s.description}
          maxLength={3000}
          placeholder="As a shopper, I want to…"
        />
      </label>
      <label>
        Acceptance criteria
        <textarea
          name="criteria"
          defaultValue={s.criteria}
          maxLength={3000}
          placeholder="Given… when… then…"
        />
      </label>
      <label>
        Depends on
        <select name="dependency" defaultValue={s.dependency}>
          <option value={0}>No dependency</option>
          {data.stories
            .filter((x) => x.id !== s.id)
            .map((x) => (
              <option key={x.id} value={x.id}>
                SP-{x.id} · {x.title}
              </option>
            ))}
        </select>
      </label>
      <label>
        Delivery risk
        <input name="risk" maxLength={3000} defaultValue={s.risk} />
      </label>
      <details>
        <summary>
          RICE estimates ·{" "}
          <span id="score">{Number.isFinite(score) ? +score.toFixed(1) : "–"}</span>
        </summary>
        <div className="pair">
          <label>
            Reach (people per month)
            <input name="reach" type="number" min={0} max={1e9} required defaultValue={s.reach} />
          </label>
          <label>
            Impact (0.25–3)
            <input
              name="impact"
              type="number"
              min={0.25}
              max={3}
              step={0.25}
              required
              defaultValue={s.impact}
            />
          </label>
          <label>
            Confidence (%)
            <input
              name="confidence"
              type="number"
              min={0}
              max={100}
              required
              defaultValue={s.confidence}
            />
          </label>
          <label>
            Effort (person-months)
            <input
              name="effort"
              type="number"
              min={0.1}
              max={10000}
              step={0.1}
              required
              defaultValue={s.effort}
            />
          </label>
        </div>
      </details>
      <label className="check">
        <input type="checkbox" name="scope" defaultChecked={s.scope} /> Include in {data.sprint}
      </label>
      <Footer label="Save story" close={close}>
        {!!s.id && (
          <button type="button" data-act={"delete:" + s.id} className="danger" onClick={remove}>
            <Trash2 size={16} /> Delete
          </button>
        )}
      </Footer>
    </form>
  );
}
export function Settings({
  data,
  save,
  restore,
  clear,
  notify,
  close,
}: FormProps & {
  save: (d: Workspace) => void;
  restore: (d: Workspace) => void;
  clear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <form
      id="settings"
      onSubmit={(e) => {
        e.preventDefault();
        const f = new FormData(e.currentTarget);
        const next = {
          ...data,
          project: field(f, "project"),
          sprint: field(f, "sprint"),
          goal: field(f, "goal"),
          start: field(f, "start"),
          end: field(f, "end"),
          capacity: Number(f.get("capacity")),
        };
        if (!next.project || !next.goal || !next.sprint || next.start > next.end)
          return notify("Check project, sprint, goal and date order.");
        save(next);
      }}
    >
      <label>
        Project
        <input name="project" data-focus required maxLength={36} defaultValue={data.project} />
      </label>
      <div className="pair">
        <label>
          Sprint
          <input name="sprint" required maxLength={30} defaultValue={data.sprint} />
        </label>
        <label>
          Capacity in points
          <input
            name="capacity"
            type="number"
            min={1}
            max={999}
            required
            defaultValue={data.capacity}
          />
        </label>
      </div>
      <div className="pair">
        <label>
          Start date
          <input name="start" type="date" required defaultValue={data.start} />
        </label>
        <label>
          End date
          <input name="end" type="date" required defaultValue={data.end} />
        </label>
      </div>
      <label>
        Sprint goal
        <textarea name="goal" required maxLength={140} defaultValue={data.goal} />
      </label>
      <small>Saved in this browser. Export a copy before switching devices.</small>
      <div className="tw-flex tw-flex-wrap tw-gap-2">
        <button
          type="button"
          className="outline"
          onClick={() => download("SprintPilot.json", JSON.stringify(data, null, 2))}
        >
          <Download size={16} /> Export JSON
        </button>
        <button type="button" className="outline" onClick={() => input.current?.click()}>
          <ArrowUp size={16} /> Import JSON
        </button>
        <input
          ref={input}
          id="importFile"
          type="file"
          hidden
          accept=".json"
          onChange={async (e) => {
            const file = e.currentTarget.files?.[0];
            e.currentTarget.value = "";
            if (!file) return;
            try {
              if (file.size > 3000000) throw Error();
              const d = imported(JSON.parse(await file.text()));
              if (input.current) restore(d);
            } catch {
              notify("Choose a valid SprintPilot export under 3 MB.");
            }
          }}
        />
      </div>
      <Footer label="Save changes" close={close}>
        <button className="danger" type="button" onClick={clear}>
          Clear stories
        </button>
      </Footer>
    </form>
  );
}
