import { useState } from "react";

interface TimeScrubberProps {
  label: string;
  valueText: string;
  valueMs: number;
  maxMs: number;
  tickPercents?: number[];
  trackHeightClass?: string;
  thumbSizePx?: number;
  onSeek: (targetMs: number) => void;
  onScrubStart?: () => void;
  onScrubEnd?: () => void;
}

/**
 * Accessible, mobile-friendly draggable timeline slider backed by a native <input type="range">.
 * Provides a 44px touch target over a high-contrast visual progress bar with optional segment ticks.
 */
export function TimeScrubber({
  label,
  valueText,
  valueMs,
  maxMs,
  tickPercents = [],
  trackHeightClass = "h-4",
  thumbSizePx = 24,
  onSeek,
  onScrubStart,
  onScrubEnd,
}: TimeScrubberProps) {
  const [isDragging, setIsDragging] = useState(false);

  const safeMaxMs = Math.max(1, maxMs);
  const clampedMs = Math.min(Math.max(0, valueMs), safeMaxMs);
  const ratio = clampedMs / safeMaxMs;
  const halfThumbPx = thumbSizePx / 2;

  const startDrag = (): void => {
    setIsDragging(true);
    onScrubStart?.();
  };

  const endDrag = (): void => {
    setIsDragging(false);
    onScrubEnd?.();
  };

  return (
    <div className="relative flex h-11 w-full items-center select-none">
      {/* Visual track */}
      <div
        className={`relative w-full overflow-hidden rounded-full border border-white/25 bg-black/35 shadow-inner ${trackHeightClass}`}
      >
        <div
          className="h-full w-full origin-left bg-white will-change-transform"
          style={{ transform: `scaleX(${ratio})` }}
        />

        {tickPercents.map((leftPct, idx) => (
          <span
            key={idx}
            aria-hidden="true"
            className="pointer-events-none absolute top-0 bottom-0 w-px bg-black/35"
            style={{ left: `${leftPct}%` }}
          />
        ))}
      </div>

      {/* Visible draggable thumb */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-slate-900/40 bg-white shadow-lg shadow-black/40 transition-transform duration-100 ${
          isDragging ? "scale-125 ring-4 ring-white/35" : "scale-100"
        }`}
        style={{
          width: `${thumbSizePx}px`,
          height: `${thumbSizePx}px`,
          left: `clamp(${halfThumbPx}px, ${ratio * 100}%, calc(100% - ${halfThumbPx}px))`,
        }}
      />

      {/* Native range input handles touch drag, click-to-seek, and keyboard arrows */}
      <input
        type="range"
        min={0}
        max={safeMaxMs}
        step={1000}
        value={Math.round(clampedMs)}
        aria-label={label}
        aria-valuetext={valueText}
        onPointerDown={startDrag}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onBlur={endDrag}
        onChange={(e) => onSeek(Number(e.target.value))}
        className="absolute inset-0 z-10 h-full w-full cursor-pointer touch-none opacity-0"
      />
    </div>
  );
}
