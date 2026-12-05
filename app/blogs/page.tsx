import { getAllBlogPosts } from "@/lib/blog-data"
import { toSummary } from "@/lib/blog-types"
import { BlogsClient } from "./blogs-client"

// Server component: the list is read at build time and passed to the animated client view as props.
export default function BlogsPage() {
  return <BlogsClient posts={getAllBlogPosts().map(toSummary)} />
}
