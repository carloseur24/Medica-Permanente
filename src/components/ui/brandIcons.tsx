import React from 'react';

/**
 * Brand icon set — "Monograma MP Clínico".
 *
 * Every glyph is drawn from the same three marks the logo is built with, so the
 * UI never borrows a stranger's icon family.
 *
 * ── The marks ────────────────────────────────────────────────────────────────
 * 1. CHAMFER — containers (documents, bubbles, devices, frames) do not get a
 *    rounded corner: they get a 45° cut of 5 units at the top-right, the same
 *    diagonal the monogram's M is built from (`M13 22 Q13 22 16.2 22 …`).
 * 2. P-BOWL — a circle that "holds" something (fingerprint, key ring, status,
 *    lens) is an arc that closes onto a straight stem, exactly like the P.
 * 3. SQUARED PLUS — the health cross (`rect rx=2`) is the additive mark: 14 long,
 *    never decorative, always the same proportions.
 *
 * ── The grid ─────────────────────────────────────────────────────────────────
 * 24 × 24 box, live area 2–22, 2px stroke (`currentColor`), round joins.
 * Corner radii are 25% of the stroke, matching the logo's `rx=2` on an 8-wide
 * bar — soft, never pillowy. Nothing is filled: the set inherits text colour, so
 * it works on paper white, canvas and petrol alike.
 *
 * Never import an icon from another library here; if a shape is missing, draw it
 * on this grid with the three marks.
 */

export type BrandIconProps = React.SVGProps<SVGSVGElement>;

const Glyph: React.FC<BrandIconProps> = ({ children, ...rest }) => (
  <svg
    xmlns="http://www.w3.org/2000/svg"
    viewBox="0 0 24 24"
    width="1em"
    height="1em"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
    focusable="false"
    {...rest}
  >
    {children}
  </svg>
);

/* ── Actions ───────────────────────────────────────────────────────────────── */

export const Plus: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 5v14M5 12h14" />
  </Glyph>
);

export const Check: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4.5 13.2l4.6 4.6L19.5 7.4" />
  </Glyph>
);

export const X: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M6.2 6.2l11.6 11.6M17.8 6.2L6.2 17.8" />
  </Glyph>
);

export const CheckCircle2: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="12" cy="12" r="8.6" />
    <path d="M8.4 12.3l2.6 2.6 4.7-5.1" />
  </Glyph>
);

export const AlertTriangle: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 3.6L2.9 20h18.2L12 3.6z" />
    <path d="M12 9.6v4.4M12 17.2v.01" />
  </Glyph>
);

export const Undo2: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M8.5 4.2L3.2 9.5l5.3 5.3" />
    <path d="M3.2 9.5h9.6a5.8 5.8 0 0 1 0 11.6H9" />
  </Glyph>
);

/* ── Chevrons & arrows ─────────────────────────────────────────────────────── */

export const ChevronDown: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M5.4 9.6L12 16.2l6.6-6.6" />
  </Glyph>
);

export const ChevronRight: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M9.6 5.4L15.6 12l-6 6.6" />
  </Glyph>
);

export const ArrowLeft: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M20 12H4.4M10.4 5.6L4 12l6.4 6.4" />
  </Glyph>
);

export const ArrowRight: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4 12h15.6M13.6 5.6L20 12l-6.4 6.4" />
  </Glyph>
);

export const ExternalLink: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M18 13.4V19a1.4 1.4 0 0 1-1.4 1.4H5A1.4 1.4 0 0 1 3.6 19V7.4A1.4 1.4 0 0 1 5 6h5.6" />
    <path d="M14.6 3.4h6v6M20.6 3.4l-8.2 8.2" />
  </Glyph>
);

export const Share: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="17.6" cy="5.4" r="2.6" />
    <circle cx="6.4" cy="12" r="2.6" />
    <circle cx="17.6" cy="18.6" r="2.6" />
    <path d="M8.9 10.6l6.2-3.6M8.9 13.4l6.2 3.6" />
  </Glyph>
);

