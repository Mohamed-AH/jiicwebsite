// Run with: npm test. Names here are made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import { buildResults, guessColumns, normaliseCheck, normaliseRoll, parseCsv } from "../src/lib/results.ts";

test("CSV with quotes, a byte-order mark and semicolons", () => {
  assert.deepEqual(parseCsv('﻿a;b\n"x;1";"say ""hi"""\n'), [["a", "b"], ["x;1", 'say "hi"']]);
});

test("dates of birth read day first, mobiles keep their last 9 digits", () => {
  assert.equal(normaliseCheck("dob", "2/7/2016"), "2016-07-02");
  assert.equal(normaliseCheck("dob", "2016-07-02"), "2016-07-02");
  assert.equal(normaliseCheck("dob", "31/02/2016"), "");
  assert.equal(normaliseCheck("mobile", "+966 50 123 4567"), "501234567");
  assert.equal(normaliseRoll(" jl 101 "), "JL101");
});

test("columns are guessed from the header, and problems are named by row", () => {
  const sheet = parseCsv("Sl No,Reg No,Student Name,DOB,Class,Quran,Total,Grade\n1,A1,Child One,14/03/2015,3,90,90,A\n2,A1,Child Two,01/01/2015,3,80,80,B\n3,A3,Child Three,,3,70,70,C");
  const map = guessColumns(sheet[0]);
  assert.deepEqual([map.roll, map.name, map.check, map.class_name, map.total, map.grade, map.subjects], [1, 2, 3, 4, 6, 7, [5]]);
  const { results, problems } = buildResults(sheet, map, "dob");
  assert.equal(results.length, 2);
  assert.equal(results[0].marks, JSON.stringify({ Quran: "90" }));
  assert.equal(problems.length, 2);
  assert.match(problems[0], /^Row 3: roll A1 is already on row 2/);
});
