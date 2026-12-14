import React, { useEffect, useState } from 'react';
import {
  CalendarClock,
  Download,
  FileSpreadsheet,
  LayoutDashboard,
  Menu,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Upload,
  X,
} from 'lucide-react';
import { DetailDrawer, type DrawerTarget } from './rmic/components/DetailDrawer';
import { ExcelImportModal } from './rmic/components/ExcelImportModal';
import { ExecutiveOverview } from './rmic/components/ExecutiveOverview';
import { InternalControlView } from './rmic/components/InternalControlView';
import { QuarterlyTimelineView } from './rmic/components/QuarterlyTimelineView';
import { RiskRegisterView } from './rmic/components/RiskRegisterView';
import { downloadExcelTemplate, exportWorkspaceToExcel } from './rmic/excelEngine';
import { loadWorkspaceData, resetWorkspaceToSample, saveWorkspaceData } from './rmic/storage';
import type {
  InternalControlItem,
  PlanStatus,
  QuarterKey,
  RiskItem,
  RmicWorkspaceData,
} from './rmic/types';

type ActiveTab = 'overview' | 'risks' | 'controls' | 'timeline';

const TAB_LABELS: Record<ActiveTab, string> = {
  overview: 'ภาพรวมผู้บริหาร',
  risks: 'แผนบริหารความเสี่ยง',
  controls: 'ระบบควบคุมภายใน (ปค.4/ปค.5)',
  timeline: 'ติดตามรายไตรมาส 2570',
};

