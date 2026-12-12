"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/auth/server";
import { ROUTES } from "@/lib/routes";

export async function signInAction(formData: FormData) {
  const email = String(formData.get("email") ?? "");
  const password = String(formData.get("password") ?? "");
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=invalid-credentials");
  redirect(ROUTES.today);
}
