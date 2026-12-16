import React, { useEffect, useRef, useState } from 'react';
import { Eraser, Pen, Trash2, Undo2 } from '../ui/brandIcons';
import type { CanvasStroke } from '../../types';
import { useTranslation } from 'react-i18next';
import { RangeField } from '../ui/FormControls';

interface CanvasOverlayProps {
  strokes: CanvasStroke[];
  onChange: (next: CanvasStroke[]) => void;
  preset?: 'eyes_od_oi' | 'fields_quadrant' | 'amsler_grid' | 'astigmatism_clock' | 'blank';
  customImageBase64?: string;
  readOnly?: boolean;
}

const COLORS = ['#0f2d3a', '#b3261e', '#0d8a7b', '#52646d'];

export function sanitizeStrokes(raw: unknown): CanvasStroke[] {
  if (!Array.isArray(raw)) return [];
  const clean: CanvasStroke[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const candidate = item as Partial<CanvasStroke>;
    if (!Array.isArray(candidate.points) || candidate.points.length === 0) continue;
    const pts = candidate.points.filter(
      (p) => p && typeof p.x === 'number' && Number.isFinite(p.x) && typeof p.y === 'number' && Number.isFinite(p.y)
    );
    if (pts.length === 0) continue;
    clean.push({
      id: typeof candidate.id === 'string' ? candidate.id : `s_${clean.length}`,
      color: typeof candidate.color === 'string' ? candidate.color : '#0f2d3a',
      width: typeof candidate.width === 'number' && candidate.width > 0 && candidate.width <= 24 ? candidate.width : 2.5,
      points: pts,
    });
  }
  return clean;
}

