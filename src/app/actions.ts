"use server";

import { getCardData, isCorrectBirthday } from "@/lib/card";
import type { CardData } from "@/lib/types";

export type UnlockResult = { ok: true; card: CardData } | { ok: false };

/**
 * The only way to get the letters: answer the birthday question. Nothing is
 * stored on the server; the browser remembers the answer and asks again on
 * the next visit.
 */
export async function unlock(day: number, month: number, year: number): Promise<UnlockResult> {
  // A short pause makes guessing every date by script slow and tedious.
  await new Promise((r) => setTimeout(r, 700));
  if (!isCorrectBirthday(day, month, year)) return { ok: false };
  return { ok: true, card: getCardData() };
}
