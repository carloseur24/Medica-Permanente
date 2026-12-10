import React, { useCallback, useEffect, useState } from 'react';
import {
  FilePlus2,
  Lock,
  Plus,
  Search,
  Settings,
  Sparkles,
  UserPlus,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type {
  Consultation,
  CustomFieldExtension,
  DoctorSettings,
  Patient,
} from './types';
import {
  DEFAULT_DOCTOR_SETTINGS,
  getDoctorSettings,
  getVaultMeta,
  listAllConsultations,
  listCustomExtensions,
  listPatients,
  saveConsultation,
  saveCustomExtension,
  saveDoctorSettings,
  savePatient,
} from './db/dexie';
import { seedDemoData } from './db/demoSeed';
import type { VaultMetaRecord } from './crypto/vault';
import { BUILTIN_TEMPLATES } from './templates/extensions';
import { VaultLockScreen } from './components/auth/VaultLockScreen';
import { ConsultationWorkspace } from './components/editor/ConsultationWorkspace';
import { SettingsAndPlansView } from './components/settings/SettingsAndPlansView';
import { IosInstallGuard } from './components/ui/IosInstallGuard';
import { BetaBanner } from './components/ui/BetaBanner';

export const App: React.FC = () => {
  const [vaultMeta, setVaultMeta] = useState<VaultMetaRecord | undefined>(undefined);
  const [metaLoaded, setMetaLoaded] = useState(false);
  const [dek, setDek] = useState<CryptoKey | null>(null);
  const [online, setOnline] = useState<boolean>(
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );

  const [settings, setSettings] = useState<DoctorSettings>(DEFAULT_DOCTOR_SETTINGS);
  const [patients, setPatients] = useState<Patient[]>([]);
  const [consultations, setConsultations] = useState<Consultation[]>([]);
  const [extensions, setExtensions] = useState<CustomFieldExtension[]>([]);

  const [activeTab, setActiveTab] = useState<'patients' | 'settings' | 'plans'>('patients');
  const [search, setSearch] = useState('');
  const [selectedPatient, setSelectedPatient] = useState<Patient | null>(null);
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [showNewPatient, setShowNewPatient] = useState(false);
  const [newPat, setNewPat] = useState({ fullName: '', cedula: '', age: '', phone: '', occupation: '' });

  useEffect(() => {
    getVaultMeta().then((m) => {
      setVaultMeta(m);
      setMetaLoaded(true);
    });
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  const refreshData = useCallback(async (key: CryptoKey) => {
    const [s, p, c, exts] = await Promise.all([
      getDoctorSettings(key),
      listPatients(key),
      listAllConsultations(key),
      listCustomExtensions(key),
    ]);
    setSettings(s);
    setPatients(p);
    setConsultations(c);
    setExtensions(exts);
  }, []);

  const handleUnlocked = async (key: CryptoKey, meta: VaultMetaRecord) => {
    setVaultMeta(meta);
    setDek(key);
    await refreshData(key);
  };

  if (!metaLoaded) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-950 text-sm text-slate-300">
        Cargando Medica Permanente...
      </div>
    );
  }

  if (!dek) {
    return <VaultLockScreen vaultMeta={vaultMeta} onUnlocked={handleUnlocked} />;
  }

  const handleCreatePatient = async (e: React.FormEvent) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const created = await savePatient(dek, {
      id: `pat_${Date.now()}`,
      fullName: newPat.fullName.trim(),
      cedula: newPat.cedula.trim(),
      age: newPat.age.trim(),
      phone: newPat.phone.trim(),
      occupation: newPat.occupation.trim(),
      createdAt: now,
      updatedAt: now,
    });
    setNewPat({ fullName: '', cedula: '', age: '', phone: '', occupation: '' });
    setShowNewPatient(false);
    await refreshData(dek);
    setSelectedPatient(created);
  };

  const handleCreateConsultation = async (patient: Patient, templateId: string) => {
    const now = new Date().toISOString();
    const count = consultations.length + 1;
    const prefix = templateId.startsWith('optometry') ? 'OPT' : 'MED';
    const created = await saveConsultation(dek, {
      id: `cons_${Date.now()}`,
      patientId: patient.id,
      historyNumber: `${prefix}-2026-${String(count).padStart(3, '0')}`,
      templateId,
      consultationDate: now.slice(0, 10),
      doctorSnapshot: {
        fullName: settings.fullName,
        specialty: settings.specialty,
        university: settings.university,
        certifications: settings.certifications,
        registryId: settings.registryId,
        clinicName: settings.clinicName,
        clinicPhone: settings.clinicPhone,
        clinicAddress: settings.clinicAddress,
        watermarkBase64: settings.watermarkBase64,
        watermarkOpacity: settings.watermarkOpacity,
        defaultFontFamily: settings.defaultFontFamily,
      },
      values: {},
      drawings: {},
      sectionComments: {},
      printFormatting: {},
      createdAt: now,
      updatedAt: now,
    });
    await refreshData(dek);
    setSelectedPatient(patient);
    setActiveConsultation(created);
  };

  const filteredPatients = patients.filter((p) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return p.fullName.toLowerCase().includes(q) || p.cedula.toLowerCase().includes(q);
  });

  return (
    <div className="min-h-screen bg-slate-50">
      {/* App Header */}
      <header className="no-print border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-xs font-bold text-white">
              MP
            </div>
            <div>
              <p className="text-sm font-bold leading-tight text-slate-900">Medica Permanente</p>
              <p className="flex items-center gap-1 text-[11px] text-slate-500">
                {online ? (
                  <>
                    <Wifi className="h-3 w-3 text-emerald-600" /> En línea (guardado local activo)
                  </>
                ) : (
                  <>
                    <WifiOff className="h-3 w-3 text-amber-600" /> Sin señal — trabajando 100% offline
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                setActiveConsultation(null);
                setActiveTab('patients');
              }}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                activeTab === 'patients' && !activeConsultation
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Pacientes
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveConsultation(null);
                setActiveTab('settings');
              }}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                activeTab === 'settings'
                  ? 'bg-slate-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Settings className="h-3.5 w-3.5" /> Config
            </button>
            <button
              type="button"
              onClick={() => setDek(null)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100"
              title="Bloquear consultorio"
            >
              <Lock className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 py-5">
        <BetaBanner onOpenPlans={() => { setActiveConsultation(null); setActiveTab('plans'); }} />
        <IosInstallGuard onOpenPlans={() => { setActiveConsultation(null); setActiveTab('plans'); }} />
        {activeConsultation && selectedPatient ? (
          <ConsultationWorkspace
            consultation={activeConsultation}
            patient={selectedPatient}
            settings={settings}
            extensions={extensions.filter((e) => e.templateId === activeConsultation.templateId)}
            onSaveConsultation={async (next) => {
              const saved = await saveConsultation(dek, next);
              setActiveConsultation(saved);
              await refreshData(dek);
            }}
            onAddExtension={async (ext) => {
              await saveCustomExtension(dek, ext);
              await refreshData(dek);
            }}
            onBack={() => setActiveConsultation(null)}
            onOpenPlans={() => {
              setActiveConsultation(null);
              setActiveTab('plans');
            }}
          />
        ) : activeTab === 'settings' || activeTab === 'plans' ? (
          <SettingsAndPlansView
            settings={settings}
            initialTab={activeTab === 'plans' ? 'plans' : 'settings'}
            onSaveSettings={async (next) => {
              const saved = await saveDoctorSettings(dek, next);
              setSettings(saved);
            }}
            onBackupImported={() => refreshData(dek)}
          />
        ) : (
          <div className="space-y-4">
            {/* Search & Actions */}
            <div className="flex flex-wrap items-center gap-2">
              <div className="relative flex-1 min-w-[220px]">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Buscar paciente por nombre o cédula..."
                  className="w-full rounded-xl border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-slate-900 focus:outline-none"
                />
              </div>
              <button
                type="button"
                onClick={() => setShowNewPatient(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <UserPlus className="h-4 w-4" /> Nuevo paciente
              </button>
              {patients.length === 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    await seedDemoData(dek, settings);
                    await refreshData(dek);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-blue-300 bg-blue-50 px-3.5 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100"
                >
                  <Sparkles className="h-4 w-4" /> Cargar demo Opti Rápido
                </button>
              )}
            </div>

            {filteredPatients.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
                No hay pacientes registrados aún. Crea el primero o carga los casos de demostración.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                {filteredPatients.map((p) => {
                  const patCons = consultations.filter((c) => c.patientId === p.id);
                  return (
                    <div
                      key={p.id}
                      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div className="flex items-start justify-between">
                        <div>
                          <p className="text-base font-bold text-slate-900">{p.fullName}</p>
                          <p className="text-xs text-slate-500">
                            {p.cedula} · {p.age ? `${p.age} años` : ''} {p.phone ? `· ${p.phone}` : ''}
                          </p>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-600">
                          {patCons.length} consultas
                        </span>
                      </div>

                      {patCons.length > 0 && (
                        <div className="space-y-1.5">
                          {patCons.map((c) => (
                            <button
                              key={c.id}
                              type="button"
                              onClick={() => {
                                setSelectedPatient(p);
                                setActiveConsultation(c);
                              }}
                              className="flex w-full items-center justify-between rounded-lg border border-slate-200 px-3 py-2 text-left text-xs hover:border-slate-400 hover:bg-slate-50"
                            >
                              <span className="font-semibold text-slate-800">
                                {c.historyNumber} · {c.consultationDate}
                              </span>
                              <span className="text-[11px] font-medium text-blue-600">
                                Abrir / Reimprimir →
                              </span>
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {BUILTIN_TEMPLATES.map((tpl) => (
                          <button
                            key={tpl.id}
                            type="button"
                            onClick={() => handleCreateConsultation(p, tpl.id)}
                            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-slate-800"
                          >
                            <FilePlus2 className="h-3.5 w-3.5" /> + {tpl.specialty}
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Modal: New Patient */}
      {showNewPatient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4">
          <form
            onSubmit={handleCreatePatient}
            className="w-full max-w-md space-y-3 rounded-2xl bg-white p-5 shadow-xl"
          >
            <h3 className="text-base font-bold text-slate-900">Nuevo paciente</h3>
            <input
              required
              value={newPat.fullName}
              onChange={(e) => setNewPat({ ...newPat, fullName: e.target.value })}
              placeholder="Nombre y Apellido"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                required
                value={newPat.cedula}
                onChange={(e) => setNewPat({ ...newPat, cedula: e.target.value })}
                placeholder="C.I. (V-00.000.000)"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={newPat.age}
                onChange={(e) => setNewPat({ ...newPat, age: e.target.value })}
                placeholder="Edad"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                value={newPat.phone}
                onChange={(e) => setNewPat({ ...newPat, phone: e.target.value })}
                placeholder="Teléfono"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
              <input
                value={newPat.occupation}
                onChange={(e) => setNewPat({ ...newPat, occupation: e.target.value })}
                placeholder="Ocupación"
                className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewPatient(false)}
                className="rounded-lg px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-100"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" /> Guardar
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default App;
