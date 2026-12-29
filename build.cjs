const fs = require("node:fs"),
  path = require("node:path"),
  lucide = require("lucide");
const read = (f) => fs.readFileSync(f, "utf8");
const names =
  "PanelLeft LayoutDashboard Layers3 Columns3 NotebookText ChevronDown ChevronRight ChevronLeft ArrowRight Sparkles Plus Search BookOpen Settings2 CircleHelp Plug Zap CalendarDays Ellipsis X Check Download Trash2 ArrowUpRight TriangleAlert Link2 ClipboardList SlidersHorizontal Circle CircleCheck CheckCheck CheckCircle2 CircleDashed Timer Loader Sun CloudCheck HardDrive Menu Flag ListFilter ChevronUp FileText Pencil RotateCcw GripVertical Copy ArrowDown ArrowUp ArrowDownUp Archive Clock3 Target ListChecks ArrowLeft Unplug ArrowUpDown SendHorizontal WandSparkles Milestone SquarePen ListTodo ShieldCheck ExternalLink Play Workflow PlusCircle ChartNoAxesColumn ChartNoAxesCombined Laptop Smartphone".split(
    " ",
  );
const shapes = Object.fromEntries(
  names.map((n) => [
    n,
    lucide[n]
      .map(
        ([tag, a]) =>
          "<" +
          tag +
          " " +
          Object.entries(a)
            .map(([k, v]) => k + '="' + v + '"')
            .join(" ") +
          "/>",
      )
      .join(""),
  ]),
);
const key = process.env.TENSORPASS_SITE_KEY || "";
if (key && !/^tpk_[a-zA-Z0-9_-]+$/.test(key))
  throw Error("Use a public TensorPass site key");
const bundle = process.argv.includes("--bundle");
fs.mkdirSync("dist", { recursive: true });
if (bundle)
  require("esbuild").buildSync({
    stdin: {
      contents: "export { AiConnect } from '@tensorpass/aiconnect'",
      resolveDir: process.cwd(),
    },
    bundle: true,
    minify: true,
    format: "esm",
    platform: "browser",
    target: "es2022",
    outfile: "dist/connect.js",
  });
const config = {
  key,
  sdk: bundle
    ? "./connect.js"
    : "https://esm.sh/@tensorpass/aiconnect@0.1.30?bundle",
};
const license = read(
  path.join(path.dirname(require.resolve("lucide/package.json")), "LICENSE"),
);
const js =
  "const icons=" +
  JSON.stringify(shapes) +
  ",config=" +
  JSON.stringify(config) +
  ";\n" +
  read("planner.js") +
  "\n" +
  read("app.js");
const html = read("shell.html")
  .replace("/*STYLE*/", () => read("styles.css"))
  .replace("/*SCRIPT*/", () => js)
  .replace("LICENSE_HERE", () => license);
fs.writeFileSync("dist/index.html", html);
if (bundle)
  for (const name of ["LICENSE", "NOTICE"])
    fs.copyFileSync(
      "node_modules/@tensorpass/aiconnect/" + name,
      "dist/tensorpass-" + name + ".txt",
    );
console.log("Built", html.length, "characters, SDK:", config.sdk);
