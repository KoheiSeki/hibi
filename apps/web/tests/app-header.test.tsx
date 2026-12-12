import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AppHeader } from "@/components/app/app-header";
import { ROUTES } from "@/lib/routes";

describe("AppHeader", () => {
  it("shows the mark and the product name", () => {
    const html = renderToStaticMarkup(<AppHeader />);

    expect(html).toContain("Misura");
    expect(html).toContain("<svg");
  });

  it("links to the today screen", () => {
    const html = renderToStaticMarkup(<AppHeader />);

    expect(html).toContain(`href="${ROUTES.today}"`);
  });
});
