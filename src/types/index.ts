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

export interface DoctorSettings {
  id: 'primary';
  fullName: string;
  specialty: string;
  university: string;
  certifications: string;
  registryId: string; // MPPS / Colegio / C.I.
  clinicName: string;
  clinicPhone: string;
  clinicAddress: string;
  watermarkBase64: string; // data:image/png;base64,... or '/assets/optirapido-watermark.png'
  watermarkOpacity: number; // 0.05 to 0.2
  defaultFontFamily: 'sans' | 'serif' | 'mono';
  licenseTier: LicenseTier;
  updatedAt: string;
}

export type DoctorSnapshot = Omit<DoctorSettings, 'id' | 'licenseTier' | 'updatedAt'>;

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
  placeholder?: string;
  options?: string[];
  colSpan?: 1 | 2;
}

export interface MatrixTableConfig {
  rows: string[]; // e.g. ['O.D', 'O.I']
  columns: string[]; // e.g. ['ESF', 'CIL', 'EJE', 'ADD', ...]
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
  templateId: string;
  title: string;
  kind: 'text' | 'number' | 'yes_no_obs' | 'select' | 'matrix_row' | 'custom_image_canvas';
  options?: string[];
  customImageBase64?: string;
  createdAt: string;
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
