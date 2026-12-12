import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";

import { AuthFrame } from "@/components/auth/auth-frame";

describe("AuthFrame", () => {
  it("shows the mark, the name and the catchphrase above the content", () => {
    const html = renderToStaticMarkup(
      <AuthFrame>
        <div>content</div>
      </AuthFrame>,
    );

    expect(html).toContain("<svg");
    expect(html).toContain('width="60"');
    expect(html).toContain("Misura");
    expect(html).toContain("日常を、ひとことで整理");
    expect(html.indexOf("Misura")).toBeLessThan(html.indexOf("content"));
  });

  it("has no header or tab bar before sign-in", () => {
    const html = renderToStaticMarkup(
      <AuthFrame>
        <div>content</div>
      </AuthFrame>,
    );

    expect(html).not.toContain("<header");
    expect(html).not.toContain("<nav");
  });

  it("uses the theme colors and no card shadow", () => {
    const html = renderToStaticMarkup(
      <AuthFrame>
        <div>content</div>
      </AuthFrame>,
    );

    expect(html).toContain("bg-field");
    expect(html).not.toMatch(/#[0-9a-fA-F]{6}/);
    expect(html).not.toContain("shadow");
  });
});
