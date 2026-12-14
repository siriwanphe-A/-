import * as XLSX from 'xlsx';
import {
  clampScore,
  COSO_META,
  RISK_CATEGORY_META,
  STATUS_META,
  type ControlEffectiveness,
  type CosoComponent,
  type InternalControlItem,
  type PlanStatus,
  type QuarterKey,
  type RiskCategory,
  type RiskItem,
  type RmicWorkspaceData,
} from './types';

export type SheetImportTarget = 'risk' | 'control' | 'ignore';

export interface ParsedSheetData {
  sheetName: string;
  rawMatrix: string[][];
  headerRowIndex: number;
  headers: string[];
  rows: Record<string, string>[];
  suggestedTarget: SheetImportTarget;
}

export interface RiskColumnMapping {
  code: string;
  title: string;
  category: string;
  objective: string;
  rootCause: string;
  inherentLikelihood: string;
  inherentImpact: string;
  residualLikelihood: string;
  residualImpact: string;
  mitigationPlan: string;
  kri: string;
  owner: string;
  department: string;
  q1: string;
  q2: string;
  q3: string;
  q4: string;
  progress: string;
  status: string;
  evidenceUrl: string;
  notes: string;
}

export interface ControlColumnMapping {
  code: string;
  formRef: string;
  processName: string;
  cosoComponent: string;
  controlGap: string;
  controlActivity: string;
  controlMethod: string;
  evidence: string;
  owner: string;
  department: string;
  targetQuarter: string;
  progress: string;
  status: string;
  effectiveness: string;
  notes: string;
}

const HEADER_HINT_TOKENS = [
  'รหัส',
  'ความเสี่ยง',
  'ปัจจัย',
  'โอกาส',
  'ผลกระทบ',
  'มาตรการ',
  'แผนจัดการ',
  'ผู้รับผิดชอบ',
  'หน่วยงาน',
  'สถานะ',
  'ความคืบหน้า',
  'ไตรมาส',
  'ตัวชี้วัด',
  'กระบวนงาน',
  'ควบคุมภายใน',
  'กิจกรรมการควบคุม',
  'จุดอ่อน',
  'องค์ประกอบ',
  'ปค',
  'risk',
  'control',
  'status',
  'owner',
  'progress',
];

function normalizeCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  return String(val).replace(/\s+/g, ' ').trim();
}

