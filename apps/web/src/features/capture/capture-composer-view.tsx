"use client";

import type { ComponentProps, ReactNode } from "react";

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
export function CaptureComposerView({
  className,
  defaultValue,
  fieldError,
  message,
  pending = false,
  submitDisabled = false,
  ...formProps
}: CaptureComposerViewProps) {
  const errorId = fieldError ? "capture-raw-text-error" : undefined;

  return (
    <form
      className={cn(
        "grid gap-2.5 rounded-2xl border border-line bg-leaf p-3",
        className,
      )}
      aria-label="新しい記録"
      {...formProps}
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

      <Button
        type="submit"
        disabled={pending || submitDisabled}
        className="h-11 w-full rounded-xl bg-primary font-sans text-base font-medium text-white hover:bg-primary/90"
      >
        {pending ? "記録しています" : "記録する"}
      </Button>
    </form>
  );
}
