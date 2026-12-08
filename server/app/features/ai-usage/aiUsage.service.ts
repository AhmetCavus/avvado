import type { AiUsage } from "@avvado/shared";
import aiUsageModel, { type AiUsageRecord } from "../../models/aiUsage.model";
import documentModel from "../../models/document.model";
import type { Actor } from "../../platform/access";
import { grantService } from "../access/grant.service";
import { settingsService } from "../settings/settings.service";

/** A day for AI limits runs from midnight to midnight in this zone. */
export const LIMIT_TIME_ZONE = "Europe/Berlin";

const dayFormat = new Intl.DateTimeFormat("en-CA", {
  timeZone: LIMIT_TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/** The Berlin calendar day of an instant, as YYYY-MM-DD. */
export const berlinDay = (at: Date = new Date()): string => dayFormat.format(at);

/** Minutes Berlin is ahead of UTC at an instant: 60 in winter, 120 in summer. */
const berlinOffsetMinutes = (at: Date): number => {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: LIMIT_TIME_ZONE, timeZoneName: "longOffset" })
    .formatToParts(at)
    .find((part) => part.type === "timeZoneName")!.value; // e.g. "GMT+01:00"
  const match = /GMT([+-])(\d{2}):(\d{2})/.exec(parts);
  if (!match) {
    return 0;
  }
  const minutes = Number(match[2]) * 60 + Number(match[3]);
  return match[1] === "-" ? -minutes : minutes;
};

/** The next midnight in Berlin after an instant, when the day's count starts again. */
export function nextBerlinMidnight(at: Date = new Date()): Date {
  const [year, month, day] = berlinDay(at).split("-").map(Number) as [number, number, number];
  const midnightUtc = Date.UTC(year, month - 1, day + 1);
  // The offset at midnight itself; the change of daylight saving happens at 02:00 or 03:00, never at midnight.
  let guess = new Date(midnightUtc - berlinOffsetMinutes(new Date(midnightUtc)) * 60_000);
  guess = new Date(midnightUtc - berlinOffsetMinutes(guess) * 60_000);
  return guess;
}

/** Today's limit for an account; `null` means unlimited (operators). */
export async function dailyLimitOf(actor: Actor): Promise<number | null> {
  if (actor.isOperator) {
    return null;
  }
  const settings = await settingsService.getSettings();
  const raised = await grantService.holds(actor, "ai.raised");
  return raised ? settings.aiRaisedDailyLimit : settings.aiDailyLimit;
}

const isDuplicateKey = (error: unknown) => (error as { code?: number })?.code === 11000;

export const aiUsageService = {
  /**
   * Takes one analysis from today's limit, before the agent is asked. Atomic: when several documents ask at once,
   * exactly as many succeed as the limit allows. A failed analysis still counts, so nothing is given back.
   * Operators are not limited and not counted.
   */
  async reserve(actor: Actor, now = new Date()): Promise<boolean> {
    const limit = await dailyLimitOf(actor);
    if (limit === null) {
      return true;
    }
    if (limit <= 0) {
      return false;
    }
    try {
      await aiUsageModel.model.findOneAndUpdate(
        { ownerId: actor.ownerId, day: berlinDay(now), count: { $lt: limit } },
        { $inc: { count: 1 }, $setOnInsert: { createdAt: now } },
        { upsert: true, new: true }
      );
      return true;
    } catch (error) {
      // The day's record exists and is full, so the upsert tried to add a second one.
      if (isDuplicateKey(error)) {
        return false;
      }
      throw error;
    }
  },

  async usedToday(ownerId: string, now = new Date()): Promise<number> {
    const record = (await aiUsageModel.model.findOne({ ownerId, day: berlinDay(now) }).lean()) as AiUsageRecord | null;
    return record?.count ?? 0;
  },

  /** How many analyses are left today; `null` = unlimited. */
  async remaining(actor: Actor, now = new Date()): Promise<number | null> {
    const limit = await dailyLimitOf(actor);
    if (limit === null) {
      return null;
    }
    return Math.max(0, limit - (await this.usedToday(actor.ownerId, now)));
  },

  async usage(actor: Actor, now = new Date()): Promise<AiUsage> {
    const [limit, used, waiting] = await Promise.all([
      dailyLimitOf(actor),
      this.usedToday(actor.ownerId, now),
      documentModel.model.countDocuments({ ownerId: actor.ownerId, status: "waiting_ai" })
    ]);
    return { limit, used, waiting, resetsAt: nextBerlinMidnight(now).toISOString() };
  }
};
