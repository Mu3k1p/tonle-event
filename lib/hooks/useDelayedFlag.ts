"use client";

import { useEffect, useState } from "react";

// Returns `flag` only after it has stayed true for `ms`. Use it to delay
// skeletons so fast loads do not flash a placeholder.
export function useDelayedFlag(flag: boolean, ms = 200): boolean {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (!flag) {
      setShown(false);
      return;
    }
    const timer = window.setTimeout(() => setShown(true), ms);
    return () => window.clearTimeout(timer);
  }, [flag, ms]);
  return shown;
}
