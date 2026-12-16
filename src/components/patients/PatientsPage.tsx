import React, { useEffect, useMemo, useState } from 'react';
import { ChevronRight, Search, Trash2, UserPlus, Users } from '../ui/brandIcons';
import { useTranslation } from 'react-i18next';
import type { Patient, PatientFormValues } from '../../types';
import { matchesQuery } from '../../lib/search';
import { PatientFormModal } from './PatientFormModal';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { DemoPatientNote } from './DemoPatientNote';
import { InstallBanner } from '../ui/InstallBanner';
import { TextField } from '../ui/FormControls';
import type { PatientDraftStore } from '../../hooks/useClinic';

interface PatientsPageProps {
  patients: Patient[];
  consultationCounts: Record<string, number>;
  drafts: PatientDraftStore;
  onCreatePatient: (values: PatientFormValues) => Promise<void>;
  onOpenPatient: (patient: Patient) => void;
  onOpenTips?: () => void;
  onDeletePatient: (patient: Patient) => Promise<void>;
}

const DEMO_NOTE_FLAG = 'mp.demoNotice.v1';

export const PatientsPage: React.FC<PatientsPageProps> = ({
  patients,
  consultationCounts,
  drafts,
  onCreatePatient,
  onOpenPatient,
  onOpenTips,
  onDeletePatient,
}) => {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [pendingDelete, setPendingDelete] = useState<Patient | null>(null);
  const [showDemoNote, setShowDemoNote] = useState(false);

  // One-time note about the demo patient (dismissed with a button or after 15s)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (localStorage.getItem(DEMO_NOTE_FLAG) === '1') return;
    if (patients.some((patient) => patient.fullName === t('patients.demoName'))) {
      setShowDemoNote(true);
    }
  }, [patients, t]);

  const closeDemoNote = () => {
    try {
      localStorage.setItem(DEMO_NOTE_FLAG, '1');
    } catch {
      // Private mode: the note simply appears again next visit
    }
    setShowDemoNote(false);
  };

  const filtered = useMemo(() => {
    if (!query.trim()) return patients;
    return patients.filter((patient) =>
      matchesQuery([patient.fullName, patient.cedula, patient.phone, patient.occupation], query)
    );
  }, [patients, query]);

  const handleDelete = async (patient: Patient) => {
    await onDeletePatient(patient);
    setPendingDelete(null);
  };

  return (
    <div className="space-y-4">
      <InstallBanner onOpenTips={onOpenTips} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">{t('patients.title')}</h1>
          <p className="text-base text-ink-muted">
            {patients.length === 0 ? t('patients.emptyList') : t('patients.count', { count: patients.length })}
          </p>
        </div>
        <button type="button" onClick={() => setShowForm(true)} className="btn btn-primary text-sm">
          <UserPlus className="h-4 w-4" /> {t('patients.newPatient')}
        </button>
      </div>

      <TextField
        value={query}
        onChange={setQuery}
        label={t('patients.searchLabel')}
        placeholder={t('patients.searchPlaceholder')}
        aria-label={t('patients.searchLabel')}
        type="search"
        inputMode="search"
        autoComplete="off"
        icon={<Search className="h-4 w-4" />}
      />

      {filtered.length === 0 ? (
        <div className="surface py-10 text-center sm:py-14">
          <Users className="mx-auto h-6 w-6 text-ink-muted" />
          <p className="mt-2 text-sm font-semibold text-ink">
            {patients.length === 0 ? t('patients.emptyTitle') : t('patients.noMatch')}
          </p>
          <p className="mx-auto mt-1 max-w-reading text-base text-ink-muted">
            {patients.length === 0 ? t('patients.emptyBody') : t('patients.noMatchBody')}
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-[color:var(--border-subtle)] border-t border-hairline sm:rounded-md sm:border sm:border-hairline sm:bg-surface">
          {filtered.map((patient) => {
            const count = consultationCounts[patient.id] ?? 0;
            return (
              <li key={patient.id} className="flex items-stretch">
                <button
                  type="button"
                  onClick={() => onOpenPatient(patient)}
                  className="flex min-w-0 flex-1 items-center gap-3 px-1 py-3 text-left hover:bg-subtle sm:px-3"
                >
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded bg-accent-soft text-xs font-bold text-accent-ink">
                    {(patient.fullName || t('patients.emptyName'))
                      .split(' ')
                      .filter(Boolean)
                      .slice(0, 2)
                      .map((part) => part[0])
                      .join('')
                      .toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-base font-semibold text-ink">
                      {patient.fullName || t('patients.emptyName')}
                    </span>
                    <span className="block truncate text-sm text-ink-muted">
                      {[patient.cedula, patient.age, patient.phone].filter(Boolean).join(' · ') ||
                        t('patients.noContactData')}
                    </span>
                  </span>
                  <span className="hidden shrink-0 rounded border border-hairline px-2 py-0.5 text-xs font-semibold text-ink-soft sm:inline">
                    {t('patients.historyCount', { count })}
                  </span>
                  <ChevronRight className="h-4 w-4 shrink-0 text-ink-muted" />
                </button>
                <button
                  type="button"
                  onClick={() => setPendingDelete(patient)}
                  aria-label={t('patients.deleteAria', { name: patient.fullName })}
                  className="shrink-0 px-2 text-ink-muted hover:text-danger sm:px-3"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {showForm && (
        <PatientFormModal
          drafts={drafts}
          onClose={() => setShowForm(false)}
          onSubmit={async (values) => {
            await onCreatePatient(values);
          }}
        />
      )}

      {pendingDelete && (
        <ConfirmDeleteModal
          title={t('delete.patientTitle')}
          description={t(
            (consultationCounts[pendingDelete.id] ?? 0) > 0
              ? 'delete.patientBody'
              : 'delete.patientEmptyBody',
            {
              count: consultationCounts[pendingDelete.id] ?? 0,
              name: pendingDelete.fullName || t('patients.emptyName'),
            }
          )}
          onCancel={() => setPendingDelete(null)}
          onConfirm={() => handleDelete(pendingDelete)}
        />
      )}

      <DemoPatientNote open={showDemoNote} onClose={closeDemoNote} />
    </div>
  );
};

export default PatientsPage;
