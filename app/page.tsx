import { getAllBlogPosts } from "@/lib/blog-data"
import { toSummary } from "@/lib/blog-types"
import { HomeClient } from "./home-client"

// Server component: reads posts (including content/blog/*.md) at build time and hands the client page
// the three newest as props. The client page can't touch the filesystem itself.
export default function HomePage() {
  return <HomeClient latestPosts={getAllBlogPosts().slice(0, 3).map(toSummary)} />
}
