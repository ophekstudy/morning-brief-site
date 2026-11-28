import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { compile } from "json-schema-to-typescript";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const webRoot = path.resolve(__dirname, "..");
const repoRoot = path.resolve(webRoot, "..");
const schemaPath = path.join(repoRoot, "schema", "brief.schema.json");
const outputPath = path.join(webRoot, "src", "brief.ts");

const schema = JSON.parse(await readFile(schemaPath, "utf8"));

const ts = await compile(schema, "Brief", {
  bannerComment:
    "/* eslint-disable */\n/**\n * This file was automatically generated from schema/brief.schema.json.\n * DO NOT EDIT BY HAND. Run `npm run generate:brief` from web/ to regenerate.\n */",
  additionalProperties: false,
});

await mkdir(path.dirname(outputPath), { recursive: true });
await writeFile(outputPath, ts, "utf8");
console.log(`Generated ${path.relative(repoRoot, outputPath)} from ${path.relative(repoRoot, schemaPath)}`);
