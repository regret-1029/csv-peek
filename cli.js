#!/usr/bin/env node
// csv-peek: profile a CSV file in one glance. Zero dependencies.
import { readFileSync } from "node:fs";
import { parseCsv } from "./src/csv.js";
import { profileCsv, toMarkdown } from "./src/profile.js";

const HELP = `csv-peek - profile a CSV file in one glance

Usage:
  csv-peek <file.csv> [--json] [--no-header] [--delimiter <char>]
  cat file.csv | csv-peek - [--json]

Options:
  --json            output JSON instead of a Markdown table
  --no-header       first row is data, columns are named col_1..col_n
  --delimiter <c>   force delimiter (default: sniff , ; tab |)
  -h, --help        show this help

Reports per column: inferred type (integer/float/boolean/date/string),
null count and %, distinct values, min/max/mean for numeric columns,
and example values. Also counts duplicate and ragged rows.`;

function main(argv) {
  const args = argv.slice(2);
  if (args.includes("-h") || args.includes("--help") || args.length === 0) {
    console.log(HELP);
    return args.length === 0 ? 1 : 0;
  }
  let json = false;
  let header = true;
  let delimiter;
  let file;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--json") json = true;
    else if (a === "--no-header") header = false;
    else if (a === "--delimiter") delimiter = args[++i] === "\\t" ? "\t" : args[i];
    else if (!file) file = a;
    else {
      console.error(`unexpected argument: ${a}`);
      return 1;
    }
  }
  if (!file) {
    console.error("no input file (use - for stdin)");
    return 1;
  }
  let text;
  try {
    text = file === "-" ? readFileSync(0, "utf8") : readFileSync(file, "utf8");
  } catch (e) {
    console.error(`cannot read ${file}: ${e.message}`);
    return 1;
  }
  const { rows, delimiter: used } = parseCsv(text.replace(/^\uFEFF/, ""), delimiter);
  const profile = profileCsv(rows, { header });
  if (json) {
    console.log(JSON.stringify({ file, delimiter: used, ...profile }, null, 2));
  } else {
    process.stdout.write(toMarkdown(profile, { file, delimiter: used }));
  }
  return 0;
}

process.exit(main(process.argv));
