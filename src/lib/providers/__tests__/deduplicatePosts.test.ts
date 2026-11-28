import { deduplicatePosts } from '../deduplicatePosts';
import type { Post } from '../types';

const makePost = (link: string, title = link): Post => ({
  link,
  title,
  image: '',
});

test('deduplicatePosts removes duplicate links and preserves order', () => {
  const posts = [
    makePost('a', 'A1'),
    makePost('b', 'B1'),
    makePost('a', 'A2'),
    makePost('c', 'C1'),
  ];
  const result = deduplicatePosts(posts);
  expect(result).toHaveLength(3);
  expect(result.map((p) => p.title)).toEqual(['A1', 'B1', 'C1']);
});

test('deduplicatePosts keeps valid items even when link is missing', () => {
  const p1 = { title: 'NoLink' } as Post;
  const p2 = { link: 'x' } as Post;
  const result = deduplicatePosts([p1, p2]);
  expect(result).toEqual([p1, p2]);
});

test('deduplicatePosts returns empty array on non-array input', () => {
  expect(deduplicatePosts(null as any)).toEqual([]);
});