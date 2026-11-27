import { deleteCookie, getCookie, setCookie } from "@tanstack/react-start/server";

import { DEFAULT_ADMIN_MEMBERS, MEMBERS } from "./constants";
import { db, nowKst } from "./db.server";
import { IS_DEMO } from "./demo";

export { MEMBERS };

const COOKIE = "dsc_session";
const enc = new TextEncoder();
type SecretKind = "pw" | "admin";

function toB64(bytes: Uint8Array): string {
  let s = "";
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}
function fromB64(b64: string): Uint8Array<ArrayBuffer> {
  const s = atob(b64);
  const out = new Uint8Array(new ArrayBuffer(s.length));
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

async function derive(password: string, salt: Uint8Array<ArrayBuffer>): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(password), "PBKDF2", false, [
    "deriveBits",
  ]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    key,
    256,
  );
  return toB64(new Uint8Array(bits));
}

async function getSetting(key: string): Promise<string | null> {
  const row = await db()
    .prepare("SELECT value FROM settings WHERE key = ?")
    .bind(key)
    .first<{ value: string }>();
  return row?.value ?? null;
}
async function setSetting(key: string, value: string) {
  await db()
    .prepare(
      "INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value",
    )
    .bind(key, value)
    .run();
}

async function storeSecret(kind: SecretKind, password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  await setSetting(`${kind}_salt`, toB64(salt));
  await setSetting(`${kind}_hash`, await derive(password, salt));
}

async function verifySecret(kind: SecretKind, password: string): Promise<boolean> {
  const salt = await getSetting(`${kind}_salt`);
  const hash = await getSetting(`${kind}_hash`);
  if (!salt || !hash) return false;
  const candidate = await derive(password, fromB64(salt));
  if (candidate.length !== hash.length) return false;
  let diff = 0;
  for (let i = 0; i < hash.length; i++) diff |= candidate.charCodeAt(i) ^ hash.charCodeAt(i);
  return diff === 0;
}

export async function isConfigured(): Promise<boolean> {
  if (IS_DEMO) return true;
  return (await getSetting("pw_hash")) !== null;
}
export async function isAdminConfigured(): Promise<boolean> {
  return (await getSetting("admin_hash")) !== null;
}

/** 팀 비밀번호 저장. 기존 로그인은 모두 해제됩니다. */
export async function storePassword(password: string) {
  await storeSecret("pw", password);
  await db().prepare("DELETE FROM sessions").run();
}
export async function storeAdminPassword(password: string) {
  await storeSecret("admin", password);
}
export const verifyPassword = (pw: string) => verifySecret("pw", pw);
export const verifyAdminPassword = (pw: string) => verifySecret("admin", pw);

/** 10분 안에 8번 넘게 틀리면 잠시 막기 */
async function failList(): Promise<number[]> {
  const raw = await getSetting("fail_log");
  const cutoff = Date.now() - 10 * 60 * 1000;
  return raw ? (JSON.parse(raw) as number[]).filter((t) => t > cutoff) : [];
}
export async function checkLock(): Promise<boolean> {
  return (await failList()).length >= 8;
}
export async function recordFail() {
  const list = await failList();
  list.push(Date.now());
  await setSetting("fail_log", JSON.stringify(list));
}
export async function clearFails() {
  await setSetting("fail_log", "[]");
}

export async function createSession(member: string, isAdmin = false) {
  const token = `${crypto.randomUUID()}${crypto.randomUUID()}`.replace(/-/g, "");
  await db()
    .prepare("INSERT INTO sessions (token, member, created_at, is_admin) VALUES (?, ?, ?, ?)")
    .bind(token, member, nowKst(), isAdmin ? 1 : 0)
    .run();
  setCookie(COOKIE, token, {
    httpOnly: true,
    secure: true,
    sameSite: "none",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
}

export type Session = { member: string; isAdmin: boolean };

export async function currentSession(): Promise<Session | null> {
  // 체험판: 로그인 없이 예시 팀원(관리자)으로 둘러봅니다.
  if (IS_DEMO) return { member: "김민주", isAdmin: true };
  const token = getCookie(COOKIE);
  if (!token) return null;
  const row = await db()
    .prepare("SELECT member, is_admin FROM sessions WHERE token = ?")
    .bind(token)
    .first<{ member: string; is_admin: number }>();
  return row ? { member: row.member, isAdmin: row.is_admin === 1 } : null;
}

export async function currentMember(): Promise<string | null> {
  return (await currentSession())?.member ?? null;
}

export async function requireSession(): Promise<Session> {
  const s = await currentSession();
  if (!s) throw new Error("UNAUTHORIZED");
  return s;
}

export async function requireMember(): Promise<string> {
  return (await requireSession()).member;
}

export async function requireAdmin(): Promise<string> {
  const s = await requireSession();
  if (!s.isAdmin) throw new Error("ADMIN_ONLY");
  return s.member;
}

/** 다른 팀원으로 바꾸면 관리자 권한은 풀립니다. */
export async function switchSessionMember(member: string) {
  const token = getCookie(COOKIE);
  if (!token) throw new Error("UNAUTHORIZED");
  await db()
    .prepare("UPDATE sessions SET member = ?, is_admin = 0 WHERE token = ?")
    .bind(member, token)
    .run();
}

export async function destroySession() {
  const token = getCookie(COOKIE);
  if (token) await db().prepare("DELETE FROM sessions WHERE token = ?").bind(token).run();
  deleteCookie(COOKIE, { path: "/" });
}


/* ---------- 관리자 가능 멤버 ---------- */
export async function getAdminMembers(): Promise<string[]> {
  const raw = await getSetting("admin_members");
  if (!raw) return [...DEFAULT_ADMIN_MEMBERS];
  try {
    const arr = JSON.parse(raw) as unknown;
    if (!Array.isArray(arr)) return [...DEFAULT_ADMIN_MEMBERS];
    return arr.filter((m): m is string => (MEMBERS as readonly string[]).includes(m as string));
  } catch {
    return [...DEFAULT_ADMIN_MEMBERS];
  }
}
export async function setAdminMembers(list: string[]) {
  const clean = [...new Set(list.filter((m) => (MEMBERS as readonly string[]).includes(m)))];
  await setSetting("admin_members", JSON.stringify(clean));
}
export async function isAdminMember(m: string): Promise<boolean> {
  return (await getAdminMembers()).includes(m);
}
/** 현재 세션을 관리자 모드로 올린다. 관리자 가능 멤버만 가능. */
export async function elevateCurrentToAdmin(): Promise<void> {
  const token = getCookie(COOKIE);
  if (!token) throw new Error("UNAUTHORIZED");
  const s = await currentSession();
  if (!s) throw new Error("UNAUTHORIZED");
  if (!(await isAdminMember(s.member))) throw new Error("NOT_ADMIN_MEMBER");
  await db().prepare("UPDATE sessions SET is_admin = 1 WHERE token = ?").bind(token).run();
}
