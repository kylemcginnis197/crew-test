import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { test } from "node:test";
import { JSDOM } from "jsdom";
import { describe, mount } from "../../src/app.js";

const words = (count) => Array(count).fill("word").join(" ");

for (const [name, text, expected] of [
  ["empty text", "", "0 words, 300 left"],
  ["only spaces", " \n\t ", "0 words, 300 left"],
  ["one word", "hello", "1 word, 299 left"],
  ["words split by spaces and new lines", "  one two\n\nthree  ", "3 words, 297 left"],
  ["exactly the limit", words(300), "300 words, 0 left"],
  ["one over the limit", words(301), "301 words, 1 over the limit"],
  ["far over the limit", words(350), "350 words, 50 over the limit"],
]) {
  test(`${name} reads "${expected}"`, () => {
    assert.equal(describe(text), expected);
  });
}

test("typing on the page updates the count", () => {
  const html = readFileSync(join(import.meta.dirname, "../../src/index.html"), "utf8");
  const { window } = new JSDOM(html);
  mount(window.document);
  const text = window.document.querySelector("#text");
  const result = window.document.querySelector("#result");
  text.value = "two words";
  text.dispatchEvent(new window.Event("input"));
  assert.equal(result.textContent, "2 words, 298 left");
});

test("text the browser restored is counted on load", () => {
  const html = readFileSync(join(import.meta.dirname, "../../src/index.html"), "utf8");
  const { document } = new JSDOM(html).window;
  document.querySelector("#text").value = "kept after reload";
  mount(document);
  assert.equal(document.querySelector("#result").textContent, "3 words, 297 left");
});

test("proof: a failing test blocks the merge", () => {
  assert.equal(describe("one two"), "3 words, 297 left");
});