export function detectHeaderRowIndex(matrix: string[][]): number {
  let bestIdx = 0;
  let bestScore = -1;
  const maxCheck = Math.min(matrix.length, 15);
  for (let i = 0; i < maxCheck; i++) {
    const row = matrix[i] ?? [];
    const nonEmpty = row.filter((c) => c.length > 0);
    if (nonEmpty.length < 2) continue;
    let score = nonEmpty.length;
    for (const cell of nonEmpty) {
      const lower = cell.toLowerCase();
      for (const token of HEADER_HINT_TOKENS) {
        if (lower.includes(token)) {
          score += 4;
        }
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestIdx = i;
    }
  }
  return bestIdx;
}

export function extractTableFromMatrix(
  matrix: string[][],
  headerRowIndex: number
): { headers: string[]; rows: Record<string, string>[] } {
  const headerRaw = matrix[headerRowIndex] ?? [];
  const usedNames = new Map<string, number>();
  const headers: string[] = headerRaw.map((h, idx) => {
    const base = h || `คอลัมน์_${idx + 1}`;
    const count = usedNames.get(base) ?? 0;
    usedNames.set(base, count + 1);
    return count === 0 ? base : `${base} (${count + 1})`;
  });

  const rows: Record<string, string>[] = [];
  for (let r = headerRowIndex + 1; r < matrix.length; r++) {
    const line = matrix[r] ?? [];
    const hasContent = line.some((c) => c.trim().length > 0);
    if (!hasContent) continue;
    const obj: Record<string, string> = {};
    headers.forEach((header, idx) => {
      obj[header] = line[idx] ?? '';
    });
    rows.push(obj);
  }
  return { headers, rows };
}

function guessSheetTarget(sheetName: string, headers: string[]): SheetImportTarget {
  const joined = `${sheetName} ${headers.join(' ')}`.toLowerCase();
  const controlTokens = ['ควบคุมภายใน', 'ปค.', 'ปค4', 'ปค5', 'ปค.4', 'ปค.5', 'coso', 'จุดอ่อน', 'องค์ประกอบ'];
  const riskTokens = ['ความเสี่ยง', 'บริหารความเสี่ยง', 'โอกาส', 'ผลกระทบ', 'kri', 'mitigation', 'risk'];

  let controlScore = 0;
  let riskScore = 0;
  for (const t of controlTokens) {
    if (joined.includes(t)) controlScore += 2;
  }
  for (const t of riskTokens) {
    if (joined.includes(t)) riskScore += 2;
  }
  if (controlScore > riskScore) return 'control';
  if (riskScore > 0) return 'risk';
  return headers.length >= 2 ? 'risk' : 'ignore';
}

export async function parseExcelWorkbook(file: File): Promise<ParsedSheetData[]> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });

  return workbook.SheetNames.map((sheetName) => {
    const sheet = workbook.Sheets[sheetName];
    const rawAny = XLSX.utils.sheet_to_json<unknown[]>(sheet, {
      header: 1,
      defval: '',
      raw: false,
    });
    const rawMatrix = rawAny.map((row) =>
      Array.isArray(row) ? row.map((cell) => normalizeCell(cell)) : []
    );
    const headerRowIndex = detectHeaderRowIndex(rawMatrix);
    const { headers, rows } = extractTableFromMatrix(rawMatrix, headerRowIndex);
    const suggestedTarget = guessSheetTarget(sheetName, headers);
    return {
      sheetName,
      rawMatrix,
      headerRowIndex,
      headers,
      rows,
      suggestedTarget,
    };
  });
}

function findMatchingHeader(headers: string[], candidates: string[]): string {
  for (const candidate of candidates) {
    const exact = headers.find((h) => h.toLowerCase().trim() === candidate.toLowerCase());
    if (exact) return exact;
  }
  for (const candidate of candidates) {
    const partial = headers.find((h) => h.toLowerCase().includes(candidate.toLowerCase()));
    if (partial) return partial;
  }
  return '';
}

export function autoMapRiskColumns(headers: string[]): RiskColumnMapping {
  return {
    code: findMatchingHeader(headers, ['รหัสความเสี่ยง', 'รหัส', 'code', 'risk id', 'id', 'ลำดับ']),
    title: findMatchingHeader(headers, [
      'ปัจจัยความเสี่ยง',
      'ชื่อความเสี่ยง',
      'ประเด็นความเสี่ยง',
      'ความเสี่ยง',
      'เหตุการณ์ความเสี่ยง',
      'risk',
      'title',
      'รายการ',
    ]),
    category: findMatchingHeader(headers, ['ประเภทความเสี่ยง', 'ด้าน', 'ประเภท', 'หมวด', 'category', 'type']),
    objective: findMatchingHeader(headers, ['วัตถุประสงค์', 'ยุทธศาสตร์', 'เป้าหมาย', 'objective']),
    rootCause: findMatchingHeader(headers, ['สาเหตุ', 'ต้นเหตุ', 'cause']),
    inherentLikelihood: findMatchingHeader(headers, [
      'โอกาสก่อน',
      'โอกาส (ก่อน)',
      'โอกาสเกิด',
      'โอกาส (l)',
      'likelihood',
      'โอกาส',
    ]),
    inherentImpact: findMatchingHeader(headers, [
      'ผลกระทบก่อน',
      'ผลกระทบ (ก่อน)',
      'ผลกระทบ (i)',
      'ความรุนแรง',
      'impact',
      'ผลกระทบ',
    ]),
    residualLikelihood: findMatchingHeader(headers, ['โอกาสหลัง', 'โอกาสคงเหลือ', 'residual l']),
    residualImpact: findMatchingHeader(headers, ['ผลกระทบหลัง', 'ผลกระทบคงเหลือ', 'residual i']),
    mitigationPlan: findMatchingHeader(headers, [
      'แผนจัดการความเสี่ยง',
      'แนวทางจัดการ',
      'มาตรการ',
      'แผนบริหาร',
      'แผนจัดการ',
      'mitigation',
      'action',
    ]),
    kri: findMatchingHeader(headers, ['ตัวชี้วัด', 'kri', 'kpi', 'เกณฑ์']),
    owner: findMatchingHeader(headers, ['ผู้รับผิดชอบ', 'เจ้าของความเสี่ยง', 'ผู้ดูแล', 'owner']),
    department: findMatchingHeader(headers, ['หน่วยงาน', 'ฝ่าย', 'กอง', 'สำนัก', 'department']),
    q1: findMatchingHeader(headers, ['ไตรมาส 1', 'ไตรมาส1', 'q1', 'เป้าหมาย q1']),
    q2: findMatchingHeader(headers, ['ไตรมาส 2', 'ไตรมาส2', 'q2', 'เป้าหมาย q2']),
    q3: findMatchingHeader(headers, ['ไตรมาส 3', 'ไตรมาส3', 'q3', 'เป้าหมาย q3']),
    q4: findMatchingHeader(headers, ['ไตรมาส 4', 'ไตรมาส4', 'q4', 'เป้าหมาย q4']),
    progress: findMatchingHeader(headers, ['ความคืบหน้า', 'ร้อยละ', 'progress', '%']),
    status: findMatchingHeader(headers, ['สถานะ', 'ผลการดำเนินงาน', 'status']),
    evidenceUrl: findMatchingHeader(headers, ['เอกสารอ้างอิง', 'หลักฐาน', 'ร่องรอย', 'evidence']),
    notes: findMatchingHeader(headers, ['หมายเหตุ', 'ข้อเสนอแนะ', 'บันทึก', 'note']),
  };
}

