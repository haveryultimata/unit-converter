// Pure conversion logic: no DOM access, so it can be unit-tested in Node (see tests/).

export type CategoryId = "weight" | "length" | "volume" | "temp";

export interface Unit {
  name: string;
  /** How many base units (kg, m or L) one of this unit equals. Temperature units don't use it. */
  toBase?: number;
}

export interface UnitCategory {
  label: string;
  /** The two units shown when the category is opened: metric first. */
  defaultUnits: [string, string];
  units: Record<string, Unit>;
}

export const UNIT_CATEGORIES: Record<CategoryId, UnitCategory> = {
  weight: {
    label: "Weight",
    defaultUnits: ["kg", "lb"],
    // toBase = how many kg one unit equals
    units: {
      mg: { name: "milligram", toBase: 1e-6 },
      g: { name: "gram", toBase: 0.001 },
      kg: { name: "kilogram", toBase: 1 },
      oz: { name: "ounce", toBase: 0.028349523125 },
      lb: { name: "pound", toBase: 0.45359237 },
      st: { name: "stone", toBase: 6.35029318 },
    },
  },
  length: {
    label: "Length",
    defaultUnits: ["cm", "in"],
    // toBase = how many m one unit equals
    units: {
      mm: { name: "millimeter", toBase: 0.001 },
      cm: { name: "centimeter", toBase: 0.01 },
      m: { name: "meter", toBase: 1 },
      km: { name: "kilometer", toBase: 1000 },
      in: { name: "inch", toBase: 0.0254 },
      ft: { name: "foot", toBase: 0.3048 },
      yd: { name: "yard", toBase: 0.9144 },
      mi: { name: "mile", toBase: 1609.344 },
    },
  },
  volume: {
    label: "Volume",
    defaultUnits: ["mL", "fl oz"],
    // toBase = how many L one unit equals
    units: {
      mL: { name: "milliliter", toBase: 0.001 },
      L: { name: "liter", toBase: 1 },
      tsp: { name: "teaspoon (US)", toBase: 0.00492892159375 },
      tbsp: { name: "tablespoon (US)", toBase: 0.01478676478125 },
      "fl oz": { name: "fluid ounce (US)", toBase: 0.0295735295625 },
      cup: { name: "cup (US)", toBase: 0.2365882365 },
      pt: { name: "pint (US)", toBase: 0.473176473 },
      qt: { name: "quart (US)", toBase: 0.946352946 },
      gal: { name: "gallon (US)", toBase: 3.785411784 },
    },
  },
  temp: {
    label: "Temp",
    defaultUnits: ["°C", "°F"],
    // temperature units are converted with the functions below, not a factor
    units: {
      "°C": { name: "Celsius" },
      "°F": { name: "Fahrenheit" },
      K: { name: "Kelvin" },
    },
  },
};

export const CATEGORY_IDS = Object.keys(UNIT_CATEGORIES) as CategoryId[];

export function isCategoryId(value: unknown): value is CategoryId {
  return typeof value === "string" && (CATEGORY_IDS as string[]).includes(value);
}

type TemperatureConverter = (degrees: number) => number;

export const TO_CELSIUS: Record<string, TemperatureConverter> = {
  "°C": (degrees) => degrees,
  "°F": (degrees) => (degrees - 32) * 5 / 9,
  K: (degrees) => degrees - 273.15,
};
export const FROM_CELSIUS: Record<string, TemperatureConverter> = {
  "°C": (degrees) => degrees,
  "°F": (degrees) => degrees * 9 / 5 + 32,
  K: (degrees) => degrees + 273.15,
};

function getUnit(category: CategoryId, unitId: string): Unit {
  const unit = UNIT_CATEGORIES[category].units[unitId];
  if (!unit) throw new Error(`Unknown ${category} unit: ${unitId}`);
  return unit;
}

export function convertValue(category: CategoryId, amount: number, fromUnit: string, toUnit: string): number {
  if (category === "temp") {
    const toCelsius = TO_CELSIUS[fromUnit];
    const fromCelsius = FROM_CELSIUS[toUnit];
    if (!toCelsius || !fromCelsius) throw new Error(`Unknown temperature unit: ${fromUnit} or ${toUnit}`);
    return fromCelsius(toCelsius(amount));
  }
  const from = getUnit(category, fromUnit);
  const to = getUnit(category, toUnit);
  if (from.toBase === undefined || to.toBase === undefined) {
    throw new Error(`${category} units need a toBase factor`);
  }
  return amount * from.toBase / to.toBase;
}

// Evaluates text such as "2+3*4" or "(3+4)x2" without using eval().
// Returns NaN when the text is empty, incomplete or invalid.
export function evaluateExpression(text: string): number {
  const cleaned = text
    .replace(/\s+/g, "")
    .replace(/\u00d7|x|X/g, "*")
    .replace(/\u00f7/g, "/")
    .replace(/\u2212|\u2013/g, "-")
    .replace(/,/g, ".");
  if (!cleaned) return NaN;

  let position = 0;

  const parseNumber = (): number => {
    const match = /^(\d+\.?\d*|\.\d+)/.exec(cleaned.slice(position));
    if (!match) throw new Error("number expected");
    position += match[0].length;
    return parseFloat(match[0]);
  };
  const parseNumberOrBrackets = (): number => {
    if (cleaned[position] !== "(") return parseNumber();
    position++;
    const value = parseSum();
    if (cleaned[position++] !== ")") throw new Error("missing )");
    return value;
  };
  const parseSigned = (): number => {
    if (cleaned[position] === "-") { position++; return -parseSigned(); }
    if (cleaned[position] === "+") { position++; return parseSigned(); }
    return parseNumberOrBrackets();
  };
  const parsePower = (): number => {
    const base = parseSigned();
    if (cleaned[position] !== "^") return base;
    position++;
    return Math.pow(base, parsePower());
  };
  const parseProduct = (): number => {
    let result = parsePower();
    while (cleaned[position] === "*" || cleaned[position] === "/") {
      const operator = cleaned[position++];
      const right = parsePower();
      result = operator === "*" ? result * right : result / right;
    }
    return result;
  };
  const parseSum = (): number => {
    let result = parseProduct();
    while (cleaned[position] === "+" || cleaned[position] === "-") {
      const operator = cleaned[position++];
      const right = parseProduct();
      result = operator === "+" ? result + right : result - right;
    }
    return result;
  };

  try {
    const result = parseSum();
    return position === cleaned.length ? result : NaN;
  } catch {
    return NaN;
  }
}

const numberFormatter = new Intl.NumberFormat(undefined, {
  maximumSignificantDigits: 9,
  useGrouping: false,
});

// Rounds away floating-point noise (0.30000000000000004 -> 0.3) and returns "" for non-numbers.
export function formatNumber(number: number): string {
  if (!isFinite(number)) return "";
  return numberFormatter.format(Math.abs(number) < 1e-9 ? 0 : number);
}