/* ── Documents & containers (chamfered top-right) ──────────────────────────── */

export const FileText: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M5 4.4A1.4 1.4 0 0 1 6.4 3H13l6 6v11.6a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 20.6V4.4z" />
    <path d="M13 3v6h6M8.8 13.4h6.4M8.8 17.2h4.4" />
  </Glyph>
);

export const FilePlus2: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M5 4.4A1.4 1.4 0 0 1 6.4 3H13l6 6v11.6a1.4 1.4 0 0 1-1.4 1.4H6.4A1.4 1.4 0 0 1 5 20.6V4.4z" />
    <path d="M13 3v6h6M12 11.8v5.4M9.3 14.5h5.4" />
  </Glyph>
);

export const ImagePlus: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 5A1.4 1.4 0 0 1 5 3.6h9.4M20.4 8.6V19a1.4 1.4 0 0 1-1.4 1.4H5A1.4 1.4 0 0 1 3.6 19V5" />
    <path d="M3.6 16.4l4.6-4.6 3.2 3.2 2.8-2.8 4.2 4.2" />
    <path d="M18.6 3.4v4.6M16.3 5.7h4.6" />
  </Glyph>
);

export const MessageCircle: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 5.4A1.8 1.8 0 0 1 5.4 3.6h13.2a1.8 1.8 0 0 1 1.8 1.8v9a1.8 1.8 0 0 1-1.8 1.8H9.4L3.6 20.4V5.4z" />
  </Glyph>
);

export const MessageSquarePlus: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 5.4A1.8 1.8 0 0 1 5.4 3.6h13.2a1.8 1.8 0 0 1 1.8 1.8v9a1.8 1.8 0 0 1-1.8 1.8H9.4L3.6 20.4V5.4z" />
    <path d="M12 6.6v5.2M9.4 9.2h5.2" />
  </Glyph>
);

export const Smartphone: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M7.4 3h9.2A1.4 1.4 0 0 1 18 4.4v15.2A1.4 1.4 0 0 1 16.6 21H7.4A1.4 1.4 0 0 1 6 19.6V4.4A1.4 1.4 0 0 1 7.4 3z" />
    <path d="M10.6 17.8h2.8" />
  </Glyph>
);

/* ── Security ──────────────────────────────────────────────────────────────── */

export const Lock: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M5 11.4A1.4 1.4 0 0 1 6.4 10h11.2a1.4 1.4 0 0 1 1.4 1.4v8.2A1.4 1.4 0 0 1 17.6 21H6.4A1.4 1.4 0 0 1 5 19.6v-8.2z" />
    <path d="M8.2 10V7.4a3.8 3.8 0 0 1 7.6 0V10" />
    <path d="M12 14.4v2.4" />
  </Glyph>
);

export const ShieldCheck: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 3.2l7.4 2.6v5.8c0 4.6-3.1 7.7-7.4 9.8-4.3-2.1-7.4-5.2-7.4-9.8V5.8L12 3.2z" />
    <path d="M8.9 11.9l2.3 2.3 3.9-4.3" />
  </Glyph>
);

export const KeyRound: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="15.8" cy="8.2" r="4.2" />
    <path d="M12.8 11.2L3.6 20.4M6.6 17.4l2.2 2.2M9.4 14.6l2.2 2.2" />
  </Glyph>
);

/* ── Connectivity ──────────────────────────────────────────────────────────── */

export const Wifi: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 8.8a13 13 0 0 1 16.8 0" />
    <path d="M6.8 12.2a8.4 8.4 0 0 1 10.4 0" />
    <path d="M10.1 15.6a4 4 0 0 1 3.8 0" />
    <path d="M12 19.1v.01" />
  </Glyph>
);

export const WifiOff: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 8.8a13 13 0 0 1 16.8 0" />
    <path d="M6.8 12.2a8.4 8.4 0 0 1 10.4 0" />
    <path d="M10.1 15.6a4 4 0 0 1 3.8 0" />
    <path d="M4.2 4.2l15.6 15.6" />
  </Glyph>
);

