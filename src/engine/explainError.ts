import type { ErrorHelp, SchemaInfo } from './types';

export function levenshtein(a: string, b: string): number {
  a = a.toLowerCase();
  b = b.toLowerCase();
  const dp = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = tmp;
    }
  }
  return dp[b.length];
}

function closest(name: string, candidates: string[], max = 3): string[] {
  const limit = Math.max(2, Math.floor(name.length / 3));
  return [...new Set(candidates)]
    .map((c) => ({ c, d: levenshtein(name, c) }))
    .filter((x) => x.d <= limit || x.c.toLowerCase().includes(name.toLowerCase()))
    .sort((x, y) => x.d - y.d)
    .slice(0, max)
    .map((x) => x.c);
}

/** Functions from other databases that people commonly try in SQLite. */
const FOREIGN_FUNCTIONS: Record<string, string> = {
  now: "SQLite has no NOW(). Use datetime('now') or CURRENT_TIMESTAMP.",
  getdate: "That's SQL Server. In SQLite use datetime('now').",
  curdate: "That's MySQL. In SQLite use date('now') or CURRENT_DATE.",
  datediff: 'SQLite has no DATEDIFF. Subtract julianday() values: julianday(end) - julianday(start) gives days.',
  date_add: "SQLite uses modifiers instead: date(d, '+7 days').",
  date_sub: "SQLite uses modifiers instead: date(d, '-7 days').",
  dateadd: "SQLite uses modifiers instead: date(d, '+1 month').",
  date_format: "SQLite formats dates with strftime('%Y-%m', d).",
  to_char: "That's PostgreSQL/Oracle. In SQLite use strftime() for dates or printf() for numbers.",
  year: "SQLite has no YEAR(). Use strftime('%Y', d) — and CAST(... AS INTEGER) if you need a number.",
  month: "SQLite has no MONTH(). Use strftime('%m', d).",
  day: "SQLite has no DAY(). Use strftime('%d', d).",
  extract: "SQLite has no EXTRACT. Use strftime('%Y', d) etc.",
  len: "That's SQL Server. SQLite uses length().",
  char_length: 'SQLite uses length().',
  isnull: 'In SQLite use IFNULL(x, fallback) or COALESCE(x, fallback).',
  nvl: 'In SQLite use IFNULL(x, fallback) or COALESCE(x, fallback).',
  left: 'SQLite has no LEFT(). Use substr(text, 1, n).',
  right: 'SQLite has no RIGHT(). Use substr(text, -n).',
  charindex: 'SQLite uses instr(haystack, needle).',
  locate: 'SQLite uses instr(haystack, needle).',
  position: 'SQLite uses instr(haystack, needle).',
  ucase: 'SQLite uses upper().',
  lcase: 'SQLite uses lower().',
  rand: 'SQLite uses random().',
  truncate: 'For numbers use trunc(x) or CAST(x AS INTEGER).',
  if: 'SQLite uses IIF(cond, a, b) or CASE WHEN cond THEN a ELSE b END.',
  listagg: "SQLite uses group_concat(col, ', ') or string_agg(col, ', ').",
  array_agg: "SQLite has no arrays. Use group_concat(col, ', ') or json_group_array(col).",
  median: 'SQLite has no MEDIAN(). You can compute it with window functions (see the Window Functions chapter).',
  stddev: 'SQLite has no STDDEV(). Compute it manually: sqrt(avg(x*x) - avg(x)*avg(x)).',
  greatest: 'SQLite uses the multi-argument max(a, b, c).',
  least: 'SQLite uses the multi-argument min(a, b, c).',
};

function allColumns(schema?: SchemaInfo): string[] {
  return schema?.tables.flatMap((t) => t.columns.map((c) => c.name)) ?? [];
}

function tablesWithColumn(schema: SchemaInfo | undefined, col: string): string[] {
  return (
    schema?.tables
      .filter((t) => t.columns.some((c) => c.name.toLowerCase() === col.toLowerCase()))
      .map((t) => t.name) ?? []
  );
}

const SMART_QUOTES = /[‘’“”]/;

type Rule = {
  re: RegExp;
  build: (m: RegExpMatchArray, schema: SchemaInfo | undefined, sql: string) => ErrorHelp;
};

