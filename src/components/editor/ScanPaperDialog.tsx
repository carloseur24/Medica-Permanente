import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { FieldDef, TemplateSchema } from '../../types';
import { Dialog } from '../ui/Dialog';
import { FileField, SelectField, TextField } from '../ui/FormControls';
import { FileText, ImagePlus, Sparkles } from '../ui/brandIcons';
import { extractPaperText, matchTemplateFields } from '../../lib/paperOcr';
import { fieldLabel, sectionTitle } from '../../i18n/templateText';

interface ScanPaperDialogProps {
  open: boolean;
  onClose: () => void;
  template: TemplateSchema;
  labelTemplateId: string;
  onApplyText: (sectionId: string, text: string) => void;
  onApplyFields: (values: Record<string, string>) => void;
  onAttachImage: (imageBase64: string) => Promise<void>;
}

export const ScanPaperDialog: React.FC<ScanPaperDialogProps> = ({
  open,
  onClose,
  template,
  labelTemplateId,
  onApplyText,
  onApplyFields,
  onAttachImage,
}) => {
  const { t } = useTranslation();
  const [image, setImage] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [reading, setReading] = useState(false);
  const [attaching, setAttaching] = useState(false);
  const sections = useMemo(
    () => template.sections.filter((section) => section.kind !== 'consent_block'),
    [template]
  );
  const [targetSectionId, setTargetSectionId] = useState('');

  useEffect(() => {
    if (!open) return;
    setImage('');
    setText('');
    setError('');
    setReading(false);
    setAttaching(false);
    const first = template.sections.find((section) => section.kind !== 'consent_block');
    setTargetSectionId(first?.id ?? '');
  }, [open, template]);

  const handleFile = (file: File | null) => {
    if (!file) return;
    setError('');
    /*
     * Decode through an object URL instead of FileReader: a 20 MB camera photo
     * becomes a ~27 MB base64 string plus a full-size decoded bitmap, which is
     * what ran low-end phones out of memory. Downscale once and release the
     * source before OCR or attachment copies it again.
     */
    const objectUrl = URL.createObjectURL(file);
    const picture = new Image();
    let settled = false;
    const release = () => {
      picture.onload = null;
      picture.onerror = null;
      picture.src = '';
      URL.revokeObjectURL(objectUrl);
    };

    picture.onload = () => {
      if (settled) return;
      settled = true;
      try {
        const maxSide = 1280;
        const sourceWidth = picture.naturalWidth || picture.width;
        const sourceHeight = picture.naturalHeight || picture.height;
        const scale = Math.min(1, maxSide / Math.max(sourceWidth, sourceHeight));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(sourceWidth * scale));
        canvas.height = Math.max(1, Math.round(sourceHeight * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          setError(t('editor.scanFailed'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(picture, 0, 0, canvas.width, canvas.height);
        const nextImage = canvas.toDataURL('image/jpeg', 0.78);
        canvas.width = 0;
        canvas.height = 0;
        setImage(nextImage);
      } catch {
        setError(t('editor.scanFailed'));
      } finally {
        release();
      }
    };
    picture.onerror = () => {
      if (settled) return;
      settled = true;
      release();
      setError(t('editor.scanFailed'));
    };
    picture.decoding = 'async';
    picture.src = objectUrl;
  };

  const handleRead = async () => {
    if (!image) {
      setError(t('editor.scanNeedImage'));
      return;
    }
    setError('');
    setReading(true);
    try {
      const recognized = await extractPaperText(image);
      setText(recognized);
      if (!recognized.trim()) toast.message(t('editor.scanNoText'));
    } catch (caught) {
      const code = caught instanceof Error ? caught.message : '';
      setError(
        code === 'OCR_UNAVAILABLE'
          ? t('editor.scanUnavailable')
          : code === 'OCR_TOO_HEAVY'
            ? t('editor.scanOcrTooHeavy')
            : t('editor.scanFailed')
      );
    } finally {
      setReading(false);
    }
  };

  const handleFillFields = () => {
    if (!text.trim()) {
      setError(t('editor.scanNeedsText'));
      return;
    }
    setError('');
    const matches = matchTemplateFields(template, text, (field: FieldDef) =>
      fieldLabel(t, labelTemplateId, field)
    );
    const count = Object.keys(matches).length;
    if (count === 0) {
      toast.message(t('editor.scanNoMatches'));
      return;
    }
    onApplyFields(matches);
    toast.success(t('editor.scanFieldsFilled', { count }));
  };

  const handleApplyComments = () => {
    if (!text.trim()) {
      setError(t('editor.scanNeedsText'));
      return;
    }
    if (!targetSectionId) return;
    setError('');
    onApplyText(targetSectionId, text.trim());
    toast.success(t('editor.scanApplied'));
  };

  const handleAttach = async () => {
    if (!image) {
      setError(t('editor.scanNeedImage'));
      return;
    }
    setError('');
    setAttaching(true);
    try {
      await onAttachImage(image);
    } catch {
      setError(t('editor.scanTooHeavy'));
    } finally {
      setAttaching(false);
    }
  };

  if (!open) return null;

  return (
    <Dialog
      title={t('editor.scanTitle')}
      titleId="scan-paper-title"
      onClose={onClose}
      closeLabel={t('common.close')}
      icon={<FileText className="h-4 w-4" />}
      footer={
        <button type="button" onClick={onClose} className="btn btn-secondary text-sm">
          {t('common.close')}
        </button>
      }
    >
      <p>{t('editor.scanLead')}</p>

      <div className="space-y-3 pt-1">
        {image ? (
          <div className="space-y-2">
            <img
              src={image}
              alt={t('editor.scanImageAlt')}
              className="mx-auto max-h-64 w-full rounded border border-hairline object-contain"
            />
            <FileField
              accept="image/*"
              capture="environment"
              variant="dropzone"
              onFile={handleFile}
              maxBytes={20 * 1024 * 1024}
              className="min-h-14"
              label={
                <span className="flex items-center gap-2 text-sm font-semibold">
                  <ImagePlus className="h-4 w-4" /> {t('editor.scanChange')}
                </span>
              }
            />
          </div>
        ) : (
          <FileField
            accept="image/*"
            capture="environment"
            variant="dropzone"
            onFile={handleFile}
            maxBytes={20 * 1024 * 1024}
            label={
              <span className="flex flex-col items-center gap-1">
                <ImagePlus className="h-5 w-5" />
                <span className="text-sm font-semibold">{t('editor.scanPick')}</span>
              </span>
            }
          />
        )}

        <button
          type="button"
          onClick={() => void handleRead()}
          disabled={!image || reading}
          className="btn btn-primary w-full py-3 text-sm disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          {reading ? t('editor.scanReading') : t('editor.scanRead')}
        </button>

        {error && <p className="text-sm font-semibold text-danger">{error}</p>}

        <TextField
          label={t('editor.scanTextLabel')}
          placeholder={t('editor.scanTextPlaceholder')}
          value={text}
          onChange={setText}
          multiline
          rows={5}
        />

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <button
            type="button"
            onClick={handleFillFields}
            disabled={!text.trim()}
            className="btn btn-secondary w-full py-3 text-sm disabled:opacity-50"
          >
            {t('editor.scanFillFields')}
          </button>
          <button
            type="button"
            onClick={() => void handleAttach()}
            disabled={!image || attaching}
            className="btn btn-secondary w-full py-3 text-sm disabled:opacity-50"
          >
            {t('editor.scanAttach')}
          </button>
        </div>

        <div className="space-y-2 rounded-md border border-line bg-muted p-3">
          <SelectField
            label={t('editor.scanSectionLabel')}
            value={targetSectionId}
            onChange={setTargetSectionId}
            options={sections.map((section) => ({
              value: section.id,
              label: sectionTitle(t, labelTemplateId, section),
            }))}
          />
          <button
            type="button"
            onClick={handleApplyComments}
            disabled={!text.trim() || !targetSectionId}
            className="btn btn-secondary w-full py-3 text-sm disabled:opacity-50"
          >
            {t('editor.scanApply')}
          </button>
        </div>

        <p className="text-xs text-ink-muted">{t('editor.scanPrivacy')}</p>
      </div>
    </Dialog>
  );
};

export default ScanPaperDialog;
