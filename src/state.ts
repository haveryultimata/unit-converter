// The app's state and how it changes. No DOM access, so it can be unit-tested in Node (see tests/).

import type { CategoryId } from "./converter.ts";

export type FieldId = "first" | "second";
export const FIELD_IDS: readonly FieldId[] = ["first", "second"];

export interface AppState {
  category: CategoryId;
  /** The unit shown in each box. */
  units: Record<FieldId, string>;
  /** The field the person is typing in; the other one shows the converted result. */
  activeField: FieldId;
  /** The text in the active field. */
  expression: string;
}

export function otherFieldOf(field: FieldId): FieldId {
  return field === "first" ? "second" : "first";
}

/**
 * Swaps the two boxes: each one keeps its unit and its text but trades places with the other.
 * The field being typed in moves with its text, so the bottom box ends up on top and vice versa.
 * Returns a new state and leaves the original untouched.
 */
export function swapFields(state: AppState): AppState {
  return {
    ...state,
    units: { first: state.units.second, second: state.units.first },
    activeField: otherFieldOf(state.activeField),
  };
}