export function autoMapControlColumns(headers: string[]): ControlColumnMapping {
  return {
    code: findMatchingHeader(headers, ['รหัสควบคุม', 'รหัส', 'code', 'ลำดับ']),
    formRef: findMatchingHeader(headers, ['แบบฟอร์ม', 'อ้างอิง', 'ปค.', 'ปค', 'form']),
    processName: findMatchingHeader(headers, ['กระบวนงาน', 'ภารกิจ', 'งาน/กิจกรรม', 'กระบวนการ', 'process']),
    cosoComponent: findMatchingHeader(headers, ['องค์ประกอบ', 'coso', 'component']),
    controlGap: findMatchingHeader(headers, ['จุดอ่อน', 'ความเสี่ยงที่ยังมีอยู่', 'ข้อบกพร่อง', 'gap', 'ความเสี่ยง']),
    controlActivity: findMatchingHeader(headers, [
      'กิจกรรมการควบคุม',
      'แผนปรับปรุงการควบคุมภายใน',
      'การควบคุมภายใน',
      'มาตรการควบคุม',
      'แผนปรับปรุง',
      'control',
    ]),
    controlMethod: findMatchingHeader(headers, ['วิธีการควบคุม', 'ความถี่', 'แนวทางปฏิบัติ', 'method']),
    evidence: findMatchingHeader(headers, ['หลักฐาน', 'เอกสาร', 'ร่องรอย', 'evidence']),
    owner: findMatchingHeader(headers, ['ผู้รับผิดชอบ', 'ผู้ดูแล', 'owner']),
    department: findMatchingHeader(headers, ['หน่วยงาน', 'ฝ่าย', 'กอง', 'department']),
    targetQuarter: findMatchingHeader(headers, ['กำหนดเสร็จ', 'ไตรมาส', 'ระยะเวลา', 'quarter']),
    progress: findMatchingHeader(headers, ['ความคืบหน้า', 'ร้อยละ', 'progress', '%']),
    status: findMatchingHeader(headers, ['สถานะ', 'ผลการดำเนินงาน', 'status']),
    effectiveness: findMatchingHeader(headers, ['ผลประเมิน', 'ความเพียงพอ', 'effectiveness']),
    notes: findMatchingHeader(headers, ['หมายเหตุ', 'ข้อเสนอแนะ', 'note']),
  };
}

