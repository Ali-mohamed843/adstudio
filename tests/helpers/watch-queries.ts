import pg from "pg";

/** One statement as PostgreSQL received it, with the number of rows it sent back. */
export type Statement = { text: string; values: unknown[]; rows: number };

type Done = (error: Error | null, result?: { rows?: unknown[] }) => void;

const original = pg.Client.prototype.query as (this: pg.Client, ...args: unknown[]) => unknown;
let seen: Statement[] | null = null;

// Below Prisma on purpose: rows that Prisma loads and then throws away are counted too.
pg.Client.prototype.query = function (this: pg.Client, ...args: unknown[]) {
  const [query, second] = args as [string | { text: string; values?: unknown[] }, unknown];
  const text = typeof query === "string" ? query : query.text;
  const values = Array.isArray(second) ? second : ((typeof query === "object" && query.values) || []);
  const note = (rows = 0) => seen?.push({ text, values, rows });
  const last = args.length - 1;
  if (typeof args[last] === "function") {
    const done = args[last] as Done;
    args[last] = ((error, result) => {
      note(result?.rows?.length);
      done(error, result);
    }) satisfies Done;
    return original.apply(this, args);
  }
  const answer = original.apply(this, args);
  if (answer instanceof Promise) {
    return answer.then((result: { rows?: unknown[] }) => {
      note(result?.rows?.length);
      return result;
    });
  }
  return answer;
} as typeof pg.Client.prototype.query;

/** Runs some work and returns every statement it sent to the database. */
export async function statementsOf(run: () => Promise<unknown>): Promise<Statement[]> {
  seen = [];
  try {
    await run();
    return seen;
  } finally {
    seen = null;
  }
}

export const rowsOf = (statements: Statement[]) => statements.reduce((sum, { rows }) => sum + rows, 0);
