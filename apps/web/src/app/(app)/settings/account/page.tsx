import { UserRound } from "lucide-react";
import { redirect } from "next/navigation";
import { ApiErrorMessage } from "@/components/ui/api-error-message";
import { getCurrentUserFromApi } from "@/lib/api/server";
import { AccountCard } from "@/components/ui/account-card";
import { createClient } from "@/lib/auth/server";

export const dynamic = "force-dynamic";

export default async function AccountPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    redirect("/login");
  }

  const result = await getCurrentUserFromApi();

  if (!result.ok) {
    if (result.error.kind === "unauthenticated") {
      redirect("/login");
    }

    return (
      <AccountCard>
        <ApiErrorMessage error={result.error} />
      </AccountCard>
    );
  }

  return (
    <AccountCard>
      <div className="flex items-center gap-4">
        <span
          aria-hidden="true"
          className="grid size-14 shrink-0 place-items-center rounded-full bg-soft text-primary"
        >
          <UserRound size={28} strokeWidth={1.5} />
        </span>
        <p className="min-w-0 break-all text-[17px]">{user.email}</p>
      </div>
    </AccountCard>
  );
}
