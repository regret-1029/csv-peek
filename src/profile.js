// Column profiling: type inference, nulls, distinct, numeric stats.

const INT_RE = /^[+-]?\d+$/;
const FLOAT_RE = /^[+-]?(\d+\.\d*|\.\d+|\d+)([eE][+-]?\d+)?$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}([ T]\d{2}:\d{2}(:\d{2})?)?$/;
const BOOLS = new Set(["true", "false", "yes", "no"]);

export function inferValueType(v) {
  const s = v.trim();
  if (s === "") return "null";
  if (INT_RE.test(s)) return "integer";
  if (FLOAT_RE.test(s) && /[.eE]/.test(s)) return "float";
  if (BOOLS.has(s.toLowerCase())) return "boolean";
  if (DATE_RE.test(s) && !Number.isNaN(Date.parse(s))) return "date";
  return "string";
}

function mergeTypes(types) {
  const present = [...types].filter((t) => t !== "null");
  if (present.length === 0) return "empty";
  if (present.length === 1) return present[0];
  const set = new Set(present);
  if (set.size === 2 && set.has("integer") && set.has("float")) return "float";
  return "mixed(" + present.sort().join("+") + ")";
}

export function profileCsv(rows, { header = true } = {}) {
  if (rows.length === 0) return { columns: [], rowCount: 0, duplicateRows: 0, raggedRows: 0 };
  const width = Math.max(...rows.map((r) => r.length));
  const names = header
    ? Array.from({ length: width }, (_, i) => rows[0][i]?.trim() || `col_${i + 1}`)
    : Array.from({ length: width }, (_, i) => `col_${i + 1}`);
  const data = header ? rows.slice(1) : rows;

  let raggedRows = 0;
  const seen = new Set();
  let duplicateRows = 0;
  for (const r of data) {
    if (r.length !== width) raggedRows++;
    const key = r.join("\u0000");
    if (seen.has(key)) duplicateRows++;
    else seen.add(key);
  }

  const columns = names.map((name, ci) => {
    const types = new Set();
    const distinct = new Set();
    let nulls = 0;
    let min = Infinity;
    let max = -Infinity;
    let sum = 0;
    let numeric = 0;
    let maxLen = 0;
    const examples = [];
    for (const r of data) {
      const raw = r[ci] ?? "";
      const t = inferValueType(raw);
      types.add(t);
      if (t === "null") {
        nulls++;
        continue;
      }
      const v = raw.trim();
      distinct.add(v);
      if (examples.length < 3 && !examples.includes(v)) examples.push(v);
      maxLen = Math.max(maxLen, v.length);
      if (t === "integer" || t === "float") {
        const n = Number(v);
        numeric++;
        sum += n;
        if (n < min) min = n;
        if (n > max) max = n;
      }
    }
    const type = mergeTypes(types);
    const col = {
      name,
      type,
      nulls,
      nullPct: data.length ? +(100 * nulls / data.length).toFixed(1) : 0,
      distinct: distinct.size,
      maxLen,
      examples,
    };
    if ((type === "integer" || type === "float") && numeric > 0) {
      col.min = min;
      col.max = max;
      col.mean = +(sum / numeric).toFixed(4);
    }
    return col;
  });

  return { columns, rowCount: data.length, duplicateRows, raggedRows, width };
}

export function toMarkdown(profile, { file = "input.csv", delimiter = "," } = {}) {
  const delimName = { ",": "comma", ";": "semicolon", "\t": "tab", "|": "pipe" }[delimiter] ?? delimiter;
  const lines = [
    `# csv-peek: ${file}`,
    "",
    `${profile.rowCount} data rows x ${profile.width ?? profile.columns.length} columns, delimiter: ${delimName}, duplicate rows: ${profile.duplicateRows}, ragged rows: ${profile.raggedRows}`,
    "",
    "| column | type | nulls | distinct | min | max | mean | examples |",
    "|---|---|---:|---:|---:|---:|---:|---|",
  ];
  for (const c of profile.columns) {
    const ex = c.examples.map((e) => "`" + e.replace(/\|/g, "\\|").slice(0, 24) + "`").join(", ");
    lines.push(
      `| ${c.name} | ${c.type} | ${c.nulls} (${c.nullPct}%) | ${c.distinct} | ${c.min ?? ""} | ${c.max ?? ""} | ${c.mean ?? ""} | ${ex} |`,
    );
  }
  return lines.join("\n") + "\n";
}
