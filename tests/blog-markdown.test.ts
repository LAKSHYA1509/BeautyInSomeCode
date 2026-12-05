import { test } from "node:test"
import assert from "node:assert/strict"
import { mkdtempSync, mkdirSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, dirname } from "node:path"
import { fileURLToPath } from "node:url"
import { parseFrontMatter, parseMarkdownPost, loadMarkdownPosts, mergePosts, readingTime } from "../lib/blog-markdown.ts"

const here = dirname(fileURLToPath(import.meta.url))

const post = (slug: string, date: string) => ({ slug, title: slug, excerpt: "", content: "x", date, readingTime: "1 min read", tags: [] })

test("parses the publisher's JSON-valued front matter", () => {
  const raw = '---\ntitle: "Day one: I couldn\'t build it"\nexcerpt: "One line"\ndate: "2026-12-08"\ntags: ["android","debugging"]\n---\n\nBody text.\n\n![A diagram](/blog/s01e01-x/arch.png)\n'
  const p = parseMarkdownPost("s01e01-x", raw)
  assert.equal(p.title, "Day one: I couldn't build it")
  assert.equal(p.excerpt, "One line")
  assert.equal(p.date, "2026-12-08")
  assert.deepEqual(p.tags, ["android", "debugging"])
  assert.equal(p.content, "Body text.\n\n![A diagram](/blog/s01e01-x/arch.png)\n")
  assert.equal(p.readingTime, "1 min read")
})

test("parses plain hand-written values too", () => {
  const { data } = parseFrontMatter("---\ntitle: Plain title\ntags: [a, 'b c']\ndate: 2026-12-08\n---\nx")
  assert.deepEqual(data, { title: "Plain title", tags: ["a", "b c"], date: "2026-12-08" })
})

test("refuses a missing title, a bad date and a bad file name", () => {
  assert.throws(() => parseMarkdownPost("ok", '---\ndate: "2026-12-08"\n---\nx'), /needs a title/)
  assert.throws(() => parseMarkdownPost("ok", '---\ntitle: "T"\ndate: "soon"\n---\nx'), /valid date/)
  assert.throws(() => parseMarkdownPost("Bad Name", '---\ntitle: "T"\ndate: "2026-12-08"\n---\nx'), /lowercase-hyphenated/)
})

test("readingTime is words / 200, at least one minute, images not counted", () => {
  assert.equal(readingTime("word ".repeat(10)), "1 min read")
  assert.equal(readingTime("word ".repeat(400)), "2 min read")
  assert.equal(readingTime(`${"word ".repeat(200)}![${"alt ".repeat(500)}](/x.png)`), "1 min read")
})

test("loadMarkdownPosts reads only .md files and tolerates a missing folder", () => {
  const dir = mkdtempSync(join(tmpdir(), "blog-"))
  writeFileSync(join(dir, "first-post.md"), '---\ntitle: "First"\ndate: "2026-12-08"\n---\nHello\n')
  writeFileSync(join(dir, "notes.txt"), "ignored")
  mkdirSync(join(dir, "drafts"))
  assert.deepEqual(loadMarkdownPosts(dir).map((p) => p.slug), ["first-post"])
  assert.deepEqual(loadMarkdownPosts(join(dir, "nope")), [])
})

test("mergePosts sorts newest first and refuses duplicate slugs", () => {
  const merged = mergePosts([post("old", "2024-10-20"), post("mid", "2024-12-15")], [post("new", "2026-12-08")])
  assert.deepEqual(merged.map((p) => p.slug), ["new", "mid", "old"])
  assert.throws(() => mergePosts([post("same", "2024-01-01")], [post("same", "2026-01-01")]), /duplicate blog slug "same"/)
})

test("the dev fixture parses (it lives in tests/fixtures, never in content/blog)", () => {
  const [p] = loadMarkdownPosts(join(here, "fixtures", "blog"))
  assert.equal(p.slug, "sample-episode")
  assert.match(p.content, /!\[A sample diagram[^\]]*\]\(\/next\.svg\)/)
})

test("malformed front matter fails loudly and names the file", () => {
  const f = (fm: string) => `---\ntitle: "T"\ndate: "2026-12-08"\n${fm}\n---\nx`
  assert.throws(() => parseMarkdownPost("ok", f('excerpt: "unterminated')), /content\/blog\/ok\.md: .*"excerpt" is not valid JSON/)
  assert.throws(() => parseMarkdownPost("ok", f('tags: ["a","b"')), /content\/blog\/ok\.md: .*"tags" is not valid JSON/)
  assert.throws(() => parseMarkdownPost("ok", f('tags: ["a",,"b"]')), /"tags" is not valid JSON/)
  assert.throws(() => parseMarkdownPost("ok", f("tags: 5")), /content\/blog\/ok\.md: .*tags must be an array of strings/)
  assert.throws(() => parseMarkdownPost("ok", f("tags: [1, 2]")), /tags must be an array of strings/)
  assert.throws(() => parseMarkdownPost("ok", f("this is not a pair")), /content\/blog\/ok\.md: .*not "key: value"/)
  assert.throws(() => parseMarkdownPost("ok", "Just a body, no front matter\n"), /content\/blog\/ok\.md: missing front matter/)
})

test("dates must be exactly YYYY-MM-DD", () => {
  for (const d of ["12/08/2026", "Dec 8 2026", "2026-12-08T10:00:00Z", "2026-12-8"]) {
    assert.throws(() => parseMarkdownPost("ok", `---\ntitle: "T"\ndate: "${d}"\n---\nx`), /valid date/, d)
  }
})