export const CanvasOverlay: React.FC<CanvasOverlayProps> = ({
  strokes,
  onChange,
  preset = 'blank',
  customImageBase64,
  readOnly = false,
}) => {
  const { t } = useTranslation();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [drawing, setDrawing] = useState(false);
  const [color, setColor] = useState('#b3261e');
  const [width, setWidth] = useState(2.5);
  const [erasing, setErasing] = useState(false);
  const activeStrokeRef = useRef<CanvasStroke | null>(null);

  const W = 560;
  const H = 220;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, W, H);
    const safeStrokes = sanitizeStrokes(strokes);
    for (const stroke of safeStrokes) {
      ctx.beginPath();
      ctx.strokeStyle = stroke.color;
      ctx.lineWidth = stroke.width;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      stroke.points.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }
  }, [strokes]);

  const getPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * W,
      y: ((e.clientY - rect.top) / rect.height) * H,
    };
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (readOnly) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = getPoint(e);
    const nextStroke: CanvasStroke = {
      id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      color: erasing ? '#ffffff' : color,
      width: erasing ? 12 : width,
      points: [pt],
    };
    activeStrokeRef.current = nextStroke;
    setDrawing(true);
    onChange([...sanitizeStrokes(strokes), nextStroke]);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawing || readOnly || !activeStrokeRef.current) return;
    const pt = getPoint(e);
    const updated: CanvasStroke = {
      ...activeStrokeRef.current,
      points: [...activeStrokeRef.current.points, pt],
    };
    activeStrokeRef.current = updated;
    const prev = sanitizeStrokes(strokes);
    onChange([...prev.slice(0, -1), updated]);
  };

  const handlePointerUp = () => {
    setDrawing(false);
    activeStrokeRef.current = null;
  };

  return (
    <div className="space-y-2">
      {!readOnly && (
        <div className="no-print flex flex-wrap items-center gap-2 rounded border border-hairline bg-muted px-2.5 py-1.5 text-xs">
          <button
            type="button"
            onClick={() => setErasing(false)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium ${
              !erasing ? 'bg-accent text-white' : 'text-ink-soft hover:bg-subtle'
            }`}
          >
            <Pen className="h-3.5 w-3.5" /> {t('editor.canvasDraw')}
          </button>
          <button
            type="button"
            onClick={() => setErasing(true)}
            className={`inline-flex items-center gap-1 rounded px-2 py-1 font-medium ${
              erasing ? 'bg-accent text-white' : 'text-ink-soft hover:bg-subtle'
            }`}
          >
            <Eraser className="h-3.5 w-3.5" /> {t('editor.canvasErase')}
          </button>
          <div className="flex items-center gap-1.5 pl-1">
            {COLORS.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  setColor(c);
                  setErasing(false);
                }}
                style={{ backgroundColor: c }}
                className={`h-4 w-4 rounded-full border-2 ${
                  color === c && !erasing ? 'border-ink scale-110' : 'border-white'
                }`}
                aria-label={t('editor.canvasColor', { color: c })}
              />
            ))}
          </div>
          <div className="w-28">
            <RangeField
              label={t('editor.canvasWidth')}
              min={1.5}
              max={6}
              step={0.5}
              value={width}
              onChange={setWidth}
            />
          </div>
          <div className="ml-auto flex items-center gap-1">
            <button
              type="button"
              onClick={() => onChange(sanitizeStrokes(strokes).slice(0, -1))}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-ink-soft hover:bg-subtle"
            >
              <Undo2 className="h-3.5 w-3.5" /> {t('editor.canvasUndo')}
            </button>
            <button
              type="button"
              onClick={() => onChange([])}
              className="inline-flex items-center gap-1 rounded px-2 py-1 text-danger hover:bg-danger-soft"
            >
              <Trash2 className="h-3.5 w-3.5" /> {t('editor.canvasClear')}
            </button>
          </div>
        </div>
      )}

      <div className="relative aspect-[560/220] w-full overflow-hidden rounded border border-hairline bg-white">
        {customImageBase64 ? (
          <img
            src={customImageBase64}
            alt={t('editor.canvasImageAlt')}
            className="pointer-events-none absolute inset-0 block h-full w-full object-contain select-none"
          />
        ) : (
          <svg
            viewBox={`0 0 ${W} ${H}`}
            className="pointer-events-none absolute inset-0 block h-full w-full select-none"
          >
            {preset === 'eyes_od_oi' && (
              <g stroke="#d9e4e8" strokeWidth="1.5" fill="none">
                <text x="140" y="26" textAnchor="middle" fill="#52646d" fontSize="13" fontWeight="600" stroke="none">
                  {t('editor.diagramEyeRight')}
                </text>
                <ellipse cx="140" cy="115" rx="90" ry="52" />
                <circle cx="140" cy="115" r="30" />
                <circle cx="140" cy="115" r="11" />
                <text x="420" y="26" textAnchor="middle" fill="#52646d" fontSize="13" fontWeight="600" stroke="none">
                  {t('editor.diagramEyeLeft')}
                </text>
                <ellipse cx="420" cy="115" rx="90" ry="52" />
                <circle cx="420" cy="115" r="30" />
                <circle cx="420" cy="115" r="11" />
              </g>
            )}
            {preset === 'fields_quadrant' && (
              <g stroke="#d9e4e8" strokeWidth="1.5" fill="none">
                <text x="145" y="24" textAnchor="middle" fill="#52646d" fontSize="13" fontWeight="600" stroke="none">
                  {t('editor.diagramFieldRight')}
                </text>
                <circle cx="145" cy="120" r="76" />
                <line x1="69" y1="120" x2="221" y2="120" />
                <line x1="145" y1="44" x2="145" y2="196" />
                <text x="415" y="24" textAnchor="middle" fill="#52646d" fontSize="13" fontWeight="600" stroke="none">
                  {t('editor.diagramFieldLeft')}
                </text>
                <circle cx="415" cy="120" r="76" />
                <line x1="339" y1="120" x2="491" y2="120" />
                <line x1="415" y1="44" x2="415" y2="196" />
              </g>
            )}
            {preset === 'blank' && (
              <g stroke="#e7eff2" strokeWidth="1">
                {Array.from({ length: 9 }).map((_, i) => (
                  <line key={`h-${i}`} x1="0" y1={(i + 1) * 22} x2={W} y2={(i + 1) * 22} />
                ))}
                {Array.from({ length: 18 }).map((_, i) => (
                  <line key={`v-${i}`} x1={(i + 1) * 30} y1="0" x2={(i + 1) * 30} y2={H} />
                ))}
              </g>
            )}
          </svg>
        )}

        <canvas
          ref={canvasRef}
          width={W}
          height={H}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerLeave={handlePointerUp}
          className={`absolute inset-0 h-full w-full touch-none ${
            readOnly ? 'pointer-events-none' : 'cursor-crosshair'
          }`}
        />
      </div>
    </div>
  );
};
