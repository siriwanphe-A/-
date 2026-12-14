import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  FileSpreadsheet,
  Plus,
  Search,
} from 'lucide-react';
import {
  COSO_META,
  STATUS_META,
  type CosoComponent,
  type InternalControlItem,
  type PlanStatus,
} from '../types';

interface InternalControlViewProps {
  controls: InternalControlItem[];
  onSelectControl: (control: InternalControlItem) => void;
  onCreateControl: () => void;
  onOpenImport: () => void;
}

const COSO_ORDER: CosoComponent[] = ['CE', 'RA', 'CA', 'IC', 'MA'];

export const InternalControlView: React.FC<InternalControlViewProps> = ({
  controls,
  onSelectControl,
  onCreateControl,
  onOpenImport,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [cosoFilter, setCosoFilter] = useState<'all' | CosoComponent>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | PlanStatus>('all');
  const [effectivenessFilter, setEffectivenessFilter] = useState<
    'all' | 'adequate' | 'needs_improvement' | 'pending'
  >('all');

  const filteredControls = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return controls.filter((c) => {
      if (cosoFilter !== 'all' && c.cosoComponent !== cosoFilter) return false;
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (effectivenessFilter !== 'all' && c.effectiveness !== effectivenessFilter) return false;
      if (q) {
        const hay = `${c.code} ${c.formRef} ${c.processName} ${c.controlGap} ${c.controlActivity} ${c.owner} ${c.department}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [controls, searchQuery, cosoFilter, statusFilter, effectivenessFilter]);

  return (
    <div className="space-y-4">
      {/* COSO 5-Component Segmented Filter */}
      <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 rounded-lg bg-slate-100 p-1">
          <button
            type="button"
            onClick={() => setCosoFilter('all')}
            className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              cosoFilter === 'all'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            ทุกองค์ประกอบ ({controls.length})
          </button>
          {COSO_ORDER.map((k) => {
            const count = controls.filter((c) => c.cosoComponent === k).length;
            return (
              <button
                key={k}
                type="button"
                onClick={() => setCosoFilter(k)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  cosoFilter === k
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {COSO_META[k].number}. {COSO_META[k].labelTh} ({count})
              </button>
            );
          })}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหารหัส, กระบวนงาน, จุดอ่อน, กิจกรรมควบคุม..."
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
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

            <select
              value={effectivenessFilter}
              onChange={(e) =>
                setEffectivenessFilter(
                  e.target.value as 'all' | 'adequate' | 'needs_improvement' | 'pending'
                )
              }
              aria-label="กรองตามผลการประเมิน"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700"
            >
              <option value="all">ผลการประเมิน: ทั้งหมด</option>
              <option value="adequate">เพียงพอ / เหมาะสม</option>
              <option value="needs_improvement">ต้องปรับปรุง</option>
              <option value="pending">รอประเมินผล</option>
            </select>

            <button
              type="button"
              onClick={onCreateControl}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              เพิ่มกิจกรรมควบคุม
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      {filteredControls.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-lg border border-slate-200 bg-white py-14 px-6 text-center">
          <FileSpreadsheet className="h-9 w-9 text-slate-400" />
          <p className="mt-3 text-sm font-semibold text-slate-900">
            ไม่พบรายการวางระบบควบคุมภายในตามเงื่อนไขที่เลือก
          </p>
          <p className="mt-1 max-w-md text-xs text-slate-500">
            เพิ่มกิจกรรมควบคุมภายใน (ปค.4 / ปค.5) ใหม่ หรืออัปโหลดชีทควบคุมภายในจากไฟล์ Excel
          </p>
          <div className="mt-4 flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setCosoFilter('all');
                setStatusFilter('all');
                setEffectivenessFilter('all');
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
                  <th className="px-4 py-3 w-36">รหัส / แบบฟอร์ม</th>
                  <th className="px-4 py-3">กระบวนงาน / องค์ประกอบ COSO</th>
                  <th className="px-4 py-3">จุดอ่อน และกิจกรรมการควบคุมที่กำหนด (ปค.5)</th>
                  <th className="px-4 py-3 w-48">หน่วยงาน / ผู้รับผิดชอบ</th>
                  <th className="px-4 py-3 w-36">กำหนด / ผลประเมิน</th>
                  <th className="px-4 py-3 w-32 text-right">ความคืบหน้า</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredControls.map((c) => {
                  const coso = COSO_META[c.cosoComponent];
                  const st = STATUS_META[c.status];
                  const effLabel =
                    c.effectiveness === 'adequate'
                      ? 'เพียงพอ'
                      : c.effectiveness === 'needs_improvement'
                        ? 'ต้องปรับปรุง'
                        : 'รอประเมิน';
                  const effClass =
                    c.effectiveness === 'adequate'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                      : c.effectiveness === 'needs_improvement'
                        ? 'border-amber-200 bg-amber-50 text-amber-800'
                        : 'border-slate-200 bg-slate-100 text-slate-600';

                  return (
                    <tr
                      key={c.id}
                      onClick={() => onSelectControl(c)}
                      className="cursor-pointer transition-colors hover:bg-slate-50"
                    >
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-mono text-xs font-semibold text-slate-900">
                          {c.code}
                        </div>
                        <div className="mt-1 text-xs text-slate-500">{c.formRef}</div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-blue-800">
                          {coso.number}. {coso.labelTh}
                        </p>
                        <p className="mt-1 font-medium text-slate-900 leading-snug">
                          {c.processName}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs text-slate-500 line-clamp-1">
                          จุดอ่อน: {c.controlGap}
                        </p>
                        <p className="mt-1 text-xs font-medium text-slate-800 line-clamp-2">
                          การควบคุม: {c.controlActivity}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-500">
                          ความถี่: {c.controlMethod}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <p className="text-xs font-medium text-slate-900">{c.department}</p>
                        <p className="mt-0.5 text-xs text-slate-500">{c.owner}</p>
                      </td>

                      <td className="px-4 py-3.5 align-top tabular-nums">
                        <div className="font-mono text-xs font-semibold text-slate-800">
                          เป้าหมาย {c.targetQuarter}/2570
                        </div>
                        <span
                          className={`mt-1.5 inline-block rounded-md border px-2 py-0.5 text-[11px] font-medium ${effClass}`}
                        >
                          {effLabel}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 align-top text-right tabular-nums">
                        <div className="font-mono text-sm font-semibold text-slate-900">
                          {c.progress}%
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-sm bg-slate-100">
                          <div
                            className={`h-full ${
                              c.status === 'delayed'
                                ? 'bg-red-600'
                                : c.status === 'completed'
                                  ? 'bg-emerald-600'
                                  : 'bg-blue-700'
                            }`}
                            style={{ width: `${c.progress}%` }}
                          />
                        </div>
                        <div className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium">
                          {c.status === 'completed' && (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                          )}
                          {c.status === 'delayed' && (
                            <AlertTriangle className="h-3.5 w-3.5 text-red-600" />
                          )}
                          {c.status === 'in_progress' && (
                            <Clock className="h-3.5 w-3.5 text-blue-700" />
                          )}
                          <span className={st.textClass}>{st.shortTh}</span>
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
