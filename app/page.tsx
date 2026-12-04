import { redirect } from "next/navigation";
import { cookies } from "next/headers";

export default async function Root() {
  const store = await cookies();
  const lang = store.get("tonle_lang")?.value;
  const consent = store.get("tonle_consent")?.value;

  if (!lang) redirect("/entry/language");
  if (!consent) redirect("/entry/consent");
  redirect("/entry/welcome");
}
