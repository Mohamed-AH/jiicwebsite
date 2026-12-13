// Run with: npm test
// Sample forwards here are made up, so no real article text sits in this public repository.
import { test } from "node:test";
import assert from "node:assert/strict";
import { parseForward, tidyUrl, cleanLine } from "../src/lib/news/forward.ts";
import { sanitize, toEditable, fromEditable, plainText } from "../src/lib/news/html.ts";

test("a forward gives its article links with headlines, and sets promo links aside", () => {
  const forward = `*ജിദ്ദ ഇസ്ലാഹി സെന്റർ ക്യാമ്പ് സമാപിച്ചു* 🌙
https://www.example-paper.com/news/story-123?utm_source=whatsapp&fbclid=abc&news_id=9

Read more: https://bit.ly/3xYz

👉 Join our WhatsApp group: https://chat.whatsapp.com/ABCDEF
Follow us https://facebook.com/somepage
https://www.example-paper.com/news/story-123?news_id=9`;
  const { articles, skipped } = parseForward(forward);
  assert.equal(articles.length, 2);
  assert.equal(articles[0].url, "https://www.example-paper.com/news/story-123?news_id=9");
  assert.equal(articles[0].host, "example-paper.com");
  assert.equal(articles[0].headline, "ജിദ്ദ ഇസ്ലാഹി സെന്റർ ക്യാമ്പ് സമാപിച്ചു");
  assert.equal(articles[1].short, true);
  assert.deepEqual(skipped.map((s) => s.reason), ["WhatsApp group or channel", "Facebook page"]);
});

test("a headline on the same line as its link is used", () => {
  const { articles } = parseForward("Islahi Center holds Quran camp https://paper.example/a/1");
  assert.equal(articles[0].headline, "Islahi Center holds Quran camp");
});

test("tracking parameters go, a paper's own parameters stay", () => {
  assert.equal(tidyUrl("https://p.example/x?igsh=1&id=4&utm_medium=x#top")?.href, "https://p.example/x?id=4");
  assert.equal(tidyUrl("javascript:alert(1)"), null);
});

test("WhatsApp markers and emoji are removed, Malayalam joiners kept", () => {
  assert.equal(cleanLine("*Bold* _it_ ~gone~ 🎉"), "Bold it gone");
  assert.equal(cleanLine("അവന്‍ വന്നു ‍"), "അവന്‍ വന്നു");
});

test("article HTML keeps only safe tags and absolute links", () => {
  const { html, images } = sanitize(
    `<div><h1>Title</h1><p onclick="x">Hi <b>there</b> <a href="javascript:alert(1)">bad</a> <a href="/rel">ok</a></p>
     <script>alert(1)</script><div class="ad-slot"><img src="/ads/a.jpg"></div><img src="/img/a.jpg" width="10" height="5" onerror="x"><span>loose</span></div>`,
    "https://paper.example/news/1",
    [(el) => /ad-slot/.test(el.getAttribute("class") ?? "")],
  );
  assert.ok(!/script|onclick|onerror|javascript/.test(html));
  assert.match(html, /<h2>Title<\/h2>/);
  assert.match(html, /<a href="https:\/\/paper\.example\/rel" rel="nofollow noopener">ok<\/a>/);
  assert.match(html, /<figure><img src="https:\/\/paper\.example\/img\/a\.jpg"/);
  assert.match(html, /<p>loose<\/p>/);
  assert.deepEqual(images, ["https://paper.example/img/a.jpg"]);
});

test("editable text round-trips, and editors can't add unsafe HTML", () => {
  const html = `<h2>Head</h2>\n<p>One <strong>bold</strong> <a href="https://x.example/" rel="nofollow noopener">link</a></p>\n<ul><li>a</li><li>b</li></ul>`;
  assert.equal(fromEditable(toEditable(html)), html);
  const bad = fromEditable(`<img src=x onerror=alert(1)> [x](javascript:alert(1))\n\n![p](data:image/png;base64,AA)`);
  assert.ok(!/<img|<a /.test(bad));
});

test("plain text excerpts end on a word", () => {
  assert.equal(plainText("<p>one two three four</p>", 12), "one two…");
});
