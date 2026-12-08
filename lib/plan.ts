// lib/plan.ts
// Turns a user's stored plan into what we show them ("Job Hunt Pass, until 3 March").
import { LIMITS } from "@/lib/limits";
import { LIFETIME_STATUS, PASS_STATUS, effectiveTier, type TierRow } from "@/lib/tier";

export type PlanKey = "owner" | "free" | "pass" | "pass_ended" | "lifetime" | "pro" | "ultimate";

export type PlanInfo = {
  key: PlanKey;
  name: string;
  /** null means unlimited */
  aiPerDay: number | null;
  interviewMock: boolean;
  /** ISO date the plan ends (Job Hunt Pass), or ended */
  endsAt: string | null;
};

export function describePlan(row: TierRow, isOwner: boolean, now = Date.now()): PlanInfo {
  if (isOwner) {
    return { key: "owner", name: "Founder account", aiPerDay: null, interviewMock: true, endsAt: null };
  }

  const tier = effectiveTier(row, now);
  const status = String(row?.subscription_status || "");
  const end = row?.subscription_current_period_end || null;

  if (status === PASS_STATUS) {
    if (tier === "free") {
      return { key: "pass_ended", name: "Free", aiPerDay: LIMITS.free, interviewMock: false, endsAt: end };
    }
    return { key: "pass", name: "Job Hunt Pass", aiPerDay: LIMITS.pro, interviewMock: true, endsAt: end };
  }
  if (tier === "ultimate") {
    return { key: "ultimate", name: "Ultimate", aiPerDay: null, interviewMock: true, endsAt: null };
  }
  if (tier === "pro") {
    if (status === LIFETIME_STATUS) {
      return { key: "lifetime", name: "Lifetime access", aiPerDay: LIMITS.pro, interviewMock: true, endsAt: null };
    }
    return { key: "pro", name: "Pro", aiPerDay: LIMITS.pro, interviewMock: true, endsAt: null };
  }
  return { key: "free", name: "Free", aiPerDay: LIMITS.free, interviewMock: false, endsAt: null };
}
