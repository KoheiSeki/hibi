// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ usePathname: () => "/captures" }));

import { AppShell } from "@/components/app/app-shell";

const KEY = "misura.sidebar.collapsed";

describe("AppShell", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  afterEach(() => {
    cleanup();
  });

  it("starts open and shows the content", () => {
    const { container } = render(
      <AppShell>
        <div>child</div>
      </AppShell>,
    );

    expect(screen.getByText("child")).toBeTruthy();
    expect(
      container.querySelector("[data-sidebar]")?.getAttribute("data-sidebar"),
    ).toBe("open");
  });

  it("collapses with the toggle and remembers it", () => {
    const { container } = render(
      <AppShell>
        <div>child</div>
      </AppShell>,
    );

    fireEvent.click(screen.getByLabelText("サイドバーを閉じる"));

    expect(
      container.querySelector("[data-sidebar]")?.getAttribute("data-sidebar"),
    ).toBe("collapsed");
    expect(localStorage.getItem(KEY)).toBe("1");
    expect(screen.getByLabelText("サイドバーを開く")).toBeTruthy();
  });

  it("opens again from the saved state", () => {
    localStorage.setItem(KEY, "1");
    const { container } = render(
      <AppShell>
        <div>child</div>
      </AppShell>,
    );

    expect(
      container.querySelector("[data-sidebar]")?.getAttribute("data-sidebar"),
    ).toBe("collapsed");

    fireEvent.click(screen.getByLabelText("サイドバーを開く"));

    expect(
      container.querySelector("[data-sidebar]")?.getAttribute("data-sidebar"),
    ).toBe("open");
    expect(localStorage.getItem(KEY)).toBe("0");
  });
});
