import { describe, expect, it } from "vitest";
import {
  assertAllowed, availableActions, canEdit, canViewDraft, JournalForbidden, type ArticleAccess
} from "@/lib/journal/workflow";

const me = "11111111-1111-1111-1111-111111111111";
const someoneElse = "22222222-2222-2222-2222-222222222222";
const own = (status: ArticleAccess["status"]): ArticleAccess => ({ status, createdBy: me, authorUserId: me });
const theirs = (status: ArticleAccess["status"]): ArticleAccess => ({ status, createdBy: someoneElse, authorUserId: someoneElse });

describe("permissions", () => {
  it("lets editors and admins do every legal action", () => {
    expect(() => assertAllowed("editor", "publish", theirs("draft"), me)).not.toThrow();
    expect(() => assertAllowed("admin", "delete_permanently", theirs("trash"), me)).not.toThrow();
  });

  it("stops authors escalating", () => {
    for (const action of ["publish", "approve_publish", "archive", "return_to_draft", "schedule", "unpublish"] as const) {
      expect(() => assertAllowed("author", action, own("draft"), me), action).toThrow(JournalForbidden);
    }
    expect(() => assertAllowed("author", "submit", theirs("draft"), me)).toThrow(JournalForbidden);
    expect(() => assertAllowed("author", "trash", theirs("draft"), me)).toThrow(JournalForbidden);
    expect(() => assertAllowed("author", "submit", own("draft"), me)).not.toThrow();
  });

  it("lets authors trash only their own drafts", () => {
    expect(() => assertAllowed("author", "trash", own("draft"), me)).not.toThrow();
    expect(() => assertAllowed("author", "trash", own("published"), me)).toThrow(JournalForbidden);
  });

  it("keeps permanent deletion for admins", () => {
    expect(() => assertAllowed("editor", "delete_permanently", own("trash"), me)).toThrow(JournalForbidden);
  });

  it("gives analysts no article actions", () => {
    expect(() => assertAllowed("analyst", "submit", own("draft"), me)).toThrow(JournalForbidden);
    expect(availableActions("analyst", own("draft"), me)).toEqual([]);
  });

  it("decides who may edit", () => {
    expect(canEdit("author", own("draft"), me)).toBe(true);
    expect(canEdit("author", own("in_review"), me)).toBe(true);
    expect(canEdit("author", own("published"), me)).toBe(false);
    expect(canEdit("author", theirs("draft"), me)).toBe(false);
    expect(canEdit("editor", theirs("published"), me)).toBe(true);
    expect(canEdit("analyst", own("draft"), me)).toBe(false);
    expect(canEdit("editor", own("trash"), me)).toBe(false);
  });

  it("decides who may preview a draft", () => {
    expect(canViewDraft("author", own("draft"), me)).toBe(true);
    expect(canViewDraft("author", theirs("draft"), me)).toBe(false);
    expect(canViewDraft("analyst", theirs("draft"), me)).toBe(false);
  });

  it("lists the actions that apply to the current status", () => {
    expect(availableActions("editor", theirs("published"), me).map((a) => a.name)).toEqual(["unpublish", "archive", "trash"]);
    expect(availableActions("author", own("draft"), me).map((a) => a.name)).toEqual(["submit", "trash"]);
  });
});