function parseCategory(raw: string): RiskCategory {
  const v = raw.toLowerCase();
  if (v === 's' || v.includes('กลยุทธ์') || v.includes('strateg')) return 'S';
  if (v === 'f' || v.includes('เงิน') || v.includes('งบประมาณ') || v.includes('financ')) return 'F';
  if (v === 'c' || v.includes('กฎหมาย') || v.includes('ระเบียบ') || v.includes('compli')) return 'C';
  if (v === 't' || v.includes('ไอที') || v.includes('เทคโนโลยี') || v.includes('สารสนเทศ') || v.includes('cyber'))
    return 'T';
  return 'O';
}

function parseCoso(raw: string): CosoComponent {
  const v = raw.toLowerCase();
  if (v === 'ce' || v.includes('สภาพแวดล้อม') || v.includes('1')) return 'CE';
  if (v === 'ra' || v.includes('ประเมินความเสี่ยง') || v.includes('2')) return 'RA';
  if (v === 'ic' || v.includes('สารสนเทศ') || v.includes('สื่อสาร') || v.includes('4')) return 'IC';
  if (v === 'ma' || v.includes('ติดตาม') || v.includes('5')) return 'MA';
  return 'CA';
}

function parseStatus(raw: string, progress: number): PlanStatus {
  const v = raw.toLowerCase();
  if (v.includes('เสร็จ') || v.includes('ครบ') || v.includes('complete') || v.includes('done') || progress >= 100) {
    return 'completed';
  }
  if (v.includes('ล่าช้า') || v.includes('เกินกำหนด') || v.includes('delay') || v.includes('overdue')) {
    return 'delayed';
  }
  if (v.includes('กำลัง') || v.includes('อยู่ระหว่าง') || v.includes('progress') || progress > 0) {
    return 'in_progress';
  }
  return 'not_started';
}

function parseQuarter(raw: string): QuarterKey {
  const v = raw.toLowerCase();
  if (v.includes('4') || v.includes('q4') || v.includes('ก.ค.') || v.includes('ก.ย.')) return 'Q4';
  if (v.includes('3') || v.includes('q3') || v.includes('เม.ย.') || v.includes('มิ.ย.')) return 'Q3';
  if (v.includes('2') || v.includes('q2') || v.includes('ม.ค.') || v.includes('มี.ค.')) return 'Q2';
  return 'Q1';
}

function parseEffectiveness(raw: string, status: PlanStatus): ControlEffectiveness {
  const v = raw.toLowerCase();
  if (v.includes('เพียงพอ') || v.includes('adequate') || v.includes('ผ่าน')) return 'adequate';
  if (v.includes('ปรับปรุง') || v.includes('ไม่เพียงพอ') || v.includes('need')) return 'needs_improvement';
  return status === 'completed' ? 'adequate' : 'pending';
}

function parseNumber(raw: string, fallback: number): number {
  const cleaned = raw.replace(/[^0-9.-]/g, '');
  const n = Number.parseFloat(cleaned);
  return Number.isFinite(n) ? n : fallback;
}

function parseProgress(raw: string, statusRaw: string): number {
  if (raw.trim()) {
    const cleaned = raw.replace(/[^0-9.]/g, '');
    const n = Number.parseFloat(cleaned);
    if (Number.isFinite(n)) {
      if (n > 0 && n <= 1 && raw.includes('.') && !raw.includes('%')) {
        return Math.min(100, Math.round(n * 100));
      }
      return Math.max(0, Math.min(100, Math.round(n)));
    }
  }
  const s = statusRaw.toLowerCase();
  if (s.includes('เสร็จ') || s.includes('complete')) return 100;
  if (s.includes('กำลัง') || s.includes('อยู่ระหว่าง')) return 50;
  return 0;
}

