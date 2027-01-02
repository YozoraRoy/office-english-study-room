export interface ProgressPayload { app: string; version: number; data: Record<string, unknown>; }
export declare const PROGRESS_KEYS: readonly string[];
export declare function gradeInterval(g: string, cur?: { interval?: number }): number;
export declare function computeStreak(log: Record<string, { total?: number }>, todayKey: string): number;
export declare function normalizeDictation(s: string): string;
export declare function validateProgressPayload(p: unknown): boolean;
