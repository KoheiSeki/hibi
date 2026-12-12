"use client";

import { FormSubmitButton } from "@/components/ui/form-submit-button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signInAction } from "./actions";

export function LoginForm() {
  return (
    <form action={signInAction} className="flex flex-col gap-3">
      <div className="grid gap-2">
        <Label htmlFor="email">メール</Label>
        <Input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          className="h-[50px] rounded-xl border-line bg-leaf text-ink focus-visible:border-primary focus-visible:ring-primary/20"
        />
      </div>
      <div className="grid gap-2">
        <Label htmlFor="password">パスワード</Label>
        <Input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className="h-[50px] rounded-xl border-line bg-leaf text-ink focus-visible:border-primary focus-visible:ring-primary/20"
        />
      </div>
      <FormSubmitButton
        pendingLabel="ログイン中…"
        className="h-[50px] rounded-xl bg-primary text-base font-medium text-white hover:bg-primary/90"
      >
        ログイン
      </FormSubmitButton>
    </form>
  );
}
