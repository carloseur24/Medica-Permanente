import React, { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import type { CustomFieldExtension, LicenseTier } from '../../types';
import { validateNewExtension } from '../../templates/extensions';
import { MAX_FREE_EXTENSIONS } from '../../templates/config';
import { FIELD_LIMITS } from '../../lib/limits';
import { Dialog } from '../ui/Dialog';
import { FileField, SelectField, TextField } from '../ui/FormControls';
import { ImagePlus, Plus } from '../ui/brandIcons';

/** Everything a module needs, without the ids and timestamps the caller owns. */
export interface AddModuleDraft {
  title: string;
  kind: CustomFieldExtension['kind'];
  rows?: string[];
  customImageBase64?: string;
}

export interface AddModuleDialogProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (draft: AddModuleDraft) => Promise<void> | void;
  /** Modules already on the target, passed straight to `validateNewExtension`. */
  existingCount: number;
  licenseTier: LicenseTier;
}

/**
 * A new own section, shared by the editor and the format builder. It owns its
 * form state, the image reading and the validation; the caller only decides
 * where the module is stored. Closing always discards the draft, so a rejected
 * submit never leaves half a module behind.
 */
export const AddModuleDialog: React.FC<AddModuleDialogProps> = ({
  open,
  onClose,
  onSubmit,
  existingCount,
  licenseTier,
}) => {
  const { t } = useTranslation();
  const [title, setTitle] = useState('');
  const [kind, setKind] = useState<CustomFieldExtension['kind']>('text');
  const [rows, setRows] = useState('');
  const [image, setImage] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const titleId = 'add-module-title';

  useEffect(() => {
    if (!open) return;
    setTitle('');
    setKind('text');
    setRows('');
    setImage('');
    setError('');
    setBusy(false);
  }, [open]);

  if (!open) return null;

  const handleImage = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault();
    setError('');
    const check = validateNewExtension(existingCount, licenseTier, { title, kind });
    if (!check.ok) {
      setError(
        check.reason === 'LIMIT_REACHED'
          ? t('editor.extLimit', { max: MAX_FREE_EXTENSIONS })
          : t('editor.extInvalid')
      );
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        title: title.trim(),
        kind,
        rows:
          kind === 'matrix_row'
            ? rows
                .split(',')
                .map((row) => row.trim())
                .filter((row) => row.length > 0)
            : undefined,
        customImageBase64: kind === 'custom_image_canvas' ? image : undefined,
      });
      onClose();
    } catch {
      setError(t('templates.addModule.failed'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog
      title={t('templates.addModule.title')}
      titleId={titleId}
      onClose={onClose}
      closeLabel={t('common.close')}
      icon={<Plus className="h-4 w-4" />}
      footer={
        <>
          <button type="button" onClick={onClose} className="btn btn-secondary text-sm">
            {t('common.cancel')}
          </button>
          <button
            type="submit"
            form="add-module-form"
            disabled={busy}
            className="btn btn-primary text-sm disabled:opacity-60"
          >
            {t('templates.addModule.confirm')}
          </button>
        </>
      }
    >
      <p>{t('templates.addModule.lead')}</p>

      <form id="add-module-form" onSubmit={handleSubmit} className="space-y-3 pt-1">
        <TextField
          label={t('editor.extName')}
          maxLength={FIELD_LIMITS.short}
          value={title}
          onChange={setTitle}
          required
          autoFocus
          error={error || undefined}
        />

        <SelectField
          label={t('editor.extKind')}
          value={kind}
          onChange={(value) => setKind(value as CustomFieldExtension['kind'])}
          options={[
            { value: 'text', label: t('editor.extKindText') },
            { value: 'number', label: t('editor.extKindNumber') },
            { value: 'matrix_row', label: t('editor.extKindMatrix') },
            { value: 'custom_image_canvas', label: t('editor.extKindImage') },
          ]}
        />

        {kind === 'matrix_row' && (
          <TextField label={t('editor.extRows')} value={rows} onChange={setRows} />
        )}

        {kind === 'custom_image_canvas' && (
          <div className="space-y-2">
            <FileField
              accept="image/*"
              onFile={handleImage}
              className="w-full"
              label={
                <>
                  <ImagePlus className="h-4 w-4" />
                  {image ? t('editor.extImageLoaded') : t('editor.extImageUpload')}
                </>
              }
            />
            {image && (
              <img
                src={image}
                alt={t('editor.extPreviewAlt')}
                className="mx-auto max-h-32 rounded border border-hairline object-contain"
              />
            )}
          </div>
        )}
      </form>
    </Dialog>
  );
};

export default AddModuleDialog;
