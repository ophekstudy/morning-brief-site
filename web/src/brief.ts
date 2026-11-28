/* eslint-disable */
/**
 * This file was automatically generated from schema/brief.schema.json.
 * DO NOT EDIT BY HAND. Run `npm run generate:brief` from web/ to regenerate.
 */

/**
 * One daily morning brief entry. The collector writes these entries and the web app reads them from data/briefs.json.
 */
export interface MorningBriefEntry {
  /**
   * The local date of the brief, in YYYY-MM-DD format.
   */
  date: string;
  /**
   * Weather for the day: current temperature, daily high, and daily low.
   */
  weather: {
    /**
     * Current temperature in Celsius, or null if the weather source failed.
     */
    now: number | null;
    /**
     * Today's high temperature in Celsius, or null if the weather source failed.
     */
    high: number | null;
    /**
     * Today's low temperature in Celsius, or null if the weather source failed.
     */
    low: number | null;
  };
  /**
   * Dollar and euro exchange rates.
   */
  rates: {
    /**
     * US dollar rate, or null if the rates source failed.
     */
    dollar: number | null;
    /**
     * Euro rate, or null if the rates source failed.
     */
    euro: number | null;
  };
  /**
   * The latest uv release information.
   */
  uv_release: {
    /**
     * The latest uv release version, or null if the uv source failed.
     */
    version: string | null;
    /**
     * The uv release date in YYYY-MM-DD format, or null if the uv source failed.
     */
    date: string | null;
  };
  /**
   * A short summary of the day's brief. May be missing when summary generation is unavailable.
   */
  summary?: string;
  /**
   * A short tip for the day. May be missing when tip generation is unavailable.
   */
  tip?: string;
  /**
   * Names of brief parts that failed to collect for this day. Empty when all parts succeeded.
   */
  failed_parts: string[];
}
