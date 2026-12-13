import { test } from "node:test";
import assert from "node:assert/strict";
import { parseCsv, sniffDelimiter } from "../src/csv.js";
import { profileCsv, inferValueType, toMarkdown } from "../src/profile.js";

test("parses quoted fields with commas and escaped quotes", () => {
  const { rows } = parseCsv('name,note\n"Ada, A.","said ""hi"""\nBob,plain\n');
  assert.deepEqual(rows[1], ["Ada, A.", 'said "hi"']);
  assert.deepEqual(rows[2], ["Bob", "plain"]);
});

test("handles CRLF and missing trailing newline", () => {
  const { rows } = parseCsv("a,b\r\n1,2\r\n3,4");
  assert.deepEqual(rows, [["a", "b"], ["1", "2"], ["3", "4"]]);
});

test("sniffs semicolon, tab and pipe delimiters", () => {
  assert.equal(sniffDelimiter("a;b;c\n1;2;3"), ";");
  assert.equal(sniffDelimiter("a\tb\tc\n1\t2\t3"), "\t");
  assert.equal(sniffDelimiter("a|b|c\n1|2|3"), "|");
  assert.equal(sniffDelimiter('a,"b;c"\n1,2'), ",");
});

test("infers value types", () => {
  assert.equal(inferValueType("42"), "integer");
  assert.equal(inferValueType("-3.14"), "float");
  assert.equal(inferValueType("1e6"), "float");
  assert.equal(inferValueType("true"), "boolean");
  assert.equal(inferValueType("2026-12-13"), "date");
  assert.equal(inferValueType("hello"), "string");
  assert.equal(inferValueType("  "), "null");
});

test("profiles types, nulls, distinct and numeric stats", () => {
  const { rows } = parseCsv("id,score,city\n1,9.5,Nanjing\n2,,Nanjing\n3,7.0,Suzhou\n");
  const p = profileCsv(rows);
  assert.equal(p.rowCount, 3);
  const [id, score, city] = p.columns;
  assert.equal(id.type, "integer");
  assert.equal(id.min, 1);
  assert.equal(id.max, 3);
  assert.equal(id.mean, 2);
  assert.equal(score.type, "float");
  assert.equal(score.nulls, 1);
  assert.equal(city.type, "string");
  assert.equal(city.distinct, 2);
});

test("integer + float column merges to float; mixed stays mixed", () => {
  const { rows } = parseCsv("x,y\n1,1\n2.5,abc\n");
  const p = profileCsv(rows);
  assert.equal(p.columns[0].type, "float");
  assert.match(p.columns[1].type, /^mixed\(/);
});

test("counts duplicate and ragged rows", () => {
  const { rows } = parseCsv("a,b\n1,2\n1,2\n3\n");
  const p = profileCsv(rows);
  assert.equal(p.duplicateRows, 1);
  assert.equal(p.raggedRows, 1);
});

test("no-header mode names columns col_n", () => {
  const { rows } = parseCsv("1,2\n3,4\n");
  const p = profileCsv(rows, { header: false });
  assert.deepEqual(p.columns.map((c) => c.name), ["col_1", "col_2"]);
  assert.equal(p.rowCount, 2);
});

test("markdown output has header row and stats", () => {
  const { rows } = parseCsv("id,name\n1,Ada\n");
  const md = toMarkdown(profileCsv(rows), { file: "x.csv" });
  assert.match(md, /# csv-peek: x\.csv/);
  assert.match(md, /\| id \| integer \|/);
});

test("empty input profiles to zero rows", () => {
  const p = profileCsv([]);
  assert.equal(p.rowCount, 0);
  assert.deepEqual(p.columns, []);
});
