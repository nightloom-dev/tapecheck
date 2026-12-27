/** Serves tests/standins.ts over HTTP in place of Firecrawl, Claude and AssemblyAI's token address. */
import { createServer } from "node:http";
import { standIn } from "../tests/standins.ts";

createServer(async (request, response) => {
  let body = "";
  for await (const chunk of request) body += chunk;
  const answer = request.method === "POST" ? standIn(new URL(request.url!, "http://localhost").pathname, JSON.parse(body), true) : null;
  response.writeHead(answer ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(answer));
}).listen(4599, "127.0.0.1");
