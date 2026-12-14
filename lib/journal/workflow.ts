// WHO may do WHAT to an article. The database function journal.apply_action
// enforces which status changes are legal; this module decides whether the
// signed-in person may ask for them. Mirrors the Django permission matrix.

export type JournalRole = "admin" | "editor" | "author" | "analyst";
export type ArticleStatus = "draft" | "in_review" | "scheduled" | "published" | "archived" | "trash";
export type ActionName =
  | "submit" | "return_to_draft" | "approve_publish" | "publish" | "schedule" | "unschedule"
  | "unpublish" | "archive" | "restore" | "trash" | "delete_permanently";

export type ArticleAccess = { status: ArticleStatus; createdBy: string | null; authorUserId: string | null };

export type ActionDef = {
  name: ActionName;
  sources: ArticleStatus[];
  authorOwn?: boolean; // authors may do it to their own articles
  adminOnly?: boolean;
  danger?: boolean;
};

export const ACTIONS: ActionDef[] = [
  { name: "submit", sources: ["draft"], authorOwn: true },
  { name: "return_to_draft", sources: ["in_review"] },
  { name: "approve_publish", sources: ["in_review"] },
  { name: "publish", sources: ["draft", "in_review"] },
  { name: "schedule", sources: ["draft", "in_review"] },
  { name: "unschedule", sources: ["scheduled"] },
  { name: "unpublish", sources: ["published"] },
  { name: "archive", sources: ["published"] },
  { name: "restore", sources: ["archived", "trash"] },
  { name: "trash", sources: ["draft", "in_review", "scheduled", "published", "archived"], authorOwn: true, danger: true },
  { name: "delete_permanently", sources: ["trash"], adminOnly: true, danger: true }
];

const byName = new Map(ACTIONS.map((a) => [a.name, a]));

export class JournalForbidden extends Error {
  constructor(message = "forbidden") {
    super(message);
    this.name = "JournalForbidden";
  }
}

const isEditor = (role: JournalRole) => role === "admin" || role === "editor";

export function isOwn(article: ArticleAccess, userId: string): boolean {
  return article.createdBy === userId || article.authorUserId === userId;
}

export function canEdit(role: JournalRole, article: ArticleAccess, userId: string): boolean {
  if (article.status === "trash") return false;
  if (isEditor(role)) return true;
  return role === "author" && isOwn(article, userId) && (article.status === "draft" || article.status === "in_review");
}

export function canViewDraft(role: JournalRole, article: ArticleAccess, userId: string): boolean {
  return isEditor(role) || (role === "author" && isOwn(article, userId));
}

function allowed(role: JournalRole, action: ActionDef, article: ArticleAccess, userId: string): boolean {
  if (action.adminOnly) return role === "admin";
  if (isEditor(role)) return true;
  if (action.authorOwn && role === "author" && isOwn(article, userId)) {
    return action.name !== "trash" || article.status === "draft";
  }
  return false;
}

/** Throws JournalForbidden unless this role may ask for this action on this article. */
export function assertAllowed(role: JournalRole, actionName: ActionName, article: ArticleAccess, userId: string): void {
  const action = byName.get(actionName);
  if (!action || !allowed(role, action, article, userId)) throw new JournalForbidden();
}

/** Actions to offer in the editor: legal for the current status and allowed for this person. */
export function availableActions(role: JournalRole, article: ArticleAccess, userId: string): ActionDef[] {
  return ACTIONS.filter((a) => a.sources.includes(article.status) && allowed(role, a, article, userId));
}
