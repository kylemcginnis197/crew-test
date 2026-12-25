import { readFileSync, readdirSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".txt": "text/plain" };
const files = new Map(readdirSync("dist").map((name) => [`/${name}`, name]));
files.set("/", "index.html");

createServer((request, response) => {
  const name = files.get(request.url.split("?")[0]);
  if (!name) return response.writeHead(404).end("Not found");
  response.writeHead(200, { "content-type": `${TYPES[extname(name)]}; charset=utf-8` }).end(readFileSync(`dist/${name}`));
}).listen(Number(process.env.PORT), "127.0.0.1", function () {
  console.log(`http://127.0.0.1:${this.address().port}`);
});
