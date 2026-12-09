import type { CollectedPost } from "./post.types";

const MAX_TEXT_LENGTH = 2000;
const LINK_PATTERN = /https?:\/\/\S+/g;
const EMAIL_PATTERN = /[\w.+-]+@[\w-]+(\.[\w-]+)+/g;
const PHONE_PATTERN = /\+?\d(?:[\s().-]?\d){9,}/g;
const USER_MENTION_PATTERN = /(^|\s)(?:@|\/?u\/)[\w.-]+/g;

/** Removes contact details and user mentions. Names written in plain prose are not detected. */
export function redactText(text: string): string {
  return text
    .replace(LINK_PATTERN, "[link]")
    .replace(EMAIL_PATTERN, "[email]")
    .replace(PHONE_PATTERN, "[phone]")
    .replace(USER_MENTION_PATTERN, "$1[user]")
    .trim()
    .slice(0, MAX_TEXT_LENGTH);
}

export function processPosts(posts: CollectedPost[]): CollectedPost[] {
  return posts.map((post) => ({
    ...post,
    title: redactText(post.title),
    text: redactText(post.text),
  }));
}
