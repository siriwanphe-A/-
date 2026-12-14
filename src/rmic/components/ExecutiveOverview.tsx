import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  ShieldCheck,
} from 'lucide-react';
import {
  COSO_META,
  getQuarterLabel,
  getRiskLevel,
  getRiskScore,
  RISK_CATEGORY_META,
  RISK_LEVEL_META,
  STATUS_META,
  type CosoComponent,
  type InternalControlItem,
  type QuarterKey,
  type RiskCategory,
  type RiskItem,
  type WorkspaceMetadata,
} from '../types';

interface ExecutiveOverviewProps {
  metadata: WorkspaceMetadata;
  risks: RiskItem[];
  controls: InternalControlItem[];
  onSelectRisk: (risk: RiskItem) => void;
  onSelectControl: (control: InternalControlItem) => void;
  onNavigateTab: (tab: 'risks' | 'controls' | 'timeline', filterLevel?: string) => void;
  onOpenImport: () => void;
}

const LIKELIHOOD_LEVELS = [5, 4, 3, 2, 1] as const;
const IMPACT_LEVELS = [1, 2, 3, 4, 5] as const;
const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export const ExecutiveOverview: React.FC<ExecutiveOverviewProps> = ({
  metadata,
  risks,
  controls,
  onSelectRisk,
  onSelectControl,
  onNavigateTab,
  onOpenImport,
}) => {
  const [matrixMode, setMatrixMode] = useState<'residual' | 'inherent'>('residual');
  const [selectedCell, setSelectedCell] = useState<{ l: number; i: number } | null>(null);

  const stats = useMemo(() => {
    const totalRisks = risks.length;
    const avgRiskProgress =
      totalRisks > 0
        ? Math.round(risks.reduce((sum, r) => sum + r.progress, 0) / totalRisks)
        : 0;
    const highOrCriticalResidual = risks.filter((r) => {
      const score = getRiskScore(r.residualLikelihood, r.residualImpact);
      const lvl = getRiskLevel(score);
      return lvl === 'critical' || lvl === 'high';
    }).length;
    const completedRisks = risks.filter((r) => r.status === 'completed').length;
    const delayedRisks = risks.filter((r) => r.status === 'delayed').length;

    const totalControls = controls.length;
    const avgControlProgress =
      totalControls > 0
        ? Math.round(controls.reduce((sum, c) => sum + c.progress, 0) / totalControls)
        : 0;
    const adequateControls = controls.filter((c) => c.effectiveness === 'adequate').length;
    const delayedControls = controls.filter((c) => c.status === 'delayed').length;

    return {
      totalRisks,
      avgRiskProgress,
      highOrCriticalResidual,
      completedRisks,
      delayedRisks,
      totalControls,
      avgControlProgress,
      adequateControls,
      delayedControls,
      totalDelayed: delayedRisks + delayedControls,
    };
  }, [risks, controls]);

  const cellRisksMap = useMemo(() => {
    const map = new Map<string, RiskItem[]>();
    for (const r of risks) {
      const l = matrixMode === 'residual' ? r.residualLikelihood : r.inherentLikelihood;
      const i = matrixMode === 'residual' ? r.residualImpact : r.inherentImpact;
      const key = `${l}-${i}`;
      const list = map.get(key) ?? [];
      list.push(r);
      map.set(key, list);
    }
    return map;
  }, [risks, matrixMode]);

  const activeCellRisks = useMemo(() => {
    if (!selectedCell) return [];
    return cellRisksMap.get(`${selectedCell.l}-${selectedCell.i}`) ?? [];
  }, [selectedCell, cellRisksMap]);

  const categoryBreakdown = useMemo(() => {
    const keys: RiskCategory[] = ['S', 'O', 'F', 'C', 'T'];
    return keys.map((k) => {
      const items = risks.filter((r) => r.category === k);
      const avg =
        items.length > 0
          ? Math.round(items.reduce((acc, item) => acc + item.progress, 0) / items.length)
          : 0;
      return {
        key: k,
        meta: RISK_CATEGORY_META[k],
        count: items.length,
        avgProgress: avg,
      };
    });
  }, [risks]);

  const cosoBreakdown = useMemo(() => {
    const keys: CosoComponent[] = ['CE', 'RA', 'CA', 'IC', 'MA'];
    return keys.map((k) => {
      const items = controls.filter((c) => c.cosoComponent === k);
      const avg =
        items.length > 0
          ? Math.round(items.reduce((acc, item) => acc + item.progress, 0) / items.length)
          : 0;
      return {
        key: k,
        meta: COSO_META[k],
        count: items.length,
        avgProgress: avg,
      };
    });
  }, [controls]);

  const quarterSummary = useMemo(() => {
    return QUARTERS.map((q) => {
      const riskItems = risks.length;
      const riskDone = risks.filter((r) => r.quarterStatuses[q] === 'completed').length;
      const riskDelay = risks.filter((r) => r.quarterStatuses[q] === 'delayed').length;
      const controlItems = controls.filter((c) => c.targetQuarter === q);
      const controlDone = controlItems.filter((c) => c.status === 'completed').length;
      return {
        quarter: q,
        label: getQuarterLabel(q, metadata.calendarMode),
        riskDone,
        riskTotal: riskItems,
        riskDelay,
        controlDone,
        controlTotal: controlItems.length,
      };
    });
  }, [risks, controls, metadata.calendarMode]);

  const attentionItems = useMemo(() => {
    const delayedR = risks
      .filter((r) => r.status === 'delayed' || getRiskScore(r.residualLikelihood, r.residualImpact) >= 10)
      .map((r) => ({
        kind: 'risk' as const,
        id: r.id,
        code: r.code,
        title: r.title,
        department: r.department,
        owner: r.owner,
        status: r.status,
        progress: r.progress,
        score: getRiskScore(r.residualLikelihood, r.residualImpact),
        raw: r,
      }));
    const delayedC = controls
      .filter((c) => c.status === 'delayed' || c.effectiveness === 'needs_improvement')
      .map((c) => ({
        kind: 'control' as const,
        id: c.id,
        code: c.code,
        title: c.processName,
        department: c.department,
        owner: c.owner,
        status: c.status,
        progress: c.progress,
        score: 0,
        raw: c,
      }));
    return [...delayedR, ...delayedC].slice(0, 6);
  }, [risks, controls]);

  return (
    <div className="space-y-6">
      {/* Empty state guidance banner when user hasn't imported their own Excel yet */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span>ปีงบประมาณ {metadata.fiscalYear}</span>
            <span aria-hidden="true">·</span>
            <span>แหล่งข้อมูล: {metadata.sourceFileName || 'ชุดข้อมูลตัวอย่าง'}</span>
          </div>
          <p className="text-sm font-medium text-slate-900">
            พร้อมนำเข้าข้อมูลจากไฟล์ Excel (.xlsx / .xls / .csv) เพื่อติดตามแผนจริงของหน่วยงานคุณ
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenImport}
          className="inline-flex shrink-0 items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap"
        >
          <FileSpreadsheet className="h-4 w-4 text-blue-700" />
          อัปโหลดไฟล์ Excel ของคุณ
        </button>
      </div>

      {/* 4-Column Full-Width KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ความเสี่ยงทั้งหมด ปี {metadata.fiscalYear}</span>
            <span className="font-mono text-slate-400">RM</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {stats.totalRisks}
            </span>
            <span className="text-xs text-slate-500">รายการ</span>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
            <span>ระดับสูง/สูงมากคงเหลือ {stats.highOrCriticalResidual}</span>
            <span aria-hidden="true">·</span>
            <span>แล้วเสร็จ {stats.completedRisks}</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>ความคืบหน้าแผนบริหารความเสี่ยง</span>
            <span className="font-mono text-slate-400">%</span>
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold tracking-tight text-blue-700 tabular-nums">
              {stats.avgRiskProgress}%
            </span>
            <span className="text-xs text-slate-500">ค่าเฉลี่ยสะสม</span>
          </div>
          <div className="mt-3 h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
            <div
              className="h-full bg-blue-700 transition-all duration-300"
              style={{ width: `${stats.avgRiskProgress}%` }}
            />
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>กิจกรรมการควบคุมภายใน (ปค.4/ปค.5)</span>
            <ShieldCheck className="h-4 w-4 text-slate-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span className="text-3xl font-semibold tracking-tight text-slate-900 tabular-nums">
              {stats.totalControls}
            </span>
            <span className="text-xs text-slate-500">กระบวนงาน</span>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
            <span>ความคืบหน้า {stats.avgControlProgress}%</span>
            <span aria-hidden="true">·</span>
            <span>เพียงพอ {stats.adequateControls}</span>
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>รายการล่าช้า / ต้องเร่งรัด</span>
            <AlertTriangle className="h-4 w-4 text-red-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-2.5">
            <span
              className={`text-3xl font-semibold tracking-tight tabular-nums ${
                stats.totalDelayed > 0 ? 'text-red-600' : 'text-emerald-700'
              }`}
            >
              {stats.totalDelayed}
            </span>
            <span className="text-xs text-slate-500">รายการ</span>
          </div>
          <div className="mt-3 flex items-center gap-2 border-t border-slate-100 pt-3 text-xs text-slate-600 tabular-nums">
            <span>แผนความเสี่ยง {stats.delayedRisks}</span>
            <span aria-hidden="true">·</span>
            <span>ควบคุมภายใน {stats.delayedControls}</span>
          </div>
        </div>
      </div>

      {/* Main Split: 5x5 Risk Matrix + Quarterly & COSO Breakdown */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* 5x5 Risk Matrix */}
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-col gap-3 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                ตารางเมตริกซ์ความเสี่ยง 5×5 (Likelihood × Impact)
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                คลิกช่องคะแนนเพื่อกรองและตรวจสอบรายการความเสี่ยงในระดับนั้น
              </p>
            </div>
            <div className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => {
                  setMatrixMode('residual');
                  setSelectedCell(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  matrixMode === 'residual'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ความเสี่ยงคงเหลือ
              </button>
              <button
                type="button"
                onClick={() => {
                  setMatrixMode('inherent');
                  setSelectedCell(null);
                }}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  matrixMode === 'inherent'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ก่อนควบคุม
              </button>
            </div>
          </div>

          <div className="mt-5 overflow-x-auto">
            <div className="min-w-[460px]">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-500">
                <span>แกนตั้ง: โอกาสเกิด (Likelihood 1–5)</span>
                <span>แกนนอน: ผลกระทบ (Impact 1–5)</span>
              </div>
              <div className="grid grid-cols-[64px_repeat(5,minmax(0,1fr))] gap-1.5">
                {LIKELIHOOD_LEVELS.map((l) => (
                  <React.Fragment key={l}>
                    <div className="flex items-center justify-end pr-2 text-xs font-medium text-slate-600 tabular-nums">
                      L{l}
                    </div>
                    {IMPACT_LEVELS.map((i) => {
                      const score = l * i;
                      const lvl = getRiskLevel(score);
                      const cellMeta = RISK_LEVEL_META[lvl];
                      const items = cellRisksMap.get(`${l}-${i}`) ?? [];
                      const isSelected = selectedCell?.l === l && selectedCell?.i === i;

                      return (
                        <button
                          key={`${l}-${i}`}
                          type="button"
                          onClick={() =>
                            setSelectedCell(isSelected ? null : { l, i })
                          }
                          className={`relative flex h-14 flex-col items-center justify-center rounded-md border text-center transition-transform focus-visible:outline-2 focus-visible:outline-blue-700 ${
                            cellMeta.matrixCellClass
                          } ${
                            isSelected
                              ? 'ring-2 ring-slate-900 ring-offset-2 border-slate-900'
                              : 'border-transparent'
                          }`}
                          title={`โอกาส ${l} × ผลกระทบ ${i} = ${score} (${cellMeta.labelTh})`}
                        >
                          <span className="font-mono text-[11px] opacity-80 tabular-nums">
                            {score}
                          </span>
                          {items.length > 0 && (
                            <span className="mt-0.5 text-sm font-bold leading-none tabular-nums">
                              {items.length} รายการ
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </React.Fragment>
                ))}
                <div />
                {IMPACT_LEVELS.map((i) => (
                  <div
                    key={`impact-${i}`}
                    className="pt-1 text-center text-xs font-medium text-slate-600 tabular-nums"
                  >
                    I{i}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-slate-100 pt-3 text-xs text-slate-600">
            {(['critical', 'high', 'medium', 'low'] as const).map((lvl) => (
              <div key={lvl} className="flex items-center gap-1.5">
                <span
                  className={`inline-block h-3 w-3 rounded-xs ${
                    lvl === 'critical'
                      ? 'bg-red-600'
                      : lvl === 'high'
                        ? 'bg-orange-500'
                        : lvl === 'medium'
                          ? 'bg-amber-300'
                          : 'bg-emerald-200'
                  }`}
                />
                <span>
                  {RISK_LEVEL_META[lvl].labelTh} ({RISK_LEVEL_META[lvl].rangeLabel})
                </span>
              </div>
            ))}
          </div>

          {/* Selected Cell Drilldown */}
          {selectedCell && (
            <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 tabular-nums">
                  ช่อง L{selectedCell.l} × I{selectedCell.i} (คะแนน {selectedCell.l * selectedCell.i}) ·{' '}
                  {activeCellRisks.length} รายการ
                </span>
                <button
                  type="button"
                  onClick={() => setSelectedCell(null)}
                  className="text-xs font-medium text-blue-700 hover:underline"
                >
                  ล้างการเลือก
                </button>
              </div>
              {activeCellRisks.length === 0 ? (
                <p className="mt-2 text-xs text-slate-500">ไม่มีปัจจัยความเสี่ยงในระดับคะแนนนี้</p>
              ) : (
                <ul className="mt-2 divide-y divide-slate-200">
                  {activeCellRisks.map((r) => (
                    <li key={r.id} className="py-2 first:pt-1 last:pb-0">
                      <button
                        type="button"
                        onClick={() => onSelectRisk(r)}
                        className="flex w-full items-center justify-between gap-3 text-left hover:text-blue-700"
                      >
                        <div className="min-w-0">
                          <span className="font-mono text-xs text-slate-500">{r.code}</span>
                          <p className="truncate text-sm font-medium text-slate-900">{r.title}</p>
                        </div>
                        <span className="shrink-0 font-mono text-xs font-semibold text-slate-700 tabular-nums">
                          {r.progress}%
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>

        {/* Right Column: Quarterly Progress + Categories */}
        <div className="space-y-6 lg:col-span-5">
          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <div>
                <h2 className="text-base font-semibold text-slate-900">
                  สรุปผลรายไตรมาส ปี {metadata.fiscalYear}
                </h2>
                <p className="mt-0.5 text-xs text-slate-500">
                  เทียบความสำเร็จแผนบริหารความเสี่ยงและควบคุมภายใน
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('timeline')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                ดูไทม์ไลน์
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-4 divide-y divide-slate-100">
              {quarterSummary.map((q) => (
                <div key={q.quarter} className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900">{q.label}</p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      ควบคุมภายในครบกำหนด {q.controlTotal} รายการ (เสร็จ {q.controlDone})
                    </p>
                  </div>
                  <div className="shrink-0 text-right tabular-nums">
                    <span className="font-mono text-xs font-semibold text-slate-800">
                      RM เสร็จ {q.riskDone}/{q.riskTotal}
                    </span>
                    {q.riskDelay > 0 && (
                      <p className="mt-0.5 text-xs font-medium text-red-600">
                        ล่าช้า {q.riskDelay} รายการ
                      </p>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="rounded-lg border border-slate-200 bg-white p-5">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
              <h2 className="text-base font-semibold text-slate-900">
                องค์ประกอบควบคุมภายใน 5 ด้าน (COSO)
              </h2>
              <button
                type="button"
                onClick={() => onNavigateTab('controls')}
                className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
              >
                จัดการ ปค.4/ปค.5
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {cosoBreakdown.map((item) => (
                <div key={item.key} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">
                      {item.meta.number}. {item.meta.labelTh}
                    </span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count} รายการ · {item.avgProgress}%
                    </span>
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
                    <div
                      className="h-full bg-slate-800 transition-all duration-300"
                      style={{ width: `${item.avgProgress}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Bottom Split: Risk Categories & Priority Watchlist */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <h2 className="text-base font-semibold text-slate-900">
              ความคืบหน้าแยกตามประเภทความเสี่ยง
            </h2>
            <button
              type="button"
              onClick={() => onNavigateTab('risks')}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:underline whitespace-nowrap shrink-0"
            >
              ทะเบียนทั้งหมด
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
          <div className="mt-4 space-y-3.5">
            {categoryBreakdown.map((cat) => (
              <div key={cat.key} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-800">
                    <span className="mr-1.5 font-mono text-slate-500">[{cat.key}]</span>
                    {cat.meta.labelTh}
                  </span>
                  <span className="font-mono text-slate-600 tabular-nums">
                    {cat.count} เรื่อง · {cat.avgProgress}%
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
                  <div
                    className="h-full bg-blue-700 transition-all duration-300"
                    style={{ width: `${cat.avgProgress}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3.5">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                รายการเฝ้าระวังและต้องติดตามเร่งด่วน
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                รายการที่ล่าช้ากว่าแผน หรือมีความเสี่ยงคงเหลือระดับสูง (คะแนน ≥ 10)
              </p>
            </div>
          </div>
          {attentionItems.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-10 text-center">
              <CheckCircle2 className="h-8 w-8 text-emerald-600" />
              <p className="mt-2 text-sm font-medium text-slate-900">
                ทุกรายการดำเนินการเป็นไปตามแผนงาน
              </p>
              <p className="mt-1 text-xs text-slate-500">
                ไม่พบรายการล่าช้าหรือความเสี่ยงคงเหลือระดับสูงในขณะนี้
              </p>
            </div>
          ) : (
            <div className="mt-3 divide-y divide-slate-100">
              {attentionItems.map((item) => {
                const st = STATUS_META[item.status];
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() =>
                      item.kind === 'risk'
                        ? onSelectRisk(item.raw)
                        : onSelectControl(item.raw)
                    }
                    className="flex w-full items-center justify-between gap-4 py-3 text-left transition-colors hover:bg-slate-50 px-2 rounded-md"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-medium text-slate-700">{item.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.department}</span>
                        <span aria-hidden="true">·</span>
                        <span>{item.owner}</span>
                      </div>
                      <p className="mt-0.5 truncate text-sm font-medium text-slate-900">
                        {item.title}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 tabular-nums">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-xs font-medium ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                      >
                        {item.status === 'delayed' ? (
                          <AlertTriangle className="h-3 w-3" />
                        ) : (
                          <Clock className="h-3 w-3" />
                        )}
                        {st.shortTh}
                      </span>
                      <span className="w-10 text-right font-mono text-xs font-semibold text-slate-800">
                        {item.progress}%
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
