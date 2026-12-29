import { api } from './api';

export type FeedComment = {
  id?: string;
  reported?: boolean;
  edited_at?: string;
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
  edited_at?: string;
  following_thread: boolean;
  reported: boolean;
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

export async function fetchFeed(post?: string, signal?: AbortSignal): Promise<Feed> {
  return (await api.get<Feed>('/feed', {
    params: post ? { post } : undefined,
    signal,
    timeout: 20000,
  })).data;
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

const postPath = (id: string) => `posts/${encodeURIComponent(id)}`;
const commentPath = (id: string, commentId: string) => `${postPath(id)}/comments/${encodeURIComponent(commentId)}`;

export const editPost = async (id: string, post: PostInput) =>
  (await api.patch<Feed>(`/feed/${postPath(id)}`, post)).data;
export const deletePost = async (id: string) =>
  (await api.delete<Feed>(`/feed/${postPath(id)}`)).data;
export const editComment = async (id: string, commentId: string, content: string) =>
  (await api.patch<Feed>(`/feed/${commentPath(id, commentId)}`, { content })).data;
export const deleteComment = async (id: string, commentId: string) =>
  (await api.delete<Feed>(`/feed/${commentPath(id, commentId)}`)).data;
export const followThread = (id: string, enabled: boolean) =>
  update(`${postPath(id)}/follow`, { enabled });
export const reportPost = (id: string, reason: string) =>
  update(`${postPath(id)}/report`, { reason });
export const reportComment = (id: string, commentId: string, reason: string) =>
  update(`${commentPath(id, commentId)}/report`, { reason });
