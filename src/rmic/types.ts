export type RiskCategory = 'S' | 'O' | 'F' | 'C' | 'T';

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low';

export type PlanStatus = 'not_started' | 'in_progress' | 'completed' | 'delayed';

export type QuarterKey = 'Q1' | 'Q2' | 'Q3' | 'Q4';

export type CosoComponent = 'CE' | 'RA' | 'CA' | 'IC' | 'MA';

export type ControlEffectiveness = 'adequate' | 'needs_improvement' | 'pending';

export interface TrackingUpdate {
  id: string;
  date: string;
  quarter: QuarterKey;
  author: string;
  progress: number;
  status: PlanStatus;
  note: string;
  evidence?: string;
}

export interface RiskItem {
  id: string;
  code: string;
  title: string;
  category: RiskCategory;
  objective: string;
  rootCause: string;
  inherentLikelihood: number;
  inherentImpact: number;
  residualLikelihood: number;
  residualImpact: number;
  targetLikelihood: number;
  targetImpact: number;
  mitigationPlan: string;
  kri: string;
  owner: string;
  department: string;
  quarterTargets: Record<QuarterKey, string>;
  quarterStatuses: Record<QuarterKey, PlanStatus>;
  progress: number;
  status: PlanStatus;
  budget?: number;
  evidenceUrl?: string;
  notes?: string;
  updates: TrackingUpdate[];
  updatedAt: string;
}

export interface InternalControlItem {
  id: string;
  code: string;
  formRef: string;
  processName: string;
  cosoComponent: CosoComponent;
  controlGap: string;
  controlActivity: string;
  controlMethod: string;
  evidence: string;
  owner: string;
  department: string;
  targetQuarter: QuarterKey;
  quarterStatuses: Record<QuarterKey, PlanStatus>;
  progress: number;
  status: PlanStatus;
  effectiveness: ControlEffectiveness;
  notes?: string;
  updates: TrackingUpdate[];
  updatedAt: string;
}

export interface WorkspaceMetadata {
  organizationName: string;
  fiscalYear: string;
  calendarMode: 'fiscal' | 'calendar';
  sourceFileName?: string;
  lastImportedAt?: string;
  lastUpdatedAt: string;
}

export interface RmicWorkspaceData {
  metadata: WorkspaceMetadata;
  risks: RiskItem[];
  controls: InternalControlItem[];
}

export const RISK_CATEGORY_META: Record<
  RiskCategory,
  { code: RiskCategory; labelTh: string; labelEn: string }
> = {
  S: { code: 'S', labelTh: 'ความเสี่ยงด้านกลยุทธ์', labelEn: 'Strategic' },
  O: { code: 'O', labelTh: 'ความเสี่ยงด้านดำเนินงาน', labelEn: 'Operational' },
  F: { code: 'F', labelTh: 'ความเสี่ยงด้านการเงินและงบประมาณ', labelEn: 'Financial' },
  C: { code: 'C', labelTh: 'ความเสี่ยงด้านกฎหมายและกฎระเบียบ', labelEn: 'Compliance' },
  T: { code: 'T', labelTh: 'ความเสี่ยงด้านเทคโนโลยีสารสนเทศ', labelEn: 'IT & Cyber' },
};

export const COSO_META: Record<
  CosoComponent,
  { code: CosoComponent; number: string; labelTh: string; labelEn: string }
> = {
  CE: {
    code: 'CE',
    number: '1',
    labelTh: 'สภาพแวดล้อมการควบคุม',
    labelEn: 'Control Environment',
  },
  RA: {
    code: 'RA',
    number: '2',
    labelTh: 'การประเมินความเสี่ยง',
    labelEn: 'Risk Assessment',
  },
  CA: {
    code: 'CA',
    number: '3',
    labelTh: 'กิจกรรมการควบคุม',
    labelEn: 'Control Activities',
  },
  IC: {
    code: 'IC',
    number: '4',
    labelTh: 'สารสนเทศและการสื่อสาร',
    labelEn: 'Information & Communication',
  },
  MA: {
    code: 'MA',
    number: '5',
    labelTh: 'กิจกรรมการติดตามประเมินผล',
    labelEn: 'Monitoring Activities',
  },
};

