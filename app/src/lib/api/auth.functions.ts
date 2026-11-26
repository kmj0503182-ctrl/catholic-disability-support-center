import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

import {
  checkLock,
  clearFails,
  createSession,
  currentSession,
  destroySession,
  elevateCurrentToAdmin,
  getAdminMembers,
  isAdminConfigured,
  isAdminMember,
  isConfigured,
  recordFail,
  requireAdmin,
  requireMember,
  setAdminMembers,
  storePassword,
  switchSessionMember,
  verifyPassword,
} from "../auth.server";
import { bindings } from "../bindings.server";
import { MEMBERS } from "../constants";

const member = z.enum(MEMBERS);
const pw = z.string().min(4).max(64);

export const getAuthState = createServerFn({ method: "GET" }).handler(async () => {
  if (!bindings().DB)
    return {
      dbReady: false,
      configured: false,
      adminConfigured: false,
      member: null as string | null,
      isAdmin: false,
    };
  const configured = await isConfigured();
  const adminConfigured = await isAdminConfigured();
  const s = configured ? await currentSession() : null;
  return {
    dbReady: true,
    configured,
    adminConfigured,
    member: s?.member ?? null,
    isAdmin: s?.isAdmin ?? false,
  };
});

export const setupPassword = createServerFn({ method: "POST" })
  .inputValidator(z.object({ password: pw, member }))
  .handler(async ({ data }) => {
    if (await isConfigured()) throw new Error("ALREADY_CONFIGURED");
    await storePassword(data.password);
    await createSession(data.member, false);
    return { ok: true, adminEligible: await isAdminMember(data.member) };
  });

/** 비밀번호만 확인한다(세션 생성 없음). 관리자 팝업을 띄울지 판단용. */
export const precheckLogin = createServerFn({ method: "POST" })
  .inputValidator(z.object({ password: z.string().min(1).max(64), member }))
  .handler(async ({ data }) => {
    if (await checkLock()) throw new Error("LOCKED");
    if (!(await verifyPassword(data.password))) {
      await recordFail();
      throw new Error("WRONG_PASSWORD");
    }
    return { ok: true, adminEligible: await isAdminMember(data.member) };
  });

export const login = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ password: z.string().min(1).max(64), member, asAdmin: z.boolean().optional() }),
  )
  .handler(async ({ data }) => {
    if (await checkLock()) throw new Error("LOCKED");
    if (!(await verifyPassword(data.password))) {
      await recordFail();
      throw new Error("WRONG_PASSWORD");
    }
    await clearFails();
    const admin = data.asAdmin === true && (await isAdminMember(data.member));
    await createSession(data.member, admin);
    return { ok: true, isAdmin: admin };
  });

export const switchMember = createServerFn({ method: "POST" })
  .inputValidator(z.object({ member }))
  .handler(async ({ data }) => {
    await requireMember();
    await switchSessionMember(data.member);
    return { ok: true, adminEligible: await isAdminMember(data.member) };
  });

/** 관리자: 팀 비밀번호 다시 정하기 (모든 팀원 로그아웃) */
export const resetTeamPassword = createServerFn({ method: "POST" })
  .inputValidator(z.object({ next: pw }))
  .handler(async ({ data }) => {
    const me = await requireAdmin();
    await storePassword(data.next);
    await createSession(me, true);
    return { ok: true };
  });

/** 로그인/이름전환 뒤, 관리자 가능 멤버가 팝업에서 '예'를 누르면 관리자 모드로 올린다. */
export const elevateToAdmin = createServerFn({ method: "POST" }).handler(async () => {
  await elevateCurrentToAdmin();
  return { ok: true };
});

/** 관리자: 관리자 가능한 사람 목록 읽기 */
export const getAdminMembersFn = createServerFn({ method: "GET" }).handler(async () => {
  await requireAdmin();
  return { members: await getAdminMembers(), all: [...MEMBERS] as string[] };
});

/** 관리자: 관리자 가능한 사람 목록 저장 (최소 1명) */
export const setAdminMembersFn = createServerFn({ method: "POST" })
  .inputValidator(z.object({ members: z.array(z.string().max(20)) }))
  .handler(async ({ data }) => {
    await requireAdmin();
    if (data.members.length === 0) throw new Error("NEED_ONE_ADMIN");
    await setAdminMembers(data.members);
    return { ok: true };
  });

export const logout = createServerFn({ method: "POST" }).handler(async () => {
  await destroySession();
  return { ok: true };
});
