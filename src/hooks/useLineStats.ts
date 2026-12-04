import { useMemo } from 'react';
import type { BatchResult } from '../types/factory';

export interface LineStats {
  ideas: number;
  fresh: number;
  unique: number;
  rejected: number;
  solved: number;
  retries: number;
  built: number;
  ran: number;
  nop: number | null;
  oracle: number | null;
  verified: number;
  total: number;
  mutation: { caught: number; total: number } | null;
}

const NOVELTY_REJECT = /covered|already exists|upstream/i;

/** Derives production-line station counts from a batch result. */
export function useLineStats(batch: BatchResult | null): LineStats | null {
  return useMemo(() => {
    if (!batch) return null;
    const log = batch.ideation_log ?? [];
    const tasks = batch.tasks;
    const noveltyRejects = log.filter((e) => !e.accepted && NOVELTY_REJECT.test(e.reason)).length;
    const accepted = log.filter((e) => e.accepted).length;
    const verified = tasks.filter((t) => t.verified).length;
    const allVerified = tasks.length > 0 && verified === tasks.length;
    const nops = tasks.map((t) => t.nop_reward);
    const oracles = tasks.map((t) => t.oracle_reward);
    const scored = tasks.map((t) => t.mutation_score).filter((m): m is NonNullable<typeof m> => !!m && m.total > 0);
    return {
      ideas: log.length || tasks.length,
      fresh: (log.length || tasks.length) - noveltyRejects,
      unique: log.length ? accepted : tasks.length,
      rejected: log.length ? log.length - accepted : 0,
      solved: verified,
      retries: tasks.reduce((sum, t) => sum + Math.max(0, t.attempts_used - 1), 0),
      built: tasks.length,
      ran: tasks.length,
      nop: allVerified && nops.every((n) => n !== null) ? Math.max(...(nops as number[])) : null,
      oracle: allVerified && oracles.every((n) => n !== null) ? Math.min(...(oracles as number[])) : null,
      verified,
      total: tasks.length,
      mutation: scored.length
        ? { caught: scored.reduce((s, m) => s + m.caught, 0), total: scored.reduce((s, m) => s + m.total, 0) }
        : null,
    };
  }, [batch]);
}
