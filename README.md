# csv-peek

Profile a CSV file in one glance: inferred column types, null counts,
distinct values, and min/max/mean for numeric columns — as a Markdown
table you can paste into an issue, or JSON for scripts. Zero dependencies,
Node 18+.

## Why

Before loading a CSV into a database, a notebook, or a report, you usually
want to know: how many rows, which columns are actually numbers, where the
holes are, and whether there are duplicate or ragged rows. `csv-peek`
answers that in one command, without installing pandas.

## Usage

```bash
node cli.js examples/orders.csv
cat orders.csv | node cli.js - --json
node cli.js data.tsv --delimiter '\t'
node cli.js raw.csv --no-header
```

Example output:

```markdown
# csv-peek: examples/orders.csv

5 data rows x 6 columns, delimiter: comma, duplicate rows: 0, ragged rows: 0

| column | type | nulls | distinct | min | max | mean | examples |
|---|---|---:|---:|---:|---:|---:|---|
| order_id | integer | 0 (0%) | 5 | 1001 | 1005 | 1003 | `1001`, `1002`, `1003` |
| amount | float | 1 (20%) | 3 | 59 | 210.75 | 114.5625 | `129.50`, `59.00`, `210.75` |
| paid | boolean | 0 (0%) | 2 |  |  |  | `true`, `false` |
```

## What it reports

- **Delimiter sniffing**: comma, semicolon, tab, or pipe (quote-aware),
  overridable with `--delimiter`.
- **RFC 4180 parsing**: quoted fields, escaped `""` quotes, CRLF,
  embedded newlines in quotes, UTF-8 BOM.
- **Type inference** per column: `integer`, `float`, `boolean`
  (`true/false/yes/no`), `date` (`YYYY-MM-DD[ HH:MM[:SS]]`), `string`,
  `empty`, or `mixed(a+b)` when a column disagrees with itself.
  Integer + float merges to `float`.
- **Per column**: null count and %, distinct value count, max length,
  up to 3 example values, and min/max/mean for numeric columns.
- **File level**: data row count, duplicate row count, ragged row count
  (rows whose field count differs from the widest row).

## Options

| flag | meaning |
|---|---|
| `--json` | JSON output instead of Markdown |
| `--no-header` | first row is data; columns named `col_1..col_n` |
| `--delimiter <c>` | force delimiter (`'\t'` for tab) |
| `-h`, `--help` | show help |

Input `-` reads from stdin.

## Tests

```bash
npm test   # node --test, 10 tests
```

## License

MIT
