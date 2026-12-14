import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Plus,
  Search,
} from 'lucide-react';
import {
  getRiskLevel,
  getRiskScore,
  RISK_CATEGORY_META,
  RISK_LEVEL_META,
  STATUS_META,
  type PlanStatus,
  type QuarterKey,
  type RiskCategory,
  type RiskItem,
  type RiskLevel,
} from '../types';

interface RiskRegisterViewProps {
  risks: RiskItem[];
  onSelectRisk: (risk: RiskItem) => void;
  onCreateRisk: () => void;
  onOpenImport: () => void;
  onQuickQuarterStatus: (riskId: string, quarter: QuarterKey, nextStatus: PlanStatus) => void;
}

const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];
const STATUS_CYCLE: PlanStatus[] = ['not_started', 'in_progress', 'completed', 'delayed'];

export const RiskRegisterView: React.FC<RiskRegisterViewProps> = ({
  risks,
  onSelectRisk,
  onCreateRisk,
  onOpenImport,
  onQuickQuarterStatus,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | RiskCategory>('all');
  const [levelFilter, setLevelFilter] = useState<'all' | RiskLevel>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PlanStatus>('all');
  const [deptFilter, setDeptFilter] = useState<string>('all');

  const departments = useMemo(() => {
    const set = new Set<string>();
    risks.forEach((r) => {
      if (r.department) set.add(r.department);
    });
    return Array.from(set);
  }, [risks]);

  const filteredRisks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return risks.filter((r) => {
      if (categoryFilter !== 'all' && r.category !== categoryFilter) return false;
      if (statusFilter !== 'all' && r.status !== statusFilter) return false;
      if (deptFilter !== 'all' && r.department !== deptFilter) return false;
      if (levelFilter !== 'all') {
        const resLvl = getRiskLevel(getRiskScore(r.residualLikelihood, r.residualImpact));
        if (resLvl !== levelFilter) return false;
      }
      if (q) {
        const hay = `${r.code} ${r.title} ${r.mitigationPlan} ${r.owner} ${r.department} ${r.kri}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [risks, searchQuery, categoryFilter, levelFilter, statusFilter, deptFilter]);

  const cycleQuarterStatus = (e: React.MouseEvent, r: RiskItem, q: QuarterKey) => {
    e.stopPropagation();
    const cur = r.quarterStatuses[q];
    const nextIdx = (STATUS_CYCLE.indexOf(cur) + 1) % STATUS_CYCLE.length;
    onQuickQuarterStatus(r.id, q, STATUS_CYCLE[nextIdx]);
  };

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัส, ปัจจัยความเสี่ยง, มาตรการ, ผู้รับผิดชอบ..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value as 'all' | RiskCategory)}
              aria-label="กรองตามประเภทความเสี่ยง"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">ประเภท: ทั้งหมด</option>
              {(['S', 'O', 'F', 'C', 'T'] as RiskCategory[]).map((k) => (
                <option key={k} value={k}>
                  [{k}] {RISK_CATEGORY_META[k].labelTh}
                </option>
              ))}
            </select>

            <select
              value={levelFilter}
              onChange={(e) => setLevelFilter(e.target.value as 'all' | RiskLevel)}
              aria-label="กรองตามระดับความเสี่ยงคงเหลือ"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">ระดับคงเหลือ: ทั้งหมด</option>
              {(['critical', 'high', 'medium', 'low'] as RiskLevel[]).map((l) => (
                <option key={l} value={l}>
                  ระดับ{RISK_LEVEL_META[l].labelTh} ({RISK_LEVEL_META[l].rangeLabel})
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | PlanStatus)}
              aria-label="กรองตามสถานะ"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">สถานะ: ทั้งหมด</option>
              {(['completed', 'in_progress', 'delayed', 'not_started'] as PlanStatus[]).map((s) => (
                <option key={s} value={s}>
                  {STATUS_META[s].labelTh}
                </option>
              ))}
            </select>

            {departments.length > 1 && (
              <select
                value={deptFilter}
                onChange={(e) => setDeptFilter(e.target.value)}
                aria-label="กรองตามหน่วยงาน"
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
              >
                <option value="all">หน่วยงาน: ทั้งหมด</option>
                {departments.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={onCreateRisk}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              เพิ่มความเสี่ยง
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-2.5 text-xs text-slate-500">
          <span className="tabular-nums">
            แสดง {filteredRisks.length} จากทั้งหมด {risks.length} รายการ
          </span>
          <span>
            คลิกที่ช่อง Q1–Q4 เพื่อสลับสถานะรายไตรมาสอย่างรวดเร็ว หรือคลิกแถวเพื่อบันทึกความคืบหน้าและหลักฐาน
          </span>
        </div>
      </div>

      {/* Table */}
      {filteredRisks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white py-14 px-6 text-center">
          <FileSpreadsheet className="h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            ไม่พบรายการความเสี่ยงที่ตรงกับเงื่อนไข
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            คุณสามารถล้างตัวกรอง เพิ่มรายการความเสี่ยงใหม่ หรืออัปโหลดไฟล์ Excel แผนบริหารความเสี่ยง ปี 2570
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCategoryFilter('all');
                setLevelFilter('all');
                setStatusFilter('all');
                setDeptFilter('all');
              }}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              ล้างตัวกรอง
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
            >
              นำเข้าไฟล์ Excel
            </button>
          </div>
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                <tr>
                  <th className="px-4 py-3 w-32">รหัส / ประเภท</th>
                  <th className="px-4 py-3">ปัจจัยความเสี่ยงและแผนจัดการ</th>
                  <th className="px-4 py-3 w-48">หน่วยงาน / ผู้รับผิดชอบ</th>
                  <th className="px-4 py-3 w-44">คะแนน (ก่อน → คงเหลือ)</th>
                  <th className="px-4 py-3 w-44 text-center">ติดตามรายไตรมาส 2570</th>
                  <th className="px-4 py-3 w-36 text-right">ความคืบหน้า / สถานะ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRisks.map((r) => {
                  const inhScore = getRiskScore(r.inherentLikelihood, r.inherentImpact);
                  const resScore = getRiskScore(r.residualLikelihood, r.residualImpact);
                  const inhLevel = getRiskLevel(inhScore);
                  const resLevel = getRiskLevel(resScore);
                  const inhMeta = RISK_LEVEL_META[inhLevel];
                  const resMeta = RISK_LEVEL_META[resLevel];
                  const stMeta = STATUS_META[r.status];

                  return (
                    <tr
                      key={r.id}
                      onClick={() => onSelectRisk(r)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {r.code}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">
                          [{r.category}] {RISK_CATEGORY_META[r.category].labelEn}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="font-medium text-slate-900 leading-snug">{r.title}</p>
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          แผนจัดการ: {r.mitigationPlan}
                        </p>
                        <p className="mt-1 text-xs text-slate-500">KRI: {r.kri}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-slate-900">{r.department}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{r.owner}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top tabular-nums">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono font-medium ${inhMeta.bgClass} ${inhMeta.textClass} ${inhMeta.borderClass}`}
                          >
                            {inhScore} ({inhMeta.labelTh})
                          </span>
                          <ArrowRight className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                          <span
                            className={`rounded-md border px-2 py-0.5 font-mono font-semibold ${resMeta.bgClass} ${resMeta.textClass} ${resMeta.borderClass}`}
                          >
                            {resScore} ({resMeta.labelTh})
                          </span>
                        </div>
                        <p className="mt-1.5 text-[11px] text-slate-500">
                          L{r.residualLikelihood} × I{r.residualImpact} (เป้าหมาย ≤{' '}
                          {r.targetLikelihood * r.targetImpact})
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div className="grid grid-cols-4 gap-1">
                          {QUARTERS.map((q) => {
                            const qs = r.quarterStatuses[q];
                            const qMeta = STATUS_META[qs];
                            return (
                              <button
                                key={q}
                                type="button"
                                onClick={(e) => cycleQuarterStatus(e, r, q)}
                                title={`${q}: ${qMeta.labelTh} (คลิกเพื่อเปลี่ยนสถานะ)`}
                                className={`rounded border py-1 text-center font-mono text-[11px] font-medium transition-colors ${qMeta.bgClass} ${qMeta.textClass} ${qMeta.borderClass}`}
                              >
                                {q}
                              </button>
                            );
                          })}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top text-right tabular-nums">
                        <div className="font-mono text-sm font-semibold text-slate-900">
                          {r.progress}%
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
                          <div
                            className={`h-full ${
                              r.status === 'delayed'
                                ? 'bg-red-600'
                                : r.status === 'completed'
                                  ? 'bg-emerald-600'
                                  : 'bg-blue-700'
                            }`}
                            style={{ width: `${r.progress}%` }}
                          />
                        </div>
                        <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium">
                          {r.status === 'completed' && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                          {r.status === 'delayed' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                          )}
                          {r.status === 'in_progress' && (
                            <Clock className="h-3.5 w-3.5 text-blue-700" />
                          )}
                          <span className={stMeta.textClass}>{stMeta.shortTh}</span>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
