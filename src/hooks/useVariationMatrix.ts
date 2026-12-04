import { useMemo } from 'react';
import type { TaskOutcome } from '../types/factory';
import { CLICK_AREAS } from '../data/sampleRepo';

/** Builds the click-area × task coverage matrix and its summary counts. */
export function useVariationMatrix(tasks: ReadonlyArray<TaskOutcome>) {
  return useMemo(() => {
    const ordered = new Set<string>(CLICK_AREAS);
    for (const t of tasks) if (t.click_area) ordered.add(t.click_area);
    const areas = [...ordered].map((area) => {
      const matched = tasks.filter((t) => t.click_area === area);
      return { area, taskIds: matched.map((t) => t.feature_id), modules: [...new Set(matched.flatMap((t) => t.touched_modules))] };
    });
    return {
      areas,
      covered: new Set(tasks.map((t) => t.click_area).filter(Boolean)).size,
      distinctAxes: new Set(tasks.map((t) => t.varies_axis.trim().toLowerCase())).size,
    };
  }, [tasks]);
}
