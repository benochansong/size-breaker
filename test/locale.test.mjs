import test from "node:test";
import assert from "node:assert/strict";
import ts from "typescript";
import { readFileSync } from "node:fs";
import { translate } from "../language.ts";
test("English and Korean keys, variables, table sizes and duplicates", () => {
  const identifiers = new Set();
  let count = 0;
  for (const [path, keys] of Object.entries({
    "main.ts": ["strings", "names"],
    "campaign.ts": ["labels"],
    "language.ts": ["signs"],
    "lab.ts": ["nodes", "names"],
  })) {
    const src = ts.createSourceFile(
      path,
      readFileSync(path, "utf8"),
      ts.ScriptTarget.Latest,
      true,
    );
    for (const k of keys) {
      const obj = src.statements
        .filter(ts.isVariableStatement)
        .flatMap((s) => [...s.declarationList.declarations])
        .find((d) => d.name.getText() === k).initializer;
      const seen = k === "strings" || k === "labels" ? identifiers : new Set();
      for (const row of obj.properties ?? obj.elements) {
        const name = row.name?.text ?? row.pos;
        assert(!seen.has(name), String(name));
        seen.add(name);
        const items = (row.initializer ?? row).elements.map((s) => s.text);
        assert.equal(items.length, k === "nodes" ? 6 : 2, name);
        for (const s of items)
          assert(
            s?.trim() &&
              !/�|undefined|\bnull\b|[{}]/.test(s.replace(/\{\w+\}/g, "")),
            name,
          );
        const vars = (s) => (s.match(/\{\w+\}|%[ds]/g) ?? []).sort();
        assert.deepEqual(vars(items[0]), vars(items[1]), name);
        count++;
      }
    }
  }
  console.log(count, "localized rows");
});
test("missing ko fallback reports key without exposing it", () => {
  const old = console.warn,
    logs = [];
  try {
    console.warn = (...args) => logs.push(args);
    assert.equal(
      translate({ fixture: ["English"] }, "fixture", true),
      "English",
    );
    assert.equal(logs[0][1], "fixture");
  } finally {
    console.warn = old;
  }
});
