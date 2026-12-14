import React, { useEffect, useState } from 'react';
import { History, Plus, Save, Trash2, X } from 'lucide-react';
import {
  COSO_META,
  getRiskLevel,
  getRiskScore,
  RISK_CATEGORY_META,
  RISK_LEVEL_META,
  STATUS_META,
  type ControlEffectiveness,
  type CosoComponent,
  type InternalControlItem,
  type PlanStatus,
  type QuarterKey,
  type RiskCategory,
  type RiskItem,
  type TrackingUpdate,
} from '../types';

export type DrawerTarget =
  | { kind: 'risk'; item: RiskItem; isNew?: boolean }
  | { kind: 'control'; item: InternalControlItem; isNew?: boolean }
  | null;

interface DetailDrawerProps {
  target: DrawerTarget;
  onClose: () => void;
  onSaveRisk: (risk: RiskItem) => void;
  onDeleteRisk: (id: string) => void;
  onSaveControl: (control: InternalControlItem) => void;
  onDeleteControl: (id: string) => void;
}

const QUARTERS: QuarterKey[] = ['Q1', 'Q2', 'Q3', 'Q4'];

export const DetailDrawer: React.FC<DetailDrawerProps> = ({
  target,
  onClose,
  onSaveRisk,
  onDeleteRisk,
  onSaveControl,
  onDeleteControl,
}) => {
  const [riskDraft, setRiskDraft] = useState<RiskItem | null>(null);
  const [controlDraft, setControlDraft] = useState<InternalControlItem | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Quick tracking log state
  const [logQuarter, setLogQuarter] = useState<QuarterKey>('Q1');
  const [logAuthor, setLogAuthor] = useState('');
  const [logNote, setLogNote] = useState('');
  const [logEvidence, setLogEvidence] = useState('');

  useEffect(() => {
    setConfirmDelete(false);
    setLogNote('');
    setLogEvidence('');
    if (!target) {
      setRiskDraft(null);
      setControlDraft(null);
      return;
    }
    if (target.kind === 'risk') {
      setRiskDraft({
        ...target.item,
        quarterTargets: { ...target.item.quarterTargets },
        quarterStatuses: { ...target.item.quarterStatuses },
        updates: [...target.item.updates],
      });
      setControlDraft(null);
      setLogAuthor(target.item.owner);
    } else {
      setControlDraft({
        ...target.item,
        quarterStatuses: { ...target.item.quarterStatuses },
        updates: [...target.item.updates],
      });
      setRiskDraft(null);
      setLogAuthor(target.item.owner);
    }
  }, [target]);

  if (!target) return null;

  const handleAddTrackingLog = () => {
    if (!logNote.trim()) return;
    const entry: TrackingUpdate = {
      id: `log-${Date.now()}`,
      date: new Date().toISOString().slice(0, 10),
      quarter: logQuarter,
      author: logAuthor.trim() || 'ผู้รับผิดชอบ',
      progress: riskDraft ? riskDraft.progress : controlDraft ? controlDraft.progress : 0,
      status: riskDraft ? riskDraft.status : controlDraft ? controlDraft.status : 'in_progress',
      note: logNote.trim(),
      evidence: logEvidence.trim() || undefined,
    };

    if (riskDraft) {
      setRiskDraft({
        ...riskDraft,
        updates: [entry, ...riskDraft.updates],
      });
    } else if (controlDraft) {
      setControlDraft({
        ...controlDraft,
        updates: [entry, ...controlDraft.updates],
      });
    }
    setLogNote('');
    setLogEvidence('');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    if (target.kind === 'risk' && riskDraft) {
      onSaveRisk({ ...riskDraft, updatedAt: now });
      onClose();
    } else if (target.kind === 'control' && controlDraft) {
      onSaveControl({ ...controlDraft, updatedAt: now });
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-900/40"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">
                {riskDraft ? riskDraft.code : controlDraft?.code}
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {target.kind === 'risk'
                  ? target.isNew
                    ? 'เพิ่มรายการความเสี่ยงใหม่'
                    : 'รายละเอียดและติดตามแผนบริหารความเสี่ยง'
                  : target.isNew
                    ? 'เพิ่มกิจกรรมการควบคุมภายในใหม่'
                    : 'รายละเอียดและติดตามระบบควบคุมภายใน'}
              </span>
            </div>
            <h2 className="mt-0.5 truncate text-base font-semibold text-slate-900">
              {riskDraft
                ? riskDraft.title || 'รายการความเสี่ยงใหม่'
                : controlDraft?.processName || 'รายการควบคุมภายในใหม่'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="ปิดหน้าต่าง"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Form Body */}
        <form id="detail-drawer-form" onSubmit={handleSave} className="flex-1 space-y-6 overflow-y-auto p-6">
          {riskDraft && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">รหัสความเสี่ยง</label>
                  <input
                    type="text"
                    required
                    value={riskDraft.code}
                    onChange={(e) => setRiskDraft({ ...riskDraft, code: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">ประเภทความเสี่ยง</label>
                  <select
                    value={riskDraft.category}
                    onChange={(e) =>
                      setRiskDraft({ ...riskDraft, category: e.target.value as RiskCategory })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  >
                    {(['S', 'O', 'F', 'C', 'T'] as RiskCategory[]).map((k) => (
                      <option key={k} value={k}>
                        [{k}] {RISK_CATEGORY_META[k].labelTh}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  ปัจจัยความเสี่ยง / ประเด็นความเสี่ยง *
                </label>
                <textarea
                  rows={2}
                  required
                  value={riskDraft.title}
                  onChange={(e) => setRiskDraft({ ...riskDraft, title: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">วัตถุประสงค์ / เป้าหมาย</label>
                  <textarea
                    rows={2}
                    value={riskDraft.objective}
                    onChange={(e) => setRiskDraft({ ...riskDraft, objective: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">สาเหตุของความเสี่ยง</label>
                  <textarea
                    rows={2}
                    value={riskDraft.rootCause}
                    onChange={(e) => setRiskDraft({ ...riskDraft, rootCause: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                  />
                </div>
              </div>

              {/* Risk Scoring */}
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 space-y-3">
                <h3 className="text-xs font-semibold text-slate-800">
                  การประเมินระดับความเสี่ยง (โอกาส L 1–5 × ผลกระทบ I 1–5)
                </h3>
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">ความเสี่ยงก่อนควบคุม (Inherent)</span>
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {getRiskScore(riskDraft.inherentLikelihood, riskDraft.inherentImpact)} (
                        {
                          RISK_LEVEL_META[
                            getRiskLevel(
                              getRiskScore(riskDraft.inherentLikelihood, riskDraft.inherentImpact)
                            )
                          ].labelTh
                        }
                        )
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500">โอกาส (L)</label>
                        <select
                          value={riskDraft.inherentLikelihood}
                          onChange={(e) =>
                            setRiskDraft({
                              ...riskDraft,
                              inherentLikelihood: Number(e.target.value),
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">ผลกระทบ (I)</label>
                        <select
                          value={riskDraft.inherentImpact}
                          onChange={(e) =>
                            setRiskDraft({
                              ...riskDraft,
                              inherentImpact: Number(e.target.value),
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-md border border-slate-200 bg-white p-3">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-700">ความเสี่ยงคงเหลือ (Residual)</span>
                      <span className="font-mono font-semibold text-blue-700 tabular-nums">
                        {getRiskScore(riskDraft.residualLikelihood, riskDraft.residualImpact)} (
                        {
                          RISK_LEVEL_META[
                            getRiskLevel(
                              getRiskScore(riskDraft.residualLikelihood, riskDraft.residualImpact)
                            )
                          ].labelTh
                        }
                        )
                      </span>
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] text-slate-500">โอกาส (L)</label>
                        <select
                          value={riskDraft.residualLikelihood}
                          onChange={(e) =>
                            setRiskDraft({
                              ...riskDraft,
                              residualLikelihood: Number(e.target.value),
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] text-slate-500">ผลกระทบ (I)</label>
                        <select
                          value={riskDraft.residualImpact}
                          onChange={(e) =>
                            setRiskDraft({
                              ...riskDraft,
                              residualImpact: Number(e.target.value),
                            })
                          }
                          className="mt-0.5 w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs"
                        >
                          {[1, 2, 3, 4, 5].map((n) => (
                            <option key={n} value={n}>
                              {n}
                            </option>
                          ))}
                        </select>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  แผนบริหารจัดการความเสี่ยง / มาตรการควบคุม
                </label>
                <textarea
                  rows={2}
                  value={riskDraft.mitigationPlan}
                  onChange={(e) => setRiskDraft({ ...riskDraft, mitigationPlan: e.target.value })}
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">ตัวชี้วัด (KRI / KPI)</label>
                  <input
                    type="text"
                    value={riskDraft.kri}
                    onChange={(e) => setRiskDraft({ ...riskDraft, kri: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">หน่วยงาน</label>
                  <input
                    type="text"
                    value={riskDraft.department}
                    onChange={(e) => setRiskDraft({ ...riskDraft, department: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">ผู้รับผิดชอบ</label>
                  <input
                    type="text"
                    value={riskDraft.owner}
                    onChange={(e) => setRiskDraft({ ...riskDraft, owner: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              {/* Quarterly Targets & Statuses */}
              <div className="space-y-3 rounded-lg border border-slate-200 p-4">
                <h3 className="text-xs font-semibold text-slate-800">
                  เป้าหมายและสถานะรายไตรมาส ปี 2570
                </h3>
                <div className="space-y-2.5">
                  {QUARTERS.map((q) => (
                    <div key={q} className="grid grid-cols-1 gap-2 sm:grid-cols-[72px_1fr_150px] sm:items-center">
                      <span className="font-mono text-xs font-semibold text-slate-700">{q}/2570</span>
                      <input
                        type="text"
                        value={riskDraft.quarterTargets[q]}
                        onChange={(e) =>
                          setRiskDraft({
                            ...riskDraft,
                            quarterTargets: { ...riskDraft.quarterTargets, [q]: e.target.value },
                          })
                        }
                        className="rounded-md border border-slate-300 px-2.5 py-1.5 text-xs text-slate-900"
                        placeholder={`เป้าหมาย ${q}`}
                      />
                      <select
                        value={riskDraft.quarterStatuses[q]}
                        onChange={(e) =>
                          setRiskDraft({
                            ...riskDraft,
                            quarterStatuses: {
                              ...riskDraft.quarterStatuses,
                              [q]: e.target.value as PlanStatus,
                            },
                          })
                        }
                        className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-xs font-medium text-slate-800"
                      >
                        {(['not_started', 'in_progress', 'completed', 'delayed'] as PlanStatus[]).map(
                          (st) => (
                            <option key={st} value={st}>
                              {STATUS_META[st].shortTh}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                  ))}
                </div>
              </div>

              {/* Overall Progress & Status */}
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <label htmlFor="risk-progress-range">ความคืบหน้าโดยรวม</label>
                    <span className="font-mono font-semibold text-blue-700 tabular-nums">
                      {riskDraft.progress}%
                    </span>
                  </div>
                  <input
                    id="risk-progress-range"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={riskDraft.progress}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setRiskDraft({
                        ...riskDraft,
                        progress: val,
                        status: val >= 100 ? 'completed' : riskDraft.status === 'completed' ? 'in_progress' : riskDraft.status,
                      });
                    }}
                    className="mt-2 w-full accent-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">สถานะแผนรวม</label>
                  <select
                    value={riskDraft.status}
                    onChange={(e) =>
                      setRiskDraft({ ...riskDraft, status: e.target.value as PlanStatus })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    {(['not_started', 'in_progress', 'completed', 'delayed'] as PlanStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {STATUS_META[st].labelTh}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700">
                    เอกสารหลักฐานอ้างอิง / หมายเหตุ
                  </label>
                  <input
                    type="text"
                    value={riskDraft.evidenceUrl ?? ''}
                    onChange={(e) => setRiskDraft({ ...riskDraft, evidenceUrl: e.target.value })}
                    placeholder="ระบุชื่อไฟล์ ลิงก์เอกสาร หรือเลขที่บันทึกข้อความ"
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                  />
                </div>
              </div>
            </>
          )}

          {controlDraft && (
            <>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">รหัสควบคุมภายใน</label>
                  <input
                    type="text"
                    required
                    value={controlDraft.code}
                    onChange={(e) => setControlDraft({ ...controlDraft, code: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 font-mono text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">แบบฟอร์ม (ปค.)</label>
                  <input
                    type="text"
                    value={controlDraft.formRef}
                    onChange={(e) => setControlDraft({ ...controlDraft, formRef: e.target.value })}
                    placeholder="ปค.4 / ปค.5"
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">องค์ประกอบ COSO</label>
                  <select
                    value={controlDraft.cosoComponent}
                    onChange={(e) =>
                      setControlDraft({
                        ...controlDraft,
                        cosoComponent: e.target.value as CosoComponent,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    {(['CE', 'RA', 'CA', 'IC', 'MA'] as CosoComponent[]).map((k) => (
                      <option key={k} value={k}>
                        {COSO_META[k].number}. {COSO_META[k].labelTh}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  ภารกิจ / กระบวนงาน *
                </label>
                <textarea
                  rows={2}
                  required
                  value={controlDraft.processName}
                  onChange={(e) =>
                    setControlDraft({ ...controlDraft, processName: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  จุดอ่อน / ความเสี่ยงที่ยังมีอยู่
                </label>
                <textarea
                  rows={2}
                  value={controlDraft.controlGap}
                  onChange={(e) =>
                    setControlDraft({ ...controlDraft, controlGap: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700">
                  กิจกรรมการควบคุมภายในที่กำหนด / แผนปรับปรุง (ปค.5) *
                </label>
                <textarea
                  rows={2}
                  required
                  value={controlDraft.controlActivity}
                  onChange={(e) =>
                    setControlDraft({ ...controlDraft, controlActivity: e.target.value })
                  }
                  className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    วิธีการและความถี่การควบคุม
                  </label>
                  <input
                    type="text"
                    value={controlDraft.controlMethod}
                    onChange={(e) =>
                      setControlDraft({ ...controlDraft, controlMethod: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">เอกสารหลักฐาน</label>
                  <input
                    type="text"
                    value={controlDraft.evidence}
                    onChange={(e) =>
                      setControlDraft({ ...controlDraft, evidence: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700">หน่วยงาน</label>
                  <input
                    type="text"
                    value={controlDraft.department}
                    onChange={(e) =>
                      setControlDraft({ ...controlDraft, department: e.target.value })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">ผู้รับผิดชอบ</label>
                  <input
                    type="text"
                    value={controlDraft.owner}
                    onChange={(e) => setControlDraft({ ...controlDraft, owner: e.target.value })}
                    className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">ไตรมาสกำหนดเสร็จ</label>
                  <select
                    value={controlDraft.targetQuarter}
                    onChange={(e) =>
                      setControlDraft({
                        ...controlDraft,
                        targetQuarter: e.target.value as QuarterKey,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900"
                  >
                    {QUARTERS.map((q) => (
                      <option key={q} value={q}>
                        {q}/2570
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-3">
                <div>
                  <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                    <label htmlFor="control-progress-range">ความคืบหน้า</label>
                    <span className="font-mono font-semibold text-blue-700 tabular-nums">
                      {controlDraft.progress}%
                    </span>
                  </div>
                  <input
                    id="control-progress-range"
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={controlDraft.progress}
                    onChange={(e) => {
                      const val = Number(e.target.value);
                      setControlDraft({
                        ...controlDraft,
                        progress: val,
                        status: val >= 100 ? 'completed' : controlDraft.status === 'completed' ? 'in_progress' : controlDraft.status,
                      });
                    }}
                    className="mt-2 w-full accent-blue-700"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">สถานะ</label>
                  <select
                    value={controlDraft.status}
                    onChange={(e) =>
                      setControlDraft({ ...controlDraft, status: e.target.value as PlanStatus })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
                  >
                    {(['not_started', 'in_progress', 'completed', 'delayed'] as PlanStatus[]).map(
                      (st) => (
                        <option key={st} value={st}>
                          {STATUS_META[st].labelTh}
                        </option>
                      )
                    )}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700">ผลการประเมินความเพียงพอ</label>
                  <select
                    value={controlDraft.effectiveness}
                    onChange={(e) =>
                      setControlDraft({
                        ...controlDraft,
                        effectiveness: e.target.value as ControlEffectiveness,
                      })
                    }
                    className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-900"
                  >
                    <option value="adequate">เพียงพอ / เหมาะสม</option>
                    <option value="needs_improvement">ต้องปรับปรุง</option>
                    <option value="pending">รอประเมินผล</option>
                  </select>
                </div>
              </div>
            </>
          )}

          {/* Tracking Log History */}
          {!target.isNew && (
            <div className="space-y-3 rounded-lg border border-slate-200 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-800">
                <History className="h-4 w-4 text-slate-500" />
                <span>บันทึกผลการติดตามความคืบหน้า</span>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-[90px_1fr]">
                <select
                  value={logQuarter}
                  onChange={(e) => setLogQuarter(e.target.value as QuarterKey)}
                  className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                >
                  {QUARTERS.map((q) => (
                    <option key={q} value={q}>
                      {q}/2570
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={logNote}
                  onChange={(e) => setLogNote(e.target.value)}
                  placeholder="ระบุความคืบหน้า ปัญหาอุปสรรค หรือผลการดำเนินงาน..."
                  className="rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
              </div>
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                <input
                  type="text"
                  value={logEvidence}
                  onChange={(e) => setLogEvidence(e.target.value)}
                  placeholder="เอกสารอ้างอิงเพิ่มเติม (ถ้ามี)"
                  className="flex-1 rounded-md border border-slate-300 px-3 py-1.5 text-xs text-slate-900"
                />
                <button
                  type="button"
                  onClick={handleAddTrackingLog}
                  className="inline-flex items-center justify-center gap-1 rounded-md border border-slate-300 bg-slate-50 px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  <Plus className="h-3.5 w-3.5" />
                  เพิ่มบันทึก
                </button>
              </div>

              {(riskDraft?.updates ?? controlDraft?.updates ?? []).length > 0 && (
                <div className="mt-3 divide-y divide-slate-100 border-t border-slate-100 pt-2">
                  {(riskDraft?.updates ?? controlDraft?.updates ?? []).map((u) => (
                    <div key={u.id} className="py-2 text-xs">
                      <div className="flex items-center justify-between text-slate-500 tabular-nums">
                        <span>
                          {u.date} · {u.quarter}/2570 · {u.author}
                        </span>
                        <span className="font-mono font-medium text-slate-700">{u.progress}%</span>
                      </div>
                      <p className="mt-1 text-slate-800">{u.note}</p>
                      {u.evidence && (
                        <p className="mt-0.5 text-[11px] text-blue-700">หลักฐาน: {u.evidence}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </form>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            {!target.isNew && (
              confirmDelete ? (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      if (riskDraft) onDeleteRisk(riskDraft.id);
                      if (controlDraft) onDeleteControl(controlDraft.id);
                      onClose();
                    }}
                    className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-red-700"
                  >
                    ยืนยันลบรายการ
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="text-xs text-slate-600 hover:underline"
                  >
                    ยกเลิก
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ลบรายการนี้
                </button>
              )
            )}
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              ปิด
            </button>
            <button
              type="submit"
              form="detail-drawer-form"
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              บันทึกการเปลี่ยนแปลง
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
