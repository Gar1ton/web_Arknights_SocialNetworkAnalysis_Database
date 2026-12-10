import type { Category } from "../archives";
/** One story in the manifest; positions inside a story run 1..m. */
export interface StoryMeta {
  id: string;
  title: string;
  category: Category;
  code: string;
  /** Place in the queue the stories were replayed in. */
  order: number;
  group: string;
  color: string;
  /** Queue ranges the story covers; a story continued by an update has two. */
  segs: [number, number][];
  m: number;
  sc: number;
  ev: number;
  /** Formed relations at the story's end: both ends named, and all. */
  rel: number;
  relAll: number;
  speakers: number;
  named: number;
  top: string[];
  /** Added ("new") or continued ("updated") by the latest story update. */
  new?: "new" | "updated";
}
export interface Manifest {
  info: {
    version: string;
    run: string;
    model: string;
    newFrom: number;
    updated: string;
    /** MBTI readings are published (r5.1 and later). */
    mbti?: boolean;
    totals: {
      stories: number;
      messages: number;
      scenes: number;
      events: number;
      relations: number;
      relationsAll: number;
      people: number;
      namedPeople: number;
    };
  };
  stories: StoryMeta[];
}
/** start, end, scene index, title, summary, participants, messages. */
export type EventRow = [number, number, number, string, string, number[], number];
/** position, observer, subject, type index, friendliness, dominance, intensity: the state from here on. */
export type StateRow = [number, number, number, number, number, number, number, ...number[]];
/** person, messages in this story, first position. */
export type WhoRow = [number, number, number];
export interface StoryData {
  id: string;
  segs: [number, number][];
  m: number;
  sc: number;
  who: WhoRow[];
  ev: EventRow[];
  ch: StateRow[];
}
/** name, operator English name ("" if none), scope (0 operator, 1 named, 2 Doctor, 3 generic), messages. */
export type PersonRow = [string, string, number, number];
export interface Persona {
  d: string;
  /** Queue position and Big Five (O C E A N, −1..1, null when not scored). */
  h: [number, (number | null)[]][];
}
/** MBTI type and per axis (E/I, S/N, T/F, J/P): letter (X undecided), the side it leans to, lean 50..100. */
export interface Mbti {
  t: string;
  a: [string, string, number][];
  /**
   * Story by story (main story and events, in story order), when there are two or more: [story index, that story's
   * own reading on EI, SN, TF, JP (null = not rated there), the running score on EI, SN, TF, JP, the running type].
   * Scores run −1 (E, S, T, J) … +1 (I, N, F, P).
   */
  h?: [number, ...(number | null)[], string][];
  /** One line on the character's personality, shown under the name, and a paragraph on how the letters came about. */
  l?: string;
  d?: string;
}
export interface People {
  people: PersonRow[];
  persona: Record<string, Persona>;
  mbti?: Record<string, Mbti>;
  /** The MBTI readings are a trial sample, not the release. */
  sample?: boolean;
}
/** Plus, from r5.1: [7] marks (1 turn, 2 crossed zero, 4 not yet clear of neutral), [8] contact in that scene. */
export const FLAGS = 7,
  CONTACT = 8;
/** story index, observer, subject, type index, friendliness, dominance, intensity: where each story ends. */
export type FinalRow = [number, number, number, number, number, number, number];
export interface Overview {
  finals: FinalRow[];
}
export interface MediaMap {
  avatars: Record<string, string>;
  archives: Record<string, { cast: (string | null)[]; banner?: string; lead?: string }>;
}
export const SEQ = 0,
  OBS = 1,
  SUB = 2,
  TYPE = 3,
  BEN = 4,
  POW = 5,
  INT = 6;
