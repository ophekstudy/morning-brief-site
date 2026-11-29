import { useEffect, useState } from "react";
import type { MorningBriefEntry } from "./brief";

export type Brief = MorningBriefEntry;

type UseBriefsResult = {
  briefs: Brief[];
  loading: boolean;
  error: string | null;
};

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
        if (!Array.isArray(data)) {
          throw new Error("Briefs data is not an array");
        }
        if (!cancelled) {
          setBriefs(data as Brief[]);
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