export const STATUS_META: Record<
  PlanStatus,
  {
    labelTh: string;
    shortTh: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
  }
> = {
  completed: {
    labelTh: 'ดำเนินการแล้วเสร็จ',
    shortTh: 'แล้วเสร็จ',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
  },
  in_progress: {
    labelTh: 'อยู่ระหว่างดำเนินการ',
    shortTh: 'กำลังทำ',
    textClass: 'text-blue-700',
    bgClass: 'bg-blue-50',
    borderClass: 'border-blue-200',
  },
  delayed: {
    labelTh: 'ล่าช้ากว่าแผน / เร่งรัด',
    shortTh: 'ล่าช้า',
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
  },
  not_started: {
    labelTh: 'ยังไม่เริ่มดำเนินการ',
    shortTh: 'รอเริ่ม',
    textClass: 'text-slate-600',
    bgClass: 'bg-slate-100',
    borderClass: 'border-slate-200',
  },
};

export const RISK_LEVEL_META: Record<
  RiskLevel,
  {
    labelTh: string;
    rangeLabel: string;
    textClass: string;
    bgClass: string;
    borderClass: string;
    matrixCellClass: string;
  }
> = {
  critical: {
    labelTh: 'สูงมาก',
    rangeLabel: '16–25',
    textClass: 'text-red-700',
    bgClass: 'bg-red-50',
    borderClass: 'border-red-200',
    matrixCellClass: 'bg-red-600 text-white hover:bg-red-700',
  },
  high: {
    labelTh: 'สูง',
    rangeLabel: '10–15',
    textClass: 'text-orange-700',
    bgClass: 'bg-orange-50',
    borderClass: 'border-orange-200',
    matrixCellClass: 'bg-orange-500 text-white hover:bg-orange-600',
  },
  medium: {
    labelTh: 'ปานกลาง',
    rangeLabel: '5–9',
    textClass: 'text-amber-700',
    bgClass: 'bg-amber-50',
    borderClass: 'border-amber-200',
    matrixCellClass: 'bg-amber-300 text-slate-900 hover:bg-amber-400',
  },
  low: {
    labelTh: 'ต่ำ',
    rangeLabel: '1–4',
    textClass: 'text-emerald-700',
    bgClass: 'bg-emerald-50',
    borderClass: 'border-emerald-200',
    matrixCellClass: 'bg-emerald-200 text-slate-900 hover:bg-emerald-300',
  },
};

export function clampScore(val: number): number {
  if (!Number.isFinite(val)) return 1;
  return Math.max(1, Math.min(5, Math.round(val)));
}

export function getRiskScore(likelihood: number, impact: number): number {
  return clampScore(likelihood) * clampScore(impact);
}

export function getRiskLevel(score: number): RiskLevel {
  if (score >= 16) return 'critical';
  if (score >= 10) return 'high';
  if (score >= 5) return 'medium';
  return 'low';
}

export function getQuarterLabel(q: QuarterKey, mode: 'fiscal' | 'calendar'): string {
  if (mode === 'fiscal') {
    switch (q) {
      case 'Q1':
        return 'ไตรมาส 1 (ต.ค.–ธ.ค. 69)';
      case 'Q2':
        return 'ไตรมาส 2 (ม.ค.–มี.ค. 70)';
      case 'Q3':
        return 'ไตรมาส 3 (เม.ย.–มิ.ย. 70)';
      case 'Q4':
        return 'ไตรมาส 4 (ก.ค.–ก.ย. 70)';
    }
  }
  switch (q) {
    case 'Q1':
      return 'ไตรมาส 1 (ม.ค.–มี.ค. 70)';
    case 'Q2':
      return 'ไตรมาส 2 (เม.ย.–มิ.ย. 70)';
    case 'Q3':
      return 'ไตรมาส 3 (ก.ค.–ก.ย. 70)';
    case 'Q4':
      return 'ไตรมาส 4 (ต.ค.–ธ.ค. 70)';
  }
}
