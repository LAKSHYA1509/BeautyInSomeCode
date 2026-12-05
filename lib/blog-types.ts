// Client-safe: no Node imports. Client components import types from here, never from blog-data.
export interface BlogPost {
  slug: string
  title: string
  excerpt: string
  content: string
  date: string
  readingTime: string
  tags: string[]
}

// What list views need. Leaving `content` out keeps whole posts out of the page payload.
export type BlogPostSummary = Omit<BlogPost, "content">

export function toSummary(post: BlogPost): BlogPostSummary {
  return {
    slug: post.slug,
    title: post.title,
    excerpt: post.excerpt,
    date: post.date,
    readingTime: post.readingTime,
    tags: post.tags,
  }
}
