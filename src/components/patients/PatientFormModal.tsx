import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { Patient, PatientFormValues } from '../../types';
import { SelectField, TextField } from '../ui/FormControls';
import { Dialog } from '../ui/Dialog';
import { FIELD_LIMITS } from '../../lib/limits';
import { useAutosaveReporter, type AutosaveState } from '../../lib/autosave';
import type { PatientDraftStore } from '../../hooks/useClinic';

/** Same pause as the history editor: fast enough that a reload loses nothing. */
const DRAFT_DEBOUNCE_MS = 400;

interface PatientFormModalProps {
  initial?: Patient | null;
  /** Encrypted draft store, so a reload never throws typing away. */
  drafts: PatientDraftStore;
  onClose: () => void;
  onSubmit: (values: PatientFormValues) => Promise<void> | void;
}

export const PatientFormModal: React.FC<PatientFormModalProps> = ({
  initial,
  drafts,
  onClose,
  onSubmit,
}) => {
  const { t } = useTranslation();

  const initialValues = useRef<PatientFormValues>({
    fullName: initial?.fullName ?? '',
    cedula: initial?.cedula ?? '',
    age: initial?.age ?? '',
    sex: initial?.sex ?? '',
    phone: initial?.phone ?? '',
    occupation: initial?.occupation ?? '',
    address: initial?.address ?? '',
  }).current;

  const scope = initial?.id ?? 'new';

  const [values, setValues] = useState<PatientFormValues>(initialValues);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [hydrated, setHydrated] = useState(false);
  const [saveState, setSaveState] = useState<AutosaveState | null>(null);

  // Autosave feedback lives in the top bar, never in a floating block
  useAutosaveReporter(saveState);

  const valuesRef = useRef(values);
  valuesRef.current = values;

  const lastSavedRef = useRef(JSON.stringify(initialValues));
  const timerRef = useRef<number | null>(null);
  // Set once the form is done (saved or explicitly cancelled): a pending draft
  // must not come back afterwards.
  const settledRef = useRef(false);

  const update = <K extends keyof PatientFormValues>(key: K, value: PatientFormValues[K]) => {
    setValues((current) => ({ ...current, [key]: value }));
  };

  const flush = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (settledRef.current) return;
    const snapshot = valuesRef.current;
    const serialized = JSON.stringify(snapshot);
    if (serialized === lastSavedRef.current) return;
    lastSavedRef.current = serialized;
    drafts.save(scope, snapshot);
    setSaveState({ status: 'saved', savedAt: Date.now() });
  }, [drafts, scope]);

  // Restore whatever was in progress before a reload or a hot update.
  useEffect(() => {
    let cancelled = false;
    void drafts
      .load(scope)
      .catch(() => null)
      .then((draft) => {
        if (cancelled) return;
        if (draft) {
          const next: PatientFormValues = { ...initialValues, ...draft };
          setValues(next);
          lastSavedRef.current = JSON.stringify(next);
          setSaveState({ status: 'saved', savedAt: Date.now() });
        }
        setHydrated(true);
      });
    return () => {
      cancelled = true;
    };
  }, [drafts, scope, initialValues]);

  useEffect(() => {
    if (!hydrated) return;
    if (JSON.stringify(values) === lastSavedRef.current) return;
    setSaveState({ status: 'saving' });
    if (timerRef.current !== null) window.clearTimeout(timerRef.current);
    timerRef.current = window.setTimeout(flush, DRAFT_DEBOUNCE_MS);
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [values, hydrated, flush]);

  // Leaving the page (tab hidden, reload, hot update) writes the draft at once.
  useEffect(() => {
    const onHide = () => flush();
    const onVisibility = () => {
      if (document.visibilityState === 'hidden') flush();
    };
    window.addEventListener('pagehide', onHide);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      window.removeEventListener('pagehide', onHide);
      document.removeEventListener('visibilitychange', onVisibility);
      flush();
    };
  }, [flush]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (values.fullName.trim().length < 2) {
      setError(t('patientForm.nameRequired'));
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        fullName: values.fullName.trim(),
        cedula: values.cedula.trim(),
        age: values.age.trim(),
        sex: values.sex,
        phone: values.phone.trim(),
        occupation: values.occupation.trim(),
        address: values.address.trim(),
      });
      settledRef.current = true;
      drafts.clear(scope);
      onClose();
    } finally {
      setBusy(false);
    }
  };

  const handleCancel = () => {
    settledRef.current = true;
    drafts.clear(scope);
    onClose();
  };

  return (
    <Dialog
      title={initial ? t('patientForm.editTitle') : t('patientForm.createTitle')}
      titleId="patient-form-title"
      onClose={handleCancel}
      closeLabel={t('common.close')}
      footer={
        <>
          <button type="button" onClick={handleCancel} className="btn btn-ghost text-sm">
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            form="patient-form"
            disabled={busy}
            className="btn btn-primary text-sm disabled:opacity-60"
          >
            {busy ? t('common.saving') : t('common.savePatient')}
          </button>
        </>
      }
    >
      <form id="patient-form" onSubmit={handleSubmit} className="space-y-3">
        <TextField
          id="pf-name"
          maxLength={FIELD_LIMITS.short}
          label={t('patientForm.name')}
          placeholder={t('patientForm.namePlaceholder')}
          required
          value={values.fullName}
          onChange={(value) => update('fullName', value)}
        />

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            id="pf-cedula"
            maxLength={FIELD_LIMITS.short}
            label={t('patientForm.cedula')}
            placeholder={t('patientForm.cedulaPlaceholder')}
            value={values.cedula}
            onChange={(value) => update('cedula', value)}
          />
          <TextField
            id="pf-age"
            maxLength={FIELD_LIMITS.short}
            label={t('patientForm.age')}
            placeholder={t('patientForm.agePlaceholder')}
            value={values.age}
            onChange={(value) => update('age', value)}
            inputMode="numeric"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <SelectField
            id="pf-sex"
            label={t('patientForm.sex')}
            value={values.sex}
            onChange={(value) => update('sex', value as PatientFormValues['sex'])}
            emptyOptionLabel={t('patientForm.sexUnspecified')}
            options={[
              { value: 'F', label: t('patientForm.sexFemale') },
              { value: 'M', label: t('patientForm.sexMale') },
              { value: 'Otro', label: t('patientForm.sexOther') },
            ]}
          />
          <TextField
            id="pf-phone"
            maxLength={FIELD_LIMITS.short}
            label={t('patientForm.phone')}
            placeholder={t('patientForm.phonePlaceholder')}
            value={values.phone}
            onChange={(value) => update('phone', value)}
            type="tel"
            inputMode="tel"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <TextField
            id="pf-occupation"
            maxLength={FIELD_LIMITS.short}
            label={t('patientForm.occupation')}
            placeholder={t('patientForm.occupationPlaceholder')}
            value={values.occupation}
            onChange={(value) => update('occupation', value)}
          />
          <TextField
            id="pf-address"
            maxLength={FIELD_LIMITS.short}
            label={t('patientForm.address')}
            placeholder={t('patientForm.addressPlaceholder')}
            value={values.address}
            onChange={(value) => update('address', value)}
          />
        </div>

        {error && <p className="text-sm font-semibold text-danger">{error}</p>}
      </form>
    </Dialog>
  );
};

export default PatientFormModal;
