import React, { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import type { BrandIconProps } from '../ui/brandIcons';
import {
  ChevronDown,
  Eye,
  FileText,
  Pencil,
  Plus,
  Save,
  Stethoscope,
  Tooth,
  Trash2,
} from '../ui/brandIcons';
import type { CustomFormat, LicenseTier, TemplateSchema } from '../../types';
import {
  useAddExtension,
  useConsultationsQuery,
  useCreateCustomFormat,
  useCustomFormatsQuery,
  useDeleteCustomFormat,
  useDeleteExtension,
  useExtensionsQuery,
  useUpdateCustomFormat,
} from '../../hooks/useClinic';
import { BUILTIN_TEMPLATES } from '../../templates/extensions';
import { getRequiredSectionIds, moveSection, nextSectionOrder } from '../../templates/customFormats';
import {
  canAddModule,
  canCreateFormat,
  canHideSection,
  getLockedFormatIds,
  MAX_FREE_FORMATS,
} from '../../templates/entitlements';
import type { CustomFieldExtension } from '../../types';
import { sectionTitle, templateName, templateSpecialty } from '../../i18n/templateText';
import { FIELD_LIMITS } from '../../lib/limits';
import { ConfirmDeleteModal } from '../ui/ConfirmDeleteModal';
import { Dialog } from '../ui/Dialog';
import { TextField } from '../ui/FormControls';
import { AddModuleDialog, type AddModuleDraft } from './AddModuleDialog';

export interface FormatBuilderProps {
  dek: CryptoKey | null;
  licenseTier: LicenseTier;
}

/** One glyph per base, exactly the pair used by "Nueva historia". */
const BASE_ICONS: Record<string, React.FC<BrandIconProps>> = {
  optometry_master_v1: Eye,
  general_medicine_v1: Stethoscope,
  odontology_master_v1: Tooth,
};

const baseIcon = (baseTemplateId: string) => BASE_ICONS[baseTemplateId] ?? FileText;

/**
 * Every section of the base, in the order the format stores, with anything the
 * order forgot appended in template order. The editor always sees the whole
 * base, hidden sections included, so hiding stays reversible.
 */
function orderedSectionIds(base: TemplateSchema, format: CustomFormat): string[] {
  const ids = new Set(base.sections.map((section) => section.id));
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of [...format.sectionOrder, ...nextSectionOrder(base)]) {
    if (!ids.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

/**
 * The builder for doctor-authored history formats. It lists what is saved and
 * opens one at a time for editing; every write goes through the clinic hooks,
 * so the editor, the menu and the print layer see the change at once.
 */
export const FormatBuilder: React.FC<FormatBuilderProps> = ({ dek, licenseTier }) => {
  const { t } = useTranslation();
  const { data: savedFormats } = useCustomFormatsQuery(dek);
  const { data: extensions } = useExtensionsQuery(dek);
  const { data: consultations } = useConsultationsQuery(dek);
  const formats = savedFormats ?? [];
  const allExtensions = extensions ?? [];

  const createFormat = useCreateCustomFormat(dek, licenseTier);
  const updateFormat = useUpdateCustomFormat(dek);
  const deleteFormat = useDeleteCustomFormat(dek);
  const deleteExtension = useDeleteExtension(dek);
  const addExtension = useAddExtension(dek);

  const [creating, setCreating] = useState(false);
  const [createName, setCreateName] = useState('');
  const [createPresetId, setCreatePresetId] = useState(BUILTIN_TEMPLATES[0].id);
  const [createError, setCreateError] = useState('');
  const [editError, setEditError] = useState('');
  const [editing, setEditing] = useState<CustomFormat | null>(null);
  const [renameTarget, setRenameTarget] = useState<CustomFormat | null>(null);
  const [renameName, setRenameName] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<CustomFormat | null>(null);
  const [moduleDeleteTarget, setModuleDeleteTarget] = useState<CustomFieldExtension | null>(null);
  const [moduleOpen, setModuleOpen] = useState(false);

  const editingModules = editing
    ? allExtensions.filter(
        (extension) => !extension.consultationId && extension.templateId === editing.id
      )
    : [];

  const moduleCount = (formatId: string) =>
    allExtensions.filter(
      (extension) => !extension.consultationId && extension.templateId === formatId
    ).length;

  const lockedFormatIds = new Set(getLockedFormatIds(formats, licenseTier));

  /*
   * A history stores only the format id, so removing the format would make it
   * fall back to General Medicine and lose the fields it was written with.
   * Deletion is therefore refused while any history still points at the format.
   * "Not known" counts as "has histories": if the list cannot be read we must
   * not assume the format is unused and destroy what we could not see.
   */
  const historiesKnown = consultations !== undefined;
  const hasHistories = (formatId: string) =>
    !historiesKnown ||
    (consultations ?? []).some((consultation) => consultation.templateId === formatId);

  const editingBase = useMemo(
    () =>
      editing
        ? BUILTIN_TEMPLATES.find((base) => base.id === editing.baseTemplateId) ??
          BUILTIN_TEMPLATES[0]
        : null,
    [editing]
  );

  const editingOrder = useMemo(
    () => (editing && editingBase ? orderedSectionIds(editingBase, editing) : []),
    [editing, editingBase]
  );

  const requiredIds = useMemo(
    () => (editingBase ? getRequiredSectionIds(editingBase) : []),
    [editingBase]
  );

  const startCreate = (presetId = BUILTIN_TEMPLATES[0].id, name = '') => {
    setCreateName(name);
    setCreatePresetId(presetId);
    setCreateError('');
    setCreating(true);
    setEditing(null);
  };

  const startDuplicate = (format: CustomFormat) => {
    startCreate(format.id, `${format.name} ${t('settings.format.copySuffix')}`);
  };

  const handleCreate = async (event: React.FormEvent) => {
    event.preventDefault();
    const name = createName.trim();
    if (!name) {
      setCreateError(t('settings.format.nameRequired'));
      return;
    }
    setCreateError('');
    try {
      const created = await createFormat.mutateAsync({
        name,
        sourceTemplateId: createPresetId,
      });
      setCreating(false);
      setEditing(created);
      toast.success(t('settings.format.created'));
    } catch (error) {
      const code = error instanceof Error ? error.message : '';
      toast.error(
        code === 'CUSTOM_FORMAT_LIMIT_REACHED'
          ? t('settings.format.limitReached', { max: MAX_FREE_FORMATS })
          : code === 'CUSTOM_FORMAT_MODULE_LIMIT_REACHED'
            ? t('settings.format.moduleLimitReached')
            : t('settings.format.saveFailed')
      );
    }
  };

  const startRename = (format: CustomFormat) => {
    setRenameTarget(format);
    setRenameName(format.name);
  };

  const handleRename = async () => {
    if (!renameTarget) return;
    const name = renameName.trim();
    if (!name) return;
    /*
     * Renaming from the row must not discard the hide/reorder edits that are
     * still unsaved in the open editor: when both are the same format, the
     * editor's copy is the one that gets confirmed and saved.
     */
    const target =
      editing && renameTarget.id === editing.id ? editing : renameTarget;
    try {
      const saved = await updateFormat.mutateAsync({ ...target, name });
      setEditing((current) =>
        current?.id === saved.id ? { ...current, name: saved.name } : current
      );
      setRenameTarget(null);
      toast.success(t('settings.format.renamed'));
    } catch {
      toast.error(t('settings.format.saveFailed'));
    }
  };

  const startDelete = (format: CustomFormat) => {
    if (!historiesKnown) {
      toast.error(t('settings.format.deleteUnavailable'));
      return;
    }
    if (hasHistories(format.id)) {
      toast.error(t('settings.format.deleteHasHistories'));
      return;
    }
    setDeleteTarget(format);
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const id = deleteTarget.id;
    // Re-checked at the mutation boundary: a history may have appeared while
    // the confirm was open.
    if (hasHistories(id)) {
      setDeleteTarget(null);
      toast.error(t('settings.format.deleteHasHistories'));
      return;
    }
    try {
      await deleteFormat.mutateAsync(id);
      setEditing((current) => (current?.id === id ? null : current));
      setDeleteTarget(null);
      toast.success(t('settings.format.deleted'));
    } catch {
      toast.error(t('settings.format.deleteFailed'));
    }
  };

  const handleSave = async () => {
    if (!editing) return;
    const name = editing.name.trim();
    if (!name) {
      setEditError(t('settings.format.nameRequired'));
      return;
    }
    setEditError('');
    try {
      const saved = await updateFormat.mutateAsync({
        ...editing,
        name,
        sectionOrder: editingOrder,
      });
      setEditing(saved);
      toast.success(t('settings.format.saved'));
    } catch {
      toast.error(t('settings.format.saveFailed'));
    }
  };

  const handleAddModule = async (draft: AddModuleDraft) => {
    if (!editing) return;
    const uuid = globalThis.crypto?.randomUUID?.();
    await addExtension.mutateAsync({
      id: `ext_${uuid ?? Date.now()}`,
      templateId: editing.id,
      title: draft.title,
      kind: draft.kind,
      rows: draft.rows,
      customImageBase64: draft.customImageBase64,
      createdAt: new Date().toISOString(),
    });
    toast.success(t('toast.sectionAdded'));
  };

  const moduleHasData = (extension: CustomFieldExtension): boolean => {
    if (!editing) return false;
    const sectionId = `ext_${extension.id}`;
    const fieldId = `ext_field_${extension.id}`;
    return (consultations ?? []).some(
      (consultation) =>
        consultation.templateId === editing.id &&
        (Boolean(consultation.values?.[sectionId]) ||
          Boolean(consultation.values?.[fieldId]) ||
          Boolean(consultation.sectionComments?.[sectionId]?.trim()) ||
          Boolean(consultation.drawings?.[sectionId]?.strokes?.length))
    );
  };

  const startModuleDelete = (extension: CustomFieldExtension) => {
    if (moduleHasData(extension)) {
      toast.error(t('settings.format.moduleInUse'));
      return;
    }
    setModuleDeleteTarget(extension);
  };

  const handleModuleDelete = async () => {
    if (!moduleDeleteTarget) return;
    await deleteExtension.mutateAsync(moduleDeleteTarget.id);
    setModuleDeleteTarget(null);
    toast.success(t('toast.sectionRemoved'));
  };

  const canCreate = canCreateFormat({ existingCount: formats.length, tier: licenseTier });
  const canAdd = editing
    ? canAddModule({ existingCount: moduleCount(editing.id), tier: licenseTier })
    : false;
  const EditingIcon = editing ? baseIcon(editing.baseTemplateId) : FileText;

  return (
    <div className="space-y-4">
      <section className="surface space-y-3">
        <div>
          <h2 className="text-base font-bold text-ink">{t('settings.format.title')}</h2>
          <p className="text-base text-ink-muted">{t('settings.format.lead')}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => startCreate()}
            disabled={!canCreate || creating}
            className="btn btn-primary text-sm disabled:opacity-50"
          >
            <Plus className="h-4 w-4" /> {t('settings.format.create')}
          </button>
        </div>

        {formats.length === 0 ? (
          <p className="text-base text-ink-soft">{t('settings.format.empty')}</p>
        ) : (
          <ul className="space-y-2">
            {formats.map((format) => {
              const base = BUILTIN_TEMPLATES.find((item) => item.id === format.baseTemplateId);
              const Icon = baseIcon(format.baseTemplateId);
              const count = moduleCount(format.id);
              const used = hasHistories(format.id);
              const locked = lockedFormatIds.has(format.id);
              const baseName = base ? templateSpecialty(t, base) : '';
              const moduleLabel =
                count === 0
                  ? t('settings.format.modulesNone')
                  : t('settings.format.modules', { count });
              return (
                <li key={format.id} className="rounded border border-hairline p-3">
                  <div className="flex items-start gap-2.5">
                    <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded border border-hairline text-ink-muted">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-ink">{format.name}</p>
                      <p className="text-xs text-ink-muted">
                        {[baseName, moduleLabel].filter(Boolean).join(' · ')}
                      </p>
                      {locked && (
                        <p className="mt-1 text-xs font-semibold text-warn-ink">
                          {t('settings.format.lockedOverLimit')}
                        </p>
                      )}
                      {used && (
                        <p className="mt-1 text-xs text-ink-soft">
                          {t('settings.format.deleteHasHistories')}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="mt-2 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setCreating(false);
                        setEditError('');
                        setEditing(format);
                      }}
                      className="btn btn-secondary text-sm"
                    >
                      <Pencil className="h-4 w-4" /> {t('settings.format.edit')}
                    </button>
                    <button
                      type="button"
                      onClick={() => startDuplicate(format)}
                      disabled={!canCreate}
                      className="btn btn-ghost text-sm disabled:opacity-50"
                    >
                      {t('settings.format.duplicate')}
                    </button>
                    <button
                      type="button"
                      onClick={() => startRename(format)}
                      className="btn btn-ghost text-sm"
                    >
                      {t('settings.format.rename')}
                    </button>
                    <button
                      type="button"
                      onClick={() => startDelete(format)}
                      className="btn btn-ghost text-sm text-danger"
                    >
                      <Trash2 className="h-4 w-4" /> {t('settings.format.delete')}
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {creating && (
        <form onSubmit={handleCreate} className="surface space-y-3">
          <h2 className="text-base font-bold text-ink">{t('settings.format.create')}</h2>

          <TextField
            label={t('settings.format.name')}
            maxLength={FIELD_LIMITS.short}
            value={createName}
            onChange={setCreateName}
            placeholder={t('settings.format.namePlaceholder')}
            required
            error={createError || undefined}
          />

          <div className="space-y-2">
            <p className="eyebrow">{t('settings.format.preset')}</p>
            <p className="text-base text-ink-muted">{t('settings.format.presetLead')}</p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BUILTIN_TEMPLATES.map((base) => {
                const Icon = baseIcon(base.id);
                const selected = createPresetId === base.id;
                return (
                  <button
                    key={base.id}
                    type="button"
                    onClick={() => setCreatePresetId(base.id)}
                    aria-pressed={selected}
                    className={`flex min-h-11 items-center gap-2 rounded border px-3 py-2 text-left ${
                      selected
                        ? 'border-accent bg-accent-soft text-ink'
                        : 'border-hairline text-ink-soft'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold">
                        {templateName(t, base)}
                      </span>
                      <span className="block break-words text-xs text-ink-muted">
                        {templateSpecialty(t, base)}
                      </span>
                    </span>
                  </button>
                );
              })}
              {formats.map((format) => {
                const Icon = baseIcon(format.baseTemplateId);
                const selected = createPresetId === format.id;
                const base = BUILTIN_TEMPLATES.find((item) => item.id === format.baseTemplateId);
                return (
                  <button
                    key={format.id}
                    type="button"
                    onClick={() => setCreatePresetId(format.id)}
                    aria-pressed={selected}
                    className={`flex min-h-11 items-center gap-2 rounded border px-3 py-2 text-left ${
                      selected
                        ? 'border-accent bg-accent-soft text-ink'
                        : 'border-hairline text-ink-soft'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="min-w-0">
                      <span className="block break-words text-sm font-semibold">{format.name}</span>
                      <span className="block break-words text-xs text-ink-muted">
                        {base ? templateSpecialty(t, base) : ''}
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            <button
              type="button"
              onClick={() => setCreating(false)}
              className="btn btn-secondary text-sm"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={createFormat.isPending}
              className="btn btn-primary text-sm disabled:opacity-60"
            >
              {t('settings.format.createAction')}
            </button>
          </div>
        </form>
      )}

      {editing && editingBase && (
        <section className="surface space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <h2 className="truncate text-base font-bold text-ink">{editing.name}</h2>
              <p className="flex items-center gap-1.5 text-xs text-ink-muted">
                <EditingIcon className="h-3.5 w-3.5" />
                {templateSpecialty(t, editingBase)}
              </p>
            </div>
          </div>

          <TextField
            label={t('settings.format.name')}
            maxLength={FIELD_LIMITS.short}
            value={editing.name}
            onChange={(value) => {
              setEditing({ ...editing, name: value });
              if (editError) setEditError('');
            }}
            required
            error={editError || undefined}
          />

          <div className="space-y-1">
            <h3 className="text-sm font-bold text-ink">{t('settings.format.sections')}</h3>
            <p className="text-base text-ink-muted">{t('settings.format.sectionsLead')}</p>
          </div>

          <ul>
            {editingOrder.map((sectionId, index) => {
              const section = editingBase.sections.find((item) => item.id === sectionId);
              if (!section) return null;
              const required = requiredIds.includes(sectionId);
              const hidden = editing.hiddenSectionIds.includes(sectionId);
              const hideable =
                section.kind !== 'consent_block' &&
                canHideSection({
                  sectionId,
                  requiredSectionIds: requiredIds,
                  tier: licenseTier,
                });
              const title = sectionTitle(t, editingBase.id, section);

              return (
                <li
                  key={sectionId}
                  className="flex flex-wrap items-center gap-2 border-b border-line py-2 last:border-b-0"
                >
                  <div className="min-w-0 flex-1">
                    <p
                      className={`text-sm font-semibold ${
                        hidden && !required ? 'text-ink-muted' : 'text-ink'
                      }`}
                    >
                      {title}
                    </p>
                    {required && (
                      <span className="mt-1 inline-block rounded border border-hairline px-1.5 py-0.5 text-xs font-semibold text-ink-soft">
                        {t('settings.format.required')}
                      </span>
                    )}
                  </div>

                  {hideable && (
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          hiddenSectionIds: hidden
                            ? editing.hiddenSectionIds.filter((id) => id !== sectionId)
                            : [...editing.hiddenSectionIds, sectionId],
                        })
                      }
                      aria-label={hidden ? t('settings.format.show') : t('settings.format.hide')}
                      className="btn btn-ghost btn-inline min-h-10 text-sm"
                    >
                      {hidden ? t('settings.format.show') : t('settings.format.hide')}
                    </button>
                  )}

                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          sectionOrder: moveSection(editingOrder, sectionId, 'up'),
                        })
                      }
                      disabled={index === 0}
                      aria-label={t('settings.format.moveUp')}
                      className="grid h-10 w-10 place-items-center rounded border border-hairline text-ink-soft disabled:opacity-40"
                    >
                      <ChevronDown className="h-4 w-4 rotate-180" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setEditing({
                          ...editing,
                          sectionOrder: moveSection(editingOrder, sectionId, 'down'),
                        })
                      }
                      disabled={index === editingOrder.length - 1}
                      aria-label={t('settings.format.moveDown')}
                      className="grid h-10 w-10 place-items-center rounded border border-hairline text-ink-soft disabled:opacity-40"
                    >
                      <ChevronDown className="h-4 w-4" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>

          <div className="space-y-2 rounded border border-dashed border-hairline p-3">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="min-w-0">
                <p className="text-base font-semibold text-ink">{t('settings.format.modulesTitle')}</p>
                <p className="text-base text-ink-muted">{t('settings.format.modulesLead')}</p>
              </div>
              <button
                type="button"
                onClick={() => setModuleOpen(true)}
                disabled={!canAdd}
                className="btn btn-secondary text-sm disabled:opacity-50"
              >
                <Plus className="h-4 w-4" /> {t('settings.format.addModule')}
              </button>
            </div>
            {editingModules.length > 0 && (
              <ul className="divide-y divide-line border-t border-line">
                {editingModules.map((extension) => (
                  <li key={extension.id} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold text-ink">
                      {extension.title}
                    </span>
                    <button
                      type="button"
                      onClick={() => startModuleDelete(extension)}
                      aria-label={t('settings.format.removeModuleAria', {
                        title: extension.title,
                      })}
                      className="grid h-10 w-10 shrink-0 place-items-center rounded border border-hairline text-ink-muted hover:text-danger"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={!editing.name.trim() || updateFormat.isPending}
              className="btn btn-primary text-sm disabled:opacity-60"
            >
              <Save className="h-4 w-4" /> {t('settings.format.save')}
            </button>
          </div>
        </section>
      )}

      <AddModuleDialog
        open={moduleOpen && Boolean(editing)}
        onClose={() => setModuleOpen(false)}
        onSubmit={handleAddModule}
        existingCount={editing ? moduleCount(editing.id) : 0}
        licenseTier={licenseTier}
      />

      {moduleDeleteTarget && (
        <ConfirmDeleteModal
          title={t('settings.format.removeModuleTitle')}
          description={t('settings.format.removeModuleWarning', {
            title: moduleDeleteTarget.title,
          })}
          onCancel={() => setModuleDeleteTarget(null)}
          onConfirm={handleModuleDelete}
        />
      )}

      {renameTarget && (
        <Dialog
          title={t('settings.format.renameTitle')}
          titleId="rename-format-title"
          onClose={() => setRenameTarget(null)}
          closeLabel={t('common.close')}
          icon={<Pencil className="h-4 w-4" />}
          footer={
            <>
              <button
                type="button"
                onClick={() => setRenameTarget(null)}
                className="btn btn-secondary text-sm"
              >
                {t('common.cancel')}
              </button>
              <button
                type="button"
                onClick={() => void handleRename()}
                disabled={!renameName.trim() || updateFormat.isPending}
                className="btn btn-primary text-sm disabled:opacity-60"
              >
                {t('common.save')}
              </button>
            </>
          }
        >
          <TextField
            label={t('settings.format.name')}
            maxLength={FIELD_LIMITS.short}
            value={renameName}
            onChange={setRenameName}
            required
            autoFocus
          />
        </Dialog>
      )}

      {deleteTarget && (
        <ConfirmDeleteModal
          title={t('settings.format.deleteTitle')}
          description={t('settings.format.deleteWarning', { name: deleteTarget.name })}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDelete}
        />
      )}
    </div>
  );
};

export default FormatBuilder;
