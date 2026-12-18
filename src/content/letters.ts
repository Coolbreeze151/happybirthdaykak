import "server-only";
import type { Letter, ReportLine } from "@/lib/types";

/**
 * The family's letters to Kakak.
 *
 * This file only ever runs on the server. Its text is sent to the browser
 * after the birthday question has been answered correctly, so nobody can
 * read it by viewing the page source.
 *
 * To add a real message, replace the `body` text. Use a blank line between
 * paragraphs. Single line breaks are kept, which suits poems. Messages can
 * be any length; long ones scroll.
 *
 * `subject` is the fun line written on the exercise book's label. Change it
 * to anything you like. `signoff` is the line before the name at the end
 * (default "Love,"); set it to "" to end with just the name.
 */

/** Her cat's name. Leave as null and the card just says "your cat". */
export const CAT_NAME: string | null = null;

export const letters: Letter[] = [
  {
    id: "ayah",
    from: "Ayah",
    emblem: "oak",
    palette: ["#F6B26B", "#C25A2C"],
    subject: "Doa & Blessings",
    body: `[Placeholder — Ayah's message goes here.]

Selamat hari jadi, Kakak. Write as much or as little as you like; paragraphs are separated by a blank line.`,
  },
  {
    id: "ibu",
    from: "Ibu",
    emblem: "bloom",
    palette: ["#F7A8C4", "#C2477A"],
    subject: "Kasih Sayang",
    body: `[Placeholder — Ibu's message goes here.]

Selamat hari jadi, Kakak.`,
  },
  {
    id: "shafie",
    from: "Abang Shafi’e",
    emblem: "house",
    palette: ["#9CC9FF", "#3567D6"],
    subject: "Big Brother Duties",
    body: `[Placeholder — Abang Shafi'e's message goes here.]

Happy birthday, Kakak!`,
  },
  {
    id: "haziqah",
    from: "Haziqah",
    emblem: "balloon",
    palette: ["#FFC9B5", "#E0627A"],
    subject: "Sisterhood",
    signoff: "",
    body: `[Placeholder — Haziqah's message goes here.]

Happy birthday, Kakak!`,
  },
  {
    id: "adik",
    from: "Adik",
    emblem: "stethoscope",
    palette: ["#8FE3CF", "#2A9D8F"],
    subject: "Sibling Science",
    body: `[Placeholder — Adik's message goes here.]

Happy birthday, Kakak!`,
  },
  {
    id: "ismah",
    from: "Ismah",
    emblem: "rocket",
    palette: ["#C3A6FF", "#6E44D9"],
    subject: "Teknologia",
    signoff: "",
    body: `[Placeholder — Ismah's message goes here.]

Happy birthday, Kakak!`,
  },
  {
    id: "faris",
    from: "Faris",
    emblem: "compass",
    palette: ["#FFE3A3", "#C9862B"],
    subject: "Forever",
    finale: true,
    body: `[Placeholder — Faris's message goes here. This letter stays sealed (with the cat asleep on it) until every other letter has been read.]

Happy birthday, sayang.`,
  },
];

/**
 * The report card at the very end. The card's own labels are in English;
 * these descriptions can mix English and Malay. Edit freely.
 */
export const report: { lines: ReportLine[]; remark: string } = {
  lines: [
    { subject: "Best Kakak in the whole world", grade: "A+" },
    { subject: "Teacher kesayangan murid-murid", grade: "A+" },
    { subject: "Cat mum to one very bulat kucing", grade: "A+" },
    { subject: "Isteri tersayang, beloved wife", grade: "A+" },
    { subject: "Kindness & kesabaran", grade: "A+" },
    { subject: "Always ceria, always laughing", grade: "A+" },
  ],
  remark:
    "A joy to have in the family. Patient, kind and always penuh kasih sayang, to her murid-murid, her kucing and every one of us. Keep shining in the year ahead, Kakak!",
};
