import { readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import Ajv2020 from "ajv/dist/2020.js";
import { parse } from "parse5";
import schema from "../schemas/visible-copy.schema.json" with { type: "json" };
import { fail, issueArg, json } from "./common.mjs";
import { isFormalIssue } from "./phase-gate.mjs";

function outputArg() {
  const index = process.argv.indexOf("--output");
  return index >= 0 && process.argv[index + 1] ? resolve(process.argv[index + 1]) : undefined;
}

function decode(value) {
  return value
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&quot;/g, '"');
}

function normalize(value) {
  return decode(String(value)).replace(/\s+/g, " ").trim();
}

const ignoredTags = new Set(["script", "style", "noscript", "svg", "path", "meta", "link"]);
const textTags = new Set(["a", "aside", "blockquote", "button", "div", "figcaption", "h1", "h2", "h3", "h4", "h5", "h6", "label", "li", "p", "small", "span", "td", "th"]);

function directText(node) {
  return normalize((node.childNodes ?? []).filter((child) => child.nodeName === "#text").map((child) => child.value).join(" "));
}

function collectTextElements(node, result = []) {
  if (!node || ignoredTags.has(node.tagName)) return result;
  if (node.tagName && textTags.has(node.tagName) && directText(node)) {
    const attributes = Object.fromEntries((node.attrs ?? []).map((attribute) => [attribute.name, attribute.value]));
    result.push({ tag: node.tagName, copyId: attributes["data-copy-id"] ?? null, text: directText(node) });
  }
  for (const child of node.childNodes ?? []) collectTextElements(child, result);
  return result;
}

try {
  const issueDir = issueArg();
  const issue = await json(resolve(issueDir, "issue.json"));
  if (!isFormalIssue(issue)) {
    console.log("Visible-copy provenance is only required for a formal issue");
    process.exit(0);
  }

  const copyPath = resolve(issueDir, "visible-copy.json");
  if (!existsSync(copyPath)) throw new Error("Formal issue is missing visible-copy.json");
  const copy = await json(copyPath);
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  if (!validate(copy)) throw new Error(`visible-copy.json is invalid: ${validate.errors.map((error) => `${error.instancePath} ${error.message}`).join(", ")}`);
  if (copy.issueNumber !== issue.issueNumber) throw new Error("visible-copy.json issue number does not match issue.json");

  const sources = await json(resolve(issueDir, "sources.json"));
  const sourceIds = new Set(sources.map((source) => source.id));
  const entries = new Map();
  const interfaceText = new Map([["skip-link", "跳到刊物正文"]]);
  for (const entry of copy.nodes) {
    if (entries.has(entry.id)) throw new Error(`Duplicate visible-copy ID: ${entry.id}`);
    if (!new Set(["title", "interface"]).has(entry.kind) && !entry.sourceId) throw new Error(`Visible text is missing a source: ${entry.id}`);
    if (entry.kind === "interface" && interfaceText.get(entry.id) !== normalize(entry.text)) throw new Error(`Interface text is not an approved fixed label: ${entry.id}`);
    if (entry.sourceId && !sourceIds.has(entry.sourceId)) throw new Error(`Visible text uses an unknown source: ${entry.id}/${entry.sourceId}`);
    if (entry.kind === "translation" && (!entry.sourceId || !entry.sourceRange)) throw new Error(`Translation record is incomplete: ${entry.copyId}`);
    entries.set(entry.id, { ...entry, normalizedText: normalize(entry.text) });
  }

  const outputDir = outputArg();
  if (!outputDir) throw new Error("Formal visible-copy validation requires --output <path>");
  const htmlPath = resolve(outputDir, "index.html");
  if (!existsSync(htmlPath)) throw new Error(`Rendered page does not exist: ${htmlPath}`);
  const elements = collectTextElements(parse(await readFile(htmlPath, "utf8")));
  const seen = new Set();
  for (const element of elements) {
    if (!element.copyId) throw new Error(`Visible ${element.tag} text is missing data-copy-id: ${element.text.slice(0, 80)}`);
    if (seen.has(element.copyId)) throw new Error(`data-copy-id is repeated in the page: ${element.copyId}`);
    seen.add(element.copyId);
    const entry = entries.get(element.copyId);
    if (!entry) throw new Error(`Page text has no visible-copy record: ${element.copyId}`);
    if (entry.normalizedText !== element.text) throw new Error(`Page text differs from visible-copy record: ${element.copyId}`);
  }
  for (const id of entries.keys()) if (!seen.has(id)) throw new Error(`visible-copy record is not rendered: ${id}`);

  console.log(`Visible copy valid: ${elements.length} sourced text elements`);
} catch (error) {
  fail(error);
}