const RULES: Rule[] = [
  {
    re: /interrupted|timed? ?out/i,
    build: () => ({
      title: 'Query took too long',
      explanation:
        'The query ran for more than a few seconds and was stopped. The usual cause is a recursive CTE with no stopping condition, or a join that multiplies rows (missing ON condition creates a cross join).',
      suggestions: [
        'In a recursive CTE, make sure the recursive part has a WHERE that eventually returns no rows (e.g. WHERE n < 10).',
        'Check every JOIN has an ON condition.',
        'Add LIMIT while experimenting.',
      ],
    }),
  },
  {
    re: /no such column: ([\w."]+)/i,
    build: (m, schema, sql) => {
      const raw = m[1].replace(/"/g, '');
      const [qual, col] = raw.includes('.') ? raw.split('.') : [undefined, raw];
      const sugg: string[] = [];
      const near = closest(col, allColumns(schema));
      if (near.length) sugg.push(`Did you mean ${near.map((n) => `\`${n}\``).join(' or ')}?`);
      const owners = tablesWithColumn(schema, col);
      if (qual && owners.length) sugg.push(`\`${col}\` exists in: ${owners.join(', ')}. Check that \`${qual}\` is the right table name or alias.`);
      if (qual && !owners.length) sugg.push(`Is \`${qual}\` a table or alias that is actually in your FROM/JOIN clause?`);
      if (new RegExp(`"${col}"`).test(sql))
        sugg.push(`Text values need 'single quotes'. "Double quotes" mean a column or table name.`);
      return {
        title: `Unknown column \`${raw}\``,
        explanation:
          'SQLite could not find a column with that name in any table listed in your FROM/JOIN clauses. Check spelling, the table it belongs to, and whether you are quoting a text value correctly.',
        suggestions: sugg,
      };
    },
  },
  {
    re: /no such table: ([\w.]+)/i,
    build: (m, schema) => {
      const names = schema?.tables.map((t) => t.name) ?? [];
      const near = closest(m[1], names);
      return {
        title: `Unknown table \`${m[1]}\``,
        explanation: 'There is no table or view with that name in this database.',
        suggestions: [
          ...(near.length ? [`Did you mean ${near.map((n) => `\`${n}\``).join(' or ')}?`] : []),
          names.length ? `Tables available: ${names.join(', ')}.` : 'This database is empty — create the table first.',
        ],
      };
    },
  },
  {
    re: /ambiguous column name: ([\w.]+)/i,
    build: (m, schema) => {
      const owners = tablesWithColumn(schema, m[1]);
      return {
        title: `Ambiguous column \`${m[1]}\``,
        explanation:
          'More than one table in your query has a column with this name, so SQLite does not know which one you mean.',
        suggestions: [
          `Prefix it with the table name or alias, e.g. \`${owners[0] ?? 't'}.${m[1]}\`.`,
          ...(owners.length ? [`Tables with \`${m[1]}\`: ${owners.join(', ')}.`] : []),
        ],
      };
    },
  },
  {
    re: /misuse of aggregate(?: function)?:? ?(\w+)?/i,
    build: (m) => ({
      title: 'Aggregate used in the wrong place',
      explanation: `Aggregate functions${m[1] ? ` like ${m[1]}()` : ''} work on groups of rows, so they can't appear in WHERE (which filters individual rows before grouping happens).`,
      suggestions: [
        'Move the condition into HAVING (which filters groups after aggregation).',
        'Or compute the aggregate in a subquery: WHERE price > (SELECT avg(price) FROM books).',
      ],
    }),
  },
  {
    re: /misuse of window function|window functions? (?:are|is) not allowed|cannot use window function/i,
    build: () => ({
      title: 'Window function used in the wrong place',
      explanation:
        'Window functions are computed after WHERE, GROUP BY and HAVING, so they can only appear in SELECT and ORDER BY.',
      suggestions: ['Compute the window function in a CTE or subquery, then filter the outer query.'],
    }),
  },
  {
    re: /a GROUP BY clause is required before HAVING/i,
    build: () => ({
      title: 'HAVING without GROUP BY',
      explanation: 'HAVING filters groups, so it needs a GROUP BY. To filter individual rows, use WHERE.',
      suggestions: ['Add GROUP BY before HAVING, or change HAVING to WHERE.'],
    }),
  },
  {
    re: /aggregate functions are not allowed in the GROUP BY clause/i,
    build: () => ({
      title: 'Aggregate inside GROUP BY',
      explanation: 'GROUP BY lists the columns that define the groups; aggregates are calculated per group, so they go in SELECT or HAVING.',
      suggestions: ['Remove the aggregate from GROUP BY.'],
    }),
  },
  {
    re: /(UNIQUE|PRIMARY KEY) constraint failed: ([\w.]+)/i,
    build: (m) => ({
      title: `${m[1].toUpperCase()} constraint failed on \`${m[2]}\``,
      explanation: `A row with the same value in \`${m[2]}\` already exists, and that column must be unique.`,
      suggestions: [
        'Use a different value, or omit an INTEGER PRIMARY KEY so SQLite assigns one.',
        'To insert-or-update, use INSERT ... ON CONFLICT(col) DO UPDATE SET ...',
      ],
    }),
  },
  {
    re: /NOT NULL constraint failed: ([\w.]+)/i,
    build: (m) => ({
      title: `Missing required value for \`${m[1]}\``,
      explanation: `\`${m[1]}\` is declared NOT NULL, but the row you wrote leaves it empty (NULL).`,
      suggestions: ['Include the column in your column list and give it a value.', 'Or give the column a DEFAULT in the table definition.'],
    }),
  },
  {
    re: /CHECK constraint failed: (.+)/i,
    build: (m) => ({
      title: 'CHECK constraint failed',
      explanation: `The row breaks a rule defined on the table: \`${m[1]}\`.`,
      suggestions: ['Look at the table definition (schema panel) to see the CHECK rule, then fix the value.'],
    }),
  },
  {
    re: /FOREIGN KEY constraint failed/i,
    build: () => ({
      title: 'FOREIGN KEY constraint failed',
      explanation:
        'You referenced a parent row that does not exist (on insert/update), or tried to delete a parent row that other rows still point to.',
      suggestions: [
        'Make sure the referenced id exists in the parent table.',
        'Delete or re-point child rows first, or define the key with ON DELETE CASCADE / SET NULL.',
      ],
    }),
  },
  {
    re: /table (\w+) has (\d+) columns but (\d+) values were supplied/i,
    build: (m) => ({
      title: 'Wrong number of values',
      explanation: `Table \`${m[1]}\` has ${m[2]} columns but you supplied ${m[3]} values.`,
      suggestions: ['List the columns explicitly: INSERT INTO t (col1, col2) VALUES (...). Then the value count must match that list.'],
    }),
  },
  {
    re: /(\d+) values for (\d+) columns/i,
    build: (m) => ({
      title: 'Wrong number of values',
      explanation: `You listed ${m[2]} column(s) but provided ${m[1]} value(s).`,
      suggestions: ['Each VALUES tuple must have exactly one value per listed column.'],
    }),
  },
  {
    re: /(?:table|view|index|trigger) (\w+) already exists/i,
    build: (m) => ({
      title: `\`${m[1]}\` already exists`,
      explanation: 'An object with that name already exists in this database (maybe you ran the CREATE statement twice).',
      suggestions: ['Use CREATE TABLE IF NOT EXISTS ...', `Or DROP TABLE ${m[1]}; first.`, 'Or press Reset to restore the database.'],
    }),
  },
  {
    re: /no such function: (\w+)/i,
    build: (m) => {
      const tip = FOREIGN_FUNCTIONS[m[1].toLowerCase()];
      return {
        title: `Unknown function \`${m[1]}()\``,
        explanation: 'SQLite does not have a function with that name. Each database has its own function library.',
        suggestions: tip ? [tip] : ['Check the spelling, or look it up in the Reference page.'],
      };
    },
  },
  {
    re: /wrong number of arguments to function (\w+)/i,
    build: (m) => ({
      title: `Wrong number of arguments to \`${m[1]}()\``,
      explanation: 'The function was called with too many or too few arguments.',
      suggestions: ['Check the Reference page for the function signature.'],
    }),
  },
  {
    re: /SELECTs to the left and right of (.+?) do not have the same number of result columns/i,
    build: (m) => ({
      title: `${m[1]} needs matching columns`,
      explanation: `Every SELECT combined with ${m[1]} must return the same number of columns (with compatible meaning).`,
      suggestions: ['Make each SELECT list the same number of columns, in the same order.'],
    }),
  },
  {
    re: /sub-select returns (\d+) columns - expected 1/i,
    build: (m) => ({
      title: 'Subquery returns too many columns',
      explanation: `A subquery used as a single value or with IN must return exactly one column, but yours returns ${m[1]}.`,
      suggestions: ['Select only the one column you compare against.'],
    }),
  },
  {
    re: /(\d+)\w* ORDER BY term out of range/i,
    build: () => ({
      title: 'ORDER BY position out of range',
      explanation: 'ORDER BY 3 means "sort by the 3rd selected column" — your SELECT has fewer columns than that.',
      suggestions: ['Use a column name instead of a number.'],
    }),
  },
  {
    re: /ORDER BY term does not match any column in the result set/i,
    build: () => ({
      title: 'ORDER BY in a compound query',
      explanation: 'After UNION/INTERSECT/EXCEPT, ORDER BY can only use columns (or aliases) that appear in the final result.',
      suggestions: ['Order by the column alias of the result, or by its position number.'],
    }),
  },
  {
    re: /incomplete input|unterminated|unrecognized token/i,
    build: (_m, _s, sql) => ({
      title: 'Unfinished SQL',
      explanation: 'SQLite reached the end of your SQL while still expecting more — usually an unclosed quote or parenthesis.',
      suggestions: [
        ...(SMART_QUOTES.test(sql) ? ['Your SQL contains curly “smart quotes”. Replace them with straight quotes: \' or ".'] : []),
        "Check every ' has a matching ', and every ( has a matching ).",
      ],
    }),
  },
  {
    re: /datatype mismatch|cannot store (\w+) value in (\w+) column/i,
    build: (m) => ({
      title: 'Type mismatch',
      explanation: m[1]
        ? `This is a STRICT table: a ${m[1]} value cannot go into a ${m[2]} column.`
        : 'A value has the wrong type — e.g. text inserted into an INTEGER PRIMARY KEY or a STRICT table column.',
      suggestions: ['CAST the value to the right type, or fix the value.'],
    }),
  },
  {
    re: /cannot (?:start a transaction within a transaction|commit - no transaction is active|rollback - no transaction is active)/i,
    build: (m) => ({
      title: 'Transaction state problem',
      explanation: `SQLite says: "${m[0]}". BEGIN starts a transaction; COMMIT/ROLLBACK end it. They must be paired.`,
      suggestions: ['Press Reset to clear the database state, then run BEGIN ... COMMIT once.'],
    }),
  },
  {
    re: /cannot modify (\w+) because it is a view/i,
    build: (m) => ({
      title: `\`${m[1]}\` is a view`,
      explanation: 'Views are saved queries — you cannot INSERT/UPDATE/DELETE them directly in SQLite (unless an INSTEAD OF trigger exists).',
      suggestions: ['Modify the underlying table instead.'],
    }),
  },
  {
    re: /Cannot add a (NOT NULL|UNIQUE|PRIMARY KEY) column/i,
    build: (m) => ({
      title: `Can't add a ${m[1]} column this way`,
      explanation:
        m[1].toUpperCase() === 'NOT NULL'
          ? 'Existing rows would get NULL in the new column, which breaks NOT NULL.'
          : `SQLite's ALTER TABLE ADD COLUMN cannot add a ${m[1]} column.`,
      suggestions:
        m[1].toUpperCase() === 'NOT NULL'
          ? ["Give it a default: ALTER TABLE t ADD COLUMN c TEXT NOT NULL DEFAULT 'x';"]
          : ['Add the column without the constraint and create a UNIQUE INDEX, or rebuild the table.'],
    }),
  },
  {
    re: /near "([^"]+)": syntax error/i,
    build: (m, _s, sql) => {
      const tok = m[1];
      const up = tok.toUpperCase();
      const sugg: string[] = [];
      if (SMART_QUOTES.test(sql)) sugg.push("Your SQL contains curly “smart quotes”. Replace them with straight quotes ' or \".");
      if (up === 'FROM' && /,\s*FROM/i.test(sql)) sugg.push('Remove the trailing comma before FROM.');
      if (/^(WHERE|GROUP|ORDER|HAVING|LIMIT)$/.test(up))
        sugg.push('Clauses must appear in this order: SELECT … FROM … WHERE … GROUP BY … HAVING … ORDER BY … LIMIT.');
      if (/^TOP$/i.test(tok)) sugg.push('SQLite uses LIMIT n at the end of the query instead of SELECT TOP n.');
      if (/^(ORDER|GROUP|KEY|INDEX|TABLE|DEFAULT|CHECK)$/.test(up))
        sugg.push(`If \`${tok}\` is meant to be a name, wrap it in double quotes: "${tok.toLowerCase()}".`);
      if (/\)\s*$/.test(tok) || tok === ')') sugg.push('Check for an extra comma right before a closing parenthesis.');
      sugg.push('Look for a missing comma between columns, a misspelled keyword, or a missing closing parenthesis just before this point.');
      return {
        title: `Syntax error near \`${tok}\``,
        explanation: `SQLite got confused at \`${tok}\`. The real mistake is usually just before that spot.`,
        suggestions: sugg,
      };
    },
  },
];

export function explainError(message: string, schema?: SchemaInfo, sql = ''): ErrorHelp {
  for (const rule of RULES) {
    const m = message.match(rule.re);
    if (m) return rule.build(m, schema, sql);
  }
  return {
    title: 'SQL error',
    explanation: message,
    suggestions: SMART_QUOTES.test(sql)
      ? ["Your SQL contains curly “smart quotes”. Replace them with straight quotes ' or \"."]
      : ['Read the message carefully — it usually names the exact problem. Compare with the lesson examples.'],
  };
}
