import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import type { Brief } from "./useBriefs";

const mockUseBriefs = vi.fn();

vi.mock("./useBriefs", () => ({
  useBriefs: () => mockUseBriefs(),
}));

import App from "./App";

const staleBrief: Brief = {
  date: "2026-11-27",
  weather: { now: 21.8, high: 25.0, low: 16.9 },
  rates: { dollar: null, euro: null },
  uv_release: { version: "0.9.20", date: "2026-11-25" },
  summary: "Temperatures were slightly cooler than the previous day.",
  failed_parts: ["rates"],
};

describe("App", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-11-29T10:00:00Z"));
    mockUseBriefs.mockReturnValue({
      briefs: [staleBrief],
      loading: false,
      error: null,
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    mockUseBriefs.mockReset();
  });

  it("renders today's card, a failed source, and the stale line with the clock set", () => {
    render(<App />);

    // Today's card (the top brief card)
    expect(screen.getByRole("article", { name: "התדריך האחרון" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "תדריך הבוקר" })).toBeInTheDocument();

    // Temperatures include unit
    expect(screen.getByText("21.8°C")).toBeInTheDocument();
    expect(screen.getByText("25°C")).toBeInTheDocument();
    expect(screen.getByText("16.9°C")).toBeInTheDocument();

    // Failed source
    expect(screen.getByText("מקור שערי המטבע נכשל היום.")).toBeInTheDocument();

    // Stale line
    const staleLine = screen.getByText("עודכן לאחרונה לפני יומיים");
    expect(staleLine).toBeInTheDocument();
    expect(staleLine).toHaveClass("brief-kicker-stale");
  });

  it("renders the shared contract fixture written by the collector", () => {
    const fixturePath = path.resolve(
      path.dirname(fileURLToPath(import.meta.url)),
      "test/fixtures/contract-entry.json",
    );
    const briefs = JSON.parse(fs.readFileSync(fixturePath, "utf8")) as Brief[];

    mockUseBriefs.mockReturnValue({
      briefs,
      loading: false,
      error: null,
    });

    render(<App />);

    expect(screen.getByRole("article", { name: "תדריך היום" })).toBeInTheDocument();
    expect(screen.getByText("22.5°C")).toBeInTheDocument();
    expect(screen.getByText("28°C")).toBeInTheDocument();
    expect(screen.getByText("18.5°C")).toBeInTheDocument();
    expect(screen.getByText("סיכום בדיקה.")).toBeInTheDocument();
    expect(screen.getByText("טיפ בדיקה.")).toBeInTheDocument();
  });

  it("names the compared date when the previous brief is not from the day before", () => {
    const newest: Brief = {
      date: "2026-11-29",
      weather: { now: 20, high: 24, low: 15 },
      rates: { dollar: 3.5, euro: 4.0 },
      uv_release: { version: "0.9.21", date: "2026-11-28" },
      failed_parts: [],
    };
    const threeDaysEarlier: Brief = {
      date: "2026-11-26",
      weather: { now: 19, high: 23, low: 14 },
      rates: { dollar: 3.4, euro: 3.9 },
      uv_release: { version: "0.9.20", date: "2026-11-25" },
      failed_parts: [],
    };

    mockUseBriefs.mockReturnValue({
      briefs: [newest, threeDaysEarlier],
      loading: false,
      error: null,
    });

    render(<App />);

    expect(screen.queryByText(/מאתמול/)).not.toBeInTheDocument();
    expect(screen.getAllByText(/\+0\.1000 מ-26 בנובמבר/)).toHaveLength(2);
  });
});