export function buildRiskItemsFromSheet(
  rows: Record<string, string>[],
  mapping: RiskColumnMapping
): RiskItem[] {
  const now = new Date().toISOString();
  return rows
    .filter((row) => {
      const title = mapping.title ? row[mapping.title] : Object.values(row)[0];
      return Boolean(title && title.trim().length > 0);
    })
    .map((row, idx) => {
      const get = (col: string): string => (col ? (row[col] ?? '').trim() : '');
      const title = get(mapping.title) || `รายการความเสี่ยงที่ ${idx + 1}`;
      const code = get(mapping.code) || `RM-2570-${String(idx + 1).padStart(2, '0')}`;
      const inhL = clampScore(parseNumber(get(mapping.inherentLikelihood), 3));
      const inhI = clampScore(parseNumber(get(mapping.inherentImpact), 3));
      const resL = clampScore(parseNumber(get(mapping.residualLikelihood), Math.max(1, inhL - 1)));
      const resI = clampScore(parseNumber(get(mapping.residualImpact), inhI));
      const statusRaw = get(mapping.status);
      const progress = parseProgress(get(mapping.progress), statusRaw);
      const status = parseStatus(statusRaw, progress);

      const q1Text = get(mapping.q1);
      const q2Text = get(mapping.q2);
      const q3Text = get(mapping.q3);
      const q4Text = get(mapping.q4);

      return {
        id: `rm-imp-${Date.now()}-${idx}`,
        code,
        title,
        category: parseCategory(get(mapping.category)),
        objective: get(mapping.objective) || 'สอดคล้องตามแผนปฏิบัติการประจำปี 2570',
        rootCause: get(mapping.rootCause) || '-',
        inherentLikelihood: inhL,
        inherentImpact: inhI,
        residualLikelihood: resL,
        residualImpact: resI,
        targetLikelihood: Math.max(1, resL - 1),
        targetImpact: Math.max(1, resI - 1),
        mitigationPlan: get(mapping.mitigationPlan) || 'ติดตามและดำเนินการตามแผนควบคุมความเสี่ยง',
        kri: get(mapping.kri) || 'อัตราความสำเร็จตามแผน >= 90%',
        owner: get(mapping.owner) || 'ผู้รับผิดชอบโครงการ',
        department: get(mapping.department) || 'หน่วยงานหลัก',
        quarterTargets: {
          Q1: q1Text || 'ทบทวนและจัดทำแผนดำเนินงาน',
          Q2: q2Text || 'ดำเนินการตามมาตรการระยะที่ 1',
          Q3: q3Text || 'ติดตามผลและประเมินระหว่างปี',
          Q4: q4Text || 'สรุปผลและรายงานประจำปี 2570',
        },
        quarterStatuses: {
          Q1: progress >= 25 ? 'completed' : status,
          Q2: progress >= 50 ? 'completed' : progress >= 25 ? 'in_progress' : 'not_started',
          Q3: progress >= 75 ? 'completed' : progress >= 50 ? 'in_progress' : 'not_started',
          Q4: progress >= 100 ? 'completed' : progress >= 75 ? 'in_progress' : 'not_started',
        },
        progress,
        status,
        evidenceUrl: get(mapping.evidenceUrl) || undefined,
        notes: get(mapping.notes) || undefined,
        updates: [],
        updatedAt: now,
      };
    });
}

