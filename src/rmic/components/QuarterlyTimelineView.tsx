import React, { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, AlertTriangle } from 'lucide-react';
import {
  getQuarterLabel,
  STATUS_META,
  type InternalControlItem,
  type PlanStatus,
  type QuarterKey,
  type RiskItem,
  type WorkspaceMetadata,
} from '../types';

interface QuarterlyTimelineViewProps {
  metadata: WorkspaceMetadata;
  risks: RiskItem[];
  controls: InternalControlItem[];
  onToggleCalendarMode: (mode: 'fiscal' | 'calendar') => void;
  onSelectRisk: (risk: RiskItem) => void;
  onSelectControl: (control: InternalControlItem) => void;
  onQuickRiskQuarterStatus: (riskId: string, quarter: QuarterKey, nextStatus: PlanStatus) => void;
}

const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];
const STATUS_CYCLE: PlanStatus[] = ['not_started', 'in_progress', 'completed', 'delayed'];

export const QuarterlyTimelineView: React.FC<QuarterlyTimelineViewProps> = ({
  metadata,
  risks,
  controls,
  onToggleCalendarMode,
  onSelectRisk,
  onSelectControl,
  onQuickRiskQuarterStatus,
}) => {
  const [selectedQuarter, setSelectedQuarter] = useState<'all' | QuarterKey>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'risk' | 'control'>('all');

  const activeQuarters = selectedQuarter === 'all' ? QUARTERS : [selectedQuarter];

  const groupedByQuarter = useMemo(() => {
    return activeQuarters.map((q) => {
      const riskMilestones =
        typeFilter === 'control'
          ? []
          : risks.map((r) => ({
              kind: 'risk' as const,
              id: r.id,
              code: r.code,
              title: r.title,
              deliverable: r.quarterTargets[q],
              department: r.department,
              owner: r.owner,
              status: r.quarterStatuses[q],
              raw: r,
            }));

      const controlMilestones =
        typeFilter === 'risk'
          ? []
          : controls
              .filter((c) => c.targetQuarter === q)
              .map((c) => ({
                kind: 'control' as const,
                id: c.id,
                code: c.code,
                title: c.processName,
                deliverable: c.controlActivity,
                department: c.department,
                owner: c.owner,
                status: c.status,
                raw: c,
              }));

      const all = [...riskMilestones, ...controlMilestones];
      const completedCount = all.filter((x) => x.status === 'completed').length;
      const delayedCount = all.filter((x) => x.status === 'delayed').length;

      return {
        quarter: q,
        label: getQuarterLabel(q, metadata.calendarMode),
        items: all,
        completedCount,
        delayedCount,
      };
    });
  }, [activeQuarters, typeFilter, risks, controls, metadata.calendarMode]);

  return (
    <div className="space-y-5">
      {/* Controls bar */}
      <div className="flex flex-col gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSelectedQuarter('all')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                selectedQuarter === 'all'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ทุกไตรมาส (Q1–Q4)
            </button>
            {QUARTERS.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => setSelectedQuarter(q)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  selectedQuarter === q
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {q}/2570
              </button>
            ))}
          </div>

          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | 'risk' | 'control')}
            aria-label="กรองตามประเภทแผน"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
          >
            <option value="all">แผนทั้งหมด (RM + ปค.)</option>
            <option value="risk">เฉพาะแผนบริหารความเสี่ยง</option>
            <option value="control">เฉพาะระบบควบคุมภายใน</option>
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Calendar className="h-4 w-4 text-slate-400" />
          <div className="inline-flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => onToggleCalendarMode('fiscal')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                metadata.calendarMode === 'fiscal'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ปีงบประมาณ (ต.ค.–ก.ย.)
            </button>
            <button
              type="button"
              onClick={() => onToggleCalendarMode('calendar')}
              className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                metadata.calendarMode === 'calendar'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              ปีปฏิทิน (ม.ค.–ธ.ค.)
            </button>
          </div>
        </div>
      </div>

      {/* Quarter Sections */}
      <div className="space-y-5">
        {groupedByQuarter.map((group) => (
          <section
            key={group.quarter}
            className="overflow-hidden rounded-lg border border-slate-200 bg-white"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{group.label}</h3>
                <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                  เป้าหมายทั้งหมด {group.items.length} รายการ · แล้วเสร็จ {group.completedCount} รายการ
                  {group.delayedCount > 0 ? ` · ล่าช้า ${group.delayedCount} รายการ` : ''}
                </p>
              </div>
              <div className="font-mono text-xs font-semibold text-slate-700 tabular-nums">
                {group.items.length > 0
                  ? `${Math.round((group.completedCount / group.items.length) * 100)}% เสร็จสิ้น`
                  : '0%'}
              </div>
            </div>

            {group.items.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                ไม่มีเป้าหมายครบกำหนดในไตรมาสนี้ตามตัวกรองที่เลือก
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {group.items.map((item) => {
                  const st = STATUS_META[item.status];
                  return (
                    <div
                      key={`${group.quarter}-${item.kind}-${item.id}`}
                      onClick={() =>
                        item.kind === 'risk'
                          ? onSelectRisk(item.raw)
                          : onSelectControl(item.raw)
                      }
                      className="flex cursor-pointer flex-col gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                          <span className="font-mono font-semibold text-slate-800">
                            {item.code}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>
                            {item.kind === 'risk' ? 'แผนบริหารความเสี่ยง' : 'ระบบควบคุมภายใน'}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{item.department}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.owner}</span>
                        </div>
                        <p className="text-sm font-medium text-slate-900">{item.deliverable}</p>
                        <p className="text-xs text-slate-500 truncate">เรื่อง: {item.title}</p>
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
                        {item.kind === 'risk' ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              const nextIdx =
                                (STATUS_CYCLE.indexOf(item.status) + 1) % STATUS_CYCLE.length;
                              onQuickRiskQuarterStatus(
                                item.id,
                                group.quarter,
                                STATUS_CYCLE[nextIdx]
                              );
                            }}
                            title="คลิกเพื่อเปลี่ยนสถานะของไตรมาสนี้"
                            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                          >
                            {item.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                            {item.status === 'delayed' && <AlertTriangle className="h-3.5 w-3.5" />}
                            {item.status === 'in_progress' && <Clock className="h-3.5 w-3.5" />}
                            {st.labelTh}
                          </button>
                        ) : (
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap ${st.bgClass} ${st.textClass} ${st.borderClass}`}
                          >
                            {item.status === 'completed' && <CheckCircle2 className="h-3.5 w-3.5" />}
                            {item.status === 'delayed' && <AlertTriangle className="h-3.5 w-3.5" />}
                            {item.status === 'in_progress' && <Clock className="h-3.5 w-3.5" />}
                            {st.labelTh}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        ))}
      </div>
    </div>
  );
};
