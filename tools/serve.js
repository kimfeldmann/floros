const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".geojson": "application/geo+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function createStaticServer(root) {
  const resolvedRoot = path.resolve(root);
  return http.createServer((req, res) => {
    const urlPath = decodeURIComponent(new URL(req.url, "http://127.0.0.1").pathname);
    let filePath = path.normalize(path.join(resolvedRoot, urlPath));
    if (filePath !== resolvedRoot && !filePath.startsWith(resolvedRoot + path.sep)) {
      res.writeHead(403);
      res.end("Forbidden");
      return;
    }
    if (urlPath.endsWith("/")) filePath = path.join(filePath, "index.html");
    fs.readFile(filePath, (err, data) => {
      if (err) {
        res.writeHead(404);
        res.end("Not found");
        return;
      }
      res.writeHead(200, {
        "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream"
      });
      res.end(data);
    });
  });
}

if (require.main === module) {
  const root = path.resolve(__dirname, "..");
  const port = Number(process.env.PORT || 8080);
  createStaticServer(root).listen(port, "127.0.0.1", () => {
    process.stdout.write(`Serving ${root} at http://127.0.0.1:${port}/\n`);
  });
}

module.exports = { createStaticServer };