export const CloudUpload: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M7.4 18.6a4.6 4.6 0 0 1-.5-9.2 6.1 6.1 0 0 1 11.6 1.5 3.9 3.9 0 0 1 .3 7.7H7.4z" />
    <path d="M12 16.9v-4.6M9.9 14.6l2.1-2.1 2.1 2.1" />
  </Glyph>
);

export const CloudOff: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M7.4 18.6a4.6 4.6 0 0 1-.5-9.2 6.1 6.1 0 0 1 2.3-3.3M13.4 4.7a6.1 6.1 0 0 1 5.1 6.2" />
    <path d="M16.9 18.6h1.9a3.9 3.9 0 0 0 .3-7.7" />
    <path d="M4.2 4.2l15.6 15.6" />
  </Glyph>
);

export const Download: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 3.4v11.2M7.9 10.6l4.1 4.1 4.1-4.1" />
    <path d="M4.4 20.6h15.2" />
  </Glyph>
);

export const Upload: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 14.9V3.7M7.9 7.8L12 3.7l4.1 4.1" />
    <path d="M4.4 20.6h15.2" />
  </Glyph>
);

export const Printer: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M7 8.2V4.4A1.4 1.4 0 0 1 8.4 3h7.2A1.4 1.4 0 0 1 17 4.4v3.8" />
    <path d="M5.4 8.2h13.2A1.4 1.4 0 0 1 20 9.6v6.2a1.4 1.4 0 0 1-1.4 1.4H17M7 17.2H5.4A1.4 1.4 0 0 1 4 15.8V9.6a1.4 1.4 0 0 1 1.4-1.4" />
    <path d="M7 13.6h10v5.6a1.4 1.4 0 0 1-1.4 1.4H8.4A1.4 1.4 0 0 1 7 19.2v-5.6z" />
  </Glyph>
);

export const Save: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4 5.4A1.4 1.4 0 0 1 5.4 4h11.2l3.4 3.4v11.2a1.4 1.4 0 0 1-1.4 1.4H5.4A1.4 1.4 0 0 1 4 18.6V5.4z" />
    <path d="M8 4v5h7V4M8 20v-6.2h8V20" />
  </Glyph>
);

/* ── Data ──────────────────────────────────────────────────────────────────── */

export const Trash2: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.8 6.8h16.4M9.4 6.8V3.9h5.2v2.9" />
    <path d="M6.2 6.8l1 13.4h9.6l1-13.4" />
    <path d="M10.4 10.6v6.2M13.6 10.6v6.2" />
  </Glyph>
);

export const Search: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="10.8" cy="10.8" r="6.8" />
    <path d="M20.4 20.4l-4.6-4.6" />
  </Glyph>
);

export const Gift: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4 9.2h16v10.4A1.4 1.4 0 0 1 18.6 21H5.4A1.4 1.4 0 0 1 4 19.6V9.2z" />
    <path d="M3.2 6.2h17.6v3H3.2zM12 6.2V21" />
    <path d="M12 6.2C10.4 3.1 6.6 3.1 6.6 5.1s3.8 1.6 5.4 1.1zM12 6.2c1.6-3.1 5.4-3.1 5.4-1.1s-3.8 1.6-5.4 1.1z" />
  </Glyph>
);

export const Users: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="9.2" cy="7.4" r="4" />
    <path d="M2.6 20.4v-1.2a4.6 4.6 0 0 1 4.6-4.6h4a4.6 4.6 0 0 1 4.6 4.6v1.2" />
    <path d="M16.3 3.7a4 4 0 0 1 0 7.4M17.6 14.9a4.6 4.6 0 0 1 3.8 4.5v1" />
  </Glyph>
);

export const UserPlus: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="9.2" cy="7.4" r="4" />
    <path d="M2.6 20.4v-1.2a4.6 4.6 0 0 1 4.6-4.6h4a4.6 4.6 0 0 1 4.6 4.6v1.2" />
    <path d="M18.6 7.4v5.6M15.8 10.2h5.6" />
  </Glyph>
);

