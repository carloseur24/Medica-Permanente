import React, { useState } from 'react';
import {
  Check,
  Download,
  ExternalLink,
  ShieldAlert,
  Sparkles,
  Upload,
  Users,
} from 'lucide-react';
import type { DoctorSettings, WatermarkStyleOption } from '../../types';
import {
  buildWatermarkRequestWhatsAppUrl,
  WATERMARK_STYLE_OPTIONS,
} from '../../print/watermarkPromptConfig';
import { CUSTODY_COPY } from '../../legal/custodyNotices';
import { BETA_PROGRAM_COPY } from '../../legal/betaNotice';
import { exportEncryptedBackup, importEncryptedBackup } from '../../db/dexie';

interface SettingsAndPlansViewProps {
  settings: DoctorSettings;
  onSaveSettings: (next: DoctorSettings) => Promise<void>;
  onBackupImported: () => Promise<void>;
  initialTab?: 'settings' | 'plans';
}

export const SettingsAndPlansView: React.FC<SettingsAndPlansViewProps> = ({
  settings,
  onSaveSettings,
  onBackupImported,
  initialTab = 'settings',
}) => {
  const [tab, setTab] = useState<'settings' | 'plans'>(initialTab);
  const [form, setForm] = useState<DoctorSettings>(settings);
  const [selectedWmStyle, setSelectedWmStyle] = useState<WatermarkStyleOption>('emblem_text');
  const [statusMsg, setStatusMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveSettings(form);
    setStatusMsg('Configuración guardada en tu dispositivo.');
    window.setTimeout(() => setStatusMsg(''), 3000);
  };

  const handleLogoFile = (file: File | null) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setForm({ ...form, watermarkBase64: reader.result });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleExport = async () => {
    const json = await exportEncryptedBackup();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `medica-permanente-respaldo-${new Date().toISOString().slice(0, 10)}.mpenc`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const res = await importEncryptedBackup(text);
      await onBackupImported();
      setStatusMsg(
        `Copia restaurada: ${res.importedPatients} pacientes y ${res.importedConsultations} consultas.`
      );
    } catch {
      setStatusMsg('El archivo de copia no es válido.');
    }
  };

  const whatsappUrl = buildWatermarkRequestWhatsAppUrl({
    doctorName: form.fullName,
    clinicName: form.clinicName,
    specialty: form.specialty,
    styleId: selectedWmStyle,
  });

  return (
    <div className="space-y-5 pb-10">
      <div className="flex gap-2 border-b border-slate-200 pb-2">
        <button
          type="button"
          onClick={() => setTab('settings')}
          className={`rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'settings' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          Profesional, Marca de Agua y Respaldo
        </button>
        <button
          type="button"
          onClick={() => setTab('plans')}
          className={`inline-flex items-center gap-1 rounded-lg px-3.5 py-2 text-xs font-semibold ${
            tab === 'plans' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Sparkles className="h-3.5 w-3.5" /> Planes (Sin Anuncios)
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {tab === 'settings' ? (
        <form onSubmit={handleSave} className="space-y-5">
          {/* Doctor Identity */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-bold text-slate-900">
              Datos del Profesional (se prellenan en cada historia)
            </h2>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                value={form.fullName}
                onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                placeholder="Nombre y título (Ej. Lcdo. Roberto Pacheco)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={form.specialty}
                onChange={(e) => setForm({ ...form, specialty: e.target.value })}
                placeholder="Especialidad"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={form.university}
                onChange={(e) => setForm({ ...form, university: e.target.value })}
                placeholder="Universidad / Casa de estudios"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={form.registryId}
                onChange={(e) => setForm({ ...form, registryId: e.target.value })}
                placeholder="Registro MPPS / Colegio / C.I."
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={form.clinicName}
                onChange={(e) => setForm({ ...form, clinicName: e.target.value })}
                placeholder="Nombre del consultorio u óptica"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={form.clinicPhone}
                onChange={(e) => setForm({ ...form, clinicPhone: e.target.value })}
                placeholder="Teléfono del consultorio"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          {/* Watermark + 4-Option Concierge Converter */}
          <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-4">
            <h2 className="text-sm font-bold text-slate-900">Documento y Marca de Agua</h2>
            <div className="flex flex-wrap items-center gap-4">
              <div className="flex h-24 w-24 items-center justify-center rounded-xl border border-slate-200 bg-slate-50 p-2">
                {form.watermarkBase64 ? (
                  <img
                    src={form.watermarkBase64}
                    alt="Marca de agua actual"
                    className="max-h-full max-w-full object-contain"
                  />
                ) : (
                  <span className="text-[11px] text-slate-400">Sin logo</span>
                )}
              </div>
              <div className="space-y-2">
                <div className="flex flex-wrap gap-2">
                  <label className="cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                    Subir logo propio
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleLogoFile(e.target.files?.[0] ?? null)}
                    />
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({ ...form, watermarkBase64: '/assets/optirapido-watermark.png' })
                    }
                    className="rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Usar emblema Opti Rápido (Demo)
                  </button>
                </div>
                <label className="flex items-center gap-2 text-xs text-slate-600">
                  Opacidad al imprimir ({Math.round(form.watermarkOpacity * 100)}%)
                  <input
                    type="range"
                    min={0.05}
                    max={0.2}
                    step={0.01}
                    value={form.watermarkOpacity}
                    onChange={(e) => setForm({ ...form, watermarkOpacity: Number(e.target.value) })}
                    className="accent-slate-900"
                  />
                </label>
              </div>
            </div>

            {/* 4-Option Watermark Concierge Box */}
            <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3.5 space-y-3">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  ¿Tu logo tiene fondo o baja calidad? Conviértelo en marca de agua profesional
                </p>
                <p className="text-xs text-slate-600">
                  Elige uno de los 4 estilos y te lo enviamos limpio y listo para tus historias clínicas.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {WATERMARK_STYLE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedWmStyle(opt.id)}
                    className={`rounded-lg border p-2.5 text-left text-xs transition ${
                      selectedWmStyle === opt.id
                        ? 'border-blue-600 bg-white ring-1 ring-blue-500'
                        : 'border-slate-200 bg-white/70 hover:bg-white'
                    }`}
                  >
                    <p className="font-semibold text-slate-900">{opt.label}</p>
                    <p className="mt-0.5 text-[11px] text-slate-500">{opt.description}</p>
                  </button>
                ))}
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Solicitar conversión por WhatsApp
              </a>
            </div>
          </div>

          {/* Always-Available Manual Backup + Premium Auto-Backup CTA */}
          <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-4">
            <div className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-xs text-amber-950">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
              <div className="space-y-1">
                <p className="font-bold">{CUSTODY_COPY.title}</p>
                <p>{CUSTODY_COPY.body}</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleExport}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
              >
                <Download className="h-3.5 w-3.5" /> Descargar copia de seguridad (.mpenc)
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5" /> Restaurar copia
                <input
                  type="file"
                  accept=".mpenc,.json"
                  className="hidden"
                  onChange={(e) => handleImport(e.target.files?.[0] ?? null)}
                />
              </label>
              <button
                type="button"
                onClick={() => setTab('plans')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <Sparkles className="h-3.5 w-3.5" /> {CUSTODY_COPY.premiumAutoBackupCta}
              </button>
            </div>
          </div>

          <button
            type="submit"
            className="rounded-xl bg-slate-900 px-5 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
          >
            Guardar configuración
          </button>
        </form>
      ) : (
        /* Zero-Ads Plans & Monetization Architecture */
        <div className="space-y-4">
          <div className="rounded-2xl border-2 border-indigo-500 bg-indigo-50/70 p-5 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-indigo-600 px-2.5 py-0.5 text-[10px] font-bold uppercase text-white">
                {BETA_PROGRAM_COPY.badge}
              </span>
              <span className="text-sm font-bold text-indigo-950">
                {BETA_PROGRAM_COPY.rewardHeadline}
              </span>
            </div>
            <p className="text-xs leading-relaxed text-indigo-900">
              {BETA_PROGRAM_COPY.rewardDetail}
            </p>
            <div className="rounded-xl bg-white/90 p-3.5 text-xs text-slate-800 space-y-1.5">
              <p className="font-bold text-slate-900">
                Utilidades que pasarán a ser de pago al finalizar la fase de pruebas (hoy 100 % libres):
              </p>
              <ul className="space-y-1">
                {BETA_PROGRAM_COPY.futurePaidUtilities.map((item, i) => (
                  <li key={i} className="flex items-start gap-1.5">
                    <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-indigo-600" />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
              <p className="pt-1 text-[11px] font-medium text-emerald-700">
                {BETA_PROGRAM_COPY.alwaysFreeNote}
              </p>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5">
              <div className="space-y-2">
                <p className="text-xs font-bold uppercase text-slate-500">Gratis Local</p>
                <p className="text-2xl font-bold text-slate-900">$0</p>
                <p className="text-xs text-slate-500">Sin anuncios · 100% sin señal</p>
                <ul className="space-y-1.5 pt-2 text-xs text-slate-700">
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" /> Plantillas completas por especialidad</li>
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" /> Hasta 5 extensiones e imágenes dibujables</li>
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-emerald-600" /> Impresión PDF + copia manual siempre libre</li>
                </ul>
              </div>
              <span className="mt-4 rounded-lg bg-slate-100 py-2 text-center text-xs font-semibold text-slate-700">
                Plan actual
              </span>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border-2 border-blue-600 bg-white p-5 shadow-md">
              <div className="space-y-2">
                <span className="inline-block rounded-full bg-blue-100 px-2.5 py-0.5 text-[10px] font-bold uppercase text-blue-700">
                  Automatizaciones
                </span>
                <p className="text-xs font-bold uppercase text-slate-500">Pro Mensual</p>
                <p className="text-2xl font-bold text-slate-900">$15 <span className="text-xs font-normal text-slate-500">/ mes</span></p>
                <ul className="space-y-1.5 pt-2 text-xs text-slate-700">
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-blue-600" /> Respaldo automático cifrado en tu Google Drive</li>
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-blue-600" /> Extensiones e imágenes dibujables ilimitadas</li>
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-blue-600" /> Compilación avanzada de Informes Médicos</li>
                </ul>
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 rounded-lg bg-blue-600 py-2 text-center text-xs font-semibold text-white hover:bg-blue-700"
              >
                Activar Pro
              </a>
            </div>

            <div className="flex flex-col justify-between rounded-2xl border-2 border-slate-900 bg-slate-900 p-5 text-white">
              <div className="space-y-2">
                <span className="inline-block rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase text-slate-950">
                  Oferta Fundador (3× Pro)
                </span>
                <p className="text-xs font-bold uppercase text-slate-300">Vitalicio / Lifetime</p>
                <p className="text-2xl font-bold">$45 <span className="text-xs font-normal text-slate-300">pago único</span></p>
                <ul className="space-y-1.5 pt-2 text-xs text-slate-200">
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-amber-400" /> Todo lo incluido en Pro de por vida</li>
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-amber-400" /> Conversión profesional de tu logo a marca de agua</li>
                  <li className="flex items-center gap-1.5"><Check className="h-3.5 w-3.5 text-amber-400" /> Acceso prioritario a nuevas especialidades</li>
                </ul>
              </div>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 rounded-lg bg-amber-400 py-2 text-center text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Reservar Licencia Fundador
              </a>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="flex items-center gap-1.5 text-sm font-bold text-slate-900">
                <Users className="h-4 w-4 text-blue-600" /> Planes Team (Estilo Spotify Family)
              </p>
              <p className="mt-1 text-xs text-slate-600">
                Agrupa cuentas de tu clínica o colegas en una sola suscripción:
              </p>
              <ul className="mt-2 space-y-1 text-xs font-medium text-slate-800">
                <li>• 2 a 5 cuentas: <strong>10 % de descuento</strong></li>
                <li>• 6 a 10 cuentas: <strong>15 % de descuento</strong></li>
                <li>• 11 a 20 cuentas: <strong>20 % de descuento</strong></li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4">
              <p className="text-sm font-bold text-slate-900">Plan Universitario y Certificaciones</p>
              <p className="mt-1 text-xs text-slate-600">
                Tarifa preferencial para estudiantes de Optometría, Medicina y Odontología (UNERG, UC, UCV) con plantillas académicas verificadas.
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
