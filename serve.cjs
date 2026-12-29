const http = require("node:http"),
  fs = require("node:fs");
const server = http.createServer((req, res) => {
  const path = req.url.split("?")[0].slice(1) || "index.html";
  if (
    ![
      "index.html",
      "connect.js",
      "tensorpass-LICENSE.txt",
      "tensorpass-NOTICE.txt",
    ].includes(path) ||
    !fs.existsSync("dist/" + path)
  ) {
    res.writeHead(404);
    return res.end();
  }
  res.setHeader(
    "Content-Type",
    (path.endsWith("js")
      ? "text/javascript"
      : path.endsWith("html")
        ? "text/html"
        : "text/plain") + "; charset=utf-8",
  );
  res.setHeader("Referrer-Policy", "no-referrer");
  fs.createReadStream("dist/" + path).pipe(res);
});
if (require.main === module)
  server.listen(Number(process.env.PORT || 4173), "127.0.0.1", () =>
    console.log("SprintPilot at http://127.0.0.1:" + server.address().port),
  );
module.exports = server;
