export type EmblemKey =
  | "oak"
  | "bloom"
  | "house"
  | "balloon"
  | "stethoscope"
  | "rocket"
  | "compass";

export type Letter = {
  id: string;
  from: string;
  emblem: EmblemKey;
  /** Two colours: the exercise book's cover, light to deep. */
  palette: [string, string];
  /** The playful "subject" written on the book's label. */
  subject: string;
  /** Plain text. Blank lines separate paragraphs. */
  body: string;
  /** Words before the name at the end, e.g. "Love,". Empty for just the name. */
  signoff?: string;
  /** Saved for last: the cat sleeps on it until every other letter has been read. */
  finale?: boolean;
};

export type ReportLine = { subject: string; grade: string };

export type CardData = {
  /** Her name, as it appears on the chalkboard. */
  name: string;
  /** What the family calls her. */
  nickname: string;
  /** How her pupils address her. */
  title: string;
  /** Her cat's name, if known. */
  catName: string | null;
  age: number;
  birthdayLabel: string;
  /** The year that begins the moment her birthday ends. */
  newYear: number;
  letters: Letter[];
  report: { lines: ReportLine[]; remark: string };
};
