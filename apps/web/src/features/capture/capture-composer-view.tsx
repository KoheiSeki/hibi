"use client";

import { useState, type ComponentProps, type ReactNode } from "react";
import { ArrowUp, LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type CaptureComposerViewProps = Omit<ComponentProps<"form">, "children"> & {
  defaultValue?: string;
  fieldError?: string;
  message?: ReactNode;
  pending?: boolean;
  submitDisabled?: boolean;
};

/**
 * 記録の入力パネル。本文の欄と、右下の送るアイコンのボタンを持つ。
 *
 * 送るボタンは、文字ではなく、上向きの矢印のアイコンにする。文字を入れたときだけ出して、
 * 何も書いていないときは、何も置かない(押せない部品を見せないため)。名前は
 * `aria-label` で伝える。送信中は、アイコンを回る輪にして、名前を「記録しています」に替える。
 * 送ったあとにフォームがリセットされたら、アイコンも消す。
 *
 * @param props.defaultValue - 本文の初期値。送信に失敗したとき、入力を残すために使う。
 * @param props.fieldError - 本文の欄の下に出す、入力のエラー。
 * @param props.message - 欄の下に出す、補足やエラーの文。
 * @param props.pending - 送信中か。
 * @param props.submitDisabled - 送れない状態か。
 */
export function CaptureComposerView({
  className,
  defaultValue,
  fieldError,
  message,
  pending = false,
  submitDisabled = false,
  onReset,
  ...formProps
}: CaptureComposerViewProps) {
  const errorId = fieldError ? "capture-raw-text-error" : undefined;
  const [hasText, setHasText] = useState(
    () => (defaultValue ?? "").trim().length > 0,
  );

  return (
    <form
      className={cn(
        "grid gap-2.5 rounded-2xl border border-line bg-leaf p-3",
        className,
      )}
      aria-label="新しい記録"
      {...formProps}
      onReset={(event) => {
        setHasText(false);
        onReset?.(event);
      }}
    >
      <Label htmlFor="capture-raw-text" className="sr-only">
        何を残しますか
      </Label>
      <Textarea
        id="capture-raw-text"
        name="rawText"
        defaultValue={defaultValue}
        placeholder="何を残しますか"
        maxLength={2000}
        rows={2}
        aria-describedby={errorId}
        aria-invalid={fieldError ? true : undefined}
        onInput={(event) => setHasText(event.currentTarget.value.trim() !== "")}
        className="min-h-20 resize-none rounded-xl border-0 bg-transparent px-2 py-2 text-[1.0625rem] leading-7 text-ink shadow-none placeholder:text-dusk focus-visible:ring-0"
      />

      {fieldError ? (
        <p
          id={errorId}
          className="text-sm leading-5 text-destructive"
          role="alert"
        >
          {fieldError}
        </p>
      ) : null}

      {message ? <div className="text-sm text-dusk">{message}</div> : null}

      {/* 送るボタンが無いときも、同じ高さを空けて、パネルの大きさを変えない */}
      <div className="flex min-h-9 justify-end">
        {hasText || pending ? (
          <Button
            type="submit"
            disabled={pending || submitDisabled}
            aria-label={pending ? "記録しています" : "記録する"}
            className="size-9 rounded-lg bg-primary p-0 text-white hover:bg-primary/90"
          >
            {pending ? (
              <LoaderCircle
                size={20}
                strokeWidth={1.5}
                aria-hidden="true"
                className="size-5 animate-spin motion-reduce:animate-none"
              />
            ) : (
              <ArrowUp
                strokeWidth={1.5}
                aria-hidden="true"
                className="size-5"
              />
            )}
          </Button>
        ) : null}
      </div>
    </form>
  );
}
