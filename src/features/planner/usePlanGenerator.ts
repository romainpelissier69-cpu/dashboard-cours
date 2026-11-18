import { currentTimeLocal, todayLocal } from '../../lib/dates';
import { pickData, useAppStore } from '../../store/useAppStore';
import { buildPlanInput, generatePlan, planFingerprint } from './planner';

/** Returns a function that (re)generates the revision plan from the current data and saves it. */
export function usePlanGenerator(): () => void {
  const applyPlan = useAppStore((s) => s.applyPlan);
  return () => {
    const data = pickData(useAppStore.getState());
    const now = new Date();
    const result = generatePlan(buildPlanInput(data, todayLocal(now), currentTimeLocal(now)));
    applyPlan(result.tasks, { generatedAt: now.toISOString(), alerts: result.alerts, fingerprint: planFingerprint(data) });
  };
}
