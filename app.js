const $ = (s) => document.querySelector(s),
  esc = (x) =>
    String(x ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    ),
  icon = (n, size = 18) =>
    '<svg aria-hidden="true" width="' +
    size +
    '" height="' +
    size +
    '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">' +
    icons[n] +
    "</svg>";
const modal = $("#modal"),
  storeKey = "sprintpilot-1",
  nav = ["Overview", "Backlog", "Sprint board", "Release notes"],
  navIcons = ["LayoutDashboard", "Layers3", "Columns3", "NotebookText"];
let data = initial(),
  page = 0,
  filter = "all",
  query = "",
  sort = "rice",
  mobile = false,
  collapsed = false,
  toastTimer,
  client = null,
  controller = null,
  mode = "stories",
  brief = "",
  drafts = [],
  answer = "",
  source = "",
  unsaved = false,
  connected = false,
  aiState = "",
  pending = false,
  formDraft = null;
try {
  let saved = JSON.parse(localStorage.getItem(storeKey));
  if (saved && Array.isArray(saved.stories)) data = saved;
  brief = localStorage.getItem("sp-brief") || "";
} catch {
  unsaved = true;
}
function save() {
  try {
    localStorage.setItem(storeKey, JSON.stringify(data));
    unsaved = false;
  } catch {
    unsaved = true;
    toast("Storage unavailable. Export your work before closing.");
  }
}
function toast(t) {
  (modal.open ? modal : document.body).append($("#notice"));
  $("#notice").textContent = t;
  $("#notice").className = "show";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => ($("#notice").className = ""), 3300);
}
const button = (a, t, n = "", c = "", extra = "") =>
  `<button type="button" class="${c}" data-act="${a}" ${extra}>${n ? icon(n, 17) : ""}${t}</button>`;
const small = (a, t, n) =>
  button(a, "", n, "square", `aria-label="${t}" title="${t}"`);
const avatar = (i) =>
  `<span class="avatar p${i}" title="${people[i]}">${
    i
      ? people[i]
          .split(" ")
          .map((x) => x[0])
          .join("")
      : "—"
  }</span>`;
function date(d) {
  return new Date(d + "T12:00:00").toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}
