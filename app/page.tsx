"use client";
import { useEffect, useState, useRef } from "react";
import {
  LayoutDashboard,
  Layers3,
  Columns3,
  NotebookText,
  ChevronDown,
  ChevronRight,
  PanelLeft,
  Sparkles,
  Workflow,
  Settings2,
  CircleHelp,
  HardDrive,
  Plus,
  Check,
  Circle,
} from "lucide-react";
import {
  initial,
  defaults,
  statuses,
  type Workspace,
  type Story,
  type Draft,
  type Mode,
} from "../lib/planner";
import { imported } from "../lib/validation";
import { useConnection, Connect } from "./connection";
import { Planner } from "./planning";
import { StoryForm, Settings } from "./forms";
import { Dialog, Avatar, Notice } from "./ui";
import { Overview, Backlog, Board, Notes, warnings, Alerts, type Actions } from "./views";

const menu = ["Overview", "Backlog", "Sprint board", "Release notes"];
const icons = [LayoutDashboard, Layers3, Columns3, NotebookText];
const storage = "sprintpilot-1";
type Modal =
  | { kind: "settings" | "risks" | "help" }
  | { kind: "story" | "move"; story: Story }
  | { kind: "planner"; mode: Mode }
  | { kind: "connect"; resume?: Mode }
  | { kind: "confirm"; title: string; message: string; accept: () => void };
function modalTitle(m: Modal) {
  switch (m.kind) {
    case "story":
      return m.story.id ? "Edit SP-" + m.story.id : "Add story";
    case "move":
      return "Move SP-" + m.story.id;
    case "settings":
      return "Workspace settings";
    case "risks":
      return "Risks & dependencies";
    case "help":
      return "Help & shortcuts";
    case "planner":
      return "AI planner";
    case "connect":
      return "TensorPass AI Connect";
    case "confirm":
      return m.title;
  }
}

