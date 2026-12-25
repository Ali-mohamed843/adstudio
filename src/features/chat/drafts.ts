/**
 * Unsent words, per chat, for as long as the tab is open, so a look at another page loses
 * nothing. Written by key presses only, so the server never holds any.
 */
const drafts = new Map<string, string>();

export const getDraft = (projectId: string) => drafts.get(projectId) ?? "";

export function setDraft(projectId: string, text: string) {
  if (text) drafts.set(projectId, text);
  else drafts.delete(projectId);
}
