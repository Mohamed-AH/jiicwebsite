import { test } from "node:test";
import assert from "node:assert/strict";
import { detectSpeakers, foldName, packIds, parseSpellings, unpackIds } from "../src/lib/videos/speakers-core.ts";
import { SEED_SPEAKERS } from "../src/lib/videos/speakers-seed.ts";

const list = (o: Record<number, string[]>) => Object.entries(o).map(([id, sp]) => ({ id: Number(id), spellings: parseSpellings(sp.join("\n")) }));

test("foldName makes the usual spellings of one name the same", () => {
  assert.equal(foldName("മോയിന്‍ കുട്ടി മദനി"), foldName("മോയിൻ കുട്ടി മദനി"));
  assert.equal(foldName("ജൌഹർ അയനിക്കോട്"), foldName("ജൗഹർ അയനിക്കോട്"));
  assert.equal(foldName("അബ്ദു റഹ്മാൻ സലഫി"), foldName("അബ്ദുറഹ്‌മാൻ സലഫി"));
  assert.equal(foldName("Moin Kutty Madani"), foldName("moinkutty madani"));
  assert.equal(foldName("എം. എം. അക്ബർ"), foldName("എം എം അക്ബർ"));
  // a tag list is not a name
  assert.ok(!foldName("JIIC:Moinkutty:Madani").includes(foldName("moinkutty madani")));
});

test("detectSpeakers finds speakers in the order they appear", () => {
  const sp = list({ 1: ["മോയിൻ കുട്ടി മദനി", "moinkutty madani"], 2: ["അൻസാർ സ്വലാഹി നന്മണ്ഠ"], 3: ["mm akbar"], 4: ["subair pediakkal"] });
  assert.deepEqual(detectSpeakers("ഖബറിലെ ശിക്ഷ അന്‍സാര്‍ സ്വലാഹി നന്‍മണ്ഠ part2 of 2 :JIIC:Moinkutty:Madani", sp), [2]);
  assert.deepEqual(detectSpeakers("വിനോദം - മോയിന്‍ കുട്ടി മദനി :JIIC:Moinkutty:Madani", sp), [1]);
  assert.deepEqual(detectSpeakers("ഭീകരത ഇസ്ലാമിന്റേതല്ല | JIIC | MM AKBAR | SUBAIR PEDIAKKAL", sp), [3, 4]);
  assert.deepEqual(detectSpeakers("Ramadan : JIIC", sp), []);
});

test("a shorter name inside a fuller one gives way", () => {
  const sp = list({ 1: ["അനസ് സ്വലാഹി"], 2: ["അനസ് സ്വലാഹി കോഴിച്ചെന"] });
  assert.deepEqual(detectSpeakers("തൗബ - അനസ് സ്വലാഹി കോഴിച്ചെന", sp), [2]);
});

test("spellings shorter than seven letters, and bare titles, are dropped", () => {
  assert.deepEqual(parseSpellings("Madani\nസലഫി\nSwalahi\nshihab salafi"), ["shihabsalafi"]);
});

test("ids pack and unpack", () => {
  assert.equal(packIds([3, 7]), ",3,7,");
  assert.deepEqual(unpackIds(",3,7,"), [3, 7]);
  assert.deepEqual(unpackIds(""), []);
  assert.deepEqual(unpackIds(null), []);
});

test("the starting list is sound", () => {
  const slugs = new Set<string>();
  const owner = new Map<string, string>();
  for (const s of SEED_SPEAKERS) {
    assert.match(s.slug, /^[a-z0-9-]+$/);
    assert.ok(!slugs.has(s.slug), `slug twice: ${s.slug}`);
    slugs.add(s.slug);
    const sp = parseSpellings(s.spell.join("\n"));
    assert.equal(sp.length, new Set(s.spell.map(foldName)).size, `a spelling of ${s.slug} is too short or breaks`);
    for (const x of sp) {
      assert.ok(!owner.has(x) || owner.get(x) === s.slug, `${x} belongs to ${owner.get(x)} and ${s.slug}`);
      owner.set(x, s.slug);
    }
  }
});
