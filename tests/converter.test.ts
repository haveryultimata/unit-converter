import { describe, expect, test } from "vitest";
import {
  CATEGORY_IDS,
  UNIT_CATEGORIES,
  TO_CELSIUS,
  FROM_CELSIUS,
  convertValue,
  evaluateExpression,
  formatNumber,
  isCategoryId,
} from "../src/converter.ts";

// Floating-point maths is never exact, so compare with a small relative tolerance.
function assertClose(actual: number, expected: number, tolerance = 1e-9): void {
  const allowedError = Math.max(Math.abs(expected) * tolerance, 1e-12);
  expect(Math.abs(actual - expected), `expected ${actual} to be close to ${expected}`).toBeLessThanOrEqual(allowedError);
}

// Formats a number the same way the app does for the current locale (so tests pass with "," or ".").
const localised = (number: number): string =>
  new Intl.NumberFormat(undefined, { maximumSignificantDigits: 9, useGrouping: false }).format(number);

describe("unit data", () => {
  test("has the four expected categories, weight first", () => {
    expect(Object.keys(UNIT_CATEGORIES)).toEqual(["weight", "length", "volume", "temp"]);
  });

  test("every category has a label, units and two valid default units", () => {
    for (const [category, { label, units, defaultUnits }] of Object.entries(UNIT_CATEGORIES)) {
      expect(label, `${category} needs a label`).toBeTruthy();
      expect(defaultUnits.length, `${category} needs two default units`).toBe(2);
      for (const unit of defaultUnits) {
        expect(unit in units, `${category} default "${unit}" is not a unit`).toBeTruthy();
      }
    }
  });

  test("default units are metric on the first side", () => {
    expect(UNIT_CATEGORIES.weight.defaultUnits).toEqual(["kg", "lb"]);
    expect(UNIT_CATEGORIES.length.defaultUnits).toEqual(["cm", "in"]);
    expect(UNIT_CATEGORIES.volume.defaultUnits).toEqual(["mL", "fl oz"]);
    expect(UNIT_CATEGORIES.temp.defaultUnits).toEqual(["°C", "°F"]);
  });

  test("every non-temperature unit has a positive toBase factor and a name", () => {
    for (const [category, { units }] of Object.entries(UNIT_CATEGORIES)) {
      if (category === "temp") continue;
      for (const [unit, { name, toBase }] of Object.entries(units)) {
        expect(name, `${unit} needs a name`).toBeTruthy();
        expect(toBase !== undefined && toBase > 0 && Number.isFinite(toBase), `${unit} has a bad toBase`).toBeTruthy();
      }
    }
  });

  test("every temperature unit has both conversion functions", () => {
    for (const unit of Object.keys(UNIT_CATEGORIES.temp.units)) {
      expect(typeof TO_CELSIUS[unit], `${unit} to Celsius`).toBe("function");
      expect(typeof FROM_CELSIUS[unit], `${unit} from Celsius`).toBe("function");
    }
  });
});

describe("category ids", () => {
  test("CATEGORY_IDS lists every category in order", () => {
    expect(CATEGORY_IDS).toEqual(["weight", "length", "volume", "temp"]);
  });
  test("isCategoryId accepts real categories", () => {
    for (const id of CATEGORY_IDS) expect(isCategoryId(id)).toBe(true);
  });
  test("isCategoryId rejects everything else", () => {
    for (const value of ["", "mass", "Weight", undefined, null, 5, {}]) {
      expect(isCategoryId(value)).toBe(false);
    }
  });
});

describe("convertValue: bad input", () => {
  test("an unknown unit throws a clear error", () => {
    expect(() => convertValue("weight", 1, "kg", "furlong")).toThrow(/Unknown weight unit: furlong/);
    expect(() => convertValue("length", 1, "parsec", "m")).toThrow(/Unknown length unit: parsec/);
  });
  test("an unknown temperature unit throws", () => {
    expect(() => convertValue("temp", 1, "°C", "°R")).toThrow(/Unknown temperature unit/);
  });
  test("a weight unit can't be used in the length category", () => {
    expect(() => convertValue("length", 1, "kg", "m")).toThrow();
  });
});

describe("convertValue: weight", () => {
  test("same unit returns the same value", () => expect(convertValue("weight", 5, "kg", "kg")).toBe(5));
  test("1 kg is about 2.20462 lb", () => assertClose(convertValue("weight", 1, "kg", "lb"), 2.2046226218));
  test("1 lb is exactly 0.45359237 kg", () => assertClose(convertValue("weight", 1, "lb", "kg"), 0.45359237));
  test("1 lb is 16 oz", () => assertClose(convertValue("weight", 1, "lb", "oz"), 16));
  test("1 stone is 14 lb", () => assertClose(convertValue("weight", 1, "st", "lb"), 14));
  test("1 kg is 1000 g and 1,000,000 mg", () => {
    assertClose(convertValue("weight", 1, "kg", "g"), 1000);
    assertClose(convertValue("weight", 1, "kg", "mg"), 1000000);
  });
  test("zero stays zero", () => expect(convertValue("weight", 0, "kg", "lb")).toBe(0));
});

describe("convertValue: length", () => {
  test("1 in is 2.54 cm", () => assertClose(convertValue("length", 1, "in", "cm"), 2.54));
  test("2.54 cm is 1 in", () => assertClose(convertValue("length", 2.54, "cm", "in"), 1));
  test("1 ft is 30.48 cm", () => assertClose(convertValue("length", 1, "ft", "cm"), 30.48));
  test("1 mile is 1.609344 km", () => assertClose(convertValue("length", 1, "mi", "km"), 1.609344));
  test("1 yard is 3 ft", () => assertClose(convertValue("length", 1, "yd", "ft"), 3));
  test("1 m is 1000 mm", () => assertClose(convertValue("length", 1, "m", "mm"), 1000));
});

