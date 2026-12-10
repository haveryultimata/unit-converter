import {
  CATEGORY_IDS,
  UNIT_CATEGORIES,
  convertValue,
  evaluateExpression,
  formatNumber,
  isCategoryId,
  type CategoryId,
} from "./converter.ts";

type FieldId = "first" | "second";
const FIELD_IDS: readonly FieldId[] = ["first", "second"];

interface AppState {
  category: CategoryId;
  units: Record<FieldId, string>;
  /** The field the person is typing in; the other one shows the result. */
  activeField: FieldId;
  /** The text in the active field. */
  expression: string;
}

interface FieldElements {
  input: HTMLInputElement;
  unitSelect: HTMLSelectElement;
}

// ---- Page elements ----

function getElement<T extends HTMLElement>(id: string, type: new () => T): T {
  const element = document.getElementById(id);
  if (!(element instanceof type)) throw new Error(`#${id} is missing or is not a ${type.name}`);
  return element;
}

const elements = {
  tabs: getElement("tabs", HTMLElement),
  keypad: getElement("keypad", HTMLElement),
  fields: {
    first: {
      input: getElement("first-value", HTMLInputElement),
      unitSelect: getElement("first-unit", HTMLSelectElement),
    },
    second: {
      input: getElement("second-value", HTMLInputElement),
      unitSelect: getElement("second-unit", HTMLSelectElement),
    },
  } satisfies Record<FieldId, FieldElements>,
};

// ---- App state ----

const state: AppState = {
  category: "weight",
  units: { first: "kg", second: "lb" },
  activeField: "first",
  expression: "1",
};

let lastFocusedField: FieldId = "first"; // keypad presses go into this field

function otherFieldOf(field: FieldId): FieldId {
  return field === "first" ? "second" : "first";
}

// ---- Rendering ----

function renderTabs(): void {
  elements.tabs.innerHTML = CATEGORY_IDS.map((category) => {
    const isActive = category === state.category;
    return `<button class="tabs__tab${isActive ? " tabs__tab--active" : ""}" role="tab" data-category="${category}" aria-selected="${isActive}">${UNIT_CATEGORIES[category].label}</button>`;
  }).join("");
}

function fillUnitSelect(unitSelect: HTMLSelectElement, selectedUnit: string): void {
  const units = UNIT_CATEGORIES[state.category].units;
  unitSelect.innerHTML = Object.entries(units).map(([unit, { name }]) =>
    `<option value="${unit}"${unit === selectedUnit ? " selected" : ""}>${unit} \u00b7 ${name}</option>`
  ).join("");
}

function renderAll(): void {
  renderTabs();
  for (const field of FIELD_IDS) {
    fillUnitSelect(elements.fields[field].unitSelect, state.units[field]);
  }
  updateResults(true);
}

// Shows the typed text in the active field and the converted value in the other one.
// While the person is typing, their text is left alone so the cursor doesn't jump.
function updateResults(forceActiveInput = false): void {
  const activeField = state.activeField;
  const otherField = otherFieldOf(activeField);
  const activeInput = elements.fields[activeField].input;

  if (forceActiveInput || document.activeElement !== activeInput) {
    activeInput.value = state.expression;
  }

  const amount = evaluateExpression(state.expression);
  elements.fields[otherField].input.value = isFinite(amount)
    ? formatNumber(convertValue(state.category, amount, state.units[activeField], state.units[otherField]))
    : "";
}

// ---- Events ----

elements.tabs.addEventListener("click", (event) => {
  if (!(event.target instanceof HTMLElement)) return;
  const category = event.target.dataset["category"];
  if (!isCategoryId(category) || category === state.category) return;

  state.category = category;
  const [firstUnit, secondUnit] = UNIT_CATEGORIES[category].defaultUnits;
  state.units = { first: firstUnit, second: secondUnit };
  renderAll();
});

for (const field of FIELD_IDS) {
  const { input, unitSelect } = elements.fields[field];

  input.addEventListener("input", () => {
    state.activeField = field;
    state.expression = input.value;
    updateResults();
  });
  input.addEventListener("focus", () => { lastFocusedField = field; });
  unitSelect.addEventListener("change", () => {
    state.units[field] = unitSelect.value;
    updateResults();
  });
}

// Keep the cursor in the input when a keypad button is pressed.
elements.keypad.addEventListener("pointerdown", (event) => event.preventDefault());

elements.keypad.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const keyButton = event.target.closest("button");
  if (!keyButton) return;

  const key = keyButton.dataset["key"];
  if (key === undefined) return;

  const input = elements.fields[lastFocusedField].input;
  input.focus();
  const selectionStart = input.selectionStart ?? input.value.length;
  const selectionEnd = input.selectionEnd ?? selectionStart;

  if (key === "clear") {
    input.value = "";
  } else if (key === "backspace") {
    const deleteFrom = selectionStart === selectionEnd && selectionStart > 0 ? selectionStart - 1 : selectionStart;
    input.setRangeText("", deleteFrom, selectionEnd, "end");
  } else if (key === "equals") {
    const result = evaluateExpression(input.value);
    if (!isFinite(result)) return;
    input.value = formatNumber(result);
  } else {
    input.setRangeText(key, selectionStart, selectionEnd, "end");
  }
  input.dispatchEvent(new Event("input"));
});

renderAll();

// sw:start
if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("sw.js").catch(() => {});
  });
}
// sw:end