function layout() {
  const items = nav
    .map((n, i) =>
      button("nav:" + i, n, navIcons[i], i === page ? "selected" : ""),
    )
    .join("");
  const mark =
    '<svg viewBox="0 0 36 36" width="34" height="34" fill="none"><path d="M1 15 34 2 22 34 15 21 27 9 12 19Z" fill="#6747ee"/><path d="m15 21 12-12-9 17-4 5Z" fill="#4024b5"/></svg>';
  document.title = nav[page] + " · SprintPilot";
  $("#root").innerHTML =
    `<div class="frame ${mobile ? "mobile" : ""} ${collapsed ? "collapsed" : ""}"><div class="shade" data-act="menu"></div><aside>
 <div class="brand">${mark}SprintPilot</div>
 <button class="project" data-act="settings"><span class="projectLogo">${icon("Layers3", 19)}</span><b>${esc(data.project)}</b>${icon("ChevronDown", 15)}</button>
 <small class="group">WORKSPACE</small><nav>${items}</nav>
 <small class="group">TOOLS</small><nav>${button("plan:stories", "AI planner", "Sparkles")}${button("risks", "Risks & dependencies", "Workflow")}</nav>
 <div class="grow"></div><nav>${button("settings", "Settings", "Settings2")}${button("help", "Help & shortcuts", "CircleHelp")}</nav>
 <div class="profile">${avatar(1)}<div><b>John Kehinde</b><small>Product Manager</small></div></div></aside>
 <div class="workspace"><header>${small("menu", "Toggle sidebar", "PanelLeft")}<span class="divider"></span><span class="crumb">${esc(data.project)}</span>${icon("ChevronRight", 14)}<b>${nav[page]}</b><div class="grow"></div><span class="save">${icon("HardDrive", 15)} ${unsaved ? "Session only" : "Saved locally"}</span>${button("connect", '<i class="dot ' + (connected ? "green" : "") + '"></i>' + (connected ? "AI connected" : "Connect AI"), "", "connect")}</header>
 <main id="main"></main></div></div>`;
  render();
}
function render() {
  const { stories, points, done, percent, counts, waiting } = stats(data);
  const plan = button("plan:stories", "Plan with AI", "Sparkles", "primary"),
    add = button("new", "Add story", "Plus", "outline");
  const action =
    page === 3
      ? button("plan:notes", "Draft with AI", "Sparkles", "primary")
      : add + plan;
  let html = `<div class="headline"><h1>${["Sprint overview", "Backlog", "Sprint board", "Release notes"][page]}</h1><div class="actions">${action}</div></div>`;
  if (page === 0) {
    html += `<section class="hero"><canvas id="art" width="1400" height="440" aria-hidden="true"></canvas>
 <div class="heroText"><div class="row"><h2>${esc(data.sprint)}</h2><span class="active"><i class="dot green"></i>${new Date(data.end + "T23:59:59") < new Date() ? "Ended" : new Date(data.start + "T00:00:00") > new Date() ? "Planned" : "Active"}</span>${small("settings", "Edit sprint", "SquarePen")}</div>
 <div class="date">${icon("CalendarDays", 16)} ${date(data.start)}${data.start.slice(0, 4) !== data.end.slice(0, 4) ? ", " + data.start.slice(0, 4) : ""} – ${date(data.end)}, ${data.end.slice(0, 4)}</div>
 <p>${esc(data.goal)}</p>
 <div class="progress"><div class="row"><b>${done} of ${points} points completed</b><span class="grow"></span><strong>${percent}%</strong></div><div class="track"><div style="width:${percent}%"></div></div></div></div></section>
 <div class="dashboard"><section class="card stories"><div class="cardTop"><h3>Sprint stories</h3><span class="counter">${stories.length}</span><div class="grow"></div>${button("nav:2", "View board " + icon("ArrowRight", 14), "", "link")}</div>${table(stories, false)}</section>
 <div class="side"><section class="card breakdown"><div class="cardTop"><h3>Story status</h3></div>
 <div class="ringbox"><div class="ring" style="--a:${stories.length ? (counts[2] / stories.length) * 360 : 0}deg;--b:${stories.length ? ((counts[2] + counts[1]) / stories.length) * 360 : 0}deg"><div><strong>${stories.length}</strong><small>Stories</small></div></div>
 <div class="legend">${[2, 1, 0].map((i) => button("status:" + i, '<i class="dot d' + i + '"></i>' + statuses[i] + "<b>" + counts[i] + "</b>", "", "legendrow")).join("")}</div></div></section>
 <section class="card attention"><div class="cardTop"><h3>Needs attention</h3><span class="counter">${alerts().length}</span></div>${
   alerts()
     .slice(0, 2)
     .map((x) =>
       button(
         x.a,
         "<span>" + esc(x.t) + "</span>" + icon("ChevronRight", 14),
         x.i,
         "warning",
       ),
     )
     .join("") || "<p>No open risks or blockers.</p>"
 }</section>
 </div></div>`;
  } else if (page === 1) {
    html += `<section class="card"><div class="tools"><label class="search">${icon("Search", 16)}<input id="search" aria-label="Search stories" placeholder="Search stories" value="${esc(query)}"></label>
 ${select("filter", ["All stories", "In sprint", "Unscheduled", ...statuses], ["all", "in", "out", "0", "1", "2"], filter, "Filter stories")}${select("sort", ["RICE score", "Newest first", "Story points"], ["rice", "new", "points"], sort, "Sort stories")}</div><div id="rows">${backlog()}</div></section><p class="hint">RICE = Reach × Impact × Confidence ÷ Effort. Select a story to edit its estimates.</p>`;
  } else if (page === 2) {
    html += `<div class="boardInfo"><b>${esc(data.sprint)}</b> · ${points} of ${data.capacity} points planned ${button("plan:goal", "Draft goal", "Flag", "link")}</div><p class="goal">${esc(data.goal)}</p>
 <div class="board">${statuses
   .map(
     (s, i) =>
       `<section class="lane" data-lane="${i}"><h3><i class="dot d${i}"></i>${s}<span class="counter">${counts[i]}</span></h3>${stories
         .filter((x) => x.status === i)
         .map(
           (x) =>
             `<article draggable="true" data-id="${x.id}"><div class="row"><small>SP-${x.id}</small><span class="grow"></span>${avatar(x.owner)}</div>${button("edit:" + x.id, esc(x.title), "", "storyName")}${blocked(x, data.stories) ? '<p class="risk">Waiting on SP-' + x.dependency + "</p>" : ""}<div class="row">${select("move:" + x.id, statuses, [0, 1, 2], i, "Move SP-" + x.id)}<span class="grow"></span><b>${x.points} pt</b></div></article>`,
         )
         .join(
           "",
         )}${button("new:" + i, "Add story", "Plus", "ghost")}</section>`,
   )
   .join("")}</div>`;
  } else {
    html += `<section class="card notes"><div class="cardTop"><h3>${esc(data.sprint)}</h3><div class="grow"></div>${button("refresh", "Rebuild", "RotateCcw", "ghost")}${button("copy", "Copy", "Copy", "outline")}</div><textarea id="notes" aria-label="Release notes" maxlength="10000">${esc(data.notes || release(data))}</textarea><div class="tools"><small>Draft from ${counts[2]} completed stories</small><div class="grow"></div>${button("download", "Download notes", "Download", "outline")}</div></section>`;
  }
  $("#main").innerHTML = html;
  if (!page) art();
}
function alerts() {
  const { stories, waiting, points } = stats(data);
  return [
    ...(points > data.capacity
      ? [
          {
            a: "settings",
            i: "TriangleAlert",
            t: points - data.capacity + " points over capacity",
          },
        ]
      : []),
    ...waiting.map((s) => ({
      a: "edit:" + s.id,
      i: "Link2",
      t: "SP-" + s.id + " depends on SP-" + s.dependency,
    })),
    ...stories
      .filter((s) => s.risk && s.status !== 2)
      .map((s) => ({
        a: "edit:" + s.id,
        i: "TriangleAlert",
        t: "SP-" + s.id + " · " + s.risk,
      })),
    ...stories
      .filter((s) => !s.owner && s.status !== 2)
      .map((s) => ({
        a: "edit:" + s.id,
        i: "Flag",
        t: "SP-" + s.id + " needs an owner",
      })),
  ];
}
function select(id, labels, values, v, label) {
  return `<select aria-label="${label}" name="${id}">${labels.map((x, i) => `<option value="${values[i]}" ${String(values[i]) === String(v) ? "selected" : ""}>${esc(x)}</option>`).join("")}</select>`;
}
function backlog() {
  let items = data.stories.filter(
    (s) =>
      (filter === "all" ||
        (filter === "in"
          ? s.scope
          : filter === "out"
            ? !s.scope
            : s.status === Number(filter))) &&
      ("SP-" + s.id + " " + s.title + " " + s.description)
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  items.sort((a, b) =>
    sort === "rice"
      ? rice(b) - rice(a)
      : sort === "points"
        ? b.points - a.points
        : b.id - a.id,
  );
  return table(items, true);
}
function table(items, full) {
  if (!items.length)
    return (
      '<div class="empty">No stories here yet. ' +
      button("new", "Add a story", "Plus", "link") +
      "</div>"
    );
  return `<div class="grid ${full ? "full" : ""}"><div class="tr th"><span>Story</span><span>Status</span><span>Points</span><span>Owner</span>${full ? "<span>RICE</span><span>Sprint</span>" : ""}</div>${items.map((s) => `<div class="tr"><button class="story" data-act="edit:${s.id}"><span class="issueicon type${s.id % 3}">${icon(["BookOpen", "Zap", "CheckCheck"][s.id % 3], 15)}</span><span>${esc(s.title)}<small>SP-${s.id}${blocked(s, data.stories) ? " <em>• Blocked</em>" : ""}</small></span></button><button class="pill s${s.status}" data-act="move:${s.id}"><i class="dot d${s.status}"></i>${statuses[s.status]}</button><span class="points">${s.points}</span>${avatar(s.owner)}${full ? "<b>" + Number(rice(s).toFixed(1)) + "</b>" + button("scope:" + s.id, s.scope ? "Remove" : "Add", s.scope ? "X" : "Plus", "link") : ""}</div>`).join("")}</div>`;
}
function art() {
  const c = $("#art").getContext("2d");
  c.scale(2, 2);
  function shape(d, color) {
    c.fillStyle = color;
    c.fill(new Path2D(d));
  }
  function poly(pts, color) {
    shape("M" + pts.join(" L") + " Z", color);
  }
  const sky = c.createLinearGradient(0, 0, 0, 220);
  sky.addColorStop(0, "#dedaff");
  sky.addColorStop(0.72, "#f9e7e6");
  sky.addColorStop(1, "#e9e0ff");
  c.fillStyle = sky;
  c.fillRect(0, 0, 700, 220);
  c.fillStyle = "#fff6de";
  c.beginPath();
  c.arc(516, 81, 48, 0, Math.PI * 2);
  c.fill();
  for (const [x, y, k] of [
    [210, 55, 0.68],
    [572, 38, 0.61],
    [369, 85, 0.4],
    [86, 110, 0.8],
  ]) {
    c.save();
    c.translate(x, y);
    c.scale(k, k);
    shape(
      "M0 15 Q5 7 16 10 Q22 -3 34 3 Q52 -23 72 6 Q85 0 94 12 L117 15Z",
      "#fffaffb0",
    );
    c.restore();
  }
  poly(
    [
      "0 162",
      "108 119",
      "147 135",
      "208 100",
      "245 124",
      "285 109",
      "360 144",
      "407 113",
      "423 118",
      "455 98",
      "501 120",
      "577 72",
      "638 110",
      "700 80",
      "700 220",
      "0 220",
    ],
    "#cbc1fa",
  );
  poly(
    [
      "0 200",
      "120 143",
      "191 165",
      "295 116",
      "329 127",
      "383 94",
      "415 112",
      "426 110",
      "480 136",
      "578 91",
      "638 124",
      "700 91",
      "700 220",
      "0 220",
    ],
    "#b2a5f4",
  );
  poly(
    [
      "141 220",
      "273 160",
      "346 125",
      "380 131",
      "445 81",
      "465 90",
      "504 130",
      "536 148",
      "590 122",
      "700 135",
      "700 220",
    ],
    "#9183e7",
  );
  poly(
    ["445 81", "412 147", "355 181", "428 163", "509 135", "463 92"],
    "#7567d5",
  );
  poly(
    [
      "397 118",
      "445 81",
      "465 90",
      "486 111",
      "455 99",
      "459 107",
      "442 98",
      "431 109",
      "434 96",
    ],
    "#ebe9ff",
  );
  poly(
    [
      "353 220",
      "465 150",
      "498 140",
      "537 106",
      "561 100",
      "619 50",
      "648 67",
      "700 116",
      "700 220",
    ],
    "#8172dc",
  );
  poly(
    [
      "619 50",
      "600 100",
      "601 115",
      "565 155",
      "624 124",
      "643 133",
      "700 166",
      "700 116",
      "648 67",
    ],
    "#5e52bf",
  );
  poly(
    [
      "536 107",
      "619 50",
      "648 67",
      "682 100",
      "647 82",
      "651 93",
      "624 73",
      "611 85",
      "607 78",
      "587 96",
      "582 89",
    ],
    "#f6f4ff",
  );
  poly(
    [
      "275 220",
      "416 177",
      "445 184",
      "519 154",
      "565 158",
      "624 114",
      "651 124",
      "700 100",
      "700 220",
    ],
    "#6558c7",
  );
  shape("M345 220 Q442 208 521 188 T700 141 V220Z", "#4c40a2");
  function pine(x, y, h, color) {
    poly(
      [
        x + " " + (y - h),
        x - h * 0.14 + " " + (y - h * 0.46),
        x - h * 0.065 + " " + (y - h * 0.5),
        x - h * 0.21 + " " + y,
        x + h * 0.21 + " " + y,
        x + h * 0.065 + " " + (y - h * 0.5),
        x + h * 0.14 + " " + (y - h * 0.46),
      ],
      color,
    );
  }
  for (let i = 0; i < 91; i++) {
    let x = 380 + i * 3.6;
    pine(
      x,
      227 - (x - 380) * 0.22 + Math.sin(i * 0.21) * 7,
      9 + Math.abs(Math.sin(i * 24)) * i * 0.38,
      "#4c40a2",
    );
  }
  for (let i = 0; i < 52; i++) {
    let x = 430 + i * 5.5;
    pine(
      x,
      237 - (x - 430) * 0.12,
      17 + Math.abs(Math.sin(i * 6.7)) * i * 0.9,
      "#393489",
    );
  }
  const fog = c.createLinearGradient(0, 0, 320, 0);
  fog.addColorStop(0, "#eeebff");
  fog.addColorStop(0.34, "#eeebfff0");
  fog.addColorStop(1, "#eeebff00");
  c.fillStyle = fog;
  c.fillRect(0, 0, 700, 220);
  c.strokeStyle = "#7455d9";
  c.lineWidth = 1.8;
  c.setLineDash([5, 5]);
  c.stroke(
    new Path2D(
      "M110 167 C180 161 245 126 265 95 C291 48 223 56 245 91 C263 124 323 83 356 60",
    ),
  );
  poly(["333 44", "419 18", "374 85", "369 60"], "#7653f3");
  poly(["369 60", "419 18", "356 54", "355 75"], "#41269f");
  poly(["355 75", "369 60", "373 68"], "#a79bfe");
  poly(["333 44", "419 18", "356 54"], "#967cff");
}
function show(title, body, wide = false) {
  document.body.append($("#notice"));
  modal.className = wide ? "wide" : "";
  modal.innerHTML =
    '<div class="modalTitle"><h2 id="modalTitle">' +
    esc(title) +
    "</h2>" +
    small("close", "Close", "X") +
    "</div>" +
    body;
  if (!modal.open) modal.showModal();
  modal.scrollTop = 0;
  modal.querySelector("[autofocus]")?.focus();
}
function close() {
  document.body.append($("#notice"));
  if (controller) controller.abort();
  pending = false;
  controller = null;
  modal.close();
}
const field = (label, name, val, type = "text", opts = "") =>
  `<label>${label}<input name="${name}" type="${type}" value="${esc(val)}" ${opts}></label>`;
const area = (label, name, val, opts = "") =>
  `<label>${label}<textarea name="${name}" ${opts}>${esc(val)}</textarea></label>`;
const foot = (label, left = "") =>
  "<footer>" +
  left +
  '<div class="grow"></div>' +
  button("close", "Cancel", "", "ghost") +
  '<button class="primary" type="submit">' +
  label +
  "</button></footer>";
function settings() {
  show(
    "Workspace settings",
    `<form id="settings">${field("Project", "project", data.project, "text", 'required maxlength="36"')}<div class="pair">${field("Sprint", "sprint", data.sprint, "text", 'required maxlength="30"')}${field("Capacity in points", "capacity", data.capacity, "number", 'min="1" max="999" required')}</div><div class="pair">${field("Start date", "start", data.start, "date", "required")}${field("End date", "end", data.end, "date", "required")}</div>${area("Sprint goal", "goal", data.goal, 'required maxlength="140"')}<p>One workspace, saved in this browser. Export a copy before switching devices.</p><div class="row">${button("export", "Export JSON", "Download", "outline")}${button("import", "Import JSON", "ArrowUp", "outline")}<input id="importFile" hidden type="file" accept=".json"></div>${foot("Save changes", button("clear", "Clear stories", "", "danger"))}</form>`,
  );
}
function edit(id, status = 0, seed = null) {
  const s = seed ||
    data.stories.find((x) => x.id === id) || {
      title: "",
      points: 3,
      status,
      owner: 0,
      reach: 100,
      impact: 1,
      confidence: 80,
      effort: 1,
      scope: page !== 1,
    };
  const other = data.stories.filter((x) => x.id !== id);
  show(
    id ? "Edit SP-" + id : "Add story",
    `<form id="story" data-id="${id || 0}">${field("Story title", "title", s.title, "text", 'required maxlength="140" autofocus placeholder="What should change?"')}
 <div class="triple"><label>Status${select("status", statuses, [0, 1, 2], s.status, "Status")}</label><label>Owner${select("owner", people, [0, 1, 2, 3, 4], s.owner, "Owner")}</label>${field("Story points", "points", s.points, "number", 'min="1" max="100" required')}</div>
 ${area("User story", "description", s.description, 'maxlength="3000" placeholder="As a … I want … so that …"')}${area("Acceptance criteria", "criteria", s.criteria, 'maxlength="3000" placeholder="Given … when … then …"')}
 <label>Depends on${select("dependency", ["No dependency", ...other.map((x) => "SP-" + x.id + " · " + x.title)], [0, ...other.map((x) => x.id)], s.dependency || 0, "Dependency")}</label>
 ${field("Delivery risk", "risk", s.risk, "text", 'maxlength="3000"')}
 <details><summary>RICE estimates · <span id="score">${Number(rice(s).toFixed(1))}</span></summary><div class="pair">${field("Reach (people per month)", "reach", s.reach, "number", 'required min="0" max="1000000000"')}${field("Impact (0.25–3)", "impact", s.impact, "number", 'required min="0.25" max="3" step="0.25"')}${field("Confidence (%)", "confidence", s.confidence, "number", 'min="0" max="100" required')}${field("Effort (person-months)", "effort", s.effort, "number", 'required min="0.1" max="10000" step="0.1"')}</div></details>
 <label class="check"><input type="checkbox" name="scope" ${s.scope ? "checked" : ""}> Include in ${esc(data.sprint)}</label>${foot("Save story", id ? button("delete:" + id, "Delete", "Trash2", "danger") : "")}</form>`,
    true,
  );
}
function move(s, v) {
  s.status = v;
  save();
  render();
  toast("SP-" + s.id + " moved to " + statuses[v]);
}
function planner() {
  const manual = mode === "stories",
    desc = manual
      ? "Describe a feature or paste requirements. Review every story before adding it."
      : mode === "goal"
        ? "Draft an outcome from the titles of all sprint stories."
        : "Draft customer-facing notes from completed story titles.";
  const list = stats(data).stories.filter(
    (x) => mode !== "notes" || x.status === 2,
  );
  show(
    "AI planner",
    `<div class="tabs">${["stories", "goal", "notes"].map((k, i) => button("plan:" + k, ["Stories", "Sprint goal", "Release notes"][i], "", mode === k ? "selected" : "")).join("")}</div><p>${desc}</p>
 ${manual ? area("Requirements", "brief", brief, 'id="brief" maxlength="5000" rows="5" placeholder="Let customers retry a failed payment without losing their cart."') + button("example", "Use example", "WandSparkles", "link") : '<div class="payload">' + (list.map((s) => esc(s.title)).join("<br>") || "No matching stories.") + "</div>"}
 <div class="aiinfo">${icon("Plug")}<div><b>TensorPass AI Connect</b><small>${connected ? "Connected · Generate sends only the " + (manual ? "requirements" : "listed titles") + " to your AI provider." : "Connect your own AI account, or try local templates offline."}</small></div></div>
 <div id="feedback" role="status"></div>
 <footer>${button("local", "Use template", "FileText", "outline")}<div class="grow"></div>${button(connected ? "generate" : "connect:plan", connected ? "Generate" : "Connect AI", connected ? "Sparkles" : "Plug", "primary")}</footer>`,
    true,
  );
}
function review() {
  const label = source === "AI" ? "AI draft" : "Local template";
  show(
    "Review " +
      (mode === "stories"
        ? "stories"
        : mode === "goal"
          ? "sprint goal"
          : "release notes"),
    `<p>${label} · ${mode === "stories" ? "Select and edit the stories you want to keep. RICE estimates start with editable defaults." : "Edit before replacing your current " + (mode === "goal" ? "goal." : "notes.")}</p>
 <form id="review">${mode === "stories" ? drafts.map((s, i) => `<div class="draft"><label class="check"><input type="checkbox" name="pick${i}" checked> Story ${i + 1}</label>${field("Title", "title" + i, s.title, "text", 'maxlength="140"')}${area("User story", "description" + i, s.description, 'maxlength="3000"')}${area("Acceptance criteria", "criteria" + i, s.criteria, 'maxlength="3000"')}${field("Risk or dependency", "risk" + i, s.risk, "text", 'maxlength="3000"')}${field("Points", "points" + i, s.points, "number", 'min="1" max="100"')}</div>`).join("") + `<label class="check"><input name="scope" type="checkbox" checked> Include in ${esc(data.sprint)}</label>` : area("Draft", "answer", answer, 'rows="7" required maxlength="' + (mode === "goal" ? 140 : 9000) + '"')}
 ${foot(mode === "stories" ? "Add selected" : "Apply draft", button("back", "Back", "ArrowLeft", "ghost"))}</form>`,
    true,
  );
}
async function generate(local) {
  if (pending) return;
  const input =
    mode === "stories"
      ? brief.trim()
      : stats(data)
          .stories.filter((s) => mode !== "notes" || s.status === 2)
          .map((s) => s.title)
          .join("\n");
  if (!input)
    return toast(
      mode === "stories"
        ? "Enter a requirement first."
        : "Add relevant stories first.",
    );
  if (local) {
    source = "template";
    if (mode === "stories") drafts = sampleDraft(input);
    else answer = mode === "notes" ? release(data) : goalDraft(data);
    if (mode === "stories" && !drafts.length)
      return toast("Describe at least one feature.");
    review();
    return;
  }
  if (!connected) return connect(true);
  const task = new AbortController();
  controller = task;
  pending = true;
  show(
    "Drafting with AI",
    `<p>Waiting for your provider. You can stop this request and keep your input.</p>${button("stop", "Stop generating", "X", "outline")}`,
  );
  const timer = setTimeout(() => task.abort(), 60000);
  try {
    const result = await requestAI(client, mode, input, task.signal);
    if (controller !== task) return;
    source = "AI";
    if (mode === "stories") drafts = result;
    else answer = result;
    review();
  } catch (e) {
    if (controller === task) {
      planner();
      $("#feedback").textContent =
        (task.signal.aborted
          ? "Request timed out."
          : e.message.startsWith("Provider returned")
            ? e.message
            : "No usable draft returned.") +
        " Your input is saved. Retry or use a template.";
    }
  } finally {
    clearTimeout(timer);
    if (controller === task) {
      controller = null;
      pending = false;
    }
  }
}
let resumePlan = false,
  loading = null;
function showConnect(error = "") {
  const route = client?.walletRoute;
  const app = route?.kind === "androidApp" || route?.kind === "iphoneBrowser";
  show(
    "TensorPass AI Connect",
    `<p>Use your own AI account for story, sprint goal and release note drafts. You review each draft before saving.</p><div class="aiinfo">${icon("Plug", 22)}<div><b>${connected ? "Connected" : client ? "Choose a connection" : "Connection setup"}</b><small>${esc(error || aiState || "Loading the AI Connect SDK…")}</small></div></div>
 ${connected ? button("disconnect", "Disconnect", "Unplug", "outline") : client ? `<div class="choices">${button("wallet", "Connect AI Wallet", "Plug", "primary")}${app ? button("app", "Open TensorPass app", "Smartphone", "outline") : ""}${button("router", "Sign in with OpenRouter", "ArrowUpRight", "outline")}${config.key ? button("tensorpass", "Sign in with TensorPass", "ArrowUpRight", "outline") : ""}</div>` : error && location.protocol !== "file:" ? button("retry", "Retry connection", "RotateCcw", "outline") : ""}
 <p>${location.protocol === "file:" ? "For live AI, serve this app on localhost or HTTPS. Local planning works in this file." : "Use only non-confidential requirements. Your chosen provider may charge for usage."}</p>
 <a target="_blank" rel="noopener noreferrer" href="https://tensorpass.app/wallet">Get AI Wallet ${icon("ExternalLink", 14)}</a>
 <footer>${button(resumePlan ? "back" : "close", resumePlan ? "Return to planner" : "Done", "", "primary")}</footer>`,
  );
  modal.dataset.connection = "yes";
}
function onConnection(state) {
  connected = state.status === "connected";
  aiState = connected
    ? "Ready to generate drafts."
    : {
        noWallet: "No wallet detected. Install AI Wallet or sign in below.",
        connecting: "Approve the connection in your wallet.",
        disconnected: "Wallet disconnected.",
        error: "Connection failed or cancelled. Choose a method to retry.",
        checking: "Checking for AI Wallet…",
      }[state.status] || "Select a method below.";
  let b = $(".connect");
  if (b)
    b.innerHTML =
      '<i class="dot ' +
      (connected ? "green" : "") +
      '"></i>' +
      (connected ? "AI connected" : "Connect AI");
  if (modal.open && $("#modalTitle")?.textContent === "TensorPass AI Connect")
    showConnect();
}
async function connect(resume, background = false) {
  resumePlan = resume;
  if (location.protocol === "file:")
    return showConnect("Offline preview. AI sign-in requires a web origin.");
  if (!background) showConnect();
  if (client) return;
  try {
    loading ??= import(config.sdk);
    const sdk = await loading;
    if (!client) {
      client = new sdk.AiConnect(config.key ? { siteKey: config.key } : {});
      client.subscribe(onConnection);
      onConnection(client.state);
    }
  } catch {
    loading = null;
    if (modal.open && $("#modalTitle")?.textContent === "TensorPass AI Connect")
      showConnect(
        "Could not load AI Connect. Check your internet connection or try a local template.",
      );
  }
}
async function account(a) {
  try {
    if (a === "disconnect") await client.disconnect();
    else if (a === "wallet") await client.connect();
    else if (a === "app") {
      if (client.walletRoute.kind === "iphoneBrowser")
        location.href = client.walletRoute.appUrl;
      else await client.handOverToApp();
    } else await client.signIn(a === "router" ? "openrouter" : "tensorpass");
    onConnection(client.state);
  } catch {
    if (modal.open && $("#modalTitle")?.textContent === "TensorPass AI Connect")
      showConnect(
        "Connection was interrupted. Allow pop-ups or try another method.",
      );
  }
}
function download(name, content) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(
    new Blob([content], { type: "text/plain;charset=utf-8" }),
  );
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function confirmAction(t, body, act) {
  show(
    t,
    "<p>" +
      esc(body) +
      "</p><footer>" +
      button("close", "Cancel", "", "outline") +
      button(act, "Confirm", "", "primary") +
      "</footer>",
  );
}
function changePage(i) {
  page = i;
  query = "";
  filter = "all";
  mobile = false;
  close();
  layout();
  window.scrollTo(0, 0);
}
function imported(d) {
  const pos = (x) => Number.isFinite(x) && x > 0,
    txt = (x) => typeof x === "string",
    validDate = (x) =>
      txt(x) && /^\d{4}-\d{2}-\d{2}$/.test(x) && Number.isFinite(Date.parse(x));
  if (
    !d ||
    !Array.isArray(d.stories) ||
    ![d.project, d.sprint, d.goal, d.notes].every(txt) ||
    !validDate(d.start) ||
    !validDate(d.end) ||
    d.start > d.end ||
    !pos(d.capacity) ||
    !Number.isSafeInteger(d.next) ||
    d.next < 1 ||
    d.stories.length > 2000
  )
    throw Error();
  const ids = new Set(d.stories.map((x) => x.id));
  if (
    ids.size !== d.stories.length ||
    !d.stories.every(
      (s) =>
        Number.isSafeInteger(s.id) &&
        s.id > 0 &&
        s.id < d.next &&
        [s.description, s.title, s.criteria, s.risk].every(txt) &&
        typeof s.scope === "boolean" &&
        [0, 1, 2].includes(s.status) &&
        [0, 1, 2, 3, 4].includes(s.owner) &&
        pos(s.points) &&
        pos(s.effort) &&
        pos(s.impact) &&
        Number.isFinite(s.reach) &&
        Number.isFinite(s.confidence) &&
        (s.dependency === 0 || ids.has(s.dependency)) &&
        !cycle(d.stories, s.id, s.dependency),
    )
  )
    throw Error();
  return d;
}
document.addEventListener("click", async (e) => {
  const b = e.target.closest("[data-act]");
  if (!b) return;
  if (mobile && b.closest("aside")) {
    mobile = false;
    $(".frame").classList.remove("mobile");
  }
  const [a, p, q] = b.dataset.act.split(":"),
    id = Number(p),
    s = data.stories.find((x) => x.id === id);
  switch (a) {
    case "menu":
      if (innerWidth <= 900) mobile = !mobile;
      else collapsed = !collapsed;
      layout();
      break;
    case "nav":
      changePage(id);
      break;
    case "settings":
      settings();
      break;
    case "close":
      close();
      break;
    case "help":
      show(
        "Help & shortcuts",
        "<p>Start with the sample sprint, or clear its stories in Settings. Edit the project name, dates, capacity and goal there.</p><p>Open a story to edit it. Change status using a status pill, or drag a card on the board. The backlog ranks work by RICE. Dependencies are warnings, so you can still move a story.</p><p>Plan with AI uses TensorPass after you connect. Local templates use one requirement per line, up to six. They do not contact an AI provider.</p><p>Press <kbd>N</kbd> for a new story, <kbd>P</kbd> for the planner or <kbd>Esc</kbd> to close a dialog.</p>",
      );
      break;
    case "new":
      edit(0, id || 0);
      break;
    case "edit":
      edit(id);
      break;
    case "scope":
      s.scope = !s.scope;
      save();
      render();
      toast(s.scope ? "Added to sprint" : "Returned to unscheduled backlog");
      break;
    case "move":
      show(
        "Move SP-" + id,
        "<p>" +
          esc(s.title) +
          '</p><div class="choices">' +
          statuses
            .map((t, i) =>
              button(
                "set:" + id + ":" + i,
                t,
                i === s.status ? "Check" : "Circle",
                i === s.status ? "selected" : "outline",
              ),
            )
            .join("") +
          "</div>",
      );
      break;
    case "set":
      close();
      move(s, Number(q));
      break;
    case "status":
      changePage(1);
      filter = p;
      render();
      break;
    case "risks":
      show(
        "Risks & dependencies",
        alerts()
          .map((x) => button(x.a, esc(x.t), x.i, "warning"))
          .join("") || "<p>No open risks or blockers in this sprint.</p>",
      );
      break;
    case "delete":
      confirmAction(
        "Delete story?",
        s.title + " and any links to it will be removed.",
        "remove:" + id,
      );
      break;
    case "remove":
      data.stories = data.stories.filter((x) => x !== s);
      for (const x of data.stories) if (x.dependency === id) x.dependency = 0;
      save();
      close();
      render();
      break;
    case "clear":
      confirmAction(
        "Clear all stories?",
        "All sprint and backlog stories and release notes will be removed. Export first to keep a copy.",
        "clearAll",
      );
      break;
    case "clearAll":
      data.stories = [];
      data.notes = "";
      brief = "";
      try {
        localStorage.removeItem("sp-brief");
      } catch {}
      save();
      changePage(0);
      break;
    case "export":
      download("SprintPilot.json", JSON.stringify(data, null, 2));
      break;
    case "import":
      $("#importFile").click();
      break;
    case "restore":
      data = formDraft;
      save();
      changePage(0);
      break;
    case "plan":
      mode = p;
      planner();
      break;
    case "stop":
      close();
      planner();
      break;
    case "back":
      planner();
      break;
    case "example":
      brief =
        "Let shoppers retry a failed payment without losing their cart.\nShow the delivery fee before requesting payment.";
      $("#brief").value = brief;
      try {
        localStorage.setItem("sp-brief", brief);
      } catch {}
      break;
    case "generate":
    case "local":
      generate(a === "local");
      break;
    case "connect":
      connect(p === "plan");
      break;
    case "retry":
      connect(resumePlan);
      break;
    case "wallet":
    case "app":
    case "router":
    case "tensorpass":
    case "disconnect":
      account(a);
      break;
    case "refresh":
      if (data.notes)
        confirmAction(
          "Replace edited notes?",
          "Rebuild from the current completed stories.",
          "rebuild",
        );
      else {
        render();
        toast("Up to date");
      }
      break;
    case "rebuild":
      data.notes = "";
      save();
      close();
      render();
      break;
    case "download":
      download("Release-notes.txt", $("#notes").value);
      break;
    case "copy":
      try {
        await navigator.clipboard.writeText($("#notes").value);
        toast("Notes copied");
      } catch {
        $("#notes").select();
        toast("Select Copy to copy these notes.");
      }
      break;
  }
});
document.addEventListener("submit", (e) => {
  e.preventDefault();
  const f = e.target,
    v = Object.fromEntries(new FormData(f));
  for (const k of Object.keys(v)) v[k] = v[k].trim();
  if (f.id === "settings") {
    if (!v.project || !v.goal || !v.sprint || v.end < v.start)
      return toast("Check project, sprint, goal and date order.");
    Object.assign(data, v, { capacity: +v.capacity });
  } else if (f.id === "story") {
    const id = Number(f.dataset.id);
    if (!v.title) return toast("Enter a story title.");
    for (const k of [
      "status",
      "owner",
      "points",
      "reach",
      "impact",
      "effort",
      "confidence",
      "dependency",
    ])
      v[k] = Number(v[k]);
    if (cycle(data.stories, id, v.dependency))
      return toast("This dependency creates a cycle.");
    v.scope = !!v.scope;
    if (id)
      Object.assign(
        data.stories.find((x) => x.id === id),
        v,
      );
    else data.stories.unshift({ ...v, id: data.next++ });
    if (!v.scope || (page === 1 && filter === "out")) page = 1;
    filter = "all";
    query = "";
    toast("Story saved");
  } else if (f.id === "review") {
    if (mode === "stories") {
      const chosen = drafts.flatMap((_, i) =>
        v["pick" + i]
          ? [
              {
                title: v["title" + i],
                description: v["description" + i],
                criteria: v["criteria" + i],
                risk: v["risk" + i],
                points: +v["points" + i],
                scope: !!v.scope,
                status: 0,
                owner: 0,
                dependency: 0,
                reach: 100,
                impact: 1,
                confidence: 80,
                effort: 1,
              },
            ]
          : [],
      );
      if (!chosen.length || chosen.some((s) => !s.title || !s.points))
        return toast("Select stories with titles and points.");
      data.stories.unshift(...chosen.map((s) => ({ ...s, id: data.next++ })));
      page = v.scope ? 0 : 1;
      filter = "all";
      query = "";
      toast(
        "Added " +
          chosen.length +
          (chosen.length === 1 ? " story" : " stories"),
      );
    } else {
      if (!v.answer) return toast("Enter a draft.");
      data[mode] = v.answer;
      page = mode === "goal" ? 0 : 3;
    }
  }
  save();
  close();
  layout();
});
document.addEventListener("input", (e) => {
  const el = e.target;
  if (el.id === "search") {
    query = el.value;
    $("#rows").innerHTML = backlog();
  }
  if (el.id === "notes") {
    data.notes = el.value;
    save();
  }
  if (el.id === "brief") {
    brief = el.value;
    try {
      localStorage.setItem("sp-brief", brief);
    } catch {}
  }
  if (el.closest("#story")) {
    const n = rice(Object.fromEntries(new FormData($("#story"))));
    $("#score").textContent = Number.isFinite(n) ? Number(n.toFixed(1)) : "—";
  }
});
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.name === "filter" || t.name === "sort") {
    if (t.name === "filter") filter = t.value;
    else sort = t.value;
    $("#rows").innerHTML = backlog();
  }
  if (t.name?.startsWith("move:"))
    move(
      data.stories.find((s) => s.id === Number(t.name.split(":")[1])),
      Number(t.value),
    );
  if (t.id === "importFile" && t.files.length) {
    try {
      if (t.files[0].size > 3000000) throw Error();
      formDraft = imported(JSON.parse(await t.files[0].text()));
      confirmAction(
        "Replace workspace?",
        "Load " +
          formDraft.stories.length +
          " stories from " +
          formDraft.project +
          " over the current workspace?",
        "restore",
      );
    } catch {
      toast("Choose a valid SprintPilot export under 3 MB.");
    }
  }
});
let dragging = null;
document.addEventListener("dragstart", (e) => {
  const a = e.target.closest("article");
  if (a) {
    dragging = Number(a.dataset.id);
    e.dataTransfer.setData("text/plain", String(dragging));
  }
});
document.addEventListener("dragover", (e) => {
  if (dragging && e.target.closest(".lane")) e.preventDefault();
});
document.addEventListener("drop", (e) => {
  const l = e.target.closest(".lane");
  if (l && dragging) {
    e.preventDefault();
    move(
      data.stories.find((s) => s.id === dragging),
      Number(l.dataset.lane),
    );
  }
});
document.addEventListener("dragend", () => {
  dragging = null;
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && mobile && !modal.open) {
    mobile = false;
    layout();
    return;
  }
  if (
    modal.open ||
    e.target.matches("input,textarea,select") ||
    e.altKey ||
    e.ctrlKey ||
    e.metaKey
  )
    return;
  if (e.key === "n" || e.key === "p") {
    e.preventDefault();
    if (e.key === "n") edit(0);
    else {
      mode = "stories";
      planner();
    }
  }
});
if (location.protocol === "https:" || location.protocol === "http:")
  connect(false, true);
modal.addEventListener("close", () => {
  if (modal.contains($("#notice"))) document.body.append($("#notice"));
});
modal.addEventListener("cancel", (e) => {
  e.preventDefault();
  close();
});
layout();
