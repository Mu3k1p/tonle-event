"use client";

import { useRouter } from "next/navigation";

export function SignOutButton({ label }: { label: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      className="text-sm font-medium text-forest underline"
      onClick={async () => {
        await fetch("/api/journal/auth/logout", { method: "POST" });
        router.replace("/journal/login");
        router.refresh();
      }}
    >
      {label}
    </button>
  );
}
