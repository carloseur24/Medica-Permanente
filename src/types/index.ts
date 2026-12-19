export type LicenseTier =
  | 'free'
  | 'pro_monthly'
  | 'lifetime'
  | 'university'
  | 'team_5'
  | 'team_10'
  | 'team_20';

export type WatermarkStyleOption =
  | 'emblem_text'
  | 'icon_only'
  | 'clinical_outline'
  | 'institutional_seal';

export interface CryptoEnvelope {
  v: 1;
  iv: string; // base64 12-byte random IV
  ct: string; // base64 AES-256-GCM ciphertext + auth tag
}

/**
 * Identifying professional/clinic data. Stays inside the encrypted vault:
 * a name, a registry number or a logo identifies a person.
 */
export interface DoctorIdentity {
  id: 'primary';
  fullName: string;
  specialty: string;
  university: string;
  certifications: string;
  registryId: string; // MPPS / Colegio / C.I.
  clinicName: string;
  clinicPhone: string;
  clinicAddress: string;
  watermarkBase64: string; // data:image/png;base64,... (no bundled default; the doctor uploads their own)
  updatedAt: string;
}

/**
 * Platform preferences. Nothing here identifies a patient or a professional,
 * so it is stored in clear text and is readable before the vault is unlocked.
 */
export interface DoctorPreferences {
  id: 'primary';
  watermarkOpacity: number; // 0.05 to 0.2
  defaultFontFamily: 'sans' | 'serif' | 'mono';
  licenseTier: LicenseTier;
  updatedAt: string;
}

/** Joined identity + preferences, kept for callers that still want one object. */
export type DoctorSettings = DoctorIdentity & DoctorPreferences;

/**
 * Frozen professional data printed with a record: who signed it, at emission
 * time. The watermark is branding, not clinical data, so it is not frozen —
 * the print layer resolves it live from the current identity and preferences.
 */
export interface DoctorSnapshot {
  fullName: string;
  specialty: string;
  university: string;
  certifications: string;
  registryId: string;
  clinicName: string;
  clinicPhone: string;
  clinicAddress: string;
}

/**
 * The fields a doctor edits in the patient form. It is also the shape of a
 * patient draft, which is why it lives here instead of inside the modal.
 */
export interface PatientFormValues {
  fullName: string;
  cedula: string;
  age: string;
  sex: 'F' | 'M' | 'Otro' | '';
  phone: string;
  occupation: string;
  address: string;
}

export interface Patient {
  id: string;
  fullName: string;
  cedula: string;
  birthDate?: string;
  age?: string;
  sex?: 'F' | 'M' | 'Otro' | '';
  phone?: string;
  email?: string;
  address?: string;
  occupation?: string;
  emergencyContact?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CanvasPoint {
  x: number;
  y: number;
}

export interface CanvasStroke {
  id: string;
  color: string;
  width: number;
  points: CanvasPoint[];
}

export interface SectionDrawing {
  sectionId: string;
  strokes: CanvasStroke[];
  backgroundImageBase64?: string;
}

export interface PrintBlockStyle {
  fontFamily?: 'sans' | 'serif' | 'mono';
  fontSize?: 'sm' | 'base' | 'lg';
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  listStyle?: 'none' | 'bullet' | 'numbered';
  align?: 'left' | 'center' | 'right';
}

export type PrintFormatLayer = Record<string, PrintBlockStyle>;

export interface Consultation {
  id: string;
  patientId: string;
  historyNumber: string;
  templateId: string;
  consultationDate: string;
  doctorSnapshot: DoctorSnapshot;
  values: Record<string, string | boolean | Record<string, string>>;
  drawings: Record<string, SectionDrawing>;
  sectionComments: Record<string, string>;
  printFormatting: PrintFormatLayer;
  createdAt: string;
  updatedAt: string;
}

export type FieldInputType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'select'
  | 'yes_no_obs';

export interface FieldDef {
  id: string;
  label: string;
  type: FieldInputType;
  options?: string[];
  colSpan?: 1 | 2;
  /** Optional format example shown inside the field while its label is visible. */
  placeholder?: string;
}

export type MobileMatrixLayout = 'segmented-pair' | 'card-sheet' | 'sticky-compare';

export interface MatrixTableConfig {
  rows: string[]; // e.g. ['O.D', 'O.I'] or any two comparable items
  columns: string[]; // e.g. ['ESF', 'CIL', 'EJE', 'ADD', ...]
  /** Label of the first (row-name) column. Falls back to a generic "Concepto". */
  rowHeader?: string;
  /**
   * Mobile (<768px) presentation. Desktop and print always use the classic
   * table; the default derives one from the table shape when omitted.
   */
  mobileLayout?: MobileMatrixLayout;
}

export type TemplateSectionKind =
  | 'field_group'
  | 'matrix_table'
  | 'visual_test_canvas'
  | 'custom_image_canvas'
  | 'checkbox_matrix'
  | 'consent_block';

export interface TemplateSection {
  id: string;
  title: string;
  kind: TemplateSectionKind;
  allowComments?: boolean;
  allowCanvas?: boolean;
  canvasPreset?: 'eyes_od_oi' | 'fields_quadrant' | 'amsler_grid' | 'astigmatism_clock' | 'blank';
  customImageBase64?: string;
  fields?: FieldDef[];
  matrix?: MatrixTableConfig;
  checkboxItems?: string[];
  isCustomExtension?: boolean;
}

export interface TemplateSchema {
  id: string;
  name: string;
  specialty: string;
  description: string;
  sections: TemplateSection[];
}

export interface CustomFieldExtension {
  id: string;
  /**
   * Format (or legacy built-in) this module belongs to. Empty when the row is
   * a dynamic section that only lives inside one history (`consultationId`).
   */
  templateId: string;
  /**
   * When set, the section was added while filling that history and never leaks
   * into other histories. Permanent modules omit this and use `templateId`.
   */
  consultationId?: string;
  title: string;
  kind: 'text' | 'number' | 'yes_no_obs' | 'select' | 'matrix_row' | 'custom_image_canvas';
  options?: string[];
  /** Row names for a comparative table. Any specialty can name its own two items. */
  rows?: string[];
  customImageBase64?: string;
  createdAt: string;
}

/**
 * A doctor-authored format. It never mutates its base: hiding and ordering live
 * here, so the built-in template stays intact and every change is reversible.
 * The name is personal data, so it travels inside the encrypted payload.
 */
export interface CustomFormat {
  id: string;
  name: string;
  /** Id of the built-in template this format is built on. */
  baseTemplateId: string;
  /** Sections the doctor chose to hide. Never includes a required section. */
  hiddenSectionIds: string[];
  /** Visible section ids in display order. Unknown ids are ignored when composing. */
  sectionOrder: string[];
  createdAt: string;
  updatedAt: string;
}

export interface CompiledMedicalReport {
  consultationId: string;
  historyNumber: string;
  consultationDate: string;
  doctor: DoctorSnapshot;
  patient: Patient;
  rxFinal?: Record<string, string>;
  diagnosis: string;
  treatment: string;
  sectionFindings: Array<{
    sectionId: string;
    sectionTitle: string;
    comment: string;
  }>;
}
