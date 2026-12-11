import { describe, expect, test } from "vitest";
import { convertValue, evaluateExpression } from "../src/converter.ts";
import { FIELD_IDS, otherFieldOf, swapFields, type AppState, type FieldId } from "../src/state.ts";

const weightState = (): AppState => ({
  category: "weight",
  units: { first: "kg", second: "lb" },
  activeField: "first",
  expression: "1",
});

// What the two boxes show on screen for a given state: the typed field shows its own text's value,
// the other box shows the converted result.
function whatTheBoxesShow(state: AppState): Record<FieldId, { unit: string; value: number }> {
  const amount = evaluateExpression(state.expression);
  const other = otherFieldOf(state.activeField);
  const converted = convertValue(state.category, amount, state.units[state.activeField], state.units[other]);
  const values: Record<FieldId, number> = { first: 0, second: 0 };
  values[state.activeField] = amount;
  values[other] = converted;
  return {
    first: { unit: state.units.first, value: values.first },
    second: { unit: state.units.second, value: values.second },
  };
}

describe("otherFieldOf", () => {
  test("returns the opposite field", () => {
    expect(otherFieldOf("first")).toBe("second");
    expect(otherFieldOf("second")).toBe("first");
  });
  test("applying it twice gives the original", () => {
    for (const field of FIELD_IDS) expect(otherFieldOf(otherFieldOf(field))).toBe(field);
  });
});

describe("swapFields", () => {
  test("the two units trade places", () => {
    expect(swapFields(weightState()).units).toEqual({ first: "lb", second: "kg" });
  });

  test("the field being typed in moves with its text", () => {
    const swapped = swapFields(weightState());
    expect(swapped.activeField).toBe("second");
    expect(swapped.expression).toBe("1");
  });

  test("works when the bottom box is the one being typed in", () => {
    const state: AppState = { ...weightState(), activeField: "second", expression: "5" };
    const swapped = swapFields(state);
    expect(swapped.units).toEqual({ first: "lb", second: "kg" });
    expect(swapped.activeField).toBe("first");
    expect(swapped.expression).toBe("5");
  });

  test("keeps the category and an expression the person typed", () => {
    const state: AppState = { ...weightState(), expression: "(3+4)×2" };
    const swapped = swapFields(state);
    expect(swapped.category).toBe("weight");
    expect(swapped.expression).toBe("(3+4)×2");
  });

  test("the bottom box moves to the top and the top moves to the bottom", () => {
    const before = whatTheBoxesShow(weightState());
    const after = whatTheBoxesShow(swapFields(weightState()));

    expect(after.first.unit).toBe(before.second.unit);
    expect(after.first.value).toBeCloseTo(before.second.value, 9);
    expect(after.second.unit).toBe(before.first.unit);
    expect(after.second.value).toBeCloseTo(before.first.value, 9);
  });

  test("the same holds for temperature", () => {
    const state: AppState = { category: "temp", units: { first: "°C", second: "°F" }, activeField: "first", expression: "100" };
    const before = whatTheBoxesShow(state);
    const after = whatTheBoxesShow(swapFields(state));
    expect(before.second.value).toBeCloseTo(212, 9);
    expect(after.first).toEqual(before.second);
    expect(after.second).toEqual(before.first);
  });

  test("swapping twice gives back the original state", () => {
    const state = weightState();
    expect(swapFields(swapFields(state))).toEqual(state);
  });

  test("does not change the state it was given", () => {
    const state = weightState();
    swapFields(state);
    expect(state).toEqual(weightState());
  });
});
