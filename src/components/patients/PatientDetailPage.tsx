import React, { useMemo, useState } from 'react';
import { ArrowLeft, FileText, Pencil, Search, Trash2 } from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import type { Consultation, Patient, PatientFormValues } from '../../types';
import { getTemplateById } from '../../templates/extensions';
import {
  isWithinTimeFilter,
  matchesQuery,
  TIME_FILTER_KEYS,
  type TimeFilter,
} from '../../lib/search';
import { templateName, templateSpecialty } from '../../i18n/templateText';
import { NewHistoryMenu } from './NewHistoryMenu';
import { PatientFormModal } from './PatientFormModal';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { SelectField, TextField } from '../ui/FormControls';
import type { PatientDraftStore } from '../../hooks/useClinic';

interface PatientDetailPageProps {
  patient: Patient;
  consultations: Consultation[];
  drafts: PatientDraftStore;
  onBack: () => void;
  onCreateHistory: (templateId: string) => void;
  onOpenConsultation: (consultation: Consultation) => void;
  onDeleteConsultation: (consultation: Consultation) => Promise<void>;
  onUpdatePatient: (values: PatientFormValues) => Promise<void>;
  onDeletePatient: () => Promise<void>;
}

const PERIODS: TimeFilter[] = ['all', '30d', '90d', '12m'];

export const PatientDetailPage: React.FC<PatientDetailPageProps> = ({
  patient,
  consultations,
  drafts,
  onBack,
  onCreateHistory,
  onOpenConsultation,
  onDeleteConsultation,
  onUpdatePatient,
  onDeletePatient,
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [timeFilter, setTimeFilter] = useState<TimeFilter>('all');
  const [showEdit, setShowEdit] = useState(false);
  const [pendingHistory, setPendingHistory] = useState<Consultation | null>(null);
  const [pendingPatientDelete, setPendingPatientDelete] = useState(false);

  const histories = useMemo(() => {
    return consultations
      .filter((consultation) => isWithinTimeFilter(consultation.consultationDate, timeFilter))
      .filter((consultation) => {
        const template = getTemplateById(consultation.templateId);
        return matchesQuery(
          [
            consultation.historyNumber,
            consultation.consultationDate,
            templateSpecialty(t, template),
            templateName(t, template),
          ],
          query
        );
      })
      .sort((a, b) => b.consultationDate.localeCompare(a.consultationDate));
  }, [consultations, query, timeFilter, t]);

  const handleDeleteHistory = async (consultation: Consultation) => {
    await onDeleteConsultation(consultation);
    setPendingHistory(null);
  };

  const handleDeletePatient = async () => {
    await onDeletePatient();
    setPendingPatientDelete(false);
  };

  const sexLabel =
    patient.sex === 'F'
      ? t('histories.female')
      : patient.sex === 'M'
        ? t('histories.male')
        : patient.sex === 'Otro'
          ? t('histories.other')
          : '';

  return (
    <div className="space-y-5">
      <button type="button" onClick={onBack} className="btn btn-ghost -ml-2 px-2 text-sm">
        <ArrowLeft className="h-4 w-4" /> {t('histories.backToPatients')}
      </button>

      <header className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-4">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
            {patient.fullName || t('histories.noName')}
          </h1>
          <p className="mt-1 text-sm text-ink-muted">
            {[patient.cedula, patient.age, sexLabel, patient.phone, patient.occupation]
              .filter(Boolean)
              .join(' · ') || t('histories.noData')}
          </p>
          {patient.address && <p className="text-sm text-ink-muted">{patient.address}</p>}
        </div>

        <div className="flex items-center gap-2">
          <button type="button" onClick={() => setShowEdit(true)} className="btn btn-secondary text-sm">
            <Pencil className="h-4 w-4" /> {t('common.edit')}
          </button>
          <button
            type="button"
            onClick={() => setPendingPatientDelete(true)}
            className="btn btn-danger text-sm"
          >
            <Trash2 className="h-4 w-4" /> {t('common.delete')}
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-ink">{t('histories.title')}</h2>
          <p className="text-sm text-ink-muted">
            {consultations.length === 0
              ? t('histories.countEmpty')
              : t('histories.countTotal', {
                  total: consultations.length,
                  visible: histories.length,
                })}
          </p>
        </div>
        <NewHistoryMenu onCreate={onCreateHistory} />
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <div className="min-w-0 flex-1">
          <TextField
            value={query}
            onChange={setQuery}
            label={t('histories.searchLabel')}
            type="search"
            inputMode="search"
            aria-label={t('histories.searchLabel')}
            icon={<Search className="h-4 w-4" />}
          />
        </div>
        <div className="sm:w-52">
          <SelectField
            label={t('histories.period')}
            value={timeFilter}
            onChange={(value) => setTimeFilter(value as TimeFilter)}
            options={PERIODS.map((period) => ({
              value: period,
              label: t(TIME_FILTER_KEYS[period]),
            }))}
            aria-label={t('histories.period')}
          />
        </div>
      </div>

      {histories.length === 0 ? (
        <div className="surface py-10 text-center sm:py-14">
          <FileText className="mx-auto h-6 w-6 text-ink-muted" />
          <p className="mt-2 text-sm font-semibold text-ink">
            {consultations.length === 0 ? t('histories.emptyTitle') : t('histories.noMatchTitle')}
          </p>
          <p className="mx-auto mt-1 max-w-reading text-sm text-ink-muted">
            {consultations.length === 0 ? t('histories.emptyBody') : t('histories.noMatchBody')}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[color:var(--border-subtle)] border-t border-hairline sm:rounded-md sm:border sm:border-hairline sm:bg-surface">
          {histories.map((consultation) => {
            const template = getTemplateById(consultation.templateId);
            return (
              <li key={consultation.id} className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => onOpenConsultation(consultation)}
                  className="flex min-w-0 flex-1 items-center gap-3 px-1 py-3 text-left hover:bg-subtle sm:px-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold text-ink">
                      {templateSpecialty(t, template)}
                    </span>
                    <span className="block truncate text-sm text-ink-muted">
                      {consultation.historyNumber} · {consultation.consultationDate}
                    </span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setPendingHistory(consultation)}
                  aria-label={t('histories.deleteAria', { number: consultation.historyNumber })}
                  className="shrink-0 px-2 text-ink-muted hover:text-danger sm:px-3"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {showEdit && (
        <PatientFormModal
          initial={patient}
          drafts={drafts}
          onClose={() => setShowEdit(false)}
          onSubmit={onUpdatePatient}
        />
      )}

      {pendingPatientDelete && (
        <ConfirmDeleteModal
          title={t('delete.patientTitle')}
          description={t(
            consultations.length > 0 ? 'delete.patientBody' : 'delete.patientEmptyBody',
            {
              count: consultations.length,
              name: patient.fullName || t('histories.noName'),
            }
          )}
          onCancel={() => setPendingPatientDelete(false)}
          onConfirm={handleDeletePatient}
        />
      )}

      {pendingHistory && (
        <ConfirmDeleteModal
          title={t('delete.historyTitle')}
          description={t('delete.historyBody', {
            number: pendingHistory.historyNumber,
            name: patient.fullName || t('histories.noName'),
          })}
          onCancel={() => setPendingHistory(null)}
          onConfirm={() => handleDeleteHistory(pendingHistory)}
        />
      )}
    </div>
  );
};

export default PatientDetailPage;
