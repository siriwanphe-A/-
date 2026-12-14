import { SAMPLE_RMIC_2570 } from './sampleData';
import type { RmicWorkspaceData } from './types';

const STORAGE_KEY = 'rmic_2570_workspace_v1';

export function loadWorkspaceData(): RmicWorkspaceData {
  if (typeof window === 'undefined') {
    return SAMPLE_RMIC_2570;
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return SAMPLE_RMIC_2570;
    }
    const parsed = JSON.parse(raw) as RmicWorkspaceData;
    if (!parsed || !Array.isArray(parsed.risks) || !Array.isArray(parsed.controls)) {
      return SAMPLE_RMIC_2570;
    }
    return parsed;
  } catch {
    return SAMPLE_RMIC_2570;
  }
}

export function saveWorkspaceData(data: RmicWorkspaceData): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore quota errors in restricted environments
  }
}

export function resetWorkspaceToSample(): RmicWorkspaceData {
  saveWorkspaceData(SAMPLE_RMIC_2570);
  return SAMPLE_RMIC_2570;
}
