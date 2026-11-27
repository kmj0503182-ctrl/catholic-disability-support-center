// 체험판에서는 데이터베이스에 쓰는 명령(추가·수정·삭제)을 모두 막습니다.
import type { D1Database, D1PreparedStatement } from "@cloudflare/workers-types";

import { DEMO_BLOCK_MESSAGE, IS_DEMO } from "./demo";

const WRITE = /^\s*(insert|update|delete|replace|drop|alter)\b/i;

function blockedStatement(): D1PreparedStatement {
  const fail = async () => {
    throw new Error(DEMO_BLOCK_MESSAGE);
  };
  const stmt = {
    __demoBlocked: true,
    bind: () => stmt,
    run: fail,
    all: fail,
    first: fail,
    raw: fail,
  };
  return stmt as unknown as D1PreparedStatement;
}

export function guardDb<T extends D1Database | undefined>(db: T): T {
  if (!IS_DEMO || !db) return db;
  const real = db as D1Database;
  return new Proxy(real, {
    get(target, prop) {
      if (prop === "prepare") {
        return (sql: string) => (WRITE.test(sql) ? blockedStatement() : target.prepare(sql));
      }
      if (prop === "exec") {
        return async () => {
          throw new Error(DEMO_BLOCK_MESSAGE);
        };
      }
      if (prop === "batch") {
        return async (stmts: D1PreparedStatement[]) => {
          if (stmts.some((s) => (s as unknown as { __demoBlocked?: boolean }).__demoBlocked)) {
            throw new Error(DEMO_BLOCK_MESSAGE);
          }
          return target.batch(stmts);
        };
      }
      const value = Reflect.get(target, prop) as unknown;
      return typeof value === "function" ? (value as (...a: unknown[]) => unknown).bind(target) : value;
    },
  }) as T;
}
