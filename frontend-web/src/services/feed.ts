import { api } from './api';

export type FeedComment = {
  author_id: string;
  author: string;
  created_at: string;
  content: string;
};

export type PostInput = {
  title: string;
  content: string;
  category: 'paper' | 'repo' | 'news' | 'discussion' | 'doubt' | 'faculty';
  topic: string;
  url: string;
};

export type FeedPost = PostInput & {
  id: string;
  author_id: string;
  author: string;
  created_at: string;
  archived?: boolean;
  likes: number;
  liked: boolean;
  saved: boolean;
  comments: FeedComment[];
  stars?: number;
  language?: string;
};

export type Feed = {
  posts: FeedPost[];
  following: string[];
  poll: number[];
  vote: number | null;
};

export async function fetchFeed(): Promise<Feed> {
  return (await api.get<Feed>('/feed')).data;
}

async function update(path: string, body: object): Promise<Feed> {
  return (await api.post<Feed>(`/feed/${path}`, body)).data;
}

export const publishPost = (post: PostInput) => update('posts', post);
export const reactToPost = (id: string, action: 'like' | 'save', enabled: boolean) =>
  update(`posts/${encodeURIComponent(id)}/${action}`, { enabled });
export const replyToPost = (id: string, content: string) =>
  update(`posts/${encodeURIComponent(id)}/comment`, { content });
export const followMember = (author_id: string, enabled: boolean) =>
  update('follow', { author_id, enabled });
export const voteInPoll = (option: number) => update('vote', { option });
