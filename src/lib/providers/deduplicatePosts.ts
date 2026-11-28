import type { Post } from './types';

/** Keep the first copy of each link within one provider's catalog. */
export function deduplicatePosts(posts: Post[]): Post[] {
  if (!Array.isArray(posts)) return [];
  const seen = new Set<string>();
  return posts.filter((post) => {
    if (!post?.link) return Boolean(post);
    if (seen.has(post.link)) return false;
    seen.add(post.link);
    return true;
  });
}