export default function App() {
  const [workspace, setWorkspace] = useState<RmicWorkspaceData>(() => loadWorkspaceData());
  const [activeTab, setActiveTab] = useState<ActiveTab>('overview');
  const [drawerTarget, setDrawerTarget] = useState<DrawerTarget>(null);
  const [importOpen, setImportOpen] = useState<boolean>(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState<boolean>(false);
  const [confirmReset, setConfirmReset] = useState<boolean>(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    saveWorkspaceData(workspace);
  }, [workspace]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 4000);
  };

  const handleImportComplete = ({
    fileName,
    mode,
    risks,
    controls,
  }: {
    fileName: string;
    mode: 'replace' | 'append';
    risks: RiskItem[];
    controls: InternalControlItem[];
  }) => {
    const now = new Date().toISOString();
    setWorkspace((prev) => ({
      metadata: {
        ...prev.metadata,
        organizationName: fileName.replace(/\.(xlsx|xls|csv)$/i, ''),
        sourceFileName: fileName,
        lastImportedAt: now,
        lastUpdatedAt: now,
      },
      risks:
        mode === 'replace'
          ? risks.length > 0
            ? risks
            : prev.risks
          : [...prev.risks, ...risks],
      controls:
        mode === 'replace'
          ? controls.length > 0
            ? controls
            : prev.controls
          : [...prev.controls, ...controls],
    }));

    if (risks.length > 0 && controls.length === 0) {
      setActiveTab('risks');
    } else if (controls.length > 0 && risks.length === 0) {
      setActiveTab('controls');
    }
    showToast(
      `นำเข้าข้อมูลสำเร็จ: ความเสี่ยง ${risks.length} รายการ · ควบคุมภายใน ${controls.length} รายการ`
    );
  };

  const handleSaveRisk = (updated: RiskItem) => {
    setWorkspace((prev) => {
      const exists = prev.risks.some((r) => r.id === updated.id);
      const nextRisks = exists
        ? prev.risks.map((r) => (r.id === updated.id ? updated : r))
        : [updated, ...prev.risks];
      return {
        ...prev,
        metadata: { ...prev.metadata, lastUpdatedAt: new Date().toISOString() },
        risks: nextRisks,
      };
    });
    showToast(`บันทึกข้อมูล ${updated.code} เรียบร้อยแล้ว`);
  };

  const handleDeleteRisk = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      metadata: { ...prev.metadata, lastUpdatedAt: new Date().toISOString() },
      risks: prev.risks.filter((r) => r.id !== id),
    }));
    showToast('ลบรายการความเสี่ยงเรียบร้อยแล้ว');
  };

  const handleSaveControl = (updated: InternalControlItem) => {
    setWorkspace((prev) => {
      const exists = prev.controls.some((c) => c.id === updated.id);
      const nextControls = exists
        ? prev.controls.map((c) => (c.id === updated.id ? updated : c))
        : [updated, ...prev.controls];
      return {
        ...prev,
        metadata: { ...prev.metadata, lastUpdatedAt: new Date().toISOString() },
        controls: nextControls,
      };
    });
    showToast(`บันทึกข้อมูล ${updated.code} เรียบร้อยแล้ว`);
  };

  const handleDeleteControl = (id: string) => {
    setWorkspace((prev) => ({
      ...prev,
      metadata: { ...prev.metadata, lastUpdatedAt: new Date().toISOString() },
      controls: prev.controls.filter((c) => c.id !== id),
    }));
    showToast('ลบรายการควบคุมภายในเรียบร้อยแล้ว');
  };

  const handleQuickQuarterStatus = (
    riskId: string,
    quarter: QuarterKey,
    nextStatus: PlanStatus
  ) => {
    setWorkspace((prev) => ({
      ...prev,
      metadata: { ...prev.metadata, lastUpdatedAt: new Date().toISOString() },
      risks: prev.risks.map((r) => {
        if (r.id !== riskId) return r;
        const nextQuarterStatuses = { ...r.quarterStatuses, [quarter]: nextStatus };
        const completedCount = (['Q1', 'Q2', 'Q3', 'Q4'] as QuarterKey[]).filter(
          (q) => nextQuarterStatuses[q] === 'completed'
        ).length;
        const inProgressCount = (['Q1', 'Q2', 'Q3', 'Q4'] as QuarterKey[]).filter(
          (q) => nextQuarterStatuses[q] === 'in_progress'
        ).length;
        const hasDelayed = (['Q1', 'Q2', 'Q3', 'Q4'] as QuarterKey[]).some(
          (q) => nextQuarterStatuses[q] === 'delayed'
        );
        const computedProgress = Math.min(100, completedCount * 25 + inProgressCount * 10);
        const computedStatus: PlanStatus =
          completedCount === 4
            ? 'completed'
            : hasDelayed
              ? 'delayed'
              : computedProgress > 0
                ? 'in_progress'
                : 'not_started';
        return {
          ...r,
          quarterStatuses: nextQuarterStatuses,
          progress: computedProgress,
          status: computedStatus,
          updatedAt: new Date().toISOString(),
        };
      }),
    }));
  };

  const handleCreateRisk = () => {
    const nextNum = workspace.risks.length + 1;
    const newRisk: RiskItem = {
      id: `rm-${Date.now()}`,
      code: `RM-2570-${String(nextNum).padStart(2, '0')}`,
      title: '',
      category: 'O',
      objective: '',
      rootCause: '',
      inherentLikelihood: 3,
      inherentImpact: 4,
      residualLikelihood: 2,
      residualImpact: 3,
      targetLikelihood: 1,
      targetImpact: 2,
      mitigationPlan: '',
      kri: '',
      owner: '',
      department: '',
      quarterTargets: { Q1: '', Q2: '', Q3: '', Q4: '' },
      quarterStatuses: {
        Q1: 'not_started',
        Q2: 'not_started',
        Q3: 'not_started',
        Q4: 'not_started',
      },
      progress: 0,
      status: 'not_started',
      updates: [],
      updatedAt: new Date().toISOString(),
    };
    setDrawerTarget({ kind: 'risk', item: newRisk, isNew: true });
  };

  const handleCreateControl = () => {
    const nextNum = workspace.controls.length + 1;
    const newControl: InternalControlItem = {
      id: `ic-${Date.now()}`,
      code: `IC-2570-${String(nextNum).padStart(2, '0')}`,
      formRef: 'ปค.5',
      processName: '',
      cosoComponent: 'CA',
      controlGap: '',
      controlActivity: '',
      controlMethod: 'สอบทานรายไตรมาส',
      evidence: '',
      owner: '',
      department: '',
      targetQuarter: 'Q2',
      quarterStatuses: {
        Q1: 'not_started',
        Q2: 'not_started',
        Q3: 'not_started',
        Q4: 'not_started',
      },
      progress: 0,
      status: 'not_started',
      effectiveness: 'pending',
      updates: [],
      updatedAt: new Date().toISOString(),
    };
    setDrawerTarget({ kind: 'control', item: newControl, isNew: true });
  };

  const navItems: { id: ActiveTab; label: string; icon: React.ReactNode; count?: number }[] = [
    {
      id: 'overview',
      label: 'ภาพรวมผู้บริหาร',
      icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
    },
    {
      id: 'risks',
      label: 'แผนบริหารความเสี่ยง',
      icon: <ShieldAlert className="h-4 w-4 shrink-0" />,
      count: workspace.risks.length,
    },
    {
      id: 'controls',
      label: 'ระบบควบคุมภายใน',
      icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
      count: workspace.controls.length,
    },
    {
      id: 'timeline',
      label: 'ไทม์ไลน์รายไตรมาส',
      icon: <CalendarClock className="h-4 w-4 shrink-0" />,
    },
  ];

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden w-64 shrink-0 flex-col border-r border-slate-200 bg-white lg:flex">
        <div className="flex h-16 items-center border-b border-slate-200 px-5">
          <span className="text-sm font-bold tracking-tight text-slate-900 whitespace-nowrap">
            RM & IC Tracker 2570
          </span>
        </div>

        <nav className="flex-1 space-y-1 p-3" aria-label="เมนูหลัก">
          {navItems.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-left text-xs font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-blue-50 text-blue-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  {item.icon}
                  <span>{item.label}</span>
                </span>
                {item.count !== undefined && (
                  <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={() => exportWorkspaceToExcel(workspace)}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <Download className="h-4 w-4 text-slate-500 shrink-0" />
            <span>ส่งออกเป็น Excel (.xlsx)</span>
          </button>
          <button
            type="button"
            onClick={downloadExcelTemplate}
            className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
          >
            <FileSpreadsheet className="h-4 w-4 text-slate-500 shrink-0" />
            <span>ดาวน์โหลดไฟล์ตัวอย่าง</span>
          </button>
          {confirmReset ? (
            <div className="flex items-center justify-between rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs">
              <button
                type="button"
                onClick={() => {
                  setWorkspace(resetWorkspaceToSample());
                  setConfirmReset(false);
                  showToast('รีเซ็ตกลับเป็นชุดข้อมูลตัวอย่างแล้ว');
                }}
                className="font-semibold text-red-700 hover:underline"
              >
                ยืนยันรีเซ็ต
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-slate-600 hover:underline"
              >
                ยกเลิก
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 whitespace-nowrap"
            >
              <RotateCcw className="h-4 w-4 shrink-0" />
              <span>รีเซ็ตชุดข้อมูลตัวอย่าง</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex h-14 items-center justify-between border-b border-slate-200 px-4">
              <span className="text-sm font-bold text-slate-900">RM & IC Tracker 2570</span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                aria-label="ปิดเมนู"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 p-3">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-3 py-2.5 text-xs font-medium ${
                      active ? 'bg-blue-50 text-blue-700' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      {item.icon}
                      <span>{item.label}</span>
                    </span>
                    {item.count !== undefined && (
                      <span className="font-mono text-xs tabular-nums">{item.count}</span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="space-y-1.5 border-t border-slate-200 p-3">
              <button
                type="button"
                onClick={() => {
                  exportWorkspaceToExcel(workspace);
                  setMobileMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <Download className="h-4 w-4 text-slate-500" />
                <span>ส่งออกเป็น Excel (.xlsx)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  downloadExcelTemplate();
                  setMobileMenuOpen(false);
                }}
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
              >
                <FileSpreadsheet className="h-4 w-4 text-slate-500" />
                <span>ดาวน์โหลดไฟล์ตัวอย่าง</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-4 border-b border-slate-200 bg-white px-4 sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="เปิดเมนู"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-slate-500 truncate">
                <span>แผนบริหารความเสี่ยงและการควบคุมภายใน ปี 2570</span>
                <span aria-hidden="true">/</span>
                <span className="font-medium text-slate-800">{TAB_LABELS[activeTab]}</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            <button
              type="button"
              onClick={() => exportWorkspaceToExcel(workspace)}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              ส่งออก .xlsx
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              นำเข้า Excel
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="mx-auto w-full max-w-[1280px] flex-1 p-4 sm:p-6 lg:p-8">
          {toastMessage && (
            <div className="mb-4 flex items-center justify-between rounded-lg border border-blue-200 bg-blue-50 px-4 py-2.5 text-xs font-medium text-blue-900">
              <span>{toastMessage}</span>
              <button
                type="button"
                onClick={() => setToastMessage(null)}
                className="ml-4 text-blue-700 hover:underline"
              >
                ปิด
              </button>
            </div>
          )}

          {activeTab === 'overview' && (
            <ExecutiveOverview
              metadata={workspace.metadata}
              risks={workspace.risks}
              controls={workspace.controls}
              onSelectRisk={(risk) => setDrawerTarget({ kind: 'risk', item: risk })}
              onSelectControl={(control) => setDrawerTarget({ kind: 'control', item: control })}
              onNavigateTab={(tab) => setActiveTab(tab)}
              onOpenImport={() => setImportOpen(true)}
            />
          )}

          {activeTab === 'risks' && (
            <RiskRegisterView
              risks={workspace.risks}
              onSelectRisk={(risk) => setDrawerTarget({ kind: 'risk', item: risk })}
              onCreateRisk={handleCreateRisk}
              onOpenImport={() => setImportOpen(true)}
              onQuickQuarterStatus={handleQuickQuarterStatus}
            />
          )}

          {activeTab === 'controls' && (
            <InternalControlView
              controls={workspace.controls}
              onSelectControl={(control) => setDrawerTarget({ kind: 'control', item: control })}
              onCreateControl={handleCreateControl}
              onOpenImport={() => setImportOpen(true)}
            />
          )}

          {activeTab === 'timeline' && (
            <QuarterlyTimelineView
              metadata={workspace.metadata}
              risks={workspace.risks}
              controls={workspace.controls}
              onToggleCalendarMode={(mode) =>
                setWorkspace((prev) => ({
                  ...prev,
                  metadata: { ...prev.metadata, calendarMode: mode },
                }))
              }
              onSelectRisk={(risk) => setDrawerTarget({ kind: 'risk', item: risk })}
              onSelectControl={(control) => setDrawerTarget({ kind: 'control', item: control })}
              onQuickRiskQuarterStatus={handleQuickQuarterStatus}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <ExcelImportModal
        isOpen={importOpen}
        onClose={() => setImportOpen(false)}
        onImportComplete={handleImportComplete}
      />

      <DetailDrawer
        target={drawerTarget}
        onClose={() => setDrawerTarget(null)}
        onSaveRisk={handleSaveRisk}
        onDeleteRisk={handleDeleteRisk}
        onSaveControl={handleSaveControl}
        onDeleteControl={handleDeleteControl}
      />
    </div>
  );
}
