import React, { useState } from 'react';
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Italic,
  List,
  Printer,
  Settings2,
  Underline,
} from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import type { Consultation, Patient, PrintFormatLayer, TemplateSchema } from '../../types';
import {
  getBlockStyle,
  resolveBlockStyleClasses,
  splitTextToListItems,
  updateBlockStyle,
} from '../../print/formatEngine';
import { compileMedicalReport } from '../../templates/reportCompiler';
import { buildInformedConsentText } from '../../legal/informedConsent';
import { fieldLabel, sectionTitle, templateName } from '../../i18n/templateText';
import { CanvasOverlay } from '../editor/CanvasOverlay';
import { SelectField } from '../ui/FormControls';

interface PrintableDocumentProps {
  mode: 'history' | 'report';
  consultation: Consultation;
  patient: Patient;
  template: TemplateSchema;
  /** Built-in id whose i18n labels/placeholders a saved format inherits. */
  labelTemplateId?: string;
  onUpdatePrintFormatting: (next: PrintFormatLayer) => void;
  /** Live watermark resolved by the caller; legacy records fall back to their frozen copy. */
  watermarkBase64?: string;
  watermarkOpacity?: number;
}

export const PrintableDocument: React.FC<PrintableDocumentProps> = ({
  mode,
  consultation,
  patient,
  template,
  labelTemplateId = template.id,
  onUpdatePrintFormatting,
  watermarkBase64,
  watermarkOpacity,
}) => {
  const { t } = useTranslation();
  const [selectedBlock, setSelectedBlock] = useState<string>('global');
  const [showStyle, setShowStyle] = useState(false);
  const activeStyle = getBlockStyle(consultation.printFormatting, selectedBlock);
  const report = compileMedicalReport(consultation, patient, template, (_title, sectionId) => {
    const section = template.sections.find((item) => item.id === sectionId);
    return section ? sectionTitle(t, labelTemplateId, section) : _title;
  });
  // The watermark is branding, not clinical data: always the current one.
  const opacity = watermarkOpacity ?? 0.09;

  const toggleStyle = (patch: Parameters<typeof updateBlockStyle>[2]) => {
    onUpdatePrintFormatting(updateBlockStyle(consultation.printFormatting, selectedBlock, patch));
  };

  const renderStyledText = (blockId: string, text: string) => {
    const st = getBlockStyle(consultation.printFormatting, blockId);
    const cls = resolveBlockStyleClasses(st);
    if (st.listStyle === 'bullet') {
      const items = splitTextToListItems(text);
      return (
        <ul className={`list-disc space-y-0.5 pl-5 ${cls}`}>
          {items.map((item, idx) => (
            <li key={idx}>{item}</li>
          ))}
        </ul>
      );
    }
    return <p className={`whitespace-pre-wrap ${cls}`}>{text}</p>;
  };

  const chip = (active: boolean) =>
    `rounded border p-1.5 ${
      active ? 'border-accent bg-accent text-white' : 'border-hairline bg-surface text-ink-soft'
    }`;

  return (
    <div className="space-y-3">
      <div className="no-print flex flex-wrap items-center gap-2 rounded border border-hairline bg-surface p-2.5">
        <button
          type="button"
          onClick={() => setShowStyle((v) => !v)}
          aria-expanded={showStyle}
          className="btn btn-secondary text-sm"
        >
          <Settings2 className="h-4 w-4" /> {t('print.style')}
        </button>
        <p className="min-w-0 flex-1 text-xs text-ink-muted">
          {showStyle ? t('print.styleHintOpen') : t('print.styleHintClosed')}
        </p>
        <button type="button" onClick={() => window.print()} className="btn btn-primary text-sm">
          <Printer className="h-4 w-4" /> {t('print.printNow')}
        </button>
      </div>

      {showStyle && (
        <div className="no-print space-y-3 rounded border border-hairline bg-muted p-3">
          <div className="w-full sm:w-72">
            <SelectField
              label={t('print.applyTo')}
              value={selectedBlock}
              onChange={setSelectedBlock}
              options={[
                { value: 'global', label: t('print.wholeDocument') },
                ...template.sections
                  .filter((section) => section.kind !== 'consent_block')
                  .map((section) => ({
                    value: section.id,
                    label: sectionTitle(t, labelTemplateId, section),
                  })),
                { value: 'diagnostico', label: t('print.diagnosis') },
                { value: 'tratamiento', label: t('print.treatment') },
              ]}
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-40">
              <SelectField
                label={t('print.font')}
                value={activeStyle.fontFamily}
                onChange={(value) => toggleStyle({ fontFamily: value as 'sans' | 'serif' | 'mono' })}
                options={[
                  { value: 'sans', label: t('print.fontNormal') },
                  { value: 'serif', label: t('print.fontClassic') },
                  { value: 'mono', label: t('print.fontTechnical') },
                ]}
              />
            </div>
            <div className="w-40">
              <SelectField
                label={t('print.size')}
                value={activeStyle.fontSize}
                onChange={(value) => toggleStyle({ fontSize: value as 'sm' | 'base' | 'lg' })}
                options={[
                  { value: 'sm', label: t('print.sizeSmall') },
                  { value: 'base', label: t('print.sizeNormal') },
                  { value: 'lg', label: t('print.sizeLarge') },
                ]}
              />
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleStyle({ bold: !activeStyle.bold })}
                className={chip(activeStyle.bold)}
                title={t('print.bold')}
                aria-label={t('print.bold')}
                aria-pressed={activeStyle.bold}
              >
                <Bold className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleStyle({ italic: !activeStyle.italic })}
                className={chip(activeStyle.italic)}
                title={t('print.italic')}
                aria-label={t('print.italic')}
                aria-pressed={activeStyle.italic}
              >
                <Italic className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleStyle({ underline: !activeStyle.underline })}
                className={chip(activeStyle.underline)}
                title={t('print.underline')}
                aria-label={t('print.underline')}
                aria-pressed={activeStyle.underline}
              >
                <Underline className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleStyle({ listStyle: activeStyle.listStyle === 'bullet' ? 'none' : 'bullet' })}
                className={chip(activeStyle.listStyle === 'bullet')}
                title={t('print.bullets')}
                aria-label={t('print.bullets')}
                aria-pressed={activeStyle.listStyle === 'bullet'}
              >
                <List className="h-4 w-4" />
              </button>
            </div>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => toggleStyle({ align: 'left' })}
                className={chip(activeStyle.align === 'left')}
                title={t('print.alignLeft')}
                aria-label={t('print.alignLeft')}
                aria-pressed={activeStyle.align === 'left'}
              >
                <AlignLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleStyle({ align: 'center' })}
                className={chip(activeStyle.align === 'center')}
                title={t('print.alignCenter')}
                aria-label={t('print.alignCenter')}
                aria-pressed={activeStyle.align === 'center'}
              >
                <AlignCenter className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => toggleStyle({ align: 'right' })}
                className={chip(activeStyle.align === 'right')}
                title={t('print.alignRight')}
                aria-label={t('print.alignRight')}
                aria-pressed={activeStyle.align === 'right'}
              >
                <AlignRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <p className="text-xs text-ink-muted">{t('print.pdfTip')}</p>
        </div>
      )}

      {/* Letter-size sheet — always pure white */}
      <div className="print-sheet sheet-frame">
        {watermarkBase64 && (
          <div className="print-watermark" aria-hidden="true">
            <img
              src={watermarkBase64}
              alt=""
              style={{ opacity }}
            />
          </div>
        )}

        <div className="print-content space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-[color:var(--print-ink)] pb-3">
            <div className="min-w-0">
              <h1 className="text-lg font-bold uppercase tracking-tight">
                {mode === 'history' ? templateName(t, template) : t('print.reportTitle')}
              </h1>
              <p className="text-sm font-semibold">{consultation.doctorSnapshot.clinicName}</p>
              <p className="text-sm text-ink-soft">
                {consultation.doctorSnapshot.fullName}
                {consultation.doctorSnapshot.specialty ? ` · ${consultation.doctorSnapshot.specialty}` : ''}
              </p>
              <p className="text-xs text-ink-muted">
                {[consultation.doctorSnapshot.university, consultation.doctorSnapshot.registryId]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
              {(consultation.doctorSnapshot.certifications ||
                consultation.doctorSnapshot.clinicAddress) && (
                <p className="text-xs text-ink-muted">
                  {[consultation.doctorSnapshot.certifications, consultation.doctorSnapshot.clinicAddress]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              )}
            </div>
            <div className="text-right text-xs">
              <p className="font-semibold">
                {t('print.historyNumber', { number: consultation.historyNumber })}
              </p>
              <p>{t('print.date', { date: consultation.consultationDate })}</p>
              {consultation.doctorSnapshot.clinicPhone && (
                <p className="text-ink-muted">{consultation.doctorSnapshot.clinicPhone}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-x-4 gap-y-1 rounded border border-hairline p-3 text-xs sm:grid-cols-3">
            <div>
              <span className="font-semibold">{t('print.patient')}</span> {patient.fullName || '—'}
            </div>
            <div>
              <span className="font-semibold">{t('print.cedula')}</span> {patient.cedula || '—'}
            </div>
            <div>
              <span className="font-semibold">{t('print.ageSex')}</span> {patient.age || '—'} / {patient.sex || '—'}
            </div>
            <div>
              <span className="font-semibold">{t('print.phone')}</span> {patient.phone || '—'}
            </div>
            <div>
              <span className="font-semibold">{t('print.occupation')}</span> {patient.occupation || '—'}
            </div>
            <div>
              <span className="font-semibold">{t('print.address')}</span> {patient.address || '—'}
            </div>
          </div>

          {mode === 'report' ? (
            <div className="space-y-4">
              {report.rxFinal && Object.keys(report.rxFinal).length > 0 && (
                <div className="avoid-break space-y-1">
                  <h2 className="text-xs font-bold uppercase tracking-wider">{t('print.rxTitle')}</h2>
                  <div className="overflow-x-auto">
                  <table className="w-full min-w-max border-collapse border border-hairline text-xs">
                    <thead>
                      <tr className="bg-subtle">
                        <th className="border border-hairline px-2 py-1 text-left">{t('print.eye')}</th>
                        {['ESF', 'CIL', 'EJE', 'ADD', 'CERCA', 'AV LEJOS', 'AV CERCA'].map((c) => (
                          <th key={c} className="border border-hairline px-2 py-1">
                            {c}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {['O.D', 'O.I'].map((row) => (
                        <tr key={row}>
                          <td className="border border-hairline px-2 py-1 font-semibold">{row}</td>
                          {['ESF', 'CIL', 'EJE', 'ADD', 'CERCA', 'AV LEJOS', 'AV CERCA'].map((col) => (
                            <td key={col} className="border border-hairline px-2 py-1 text-center">
                              {report.rxFinal?.[`${row}__${col}`] || '—'}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  </div>
                </div>
              )}

              {report.sectionFindings.length > 0 && (
                <div className="space-y-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider">{t('print.findingsTitle')}</h2>
                  {report.sectionFindings.map((f) => (
                    <div
                      key={f.sectionId}
                      onClick={() => setSelectedBlock(`comment_${f.sectionId}`)}
                      className={`avoid-break cursor-pointer rounded border p-2.5 ${
                        selectedBlock === `comment_${f.sectionId}`
                          ? 'border-accent ring-1 ring-accent'
                          : 'border-line'
                      }`}
                    >
                      <p className="mb-1 text-xs font-bold">{f.sectionTitle}</p>
                      {renderStyledText(`comment_${f.sectionId}`, f.comment)}
                    </div>
                  ))}
                </div>
              )}

              <div
                onClick={() => setSelectedBlock('diagnostico')}
                className={`avoid-break cursor-pointer rounded border p-3 ${
                  selectedBlock === 'diagnostico' ? 'border-accent ring-1 ring-accent' : 'border-hairline'
                }`}
              >
                <p className="mb-1 text-xs font-bold uppercase">{t('print.diagnosisTitle')}</p>
                {renderStyledText('diagnostico', report.diagnosis || t('print.noDiagnosis'))}
              </div>

              <div
                onClick={() => setSelectedBlock('tratamiento')}
                className={`avoid-break cursor-pointer rounded border p-3 ${
                  selectedBlock === 'tratamiento' ? 'border-accent ring-1 ring-accent' : 'border-hairline'
                }`}
              >
                <p className="mb-1 text-xs font-bold uppercase">{t('print.treatmentTitle')}</p>
                {renderStyledText('tratamiento', report.treatment || t('print.noTreatment'))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {template.sections.map((section) => {
                if (section.kind === 'consent_block') {
                  return (
                    <div key={section.id} className="avoid-break rounded border border-hairline p-3 text-xs leading-relaxed">
                      <p className="mb-1 font-bold uppercase">{t('print.consentTitle')}</p>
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
                      selectedBlock === section.id ? 'border-accent ring-1 ring-accent' : 'border-line'
                    }`}
                  >
                    <h2 className="border-b border-line pb-1 text-xs font-bold uppercase tracking-wide">
                      {sectionTitle(t, labelTemplateId, section)}
                    </h2>

                    {section.fields && (
                      <div className="grid grid-cols-1 gap-2 text-xs sm:grid-cols-2">
                        {section.fields.map((f) => {
                          const raw = consultation.values?.[f.id];
                          const value =
                            typeof raw === 'string'
                              ? raw
                              : typeof raw === 'number' && Number.isFinite(raw)
                                ? String(raw)
                                : '';
                          return (
                            <div key={f.id} className={f.colSpan === 2 ? 'col-span-2' : ''}>
                              <span className="font-semibold">{fieldLabel(t, labelTemplateId, f)}: </span>
                              {value ? (
                                renderStyledText(section.id, value)
                              ) : (
                                <span className="text-ink-muted">—</span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {section.matrix && (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse border border-hairline text-xs">
                          <thead>
                            <tr className="bg-subtle">
                              <th className="border border-hairline px-1.5 py-1 text-left"></th>
                              {section.matrix.columns.map((col) => (
                                <th key={col} className="border border-hairline px-1.5 py-1">
                                  {col}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {section.matrix.rows.map((row) => {
                              const matrixVals =
                                (consultation.values?.[section.id] as Record<string, unknown>) ?? {};
                              return (
                                <tr key={row}>
                                  <td className="border border-hairline px-1.5 py-1 font-semibold">{row}</td>
                                  {section.matrix!.columns.map((col) => {
                                    const cell = matrixVals[`${row}__${col}`];
                                    const cellText =
                                      typeof cell === 'string'
                                        ? cell
                                        : typeof cell === 'number' && Number.isFinite(cell)
                                          ? String(cell)
                                          : '';
                                    return (
                                      <td key={col} className="border border-hairline px-1.5 py-1 text-center">
                                        {cellText}
                                      </td>
                                    );
                                  })}
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {(section.allowCanvas || section.kind === 'custom_image_canvas') && (
                      <CanvasOverlay
                        strokes={drawing?.strokes ?? []}
                        onChange={() => {}}
                        preset={section.canvasPreset}
                        customImageBase64={section.customImageBase64}
                        readOnly
                      />
                    )}

                    {(section.allowComments || (comment && comment.trim().length > 0)) && (
                      <div className="rounded bg-muted p-2 text-xs">
                        <span className="font-semibold">{t('print.observations')} </span>
                        {comment && comment.trim().length > 0 ? (
                          renderStyledText(`comment_${section.id}`, comment)
                        ) : (
                          <span className="text-ink-muted">—</span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="avoid-break mt-8 grid grid-cols-1 gap-6 pt-8 text-center text-xs sm:grid-cols-3">
            <div className="border-t border-[color:var(--print-ink)] pt-1.5">
              <p className="font-semibold">{consultation.doctorSnapshot.fullName || '\u00A0'}</p>
              <p className="text-xs text-ink-muted">{t('print.signatureDoctor')}</p>
            </div>
            <div className="border-t border-[color:var(--print-ink)] pt-1.5">
              <p className="font-semibold">{t('print.signaturePatient')}</p>
              <p className="text-xs text-ink-muted">{t('print.signaturePatientHint')}</p>
            </div>
            <div className="flex flex-col items-center">
              <div className="h-14 w-16 rounded border border-dashed border-hairline" />
              <p className="mt-1 text-xs text-ink-muted">{t('print.fingerprint')}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default PrintableDocument;
