import Ajv2020 from "ajv/dist/2020.js";
import schema from "../schemas/diversity-audit.schema.json" with { type: "json" };
import { resolve } from "node:path";
import { fail, issueArg, json } from "./common.mjs";
try {
  const audit = await json(resolve(issueArg(), "diversity-audit.json"));
  const validate = new Ajv2020({ allErrors: true, strict: false }).compile(schema);
  if (!validate(audit)) throw new Error(`Diversity audit invalid: ${validate.errors.map((e) => `${e.instancePath} ${e.message}`).join(", ")}`);
  if (audit.passed === false) { console.log(`Diversity audit recorded as not passed: ${audit.reason ?? "see audit"}`); process.exit(0); }
  if (audit.styleConcentration && audit.styleConcentration !== "balanced") throw new Error("Visual style is over-concentrated");
  console.log(`Diversity valid: ${(audit.periods ?? []).length} periods, ${(audit.regions ?? []).length} regions`);
} catch (error) { fail(error); }
