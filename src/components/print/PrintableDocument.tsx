import React, { useState } from 'react';
import { Bold, Italic, List, Printer, Underline } from 'lucide-react';
import type { Consultation, Patient, PrintFormatLayer, TemplateSchema } from '../../types';
import {
  getBlockStyle,
  resolveBlockStyleClasses,
  splitTextToListItems,
  updateBlockStyle,
} from '../../print/formatEngine';
import { compileMedicalReport } from '../../templates/reportCompiler';
import { buildInformedConsentText } from '../../legal/informedConsent';
import { CanvasOverlay } from '../editor/CanvasOverlay';

interface PrintableDocumentProps {
  mode: 'history' | 'report';
  consultation: Consultation;
  patient: Patient;
  template: TemplateSchema;
  onUpdatePrintFormatting: (next: PrintFormatLayer) => void;
}

export const PrintableDocument: React.FC<PrintableDocumentProps> = ({
  mode,
  consultation,
  patient,
  template,
  onUpdatePrintFormatting,
}) => {
  const [selectedBlock, setSelectedBlock] = useState<string>('global');
  const activeStyle = getBlockStyle(consultation.printFormatting, selectedBlock);
  const report = compileMedicalReport(consultation, patient, template);

  const toggleStyle = (patch: Parameters<typeof updateBlockStyle>[2]) => {
    onUpdatePrintFormatting(updateBlockStyle(consultation.printFormatting, selectedBlock, patch));
  };

  const renderStyledText = (blockId: string, text: string) => {
    const st = getBlockStyle(consultation.printFormatting, blockId);
    const cls = resolveBlockStyleClasses(st);
    if (st.listStyle === 'bullet') {
      const items = splitTextToListItems(text);
      return (
        <ul className={`list-disc pl-5 space-y-0.5 ${cls}`}>
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      );
    }
    return <p className={`whitespace-pre-wrap ${cls}`}>{text}</p>;
  };

  const globalFont =
    activeStyle.fontFamily === 'serif'
      ? 'font-serif'
      : activeStyle.fontFamily === 'mono'
      ? 'font-mono'
      : 'font-sans';

  return (
    <div className="space-y-4">
      {/* Separated Print Formatting Toolbar (presentation-only, never mutates clinical values) */}
      <div className="no-print flex flex-wrap items-center gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm">
        <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
          Estilo de impresión ({selectedBlock === 'global' ? 'Documento' : selectedBlock})
        </span>
        <div className="h-4 w-px bg-slate-200" />
        <select
          value={activeStyle.fontFamily}
          onChange={(e) => toggleStyle({ fontFamily: e.target.value as 'sans' | 'serif' | 'mono' })}
          className="rounded-md border border-slate-300 px-2 py-1 text-xs"
        >
          <option value="sans">Fuente Moderna</option>
          <option value="serif">Fuente Clásica</option>
          <option value="mono">Fuente Técnica</option>
        </select>
        <button
          type="button"
          onClick={() => toggleStyle({ bold: !activeStyle.bold })}
          className={`rounded-md p-1.5 ${activeStyle.bold ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          title="Negrita"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleStyle({ italic: !activeStyle.italic })}
          className={`rounded-md p-1.5 ${activeStyle.italic ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          title="Cursiva"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() => toggleStyle({ underline: !activeStyle.underline })}
          className={`rounded-md p-1.5 ${activeStyle.underline ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'}`}
          title="Subrayado"
        >
          <Underline className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={() =>
            toggleStyle({ listStyle: activeStyle.listStyle === 'bullet' ? 'none' : 'bullet' })
          }
          className={`rounded-md p-1.5 ${
            activeStyle.listStyle === 'bullet' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-700'
          }`}
          title="Viñetas"
        >
          <List className="h-3.5 w-3.5" />
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="ml-auto inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
        >
          <Printer className="h-4 w-4" /> Imprimir / Guardar PDF
        </button>
      </div>

      {/* Letter-size Printable Sheet */}
      <div
        className={`print-sheet mx-auto max-w-[816px] rounded-xl border border-slate-200 bg-white p-8 shadow-sm ${globalFont}`}
      >
        {consultation.doctorSnapshot.watermarkBase64 && (
          <div className="print-watermark">
            <img
              src={consultation.doctorSnapshot.watermarkBase64}
              alt="Marca de agua"
              style={{ opacity: consultation.doctorSnapshot.watermarkOpacity ?? 0.09 }}
            />
          </div>
        )}

        <div className="print-content space-y-5">
          {/* Header */}
          <div className="flex items-start justify-between border-b-2 border-slate-900 pb-3">
            <div>
              <h1 className="text-xl font-bold tracking-tight uppercase">
                {mode === 'history' ? template.name : 'INFORME MÉDICO / CLÍNICO'}
              </h1>
              <p className="text-sm font-semibold text-slate-800">
                {consultation.doctorSnapshot.clinicName}
              </p>
              <p className="text-xs text-slate-600">
                {consultation.doctorSnapshot.fullName} · {consultation.doctorSnapshot.specialty}
              </p>
              <p className="text-xs text-slate-500">
                {consultation.doctorSnapshot.university} · {consultation.doctorSnapshot.registryId}
              </p>
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold">N° Historia: {consultation.historyNumber}</p>
              <p>Fecha: {consultation.consultationDate}</p>
              {consultation.doctorSnapshot.clinicPhone && (
                <p className="text-slate-500">{consultation.doctorSnapshot.clinicPhone}</p>
              )}
            </div>
          </div>

          {/* Patient Identification */}
          <div className="grid grid-cols-2 gap-x-4 gap-y-1 rounded-md border border-slate-300 bg-white/80 p-3 text-xs sm:grid-cols-3">
            <div>
              <span className="font-semibold">Paciente:</span> {patient.fullName}
            </div>
            <div>
              <span className="font-semibold">C.I.:</span> {patient.cedula}
            </div>
            <div>
              <span className="font-semibold">Edad / Sexo:</span> {patient.age || '—'} / {patient.sex || '—'}
            </div>
            <div>
              <span className="font-semibold">Teléfono:</span> {patient.phone || '—'}
            </div>
            <div>
              <span className="font-semibold">Ocupación:</span> {patient.occupation || '—'}
            </div>
            <div>
              <span className="font-semibold">Dirección:</span> {patient.address || '—'}
            </div>
          </div>

          {mode === 'report' ? (
            <div className="space-y-4">
              {report.rxFinal && Object.keys(report.rxFinal).length > 0 && (
                <div className="avoid-break space-y-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Fórmula Definitiva (RX Final)
                  </h2>
                  <table className="w-full border-collapse border border-slate-400 text-xs">
                    <thead>
                      <tr className="bg-slate-100/80">
                        <th className="border border-slate-400 px-2 py-1 text-left">Ojo</th>
                        {['ESF', 'CIL', 'EJE', 'ADD', 'CERCA', 'AV LEJOS', 'AV CERCA'].map((c) => (
                          <th key={c} className="border border-slate-400 px-2 py-1">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {['O.D', 'O.I'].map((row) => (
                        <tr key={row}>
                          <td className="border border-slate-400 px-2 py-1 font-semibold">{row}</td>
                          {['ESF', 'CIL', 'EJE', 'ADD', 'CERCA', 'AV LEJOS', 'AV CERCA'].map((col) => (
                            <td key={col} className="border border-slate-400 px-2 py-1 text-center">
                              {report.rxFinal?.[`${row}__${col}`] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {report.sectionFindings.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                    Hallazgos y Observaciones por Sección
                  </h2>
                  {report.sectionFindings.map((f) => (
                    <div
                      key={f.sectionId}
                      onClick={() => setSelectedBlock(`comment_${f.sectionId}`)}
                      className={`avoid-break cursor-pointer rounded border p-2.5 ${
                        selectedBlock === `comment_${f.sectionId}`
                          ? 'border-blue-500 ring-1 ring-blue-300'
                          : 'border-slate-200'
                      }`}
                    >
                      <p className="mb-1 text-xs font-bold text-slate-800">{f.sectionTitle}</p>
                      {renderStyledText(`comment_${f.sectionId}`, f.comment)}
                    </div>
                  ))}
                </div>
              )}

              <div
                onClick={() => setSelectedBlock('diagnostico')}
                className={`avoid-break cursor-pointer rounded border p-3 ${
                  selectedBlock === 'diagnostico' ? 'border-blue-500 ring-1 ring-blue-300' : 'border-slate-300'
                }`}
              >
                <p className="mb-1 text-xs font-bold uppercase">Diagnóstico (Dx)</p>
                {renderStyledText('diagnostico', report.diagnosis || 'Sin diagnóstico registrado.')}
              </div>

              <div
                onClick={() => setSelectedBlock('tratamiento')}
                className={`avoid-break cursor-pointer rounded border p-3 ${
                  selectedBlock === 'tratamiento' ? 'border-blue-500 ring-1 ring-blue-300' : 'border-slate-300'
                }`}
              >
                <p className="mb-1 text-xs font-bold uppercase">Indicaciones y Tratamiento (Tx)</p>
                {renderStyledText('tratamiento', report.treatment || 'Sin indicaciones registradas.')}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {template.sections.map((section) => {
                if (section.kind === 'consent_block') {
                  return (
                    <div key={section.id} className="avoid-break rounded border border-slate-300 p-3 text-[11px] leading-relaxed">
                      <p className="mb-1 font-bold uppercase">Consentimiento Informado</p>
                      <p>{buildInformedConsentText(patient, consultation.doctorSnapshot)}</p>
                    </div>
                  );
                }

                const comment = consultation.sectionComments?.[section.id];
                const drawing = consultation.drawings?.[section.id];

                return (
                  <div
                    key={section.id}
                    onClick={() => setSelectedBlock(section.id)}
                    className={`avoid-break cursor-pointer space-y-2 rounded border p-3 ${
                      selectedBlock === section.id
                        ? 'border-blue-500 ring-1 ring-blue-300'
                        : 'border-slate-200'
                    }`}
                  >
                    <h2 className="border-b border-slate-200 pb-1 text-xs font-bold uppercase tracking-wide text-slate-800">
                      {section.title}
                    </h2>

                    {section.fields && (
                      <div className="grid grid-cols-2 gap-2 text-xs">
                        {section.fields.map((f) => {
                          const v = consultation.values?.[f.id];
                          if (!v || typeof v !== 'string') return null;
                          return (
                            <div key={f.id} className={f.colSpan === 2 ? 'col-span-2' : ''}>
                              <span className="font-semibold text-slate-700">{f.label}: </span>
                              {renderStyledText(section.id, v)}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {section.matrix && (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse border border-slate-400 text-[11px]">
                          <thead>
                            <tr className="bg-slate-100/80">
                              <th className="border border-slate-400 px-1.5 py-1 text-left"></th>
                              {section.matrix.columns.map((col) => (
                                <th key={col} className="border border-slate-400 px-1.5 py-1">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {section.matrix.rows.map((row) => {
                              const matrixVals =
                                (consultation.values?.[section.id] as Record<string, string>) ?? {};
                              return (
                                <tr key={row}>
                                  <td className="border border-slate-400 px-1.5 py-1 font-semibold">
                                    {row}
                                  </td>
                                  {section.matrix!.columns.map((col) => (
                                    <td
                                      key={col}
                                      className="border border-slate-400 px-1.5 py-1 text-center"
                                    >
                                      {matrixVals[`${row}__${col}`] || ''}
                                    </td>
                                  ))}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {(section.allowCanvas || section.kind === 'custom_image_canvas') &&
                      ((drawing && drawing.strokes.length > 0) || section.customImageBase64) && (
                        <CanvasOverlay
                          strokes={drawing?.strokes ?? []}
                          onChange={() => {}}
                          preset={section.canvasPreset}
                          customImageBase64={section.customImageBase64}
                          readOnly
                        />
                      )}

                    {comment && comment.trim().length > 0 && (
                      <div className="rounded bg-slate-50/90 p-2 text-xs">
                        <span className="font-semibold">Observaciones: </span>
                        {renderStyledText(`comment_${section.id}`, comment)}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          {/* Mandatory Venezuelan Medico-Legal Footer */}
          <div className="avoid-break mt-8 grid grid-cols-3 gap-6 pt-8 text-center text-xs">
            <div className="border-t border-slate-700 pt-1.5">
              <p className="font-semibold">{consultation.doctorSnapshot.fullName}</p>
              <p className="text-[11px] text-slate-600">Firma y Sello Húmedo</p>
            </div>
            <div className="border-t border-slate-700 pt-1.5">
              <p className="font-semibold">Paciente / Representante</p>
              <p className="text-[11px] text-slate-600">Firma y C.I.</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-14 w-16 rounded border border-dashed border-slate-400" />
              <p className="mt-1 text-[11px] text-slate-600">Huella Digital</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
