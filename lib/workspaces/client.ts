"use client";

export type CurrentStop = {
  id: string;
  name: string;
  description: string | null;
  address: string | null;
  checked_in: boolean;
};

export type Announcement = {
  id: string;
  body: string;
  sent_at: string;
  author_name?: string | null;
};

export type Workspace = {
  id: string;
  name: string;
  kind: "simple" | "tour" | "stop";
  join_code: string;
  public_slug: string | null;
  role: "owner" | "organizer" | "stop_lead" | "crew" | "attendee" | "sponsor";
  member_count: number;
  current_stop: CurrentStop | null;
  latest_announcement: Announcement | null;
};