export function buildControlItemsFromSheet(
  rows: Record<string, string>[],
  mapping: ControlColumnMapping
): InternalControlItem[] {
  const now = new Date().toISOString();
  return rows
    .filter((row) => {
      const main =
        (mapping.processName && row[mapping.processName]) ||
        (mapping.controlActivity && row[mapping.controlActivity]) ||
        Object.values(row)[0];
      return Boolean(main && main.trim().length > 0);
    })
    .map((row, idx) => {
      const get = (col: string): string => (col ? (row[col] ?? '').trim() : '');
      const statusRaw = get(mapping.status);
      const progress = parseProgress(get(mapping.progress), statusRaw);
      const status = parseStatus(statusRaw, progress);
      const targetQuarter = parseQuarter(get(mapping.targetQuarter));

      return {
        id: `ic-imp-${Date.now()}-${idx}`,
        code: get(mapping.code) || `IC-2570-${String(idx + 1).padStart(2, '0')}`,
        formRef: get(mapping.formRef) || 'ปค.5',
        processName: get(mapping.processName) || `กระบวนงานที่ ${idx + 1}`,
        cosoComponent: parseCoso(get(mapping.cosoComponent)),
        controlGap: get(mapping.controlGap) || '-',
        controlActivity: get(mapping.controlActivity) || 'ดำเนินการควบคุมตามมาตรฐานที่กำหนด',
        controlMethod: get(mapping.controlMethod) || 'สอบทานรายไตรมาส',
        evidence: get(mapping.evidence) || '-',
        owner: get(mapping.owner) || 'ผู้รับผิดชอบกระบวนงาน',
        department: get(mapping.department) || 'หน่วยงานหลัก',
        targetQuarter,
        quarterStatuses: {
          Q1: targetQuarter === 'Q1' ? status : progress >= 25 ? 'completed' : 'not_started',
          Q2: targetQuarter === 'Q2' ? status : progress >= 50 ? 'completed' : 'not_started',
          Q3: targetQuarter === 'Q3' ? status : progress >= 75 ? 'completed' : 'not_started',
          Q4: targetQuarter === 'Q4' ? status : progress >= 100 ? 'completed' : 'not_started',
        },
        progress,
        status,
        effectiveness: parseEffectiveness(get(mapping.effectiveness), status),
        notes: get(mapping.notes) || undefined,
        updates: [],
        updatedAt: now,
      };
    });
}

export function exportWorkspaceToExcel(data: RmicWorkspaceData): void {
  const wb = XLSX.utils.book_new();

  const riskRows = data.risks.map((r) => ({
    รหัสความเสี่ยง: r.code,
    ปัจจัยความเสี่ยง: r.title,
    ประเภทความเสี่ยง: RISK_CATEGORY_META[r.category].labelTh,
    วัตถุประสงค์: r.objective,
    สาเหตุของความเสี่ยง: r.rootCause,
    โอกาสก่อนควบคุม: r.inherentLikelihood,
    ผลกระทบก่อนควบคุม: r.inherentImpact,
    คะแนนความเสี่ยงก่อนควบคุม: r.inherentLikelihood * r.inherentImpact,
    โอกาสคงเหลือ: r.residualLikelihood,
    ผลกระทบคงเหลือ: r.residualImpact,
    คะแนนความเสี่ยงคงเหลือ: r.residualLikelihood * r.residualImpact,
    แผนจัดการความเสี่ยง: r.mitigationPlan,
    ตัวชี้วัด_KRI: r.kri,
    ผู้รับผิดชอบ: r.owner,
    หน่วยงาน: r.department,
    เป้าหมาย_Q1: r.quarterTargets.Q1,
    เป้าหมาย_Q2: r.quarterTargets.Q2,
    เป้าหมาย_Q3: r.quarterTargets.Q3,
    เป้าหมาย_Q4: r.quarterTargets.Q4,
    ความคืบหน้าร้อยละ: r.progress,
    สถานะ: STATUS_META[r.status].labelTh,
    หลักฐานอ้างอิง: r.evidenceUrl ?? '',
    หมายเหตุ: r.notes ?? '',
  }));

  const controlRows = data.controls.map((c) => ({
    รหัสควบคุม: c.code,
    แบบฟอร์ม: c.formRef,
    องค์ประกอบ_COSO: `${COSO_META[c.cosoComponent].number}. ${COSO_META[c.cosoComponent].labelTh}`,
    กระบวนงาน: c.processName,
    จุดอ่อน_ความเสี่ยงที่มีอยู่: c.controlGap,
    กิจกรรมการควบคุมภายใน: c.controlActivity,
    วิธีการและความถี่: c.controlMethod,
    เอกสารหลักฐาน: c.evidence,
    ผู้รับผิดชอบ: c.owner,
    หน่วยงาน: c.department,
    กำหนดเสร็จ: c.targetQuarter,
    ความคืบหน้าร้อยละ: c.progress,
    สถานะ: STATUS_META[c.status].labelTh,
    ผลการประเมิน:
      c.effectiveness === 'adequate'
        ? 'เพียงพอ'
        : c.effectiveness === 'needs_improvement'
          ? 'ต้องปรับปรุง'
          : 'รอประเมิน',
    หมายเหตุ: c.notes ?? '',
  }));

  const wsRisks = XLSX.utils.json_to_sheet(riskRows);
  const wsControls = XLSX.utils.json_to_sheet(controlRows);
  XLSX.utils.book_append_sheet(wb, wsRisks, 'แผนบริหารความเสี่ยง_2570');
  XLSX.utils.book_append_sheet(wb, wsControls, 'ระบบควบคุมภายใน_ปค5');

  XLSX.writeFile(wb, `แผนความเสี่ยงและควบคุมภายใน_${data.metadata.fiscalYear}.xlsx`);
}