describe("convertValue: volume", () => {
  test("1 US fl oz is 29.5735295625 mL", () => assertClose(convertValue("volume", 1, "fl oz", "mL"), 29.5735295625));
  test("1 US cup is 8 fl oz", () => assertClose(convertValue("volume", 1, "cup", "fl oz"), 8));
  test("1 US gallon is 4 quarts, 8 pints", () => {
    assertClose(convertValue("volume", 1, "gal", "qt"), 4);
    assertClose(convertValue("volume", 1, "gal", "pt"), 8);
  });
  test("1 tbsp is 3 tsp", () => assertClose(convertValue("volume", 1, "tbsp", "tsp"), 3));
  test("1 L is 1000 mL", () => assertClose(convertValue("volume", 1, "L", "mL"), 1000));
});

describe("convertValue: temperature", () => {
  test("0 °C is 32 °F", () => assertClose(convertValue("temp", 0, "°C", "°F"), 32));
  test("100 °C is 212 °F", () => assertClose(convertValue("temp", 100, "°C", "°F"), 212));
  test("-40 is the same in °C and °F", () => {
    assertClose(convertValue("temp", -40, "°C", "°F"), -40);
    assertClose(convertValue("temp", -40, "°F", "°C"), -40);
  });
  test("0 K is -273.15 °C", () => assertClose(convertValue("temp", 0, "K", "°C"), -273.15));
  test("0 °C is 273.15 K", () => assertClose(convertValue("temp", 0, "°C", "K"), 273.15));
  test("32 °F is 273.15 K", () => assertClose(convertValue("temp", 32, "°F", "K"), 273.15));
  test("37 °C is 98.6 °F (body temperature)", () => assertClose(convertValue("temp", 37, "°C", "°F"), 98.6));
});

describe("convertValue: every unit pair round-trips", () => {
  for (const category of CATEGORY_IDS) {
    test(`${category}: A to B and back returns the start value`, () => {
      const unitNames = Object.keys(UNIT_CATEGORIES[category].units);
      for (const from of unitNames) {
        for (const to of unitNames) {
          const there = convertValue(category, 12.5, from, to);
          const back = convertValue(category, there, to, from);
          assertClose(back, 12.5, 1e-9);
        }
      }
    });
  }
});

describe("evaluateExpression: valid input", () => {
  const cases: Array<[string, number]> = [
    ["7", 7],
    ["2+3", 5],
    ["10-4", 6],
    ["6*7", 42],
    ["8/2", 4],
    ["2+3*4", 14],                 // multiplication before addition
    ["(2+3)*4", 20],               // brackets first
    ["((1+2)*(3+4))", 21],         // nested brackets
    ["-5+2", -3],                  // leading minus
    ["--5", 5],                    // double negative
    ["+5", 5],
    ["2*-3", -6],
    ["2^3", 8],
    ["2^3^2", 512],                // powers group to the right
    ["1.5+2.25", 3.75],
    [".5+.5", 1],
    ["5.", 5],
    ["3,5+1", 4.5],                // comma as a decimal separator
    ["12\u00d73", 36],             // ×
    ["12\u00f74", 3],              // ÷
    ["9\u22125", 4],               // − (minus sign)
    ["5x2", 10],                   // letter x as multiply
    ["  1 + 2  ", 3],              // spaces ignored
    ["2 3", 23],                   // ...even inside a number (the keypad never types spaces)
    ["1/2", 0.5],
  ];
  for (const [text, expected] of cases) {
    test(`"${text}" = ${expected}`, () => assertClose(evaluateExpression(text), expected));
  }

  test("floating point sums are close enough to be formatted cleanly", () => {
    assertClose(evaluateExpression("0.1+0.2"), 0.3);
  });
});

describe("evaluateExpression: invalid or incomplete input", () => {
  const badInputs = ["", "   ", "2+", "+", "*3", "(2", "2)", "()", "abc", "2**3", "1..2", "1+*2", "(2+3"];
  for (const text of badInputs) {
    test(`"${text}" is NaN`, () => expect(evaluateExpression(text)).toBeNaN());
  }

  test("dividing by zero gives Infinity (the app treats that as no result)", () => {
    expect(evaluateExpression("1/0")).toBe(Infinity);
  });

  test("code is never executed", () => {
    expect(evaluateExpression("alert(1)")).toBeNaN();
    expect(evaluateExpression("process.exit()")).toBeNaN();
  });
});

describe("formatNumber", () => {
  test("whole numbers have no decimals", () => expect(formatNumber(30)).toBe("30"));
  test("zero", () => expect(formatNumber(0)).toBe("0"));
  test("negative numbers keep their sign", () => expect(formatNumber(-40)).toBe(localised(-40)));
  test("floating point noise is removed", () => expect(formatNumber(0.1 + 0.2)).toBe(localised(0.3)));
  test("rounds to 9 significant digits", () => expect(formatNumber(1 / 3)).toBe(localised(0.333333333)));
  test("tiny rounding errors become 0", () => expect(formatNumber(1e-12)).toBe("0"));
  test("no thousands separators, so the result can be edited as text", () => {
    expect(formatNumber(1234567)).toBe("1234567");
  });
  test("NaN and Infinity give an empty string", () => {
    expect(formatNumber(NaN)).toBe("");
    expect(formatNumber(Infinity)).toBe("");
    expect(formatNumber(-Infinity)).toBe("");
  });
});
