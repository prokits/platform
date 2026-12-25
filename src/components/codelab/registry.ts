"use client";

/**
 * The labs on this page, by id, for the other widgets on it: a batch of rovers that runs the learner's
 * program, a drawn prediction that shows its real path, a recorder that replays its last run.
 *
 * A lab puts itself here when it mounts and takes itself out when it goes. Nothing is copied: a widget
 * asks for the program when it needs it, so it always gets the text as it stands.
 */
import { useSyncExternalStore } from "react";
import type { CheckSpec, LabResult, LabWorld, NoiseInput, ProgramKind, Recording, ReplaySpec, RoverScene } from "@/lib/python";
import type { Behaviour } from "@/lib/sim";
import type { Playback } from "./playback";
import type { StateLook } from "./recorder";

/** A run of a lab that has played to its end. */
export type SharedRun = {
  /** The program that ran. */
  code: string;
  /** The worlds it ran in, and one recording for each. */
  worlds: LabWorld[];
  takes: Recording[];
  /** The world that was in the picture. */
  shown: number;
  result: LabResult;
  /** What it takes to make each of those runs again, one per world: the stuff of a replay link. Only a code lab gives these. */
  replays?: ReplaySpec[];
};

/** Where and how a rover lab runs its program, for a widget that runs the same program elsewhere: a batch of tiles. */
export type LabSetup = {
  /** The lab's own room, with its rover, its pen and its driver in it. Its variants are not. */
  scene: RoverScene;
  noise?: NoiseInput;
  autopilot?: Behaviour;
  checks: CheckSpec[];
  /** Simulated seconds. */
  maxTime: number;
  /** The lab runs with the course's toolbox functions, whatever the learner has saved. */
  courseToolbox?: boolean;
};

export type SharedLab = {
  id: string;
  kind: ProgramKind;
  /** The program as it stands right now: what the lab's own Run would run. */
  code: () => string;
  /** The worlds the lab runs its program in: one, or one per variant. */
  worlds: () => LabWorld[];
  /** The last run that played to its end. Null until there is one. */
  lastRun: () => SharedRun | null;
  /**
   * The lab's own playback: the recording in its picture and where its recorder stands. For a widget that asks
   * "which moment is the learner looking at?". It changes on every playback frame, so subscribe to it directly.
   */
  player?: Playback;
  /** The lab's `machine`: its states in order, and their colours. A recorder of this lab's run colours its state lane the same way. */
  states?: StateLook;
  /** Only a code lab about a rover has one. The same object until the lesson changes the lab. */
  setup?: LabSetup;
};

const labs = new Map<string, SharedLab>();
const listeners = new Set<() => void>();

function emit(): void {
  for (const listener of [...listeners]) listener();
}

const subscribe = (listener: () => void): (() => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

/**
 * Put a lab on the page's list. Returns `changed`, to call when its program or its last run changes, and
 * `remove`, to call when it leaves the page.
 */
export function registerLab(lab: SharedLab): { changed: () => void; remove: () => void } {
  labs.set(lab.id, lab);
  emit();
  return {
    changed: emit,
    remove: () => {
      // A second lab with the same id has taken the name: leave it there.
      if (labs.get(lab.id) !== lab) return;
      labs.delete(lab.id);
      emit();
    },
  };
}

/** The lab with this id, if it is on the page right now. For event handlers; in render use the hooks below. */
export function findLab(id: string): SharedLab | null {
  return labs.get(id) ?? null;
}

const nothing = () => null;

/** The lab with this id, or null while there is none on the page. Re-renders when it arrives or leaves. */
export function useSharedLab(id: string | undefined): SharedLab | null {
  return useSyncExternalStore(subscribe, () => (id === undefined ? null : (labs.get(id) ?? null)), nothing);
}

/** The lab's program as it stands, kept up to date as the learner types. Null while there is no such lab. */
export function useLabCode(id: string | undefined): string | null {
  return useSyncExternalStore(subscribe, () => (id === undefined ? null : (labs.get(id)?.code() ?? null)), nothing);
}

/** The lab's last finished run. Null until there is one. */
export function useLabRun(id: string | undefined): SharedRun | null {
  return useSyncExternalStore(subscribe, () => (id === undefined ? null : (labs.get(id)?.lastRun() ?? null)), nothing);
}
