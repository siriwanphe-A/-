import React, { useState } from 'react';
import {
  AlertCircle,
  Check,
  Download,
  FileSpreadsheet,
  Upload,
  X,
} from 'lucide-react';
import {
  autoMapControlColumns,
  autoMapRiskColumns,
  buildControlItemsFromSheet,
  buildRiskItemsFromSheet,
  downloadExcelTemplate,
  extractTableFromMatrix,
  parseExcelWorkbook,
  type ControlColumnMapping,
  type ParsedSheetData,
  type RiskColumnMapping,
  type SheetImportTarget,
} from '../excelEngine';
import type { InternalControlItem, RiskItem } from '../types';

interface ExcelImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  onImportComplete: (payload: {
    fileName: string;
    mode: 'replace' | 'append';
    risks: RiskItem[];
    controls: InternalControlItem[];
  }) => void;
}

interface SheetConfig {
  sheet: ParsedSheetData;
  target: SheetImportTarget;
  headerRowIndex: number;
  riskMapping: RiskColumnMapping;
  controlMapping: ControlColumnMapping;
}

export const ExcelImportModal: React.FC<ExcelImportModalProps> = ({
  isOpen,
  onClose,
  onImportComplete,
}) => {
  const [fileName, setFileName] = useState<string>('');
  const [sheets, setSheets] = useState<SheetConfig[]>([]);
  const [activeIdx, setActiveIdx] = useState<number>(0);
  const [importMode, setImportMode] = useState<'replace' | 'append'>('replace');
  const [isParsing, setIsParsing] = useState<boolean>(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState<boolean>(false);

  if (!isOpen) return null;

  const handleFile = async (file: File) => {
    setErrorMsg(null);
    setIsParsing(true);
    try {
      const parsed = await parseExcelWorkbook(file);
      if (parsed.length === 0) {
        setErrorMsg('ไม่พบชีทข้อมูลในไฟล์ที่เลือก กรุณาตรวจสอบไฟล์ Excel อีกครั้ง');
        setIsParsing(false);
        return;
      }
      const configs: SheetConfig[] = parsed.map((sheet) => ({
        sheet,
        target: sheet.suggestedTarget,
        headerRowIndex: sheet.headerRowIndex,
        riskMapping: autoMapRiskColumns(sheet.headers),
        controlMapping: autoMapControlColumns(sheet.headers),
      }));
      setFileName(file.name);
      setSheets(configs);
      setActiveIdx(0);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? `ไม่สามารถอ่านไฟล์ Excel ได้: ${err.message}`
          : 'เกิดข้อผิดพลาดในการอ่านไฟล์ Excel'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const updateSheetHeaderRow = (idx: number, newRowIndex: number) => {
    setSheets((prev) =>
      prev.map((cfg, i) => {
        if (i !== idx) return cfg;
        const clamped = Math.max(0, Math.min(cfg.sheet.rawMatrix.length - 1, newRowIndex));
        const { headers, rows } = extractTableFromMatrix(cfg.sheet.rawMatrix, clamped);
        return {
          ...cfg,
          headerRowIndex: clamped,
          sheet: { ...cfg.sheet, headerRowIndex: clamped, headers, rows },
          riskMapping: autoMapRiskColumns(headers),
          controlMapping: autoMapControlColumns(headers),
        };
      })
    );
  };

  const handleConfirmImport = () => {
    const importedRisks: RiskItem[] = [];
    const importedControls: InternalControlItem[] = [];

    for (const cfg of sheets) {
      if (cfg.target === 'risk') {
        importedRisks.push(...buildRiskItemsFromSheet(cfg.sheet.rows, cfg.riskMapping));
      } else if (cfg.target === 'control') {
        importedControls.push(...buildControlItemsFromSheet(cfg.sheet.rows, cfg.controlMapping));
      }
    }

    if (importedRisks.length === 0 && importedControls.length === 0) {
      setErrorMsg('กรุณาเลือกอย่างน้อย 1 ชีทเป็นแผนบริหารความเสี่ยงหรือระบบควบคุมภายในที่มีแถวข้อมูล');
      return;
    }

    onImportComplete({
      fileName,
      mode: importMode,
      risks: importedRisks,
      controls: importedControls,
    });
    onClose();
  };

  const activeConfig = sheets[activeIdx];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="excel-import-title"
    >
      <div className="flex max-h-[90vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div className="flex items-center gap-3">
            <FileSpreadsheet className="h-5 w-5 text-blue-700" />
            <div>
              <h2 id="excel-import-title" className="text-base font-semibold text-slate-900">
                นำเข้าข้อมูลจากไฟล์ Excel (.xlsx / .xls / .csv)
              </h2>
              <p className="text-xs text-slate-500">
                รองรับหลายชีทในไฟล์เดียว และจับคู่หัวตารางภาษาไทย/อังกฤษให้อัตโนมัติ
              </p>
            </div>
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

        {/* Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-6">
          {/* Dropzone */}
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files?.[0];
              if (f) void handleFile(f);
            }}
            className={`flex flex-col items-center justify-center rounded-lg border-2 border-dashed px-6 py-7 text-center transition-colors ${
              isDragging
                ? 'border-blue-600 bg-blue-50'
                : 'border-slate-300 bg-slate-50 hover:border-slate-400'
            }`}
          >
            <Upload className="h-7 w-7 text-slate-500" />
            <p className="mt-2 text-sm font-medium text-slate-900">
              {fileName ? `ไฟล์ที่เลือก: ${fileName}` : 'ลากไฟล์ Excel มาวางที่นี่ หรือเลือกไฟล์จากเครื่อง'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              รองรับไฟล์ .xlsx, .xls และ .csv (ประมวลผลบนเบราว์เซอร์ ปลอดภัย ข้อมูลไม่ออกจากเครื่อง)
            </p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 whitespace-nowrap">
                <Upload className="h-3.5 w-3.5" />
                {isParsing ? 'กำลังอ่านไฟล์...' : 'เลือกไฟล์ Excel'}
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) void handleFile(f);
                  }}
                />
              </label>
              <button
                type="button"
                onClick={downloadExcelTemplate}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                ดาวน์โหลดไฟล์ตัวอย่าง (.xlsx)
              </button>
            </div>
          </div>

          {errorMsg && (
            <div className="flex items-center gap-2.5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-xs font-medium text-red-700">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Parsed Sheets Config */}
          {sheets.length > 0 && activeConfig && (
            <div className="space-y-4">
              {/* Sheet selector tabs */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {sheets.map((cfg, idx) => (
                    <button
                      key={cfg.sheet.sheetName}
                      type="button"
                      onClick={() => setActiveIdx(idx)}
                      className={`rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                        activeIdx === idx
                          ? 'border-blue-700 bg-blue-50 text-blue-700'
                          : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      {cfg.sheet.sheetName} ({cfg.sheet.rows.length} แถว)
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">รูปแบบการนำเข้า:</span>
                  <select
                    value={importMode}
                    onChange={(e) => setImportMode(e.target.value as 'replace' | 'append')}
                    className="rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800"
                  >
                    <option value="replace">แทนที่ข้อมูลเดิมทั้งหมด</option>
                    <option value="append">เพิ่มต่อท้ายข้อมูลเดิม</option>
                  </select>
                </div>
              </div>

              {/* Target & Header Row Control */}
              <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    ประเภทข้อมูลของชีท “{activeConfig.sheet.sheetName}”
                  </label>
                  <select
                    value={activeConfig.target}
                    onChange={(e) => {
                      const val = e.target.value as SheetImportTarget;
                      setSheets((prev) =>
                        prev.map((c, i) => (i === activeIdx ? { ...c, target: val } : c))
                      );
                    }}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    <option value="risk">แผนบริหารความเสี่ยง (Risk Register)</option>
                    <option value="control">ระบบควบคุมภายใน (ปค.4 / ปค.5)</option>
                    <option value="ignore">ข้ามชีทนี้ (ไม่นำเข้า)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700">
                    แถวที่เป็นหัวตาราง (Header Row)
                  </label>
                  <select
                    value={activeConfig.headerRowIndex}
                    onChange={(e) => updateSheetHeaderRow(activeIdx, Number(e.target.value))}
                    className="mt-1.5 w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900"
                  >
                    {activeConfig.sheet.rawMatrix.slice(0, 12).map((row, rIdx) => {
                      const preview = row.filter(Boolean).slice(0, 4).join(' | ');
                      return (
                        <option key={rIdx} value={rIdx}>
                          แถวที่ {rIdx + 1}: {preview || '(แถวว่าง)'}
                        </option>
                      );
                    })}
                  </select>
                </div>
              </div>

              {/* Column Mapping */}
              {activeConfig.target !== 'ignore' && (
                <div className="space-y-3">
                  <h3 className="text-xs font-semibold text-slate-800">
                    จับคู่คอลัมน์จาก Excel เข้ากับฟิลด์ในระบบ
                  </h3>
                  {activeConfig.target === 'risk' ? (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {(
                        [
                          ['code', 'รหัสความเสี่ยง'],
                          ['title', 'ปัจจัย/ชื่อความเสี่ยง *'],
                          ['category', 'ประเภท/ด้าน'],
                          ['inherentLikelihood', 'โอกาส (ก่อนควบคุม)'],
                          ['inherentImpact', 'ผลกระทบ (ก่อนควบคุม)'],
                          ['residualLikelihood', 'โอกาส (คงเหลือ)'],
                          ['residualImpact', 'ผลกระทบ (คงเหลือ)'],
                          ['mitigationPlan', 'แผนจัดการ/มาตรการ'],
                          ['kri', 'ตัวชี้วัด (KRI/KPI)'],
                          ['owner', 'ผู้รับผิดชอบ'],
                          ['department', 'หน่วยงาน'],
                          ['progress', 'ความคืบหน้า (%)'],
                          ['status', 'สถานะ'],
                          ['q1', 'เป้าหมาย Q1'],
                          ['q2', 'เป้าหมาย Q2'],
                          ['q3', 'เป้าหมาย Q3'],
                          ['q4', 'เป้าหมาย Q4'],
                          ['notes', 'หมายเหตุ'],
                        ] as [keyof RiskColumnMapping, string][]
                      ).map(([fieldKey, label]) => (
                        <div key={fieldKey}>
                          <label className="block text-[11px] font-medium text-slate-600">
                            {label}
                          </label>
                          <select
                            value={activeConfig.riskMapping[fieldKey]}
                            onChange={(e) => {
                              const v = e.target.value;
                              setSheets((prev) =>
                                prev.map((c, i) =>
                                  i === activeIdx
                                    ? {
                                        ...c,
                                        riskMapping: { ...c.riskMapping, [fieldKey]: v },
                                      }
                                    : c
                                )
                              );
                            }}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">-- ไม่ระบุ --</option>
                            {activeConfig.sheet.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                      {(
                        [
                          ['code', 'รหัสควบคุม'],
                          ['formRef', 'แบบฟอร์ม (ปค.4/ปค.5)'],
                          ['cosoComponent', 'องค์ประกอบ COSO'],
                          ['processName', 'ภารกิจ/กระบวนงาน *'],
                          ['controlGap', 'จุดอ่อน/ความเสี่ยงที่มีอยู่'],
                          ['controlActivity', 'กิจกรรมการควบคุม/แผนปรับปรุง *'],
                          ['controlMethod', 'วิธีการ/ความถี่ควบคุม'],
                          ['evidence', 'เอกสารหลักฐาน'],
                          ['owner', 'ผู้รับผิดชอบ'],
                          ['department', 'หน่วยงาน'],
                          ['targetQuarter', 'กำหนดเสร็จ (Q1–Q4)'],
                          ['progress', 'ความคืบหน้า (%)'],
                          ['status', 'สถานะ'],
                          ['effectiveness', 'ผลการประเมิน'],
                          ['notes', 'หมายเหตุ'],
                        ] as [keyof ControlColumnMapping, string][]
                      ).map(([fieldKey, label]) => (
                        <div key={fieldKey}>
                          <label className="block text-[11px] font-medium text-slate-600">
                            {label}
                          </label>
                          <select
                            value={activeConfig.controlMapping[fieldKey]}
                            onChange={(e) => {
                              const v = e.target.value;
                              setSheets((prev) =>
                                prev.map((c, i) =>
                                  i === activeIdx
                                    ? {
                                        ...c,
                                        controlMapping: { ...c.controlMapping, [fieldKey]: v },
                                      }
                                    : c
                                )
                              );
                            }}
                            className="mt-1 w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900"
                          >
                            <option value="">-- ไม่ระบุ --</option>
                            {activeConfig.sheet.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Data preview table */}
                  <div className="pt-2">
                    <p className="mb-1.5 text-xs font-medium text-slate-600">
                      ตัวอย่างข้อมูล 4 แถวแรกที่ตรวจพบ
                    </p>
                    <div className="overflow-x-auto rounded-md border border-slate-200">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-slate-50 text-slate-600">
                          <tr>
                            {activeConfig.sheet.headers.slice(0, 6).map((h) => (
                              <th key={h} className="border-b border-slate-200 px-3 py-2 font-medium">
                                {h}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {activeConfig.sheet.rows.slice(0, 4).map((r, rIdx) => (
                            <tr key={rIdx} className="bg-white">
                              {activeConfig.sheet.headers.slice(0, 6).map((h) => (
                                <td
                                  key={h}
                                  className="max-w-[180px] truncate px-3 py-2 text-slate-700"
                                >
                                  {r[h] || '-'}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
          <span className="text-xs text-slate-500">
            {sheets.length > 0
              ? `พบ ${sheets.length} ชีทในไฟล์ ${fileName}`
              : 'ยังไม่ได้เลือกไฟล์'}
          </span>
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
            >
              ยกเลิก
            </button>
            <button
              type="button"
              disabled={sheets.length === 0}
              onClick={handleConfirmImport}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <Check className="h-4 w-4" />
              ยืนยันนำเข้าข้อมูล
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
