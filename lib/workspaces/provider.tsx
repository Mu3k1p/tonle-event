"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from "react";
import { getTelegramInitData } from "@/lib/telegram/client";
import { postJson } from "@/lib/api/client";
import {
  getActiveWorkspaceId,
  setActiveWorkspaceId
} from "@/lib/workspaces/active";
import type { Workspace } from "@/lib/workspaces/client";

type Role = Workspace["role"];

type Me = { userId: string; workspace: { id: string; role: Role } | null } | null;

type Membership = {
  id: string;
  name: string;
  kind: string;
  join_code: string;
  role: string;
};

type State = {
  loading: boolean;
  me: Me;
  workspace: Workspace | null;
  memberships: Membership[];
  refresh: (opts?: { quiet?: boolean }) => Promise<void>;
  switchTo: (workspaceId: string) => void;
};

const Ctx = createContext<State | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [loading, setLoading] = useState(true);
  const [me, setMe] = useState<Me>(null);
  const [workspace, setWorkspace] = useState<Workspace | null>(null);
  const [memberships, setMemberships] = useState<Membership[]>([]);
  const inFlight = useRef<Promise<void> | null>(null);

  const refresh = useCallback(async (opts?: { quiet?: boolean }) => {
    // De-dupe parallel refreshes (e.g. two pages mount at once).
    if (inFlight.current) return inFlight.current;
    const quiet = opts?.quiet ?? false;
    const run = (async () => {
      const initData = getTelegramInitData();
      if (!initData) {
        setLoading(false);
        return;
      }
      if (!quiet) setLoading(true);
      const activeId = getActiveWorkspaceId();
      const [meRes, currRes, listRes] = await Promise.all([
        postJson("/api/me", { initData }),
        postJson("/api/workspaces/current", {
          initData,
          ...(activeId ? { workspaceId: activeId } : {})
        }),
        postJson("/api/workspaces/list", { initData })
      ]);
      if (meRes.ok) setMe(await meRes.json());
      if (currRes.ok) {
        const { workspace: ws } = (await currRes.json()) as {
          workspace: Workspace | null;
        };
        setWorkspace(ws);
        if (ws) setActiveWorkspaceId(ws.id);
      }
      if (listRes.ok) {
        const { workspaces } = (await listRes.json()) as {
          workspaces: Membership[];
        };
        setMemberships(workspaces);
      }
      setLoading(false);
    })();
    inFlight.current = run;
    try {
      await run;
    } finally {
      inFlight.current = null;
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const switchTo = useCallback(
    (workspaceId: string) => {
      setActiveWorkspaceId(workspaceId);
      void refresh();
    },
    [refresh]
  );

  const value = useMemo<State>(
    () => ({ loading, me, workspace, memberships, refresh, switchTo }),
    [loading, me, workspace, memberships, refresh, switchTo]
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useWorkspace must be inside <WorkspaceProvider>");
  return ctx;
}
