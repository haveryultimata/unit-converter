// The app's state and how it changes. No DOM access, so it can be unit-tested in Node (see tests/).
export const FIELD_IDS = ["first", "second"];
export function otherFieldOf(field) {
    return field === "first" ? "second" : "first";
}
/**
 * Swaps the two boxes: each one keeps its unit and its text but trades places with the other.
 * The field being typed in moves with its text, so the bottom box ends up on top and vice versa.
 * Returns a new state and leaves the original untouched.
 */
export function swapFields(state) {
    return {
        ...state,
        units: { first: state.units.second, second: state.units.first },
        activeField: otherFieldOf(state.activeField),
    };
}
