import { useEffect, useState } from "react";
import type { MorningBriefEntry } from "./brief";

export type Brief = MorningBriefEntry;

type UseBriefsResult = {
  briefs: Brief[];
  loading: boolean;
  error: string | null;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isNullableNumber(value: unknown): value is number | null {
  return value === null || typeof value === "number";
}

function isNullableString(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isBrief(value: unknown): value is Brief {
  if (!isRecord(value)) return false;
  if (typeof value.date !== "string") return false;

  if (!isRecord(value.weather)) return false;
  if (!isNullableNumber(value.weather.now)) return false;
  if (!isNullableNumber(value.weather.high)) return false;
  if (!isNullableNumber(value.weather.low)) return false;

  if (!isRecord(value.rates)) return false;
  if (!isNullableNumber(value.rates.dollar)) return false;
  if (!isNullableNumber(value.rates.euro)) return false;

  if (!isRecord(value.uv_release)) return false;
  if (!isNullableString(value.uv_release.version)) return false;
  if (!isNullableString(value.uv_release.date)) return false;

  if (!Array.isArray(value.failed_parts) || !value.failed_parts.every((part) => typeof part === "string")) {
    return false;
  }

  if (value.summary !== undefined && typeof value.summary !== "string") return false;
  if (value.tip !== undefined && typeof value.tip !== "string") return false;

  return true;
}

function parseBriefs(data: unknown): Brief[] {
  if (!Array.isArray(data)) {
    throw new Error("Briefs data is not an array");
  }
  if (!data.every(isBrief)) {
    throw new Error("Briefs data does not match expected shape");
  }
  return data;
}

export function useBriefs(): UseBriefsResult {
  const [briefs, setBriefs] = useState<Brief[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function loadBriefs() {
      try {
        setLoading(true);
        setError(null);
        const response = await fetch(`${import.meta.env.BASE_URL}briefs.json`);
        if (!response.ok) {
          throw new Error(`Failed to load briefs: ${response.status}`);
        }
        const data: unknown = await response.json();
        const parsed = parseBriefs(data);
        if (!cancelled) {
          setBriefs(parsed);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Unknown error");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadBriefs();
    return () => {
      cancelled = true;
    };
  }, []);

  return { briefs, loading, error };
}