export default function Page() {
  const [data, setData] = useState(initial);
  const [ready, setReady] = useState(false),
    [unsaved, setUnsaved] = useState(false);
  const [page, setPage] = useState(0),
    [filter, setFilter] = useState("all"),
    [revision, bump] = useState(0);
  const [mobile, setMobile] = useState(false),
    [collapsed, setCollapsed] = useState(false);
  const [modal, setModal] = useState<Modal | null>(null),
    [notice, tell] = useState("");
  const [brief, setBrief] = useState(""),
    [today, setToday] = useState("");
  const ai = useConnection();
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  function notify(text: string) {
    clearTimeout(timer.current);
    tell(text);
    timer.current = setTimeout(() => tell(""), 3400);
  }
  function show(m: Modal | null) {
    tell("");
    setMobile(false);
    setModal(m);
  }
  function close() {
    show(null);
  }
  function plan(mode: Mode = "stories") {
    show({ kind: "planner", mode });
  }
  function settings() {
    show({ kind: "settings" });
  }
  function confirm(title: string, message: string, accept: () => void) {
    show({ kind: "confirm", title, message, accept });
  }
  useEffect(() => {
    const now = new Date();
    setToday(new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10));
    try {
      const saved = localStorage.getItem(storage);
      if (saved) setData(imported(JSON.parse(saved)));
      setBrief(localStorage.getItem("sp-brief") || "");
    } catch {
      setUnsaved(true);
      notify("Could not open saved data. Using the sample sprint.");
    }
    setReady(true);
    return () => clearTimeout(timer.current);
  }, []);
  useEffect(() => {
    document.title = menu[page] + " · SprintPilot";
  }, [page]);
  function updateBrief(text: string) {
    setBrief(text);
    try {
      if (text) localStorage.setItem("sp-brief", text);
      else localStorage.removeItem("sp-brief");
    } catch {
      notify("Requirement available in this tab only.");
    }
  }
  function save(next: Workspace, message = "") {
    setData(next);
    try {
      localStorage.setItem(storage, JSON.stringify(next));
      setUnsaved(false);
      if (message) notify(message);
    } catch {
      setUnsaved(true);
      notify("Storage unavailable. Export your work before closing.");
    }
  }
  function go(index: number, value = "all") {
    close();
    setPage(index);
    setFilter(value);
    bump((x) => x + 1);
    window.scrollTo(0, 0);
  }
  function replace(s: Story, message: string) {
    save({ ...data, stories: data.stories.map((x) => (x.id === s.id ? s : x)) }, message);
  }
  const actions: Actions = {
    settings,
    edit: (story) => show({ kind: "story", story }),
    create: (status = 0) =>
      show({
        kind: "story",
        story: {
          ...defaults,
          id: 0,
          status,
          title: "",
          description: "",
          criteria: "",
          risk: "",
          points: 3,
          scope: page !== 1,
        },
      }),
    pick: (story) => show({ kind: "move", story }),
    move: (s, status) => {
      close();
      replace({ ...s, status }, "SP-" + s.id + " moved to " + statuses[status]);
    },
    change: (s) => replace(s, s.scope ? "Added to sprint" : "Returned to unscheduled backlog"),
  };
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if (
        modal ||
        e.ctrlKey ||
        e.metaKey ||
        e.altKey ||
        e.repeat ||
        (e.target instanceof Element && e.target.matches("input,select,textarea,[contenteditable]"))
      )
        return;
      if (e.key === "Escape") setMobile(false);
      if (e.key === "n") {
        e.preventDefault();
        actions.create();
      }
      if (e.key === "p") {
        e.preventDefault();
        plan();
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  });
  function saveStory(story: Story) {
    if (!story.id && data.stories.length >= 2000)
      return notify("The workspace is full. Remove a story first.");
    if (!story.scope || page === 1) go(1);
    else close();
    if (story.id) replace(story, "Story saved");
    else
      save(
        { ...data, next: data.next + 1, stories: [{ ...story, id: data.next }, ...data.stories] },
        "Story saved"
      );
  }
  function apply(draft: Draft[] | string, scope: boolean) {
    if (modal?.kind !== "planner") return;
    if (typeof draft === "string") {
      const key = modal.mode === "goal" ? "goal" : "notes";
      go(key === "goal" ? 0 : 3);
      save({ ...data, [key]: draft }, "Draft applied");
      return;
    }
    if (data.stories.length + draft.length > 2000)
      return notify("The workspace can hold up to 2,000 stories.");
    const added = draft.map((s, i) => ({ ...defaults, ...s, scope, id: data.next + i }));
    go(scope ? 0 : 1);
    save(
      { ...data, next: data.next + added.length, stories: [...added, ...data.stories] },
      "Added " + added.length + (added.length === 1 ? " story" : " stories")
    );
    updateBrief("");
  }
  function rebuild() {
    const reset = () => {
      go(3);
      save({ ...data, notes: "" }, "Rebuilt from completed stories");
    };
    if (data.notes)
      confirm("Replace edited notes?", "Rebuild from the current completed stories.", reset);
    else reset();
  }
  if (!ready)
    return (
      <main
        className="tw-flex tw-min-h-screen tw-items-center tw-justify-center tw-text-accent"
        role="status"
      >
        Opening SprintPilot…
      </main>
    );
  return (
    <div className={"frame " + (mobile ? "mobile " : "") + (collapsed ? "collapsed" : "")}>
      <div className="shade" onClick={() => setMobile(false)} />
      <aside>
        <div className="brand">
          <svg viewBox="0 0 36 36" width={34} height={34} aria-hidden="true">
            <path d="M1 15 34 2 22 34 15 21 27 9 12 19Z" fill="#6747ee" />
            <path d="m15 21 12-12-9 17-4 5Z" fill="#4024b5" />
          </svg>
          SprintPilot
        </div>
        <button className="project" onClick={settings}>
          <span className="projectLogo">
            <Layers3 size={19} />
          </span>
          <b>{data.project}</b>
          <ChevronDown size={15} />
        </button>
        <small className="group">WORKSPACE</small>
        <nav>
          {menu.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={i}
                data-act={"nav:" + i}
                aria-current={i === page ? "page" : undefined}
                className={i === page ? "selected" : ""}
                onClick={() => go(i)}
              >
                <Icon size={17} />
                {name}
              </button>
            );
          })}
        </nav>
        <small className="group">TOOLS</small>
        <nav>
          <button onClick={() => plan()}>
            <Sparkles size={17} />
            AI planner
          </button>
          <button onClick={() => show({ kind: "risks" })}>
            <Workflow size={17} />
            Risks & dependencies
          </button>
        </nav>
        <div className="grow" />
        <nav>
          <button data-act="settings" onClick={settings}>
            <Settings2 size={17} />
            Settings
          </button>
          <button onClick={() => show({ kind: "help" })}>
            <CircleHelp size={17} />
            Help & shortcuts
          </button>
        </nav>
        <div className="profile">
          <Avatar id={1} />
          <div>
            <b>John Kehinde</b>
            <small>Product Manager</small>
          </div>
        </div>
      </aside>
      <div className="workspace">
        <header>
          <button
            data-act="menu"
            className="square"
            aria-label="Toggle sidebar"
            onClick={() => (innerWidth <= 900 ? setMobile(!mobile) : setCollapsed(!collapsed))}
          >
            <PanelLeft size={17} />
          </button>
          <span className="divider" />
          <span className="crumb">{data.project}</span>
          <ChevronRight size={14} />
          <b>{menu[page]}</b>
          <div className="grow" />
          <span className="save">
            <HardDrive size={15} />
            {unsaved ? "Session only" : "Saved locally"}
          </span>
          <button className="connect" data-act="connect" onClick={() => show({ kind: "connect" })}>
            <i className={"dot " + (ai.connected ? "green" : "")} />
            {ai.connected ? "AI connected" : "Connect AI"}
          </button>
        </header>
        <main>
          <div className="headline">
            <h1>{page === 0 ? "Sprint overview" : menu[page]}</h1>
            <div className="actions">
              {page !== 3 && (
                <button className="outline" data-act="new" onClick={() => actions.create()}>
                  <Plus size={17} />
                  Add story
                </button>
              )}
              <button
                className="primary"
                data-act={page === 3 ? "plan:notes" : "plan:stories"}
                onClick={() => plan(page === 3 ? "notes" : "stories")}
              >
                <Sparkles size={17} />
                {page === 3 ? "Draft with AI" : brief.trim() ? "Resume draft" : "Plan with AI"}
              </button>
            </div>
          </div>
          {page === 0 ? (
            <Overview
              data={data}
              actions={actions}
              go={go}
              today={today}
              risks={() => show({ kind: "risks" })}
            />
          ) : page === 1 ? (
            <Backlog key={revision} data={data} actions={actions} initialFilter={filter} />
          ) : page === 2 ? (
            <Board data={data} actions={actions} goal={() => plan("goal")} />
          ) : (
            <Notes
              key={revision}
              data={data}
              update={(notes) => save({ ...data, notes })}
              notify={notify}
              rebuild={rebuild}
            />
          )}
        </main>
      </div>
      {modal ? (
        <Dialog
          key={modal.kind}
          title={modalTitle(modal)}
          close={close}
          notice={notice}
          wide={modal.kind === "story" || modal.kind === "planner"}
        >
          {modal.kind === "story" && (
            <StoryForm
              story={modal.story}
              data={data}
              close={close}
              notify={notify}
              save={saveStory}
              remove={() =>
                confirm(
                  "Delete story?",
                  modal.story.title + " and any links to it will be removed.",
                  () => {
                    const id = modal.story.id;
                    close();
                    save(
                      {
                        ...data,
                        stories: data.stories
                          .filter((s) => s.id !== id)
                          .map((s) => (s.dependency === id ? { ...s, dependency: 0 } : s)),
                      },
                      "Story deleted"
                    );
                  }
                )
              }
            />
          )}
          {modal.kind === "move" && (
            <>
              <p>{modal.story.title}</p>
              <div className="choices">
                {statuses.map((t, i) => (
                  <button
                    key={i}
                    data-act={"set:" + modal.story.id + ":" + i}
                    className={modal.story.status === i ? "selected outline" : "outline"}
                    onClick={() => actions.move(modal.story, i)}
                  >
                    {modal.story.status === i ? <Check size={17} /> : <Circle size={17} />}
                    {t}
                  </button>
                ))}
              </div>
            </>
          )}
          {modal.kind === "settings" && (
            <Settings
              data={data}
              close={close}
              notify={notify}
              save={(next) => {
                close();
                save(next, "Settings saved");
              }}
              restore={(next) =>
                confirm(
                  "Replace workspace?",
                  "Load " +
                    next.stories.length +
                    " stories from " +
                    next.project +
                    " over this workspace.",
                  () => {
                    go(0);
                    save(next);
                    updateBrief("");
                  }
                )
              }
              clear={() =>
                confirm(
                  "Clear all stories?",
                  "All stories, release notes and your requirement will be removed. Export first to keep your stories.",
                  () => {
                    go(0);
                    save({ ...data, stories: [], notes: "" });
                    updateBrief("");
                  }
                )
              }
            />
          )}
          {modal.kind === "planner" && (
            <Planner
              key={modal.mode}
              mode={modal.mode}
              data={data}
              brief={brief}
              update={updateBrief}
              ai={ai}
              connect={() => show({ kind: "connect", resume: modal.mode })}
              change={plan}
              apply={apply}
              close={close}
              notify={notify}
            />
          )}
          {modal.kind === "connect" && (
            <Connect
              ai={ai}
              brief={modal.resume === "stories" ? brief : ""}
              back={() => (modal.resume ? plan(modal.resume) : close())}
              resume={!!modal.resume}
            />
          )}
          {modal.kind === "risks" && <Alerts items={warnings(data, actions)} />}
          {modal.kind === "confirm" && (
            <>
              <p>{modal.message}</p>
              <footer>
                <button className="outline" onClick={close}>
                  Cancel
                </button>
                <button className="primary" data-act="confirm" onClick={modal.accept}>
                  Confirm
                </button>
              </footer>
            </>
          )}
          {modal.kind === "help" && (
            <>
              <p>
                Open Settings to change the sample sprint or clear its stories. Open a story to edit
                its estimates. The backlog ranks stories by RICE score.
              </p>
              <p>
                Drag cards on the board or select a status. Dependencies show warnings but allow you
                to move work.
              </p>
              <p>
                Plan with AI sends your input to your connected provider only when you choose
                Generate. Templates work locally. Review drafts before saving.
              </p>
              <p>
                Press <kbd>N</kbd> for a new story, <kbd>P</kbd> for the planner or <kbd>Esc</kbd>{" "}
                to close a dialog.
              </p>
            </>
          )}
        </Dialog>
      ) : (
        <Notice text={notice} />
      )}
    </div>
  );
}
