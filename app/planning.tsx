import { useEffect, useRef, useState } from "react";
import { Plug, FileText, Sparkles, WandSparkles, ArrowLeft, Loader } from "lucide-react";
import {
  sampleDraft,
  goalDraft,
  release,
  stats,
  requestAI,
  type Draft,
  type Mode,
  type Workspace,
} from "../lib/planner";
import type { Connection } from "./connection";
import { field, Footer } from "./ui";
const labels = { stories: "Stories", goal: "Sprint goal", notes: "Release notes" };
type Props = {
  mode: Mode;
  change: (m: Mode) => void;
  data: Workspace;
  brief: string;
  update: (v: string) => void;
  ai: Connection;
  connect: () => void;
  close: () => void;
  apply: (draft: Draft[] | string, scope: boolean) => void;
  notify: (text: string) => void;
};
export function Planner({
  mode,
  change,
  data,
  brief,
  update,
  ai,
  connect,
  close,
  apply,
  notify,
}: Props) {
  const [review, setReview] = useState<{ local: boolean; result: Draft[] | string }>();
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const active = useRef<AbortController | null>(null);
  useEffect(
    () => () => {
      active.current?.abort();
      active.current = null;
    },
    []
  );
  const manual = mode === "stories";
  const input = manual
    ? brief.trim()
    : stats(data)
        .stories.filter((s) => mode !== "notes" || s.status === 2)
        .map((s) => s.title)
        .join("\n");
  async function generate(local: boolean) {
    if (!input)
      return setError(manual ? "Enter a requirement first." : "Add relevant stories first.");
    setError("");
    if (local) {
      const result = manual
        ? sampleDraft(input)
        : mode === "notes"
        ? release(data).slice(0, 9000)
        : goalDraft(data);
      if (!result.length) return setError("Describe at least one feature.");
      return setReview({ local, result });
    }
    if (!ai.connected || !ai.client) return connect();
    if (active.current) return;
    const task = new AbortController();
    active.current = task;
    setPending(true);
    const timer = setTimeout(() => {
      if (active.current === task) {
        active.current = null;
        task.abort();
        setError("Request timed out. Retry or use a template.");
        setPending(false);
      }
    }, 60000);
    try {
      const result = await requestAI(ai.client, mode, input, task.signal);
      if (active.current === task) setReview({ local, result });
    } catch (e) {
      if (active.current === task)
        setError(
          (e instanceof Error && e.message.startsWith("Provider returned")
            ? e.message
            : "No usable draft returned.") + " Retry or use a template."
        );
    } finally {
      clearTimeout(timer);
      if (active.current === task) {
        active.current = null;
        setPending(false);
      }
    }
  }
  if (pending)
    return (
      <>
        <p role="status" className="tw-flex tw-items-center tw-gap-2">
          <Loader className="tw-animate-spin" size={16} />
          Waiting for your AI provider…
        </p>
        <button
          className="outline"
          onClick={() => {
            active.current?.abort();
            active.current = null;
            setPending(false);
          }}
        >
          Stop generating
        </button>
      </>
    );
  if (review)
    return (
      <>
        <h3>Review {labels[mode].toLowerCase()}</h3>
        <p>
          <b>{review.local ? "Local template" : "AI draft"}</b> ·{" "}
          {manual
            ? "Edit and select the stories to keep. You can adjust RICE estimates after saving."
            : "Edit before replacing your current draft."}
        </p>
        <form
          id="review"
          onSubmit={(e) => {
            e.preventDefault();
            const f = new FormData(e.currentTarget);
            if (typeof review.result === "string") {
              const text = field(f, "answer");
              if (!text) return notify("Enter a draft.");
              return apply(text, false);
            }
            const chosen = review.result.flatMap((_, i) =>
              f.has("pick" + i)
                ? [
                    {
                      title: field(f, "title" + i),
                      description: field(f, "description" + i),
                      criteria: field(f, "criteria" + i),
                      points: Number(f.get("points" + i)),
                      risk: field(f, "risk" + i),
                    },
                  ]
                : []
            );
            if (!chosen.length || chosen.some((s) => !s.title || !s.points))
              return notify("Select stories with titles and points.");
            apply(chosen, f.has("scope"));
          }}
        >
          {typeof review.result === "string" ? (
            <label>
              Draft
              <textarea
                name="answer"
                rows={7}
                required
                maxLength={mode === "goal" ? 140 : 9000}
                defaultValue={review.result}
              />
            </label>
          ) : (
            <>
              {review.result.map((s, i) => (
                <div key={i} className="draft">
                  <label className="check">
                    <input type="checkbox" defaultChecked name={"pick" + i} /> Story {i + 1}
                  </label>
                  <label>
                    Title
                    <input name={"title" + i} defaultValue={s.title} maxLength={140} />
                  </label>
                  <label>
                    User story
                    <textarea
                      name={"description" + i}
                      defaultValue={s.description}
                      maxLength={3000}
                    />
                  </label>
                  <label>
                    Acceptance criteria
                    <textarea name={"criteria" + i} defaultValue={s.criteria} maxLength={3000} />
                  </label>
                  <label>
                    Risk or dependency
                    <input name={"risk" + i} defaultValue={s.risk} maxLength={3000} />
                  </label>
                  <label>
                    Points
                    <input
                      type="number"
                      name={"points" + i}
                      defaultValue={s.points}
                      min={1}
                      max={100}
                    />
                  </label>
                </div>
              ))}
              <label className="check">
                <input type="checkbox" name="scope" defaultChecked /> Include in {data.sprint}
              </label>
            </>
          )}
          <Footer label={manual ? "Add selected" : "Apply draft"} close={close}>
            <button type="button" className="ghost" onClick={() => setReview(undefined)}>
              <ArrowLeft size={16} />
              Back
            </button>
          </Footer>
        </form>
      </>
    );
  return (
    <>
      <div className="tabs">
        {(Object.keys(labels) as Mode[]).map((k) => (
          <button
            key={k}
            aria-pressed={k === mode}
            className={mode === k ? "selected" : ""}
            onClick={() => change(k)}
          >
            {labels[k]}
          </button>
        ))}
      </div>
      <p>
        {manual
          ? "Describe a feature or paste requirements. Local templates use one line per story, up to six."
          : mode === "goal"
          ? "Draft a goal from your sprint story titles."
          : "Draft release notes from completed story titles."}
      </p>
      {manual ? (
        <>
          <label>
            Requirements
            <textarea
              id="brief"
              data-focus
              rows={5}
              maxLength={5000}
              value={brief}
              onChange={(e) => update(e.target.value)}
              placeholder="Let shoppers retry a failed payment without losing their cart."
            />
          </label>
          <div className="tw-flex tw-justify-between">
            <button
              className="link"
              data-act="example"
              onClick={() =>
                update(
                  "Let shoppers retry a failed payment without losing their cart.\nShow the delivery fee before requesting payment."
                )
              }
            >
              <WandSparkles size={16} />
              Use example
            </button>
            {!!brief && (
              <button className="link" onClick={() => update("")}>
                Clear input
              </button>
            )}
          </div>
        </>
      ) : (
        <div className="payload tw-whitespace-pre-line">{input || "No matching stories."}</div>
      )}
      <div className="aiinfo">
        <Plug size={18} />
        <div>
          <b>TensorPass AI Connect</b>
          <small>
            {ai.connected
              ? "Generate sends only the " +
                (manual ? "requirements" : "listed titles") +
                " and drafting instructions to your AI provider."
              : "Connect your AI account, or try a local template without sending any data."}
          </small>
        </div>
      </div>
      <div id="feedback" role="alert">
        {error}
      </div>
      <footer>
        <button className="outline" data-act="local" onClick={() => generate(true)}>
          <FileText size={16} />
          Use template
        </button>
        <div className="grow" />
        <button
          className="primary"
          data-act={ai.connected ? "generate" : "connect:plan"}
          onClick={() => generate(false)}
        >
          {ai.connected ? (
            <>
              <Sparkles size={16} />
              Generate
            </>
          ) : (
            <>
              <Plug size={16} />
              Connect AI
            </>
          )}
        </button>
      </footer>
    </>
  );
}