export function downloadExcelTemplate(): void {
  const wb = XLSX.utils.book_new();
  const sampleRisk = [
    {
      รหัสความเสี่ยง: 'RM-2570-01',
      ปัจจัยความเสี่ยง: 'ตัวอย่าง: ความล่าช้าในการจัดซื้อจัดจ้างโครงการสำคัญ',
      ประเภทความเสี่ยง: 'การเงินและงบประมาณ',
      วัตถุประสงค์: 'เบิกจ่ายงบประมาณได้ตามแผน >= 90%',
      สาเหตุ: 'การจัดทำขอบเขตงาน (TOR) ล่าช้า',
      โอกาสก่อนควบคุม: 4,
      ผลกระทบก่อนควบคุม: 4,
      โอกาสคงเหลือ: 2,
      ผลกระทบคงเหลือ: 3,
      แผนจัดการความเสี่ยง: 'กำหนดปฏิทินการจัดซื้อจัดจ้างล่วงหน้าและสอบทาน TOR รายเดือน',
      ตัวชี้วัด: 'อัตราเบิกจ่าย >= 90%',
      ผู้รับผิดชอบ: 'ระบุชื่อผู้รับผิดชอบ',
      หน่วยงาน: 'ฝ่ายการเงินและพัสดุ',
      'ไตรมาส 1': 'จัดทำ TOR แล้วเสร็จ',
      'ไตรมาส 2': 'ลงนามสัญญาครบ 80%',
      'ไตรมาส 3': 'ตรวจรับงวดงาน',
      'ไตรมาส 4': 'ปิดโครงการครบ 100%',
      ความคืบหน้า: 50,
      สถานะ: 'อยู่ระหว่างดำเนินการ',
      หมายเหตุ: '',
    },
  ];
  const sampleControl = [
    {
      รหัสควบคุม: 'IC-2570-01',
      แบบฟอร์ม: 'ปค.5',
      องค์ประกอบ: '3. กิจกรรมการควบคุม',
      กระบวนงาน: 'กระบวนงานเบิกจ่ายและตรวจรับพัสดุ',
      จุดอ่อน: 'ไม่มีระบบแจ้งเตือนวันครบกำหนดส่งมอบงาน',
      กิจกรรมการควบคุม: 'จัดทำทะเบียนคุมสัญญาและแจ้งเตือนล่วงหน้า 15 วัน',
      วิธีการ: 'สอบทานทะเบียนคุมสัญญารายเดือน',
      หลักฐาน: 'รายงานทะเบียนคุมสัญญาประจำเดือน',
      ผู้รับผิดชอบ: 'ระบุชื่อผู้รับผิดชอบ',
      หน่วยงาน: 'ฝ่ายการเงินและพัสดุ',
      กำหนดเสร็จ: 'Q2',
      ความคืบหน้า: 40,
      สถานะ: 'อยู่ระหว่างดำเนินการ',
      ผลประเมิน: 'ต้องปรับปรุง',
      หมายเหตุ: '',
    },
  ];
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleRisk), 'แผนบริหารความเสี่ยง_2570');
  XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(sampleControl), 'ระบบควบคุมภายใน_ปค5');
  XLSX.writeFile(wb, 'เทมเพลต_แผนความเสี่ยงและควบคุมภายใน_2570.xlsx');
}
