// Database handles for server code. Same service client as the rest of the app;
// the journal schema is selected with .schema("journal").
import { supabaseService } from "@/lib/supabase/server";

export function journalDb() {
  return supabaseService().schema("journal");
}

export function publicDb() {
  return supabaseService();
}
