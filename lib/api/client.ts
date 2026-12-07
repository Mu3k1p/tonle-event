"use client";

// Thin wrapper over fetch for every app-internal POST. It injects the
// caller's picked workspaceId from localStorage so the server opens the
// same group every call, no matter which page sent the request.

import { getActiveWorkspaceId } from "@/lib/workspaces/active";

export function postJson(
  path: string,
  body: Record<string, unknown>
): Promise<Response> {
  const workspaceId = getActiveWorkspaceId();
  return fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(workspaceId ? { ...body, workspaceId } : body)
  });
}