/* ── Voice ─────────────────────────────────────────────────────────────────── */

export const Mic: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 3.2a2.8 2.8 0 0 1 2.8 2.8v5a2.8 2.8 0 0 1-5.6 0V6A2.8 2.8 0 0 1 12 3.2z" />
    <path d="M6.2 10.6a5.8 5.8 0 0 0 11.6 0" />
    <path d="M12 16.4v3.4M9 19.8h6" />
  </Glyph>
);

export const MicOff: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M9.2 6a2.8 2.8 0 0 1 5.6 0v5a2.8 2.8 0 0 1-1.4 2.4" />
    <path d="M6.2 10.6a5.8 5.8 0 0 0 8.3 5.2" />
    <path d="M12 16.4v3.4M9 19.8h6M4.2 4.2l15.6 15.6" />
  </Glyph>
);

export const Fingerprint: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4.5 8.2c-1.2 1.6-1.8 3.4-1.8 5.4s.6 3.8 1.8 5.4" />
    <path d="M7.9 5.6c-1.8 2-2.7 4.5-2.7 8.1s.9 6 2.7 8" />
    <path d="M11 4.2c-1.5 2.5-2.2 5.3-2.2 9.6s.7 7 2.2 9.4" />
    <path d="M12.9 8.6c-.3 1.2-.4 2.4-.4 3.6s.1 2.4.4 3.6" />
    <path d="M14.9 4.8c1.2 2.6 1.8 5.6 1.8 9s-.6 6.4-1.8 9" />
    <path d="M18.4 7c1 2.2 1.5 4.5 1.5 6.7s-.5 4.5-1.5 6.7" />
  </Glyph>
);

/* ── Editor formatting ─────────────────────────────────────────────────────── */

export const Bold: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M7 3.6h6.2a4.2 4.2 0 0 1 0 8.4H7V3.6zM7 12h7.2a4.2 4.2 0 0 1 0 8.4H7V12z" />
  </Glyph>
);

export const Italic: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M10.6 3.6h7.8M5.6 20.4h7.8M14.4 3.6l-4.8 16.8" />
  </Glyph>
);

export const Underline: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M6.6 4v6.8a5.4 5.4 0 0 0 10.8 0V4" />
    <path d="M5 20.4h14" />
  </Glyph>
);

export const AlignLeft: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 6h16.8M3.6 11.4h10.4M3.6 16.8h13.6" />
  </Glyph>
);

export const AlignCenter: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 6h16.8M6.8 11.4h10.4M5.2 16.8h13.6" />
  </Glyph>
);

export const AlignRight: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 6h16.8M10 11.4h10.4M6.8 16.8h13.6" />
  </Glyph>
);

export const List: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4.2 6.4h.01M4.2 12h.01M4.2 17.6h.01" />
    <path d="M8.4 6.4h11.4M8.4 12h11.4M8.4 17.6h8.2" />
  </Glyph>
);

/* ── Objects ───────────────────────────────────────────────────────────────── */

export const Pen: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4 20.4l1.6-5.2L16.2 4.6a1.4 1.4 0 0 1 2 0l1.2 1.2a1.4 1.4 0 0 1 0 2L8.8 18.4 4 20.4z" />
    <path d="M13.4 7.4l3.2 3.2" />
  </Glyph>
);

export const Pencil: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M4 20.4l1-4.4 9.6-9.6a1.3 1.3 0 0 1 1.9 0l1.5 1.5a1.3 1.3 0 0 1 0 1.9L8.4 19.4 4 20.4z" />
    <path d="M13.4 8.2l2.4 2.4" />
  </Glyph>
);

export const Eraser: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 15.6l7.8-7.8a1.4 1.4 0 0 1 2 0l4.2 4.2a1.4 1.4 0 0 1 0 2l-5.4 5.4H8L3.6 15.6z" />
    <path d="M9.6 9.6l6.2 6.2M8.2 20.4h12.2" />
  </Glyph>
);

