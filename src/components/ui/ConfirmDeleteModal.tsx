import React, { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { normalizeText } from '../../lib/search';
import { TextField } from './FormControls';
import { Dialog, DialogDangerIcon } from './Dialog';

interface ConfirmDeleteModalProps {
  title: string;
  description: string;
  onCancel: () => void;
  onConfirm: () => Promise<void> | void;
}

/**
 * Irreversible-action gate for every deletion and destruction in the app: the
 * confirm button only unlocks when the professional types the shared word
 * (BORRAR). Capitals and accents are forgiving, so "borrar" is accepted.
 */
export const ConfirmDeleteModal: React.FC<ConfirmDeleteModalProps> = ({
  title,
  description,
  onCancel,
  onConfirm,
}) => {
  const { t } = useTranslation();
  const [typed, setTyped] = useState('');
  const [busy, setBusy] = useState(false);

  const targetText = t('delete.confirmWord');
  const target = normalizeText(targetText);
  const matches = normalizeText(typed) === target;

  const handleConfirm = async () => {
    if (!matches || busy) return;
    setBusy(true);
    try {
      await onConfirm();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={title}
      titleId="confirm-delete-title"
      onClose={onCancel}
      closeLabel={t('common.cancel')}
      icon={<DialogDangerIcon />}
      tone="danger"
      footer={
        <>
          <button type="button" onClick={onCancel} className="btn btn-secondary text-sm">
            {t('common.cancel')}
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            disabled={!matches || busy}
            className="btn btn-danger text-sm disabled:opacity-40"
            aria-disabled={!matches || busy}
          >
            {busy ? t('delete.deleting') : t('delete.confirm')}
          </button>
        </>
      }
    >
      <p>{description}</p>

      <div className="pt-2">
        <TextField
          label={t('delete.typeLabel', { target: targetText })}
          autoFocus
          value={typed}
          onChange={setTyped}
          onKeyDown={(event) => {
            if (event.key === 'Enter') void handleConfirm();
          }}
          autoComplete="off"
          spellCheck={false}
        />
        <p className="mt-1.5 text-sm font-semibold text-danger">{t('delete.irreversible')}</p>
      </div>
    </Dialog>
  );
};

export default ConfirmDeleteModal;
