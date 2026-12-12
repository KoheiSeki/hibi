import { CircleAlert } from "lucide-react";

import { AuthFrame } from "@/components/auth/auth-frame";
import { LoginForm } from "./login-form";

type LoginPageProps = {
  searchParams: Promise<{ error?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const { error } = await searchParams;
  const showInvalidCredentials = error === "invalid-credentials";

  return (
    <AuthFrame>
      {/* エラーの行は、有無にかかわらず同じ高さを確保し、下のフォームの位置を動かさない */}
      <div className="mb-3 min-h-12">
        {showInvalidCredentials ? (
          <p
            className="flex items-start gap-2 text-sm leading-6 text-ink"
            role="alert"
          >
            <CircleAlert
              size={18}
              strokeWidth={1.5}
              aria-hidden="true"
              className="mt-0.5 shrink-0 text-primary"
            />
            メールアドレスまたはパスワードが正しくありません。入力内容を確認して、もう一度お試しください。
          </p>
        ) : null}
      </div>
      <LoginForm />
    </AuthFrame>
  );
}