export const Settings: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="12" cy="12" r="7.4" />
    <circle cx="12" cy="12" r="3.1" />
    <path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2" />
    <path d="M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M18.6 5.4l-1.4 1.4M6.8 17.2l-1.4 1.4" />
  </Glyph>
);

export const Settings2: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 7.4h9M18 7.4h2.4M3.6 16.6h2.4M11 16.6h9.4" />
    <path d="M15.4 5.2v4.4M8.4 14.4v4.4" />
  </Glyph>
);

export const Loader2: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 3.4a8.6 8.6 0 1 0 8.6 8.6" />
  </Glyph>
);

export const Pin: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M12 3.4a3.1 3.1 0 0 1 3.1 3.1v2.9l2.6 3.6H6.3l2.6-3.6V6.5A3.1 3.1 0 0 1 12 3.4z" />
    <path d="M12 13v7.6" />
  </Glyph>
);

/* ── Theme ─────────────────────────────────────────────────────────────────── */

/* Sun: the P-bowl with the squared plus's rays around it. */
export const Sun: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <circle cx="12" cy="12" r="4.2" />
    <path d="M12 2.6v2.4M12 19v2.4M2.6 12h2.4M19 12h2.4" />
    <path d="M5.4 5.4l1.7 1.7M16.9 16.9l1.7 1.7M18.6 5.4l-1.7 1.7M7.1 16.9l-1.7 1.7" />
  </Glyph>
);

/* Moon: the P-bowl's circle minus the disc that covers it. */
export const Moon: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M20.2 14.8A8.6 8.6 0 0 1 9.2 3.8a8.6 8.6 0 1 0 11 11z" />
  </Glyph>
);

/* Monitor: a chamfer-free container, the device that already knows the answer. */
export const Monitor: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M3.6 5.4A1.4 1.4 0 0 1 5 4h14a1.4 1.4 0 0 1 1.4 1.4v9.2A1.4 1.4 0 0 1 19 16H5a1.4 1.4 0 0 1-1.4-1.4V5.4z" />
    <path d="M9.2 20.4h5.6M12 16v4.4" />
  </Glyph>
);

export const Sparkles: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M11 3.2l1.9 5.3 5.3 1.9-5.3 1.9L11 17.6 9.1 12.3 3.8 10.4l5.3-1.9L11 3.2z" />
    <path d="M18 14.6l1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1 1-2.6z" />
  </Glyph>
);

/* ── Clinical ──────────────────────────────────────────────────────────────── */

/* Eye: an almond lid holding the P-bowl as the pupil. */
export const Eye: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M2.8 12c2.5-3.8 5.6-5.7 9.2-5.7s6.7 1.9 9.2 5.7c-2.5 3.8-5.6 5.7-9.2 5.7S5.3 15.8 2.8 12z" />
    <circle cx="12" cy="12" r="3.2" />
  </Glyph>
);

/* Stethoscope: two prongs close onto a stem that ends in the P-bowl chest piece. */
export const Stethoscope: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M6.8 3.2v4.6a4.2 4.2 0 0 0 8.4 0V3.2" />
    <path d="M6.8 3.2h.01M15.2 3.2h.01" />
    <path d="M11 12v3.6c0 1.4 1.1 2.4 2.5 2.4h.4" />
    <circle cx="16.3" cy="18" r="2.4" />
  </Glyph>
);

export const Tooth: React.FC<BrandIconProps> = (p) => (
  <Glyph {...p}>
    <path d="M7.2 3.6c1.4 0 2.1.9 4.8.9s3.4-.9 4.8-.9c2 0 3.6 1.7 3.6 4.4 0 3-1.6 4.3-2 7.3-.4 3-.9 5.1-2.4 5.1-1.3 0-1.5-1.6-2-4.2-.3-1.5-.6-2.3-2-2.3s-1.7.8-2 2.3c-.5 2.6-.7 4.2-2 4.2-1.5 0-2-2.1-2.4-5.1-.4-3-2-4.3-2-7.3 0-2.7 1.6-4.4 3.6-4.4z" />
  </Glyph>
);
