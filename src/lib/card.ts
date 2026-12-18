import "server-only";
import { CAT_NAME, letters, report } from "@/content/letters";
import type { CardData } from "./types";

const NAME = "Sha’irah";
const NICKNAME = "Kakak";
const TITLE = "Cikgu";
// ISO date (YYYY-MM-DD). Can be overridden with the BIRTHDAY env var.
const BIRTHDAY = process.env.BIRTHDAY ?? "1994-12-31";

function parts() {
  const [y, m, d] = BIRTHDAY.split("-").map(Number);
  return { y, m, d };
}

export function isCorrectBirthday(day: number, month: number, year: number) {
  const { y, m, d } = parts();
  return day === d && month === m && year === y;
}

export function getCardData(): CardData {
  const { y, m, d } = parts();
  const now = Date.now();
  const thisYear = new Date().getUTCFullYear();
  // Her birthday is on New Year's Eve, so "this year's" birthday is whichever
  // is closest to today. Opened on 2 January, it's still the one just gone.
  const year = [thisYear - 1, thisYear, thisYear + 1].reduce((best, yr) =>
    Math.abs(Date.UTC(yr, m - 1, d) - now) < Math.abs(Date.UTC(best, m - 1, d) - now) ? yr : best,
  );
  const birthdayLabel = new Date(Date.UTC(year, m - 1, d)).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  return {
    name: NAME,
    nickname: NICKNAME,
    title: TITLE,
    catName: CAT_NAME,
    age: year - y,
    birthdayLabel,
    newYear: year + 1,
    letters,
    report,
  };
}
