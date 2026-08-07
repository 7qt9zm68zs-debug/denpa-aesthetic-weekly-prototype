import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
import { issueOutput } from "./issue-mode.mjs";
import { staticServer } from "./server-lib.mjs";

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  const destination = issueOutput(issue);
  const outputDir = resolve(destination.root, destination.name);
  const portIndex = process.argv.indexOf("--port");
  const port = portIndex >= 0 ? Number(process.argv[portIndex + 1]) : 4173;
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("无效端口");
  await staticServer(outputDir, port);
  console.log(`Serving ${outputDir}`);
  console.log(`http://127.0.0.1:${port}`);
} catch (error) { fail(error); }
