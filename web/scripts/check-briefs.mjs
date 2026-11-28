import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import addFormats from "ajv-formats";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..");
const schemaPath = path.join(repoRoot, "schema", "brief.schema.json");
const dataPath = path.join(repoRoot, "data", "briefs.json");

const schema = JSON.parse(await readFile(schemaPath, "utf8"));
const data = JSON.parse(await readFile(dataPath, "utf8"));

if (!Array.isArray(data)) {
  console.error("data/briefs.json must be an array of brief entries");
  process.exit(1);
}

const ajv = new Ajv2020({ allErrors: true, strict: false });
addFormats(ajv);
const validate = ajv.compile(schema);

let ok = true;
for (let i = 0; i < data.length; i++) {
  const entry = data[i];
  const valid = validate(entry);
  const date = entry && typeof entry === "object" && "date" in entry ? entry.date : "<unknown>";
  if (valid) {
    console.log(`entry ${i} (${date}): OK`);
  } else {
    ok = false;
    console.error(`entry ${i} (${date}): INVALID`);
    for (const err of validate.errors ?? []) {
      console.error(`  - ${err.instancePath || "/"} ${err.message}`);
    }
  }
}

if (!ok) {
  process.exit(1);
}

console.log(`All ${data.length} entries match ${path.relative(repoRoot, schemaPath)}.`);
