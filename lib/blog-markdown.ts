// Server-only: reads content/blog/*.md at build time. Imported by lib/blog-data.ts, never by a client component.
//
// Front matter is one `key: value` per line. The publisher writes JSON values (valid YAML too):
//   title: "Day one"
//   excerpt: "One line"
//   date: "2026-12-08"
//   tags: ["android","debugging"]
// Hand-written files may use plain values (`title: Day one`, `tags: [a, b]`).
import { existsSync, readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import type { BlogPost } from "./blog-types"

const FRONT = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
const DATE = /^\d{4}-\d{2}-\d{2}$/
const WORDS_PER_MINUTE = 200

const unquote = (s: string) => s.replace(/^(['"])(.*)\1$/, "$2")

function parseValue(raw: string, where: string, key: string): unknown {
  const v = raw.trim()
  try {
    return JSON.parse(v)
  } catch {
    // Anything that looks like JSON but isn't is a mistake: fail loudly instead of publishing it garbled.
    if (v.startsWith('"') || (v.startsWith("[") && (!v.endsWith("]") || v.includes('"')))) {
      throw new Error(`${where}: front matter "${key}" is not valid JSON: ${v}`)
    }
    if (v.startsWith("[")) return v.slice(1, -1).split(",").map((s) => unquote(s.trim())).filter(Boolean)
    return unquote(v)
  }
}

export function parseFrontMatter(raw: string, where = "front matter"): { data: Record<string, unknown>; body: string } {
  const m = raw.match(FRONT)
  if (!m) throw new Error(`${where}: missing front matter (the file must start with a --- block)`)
  const data: Record<string, unknown> = {}
  for (const line of m[1].split(/\r?\n/)) {
    if (!line.trim()) continue
    const kv = line.match(/^([A-Za-z_][\w-]*):\s*(.*)$/)
    if (!kv) throw new Error(`${where}: front matter line is not "key: value": ${line}`)
    data[kv[1]] = parseValue(kv[2], where, kv[1])
  }
  return { data, body: raw.slice(m[0].length) }
}

export function readingTime(markdown: string): string {
  const text = markdown.replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
  const words = text.split(/\s+/).filter((w) => /[\p{L}\p{N}]/u.test(w)).length
  return `${Math.max(1, Math.round(words / WORDS_PER_MINUTE))} min read`
}

export function parseMarkdownPost(slug: string, raw: string): BlogPost {
  const where = `content/blog/${slug}.md`
  if (!SLUG.test(slug)) throw new Error(`${where}: file name must be a lowercase-hyphenated slug`)
  const { data, body } = parseFrontMatter(raw, where)
  const { title, excerpt, date, tags } = data
  if (typeof title !== "string" || !title.trim()) throw new Error(`${where}: front matter needs a title`)
  if (typeof date !== "string" || !DATE.test(date) || Number.isNaN(Date.parse(date))) throw new Error(`${where}: front matter needs a valid date (YYYY-MM-DD)`)
  if (tags !== undefined && !(Array.isArray(tags) && tags.every((t) => typeof t === "string"))) throw new Error(`${where}: front matter tags must be an array of strings`)
  const content = `${body.trim()}\n`
  return {
    slug,
    title: title.trim(),
    excerpt: typeof excerpt === "string" ? excerpt.trim() : "",
    content,
    date,
    readingTime: readingTime(content),
    tags: Array.isArray(tags) ? tags : [],
  }
}

export function loadMarkdownPosts(dir: string): BlogPost[] {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => parseMarkdownPost(f.slice(0, -3), readFileSync(join(dir, f), "utf8")))
}

// Newest first. A duplicate slug fails the build rather than hiding one of the posts.
export function mergePosts(base: BlogPost[], extra: BlogPost[]): BlogPost[] {
  const seen = new Set(base.map((p) => p.slug))
  for (const p of extra) {
    if (seen.has(p.slug)) throw new Error(`duplicate blog slug "${p.slug}"`)
    seen.add(p.slug)
  }
  return [...base, ...extra].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
}
