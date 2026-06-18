"use client";

import { ReactNode, useEffect, useId, useRef } from "react";
import { COLORS } from "@/lib/constants";

// ─── Badge ──────────────────────────────────────────────────────────────────

const badgeStyles: Record<string, string> = {
  active:
    "bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 shadow-emerald-500/5 shadow-sm",
  inactive: "bg-slate-500/10 text-slate-400 border border-slate-500/20",
  alert:
    "bg-red-500/10 text-red-400 border border-red-500/20 shadow-red-500/5 shadow-sm",
  seeder:
    "bg-red-500/10 text-red-400 border border-red-500/20 shadow-red-500/5 shadow-sm",
  info: "bg-blue-500/10 text-blue-400 border border-blue-500/20 shadow-blue-500/5 shadow-sm",
  default: "bg-slate-500/10 text-slate-300 border border-slate-600/40",
};

export function Badge({
  variant = "default",
  children,
  className = "",
}: {
  variant?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full font-semibold tracking-wide ${badgeStyles[variant] || badgeStyles.default} ${className}`}
    >
      {children}
    </span>
  );
}

// ─── Colorblind-safe status encoding (shared app-wide) ────────────────────────
// Meaning travels on THREE redundant channels: a word, a block-height symbol,
// and (only as a third channel) the Okabe-Ito color set in globals.css. Remove
// color entirely and nothing is lost. Use these anywhere the app would
// otherwise communicate severity by hue alone (correlation score, event
// severity, seeder presence, etc.).

export type Level = "none" | "low" | "medium" | "high";

export const LEVEL_META: Record<
  Level,
  { label: string; symbol: string; srLabel: string }
> = {
  none: { label: "None", symbol: "—", srLabel: "none" },
  low: { label: "Low", symbol: "▁", srLabel: "low" },
  medium: { label: "Elevated", symbol: "▄", srLabel: "elevated" },
  high: { label: "High", symbol: "█", srLabel: "high" },
};

export function levelFromScore(score: number): Level {
  if (score <= 0) return "none";
  if (score > 50) return "high";
  if (score > 25) return "medium";
  return "low";
}

export function severityLevelOf(sev: "low" | "medium" | "high"): Level {
  return sev === "high" ? "high" : sev === "medium" ? "medium" : "low";
}

/** Word + symbol (+ redundant color). Drop-in for any "by hue only" status. */
export function StatusPill({ level, value }: { level: Level; value?: string }) {
  const m = LEVEL_META[level];
  return (
    <span className="csd-status" data-level={level}>
      <span aria-hidden="true" className="csd-status-symbol">
        {m.symbol}
      </span>
      <span>{value ?? m.label}</span>
    </span>
  );
}

// ─── Screen-reader helpers ────────────────────────────────────────────────────

/** Present to assistive tech, invisible on screen. */
export function VisuallyHidden({ children }: { children: ReactNode }) {
  return <span className="csd-sr-only">{children}</span>;
}

/**
 * A polite (or assertive) live region. Mount it once and update its children;
 * screen readers announce the change without moving focus. Keep volatile,
 * per-second content (like a clock) OUT of here or it will chatter.
 */
export function LiveRegion({
  children,
  mode = "polite",
}: {
  children: ReactNode;
  mode?: "polite" | "assertive";
}) {
  return (
    <div className="csd-sr-only" aria-live={mode} aria-atomic="true" role="status">
      {children}
    </div>
  );
}

// ─── MetricCard ─────────────────────────────────────────────────────────────

export function MetricCard({
  label,
  value,
  unit,
  color,
  icon,
  subtext,
  level,
}: {
  label: string;
  value: string | number;
  unit?: string;
  color?: string;
  icon?: ReactNode;
  subtext?: string;
  /** Optional severity. When set, adds a symbol + spoken label so the metric
   *  isn't communicated by color alone. */
  level?: Level;
}) {
  return (
    <div className="bg-slate-900/60 backdrop-blur-sm rounded-lg px-3 py-2.5 border border-slate-700/50 hover:border-slate-600/60 transition-colors group">
      <div className="text-[10px] text-slate-500 uppercase tracking-widest mb-1.5 flex items-center gap-1.5 font-medium">
        {icon}
        {label}
      </div>
      <div
        className="text-xl font-semibold tabular-nums group-hover:brightness-110 transition-all"
        style={{ color: color || COLORS.textPrimary }}
      >
        {level && (
          <span
            aria-hidden="true"
            className="csd-status-symbol"
            style={{ fontSize: "0.7em", marginRight: "0.3rem", opacity: 0.9 }}
          >
            {LEVEL_META[level].symbol}
          </span>
        )}
        {value}
        {unit && (
          <span className="text-xs font-normal text-slate-500 ml-0.5">
            {unit}
          </span>
        )}
        {level && (
          <span className="csd-sr-only"> — {LEVEL_META[level].srLabel}</span>
        )}
      </div>
      {subtext && (
        <div className="text-[10px] text-slate-500 mt-1">{subtext}</div>
      )}
    </div>
  );
}

// ─── SectionTitle ───────────────────────────────────────────────────────────

export function SectionTitle({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`text-[10px] uppercase tracking-[0.1em] text-slate-500 mb-2 font-semibold ${className}`}
    >
      {children}
    </div>
  );
}

// ─── Btn ────────────────────────────────────────────────────────────────────
// Accessible by default:
//   • type="button" so it never accidentally submits a form
//   • aria-label derived from `label` (or `title`) so ICON-ONLY buttons have a
//     real accessible name instead of just a hover tooltip
//   • aria-pressed for toggle buttons via `pressed`
//   • a real focus ring (provided globally in globals.css; no outline-none here)
//   • disabled handling

export function Btn({
  active,
  children,
  onClick,
  className = "",
  title,
  style,
  label,
  pressed,
  disabled,
  type = "button",
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
  /** Accessible name. Required for icon-only buttons. Falls back to `title`. */
  label?: string;
  /** When provided, renders aria-pressed (use for on/off toggle buttons). */
  pressed?: boolean;
  disabled?: boolean;
  type?: "button" | "submit" | "reset";
}) {
  return (
    <button
      type={type}
      onClick={onClick}
      title={title ?? label}
      aria-label={label ?? title}
      aria-pressed={pressed}
      disabled={disabled}
      className={`
        inline-flex items-center justify-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium
        min-h-[28px] transition-all duration-150 cursor-pointer border
        disabled:opacity-40 disabled:cursor-not-allowed
        ${
          active
            ? "bg-blue-600 border-blue-500 text-white shadow-lg shadow-blue-500/20 hover:bg-blue-500"
            : "bg-transparent border-slate-700/60 text-slate-300 hover:bg-slate-800/80 hover:border-slate-600/60 hover:text-white"
        } ${className}
      `}
      style={style}
    >
      {children}
    </button>
  );
}

// ─── useDialogDismiss ─────────────────────────────────────────────────────────
// For NON-modal dialogs/popovers (e.g. a detail card anchored over a map) where
// a full overlay would be too heavy. Attach the returned ref to the popover root.
// On open it moves focus into the popover; Escape closes it; on close focus
// returns to whatever was focused before (the trigger). Mount/unmount the
// popover to open/close it (e.g. {selected && <Popover .../>}).
export function useDialogDismiss(onClose: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const closeRef = useRef(onClose);
  closeRef.current = onClose;

  useEffect(() => {
    lastFocused.current = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        closeRef.current();
      }
    };
    document.addEventListener("keydown", onKeyDown, true);
    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      lastFocused.current?.focus?.();
    };
    // mount/unmount only — closeRef keeps the latest handler without re-running
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return ref;
}

// ─── Dialog ───────────────────────────────────────────────────────────────────
// An accessible modal shell. Wrap any existing modal body in this to get:
//   • role="dialog" + aria-modal + an accessible name (aria-labelledby)
//   • focus moved into the dialog on open, and a focus trap (Tab/Shift+Tab cycle)
//   • Escape to close, click-outside to close
//   • focus returned to the trigger on close, and background scroll locked
//
// Naming: pass `labelledById` to reuse an existing visible heading as the name
// (preferred — no duplicate heading), or pass `title` to inject a hidden one.
// Set `scroll={false}` when the body manages its own scrolling (flex column with
// a fixed header and a scrolling region).
//
// Usage:
//   <Dialog open={open} onClose={onClose} labelledById="settings-title"> … </Dialog>

export function Dialog({
  open,
  onClose,
  title,
  labelledById,
  children,
  className = "",
  describedById,
  scroll = true,
}: {
  open: boolean;
  onClose: () => void;
  title?: string;
  labelledById?: string;
  children: ReactNode;
  className?: string;
  describedById?: string;
  scroll?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const lastFocused = useRef<HTMLElement | null>(null);
  const internalTitleId = useId();
  const labelId = labelledById ?? internalTitleId;

  useEffect(() => {
    if (!open) return;
    lastFocused.current = document.activeElement as HTMLElement | null;
    const node = ref.current;

    const getFocusable = () =>
      node
        ? Array.from(
            node.querySelectorAll<HTMLElement>(
              'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
            )
          ).filter((el) => el.offsetParent !== null)
        : [];

    (getFocusable()[0] ?? node)?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
        return;
      }
      if (e.key !== "Tab" || !node) return;
      const f = getFocusable();
      if (f.length === 0) {
        e.preventDefault();
        node.focus();
        return;
      }
      const first = f[0];
      const last = f[f.length - 1];
      const activeEl = document.activeElement;
      if (e.shiftKey && (activeEl === first || activeEl === node)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && activeEl === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown, true);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown, true);
      document.body.style.overflow = prevOverflow;
      lastFocused.current?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: "rgba(2,6,23,0.72)" }}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={ref}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelId}
        aria-describedby={describedById}
        tabIndex={-1}
        className={`max-h-[90vh] ${scroll ? "overflow-y-auto csd-scroll" : ""} rounded-xl border border-slate-700/60 bg-[#0f172a] shadow-2xl shadow-black/50 ${className}`}
      >
        {/* Accessible name. If labelledById was given, we point at the modal's
            own visible heading and inject nothing here. Otherwise, a hidden
            heading carries the name. */}
        {!labelledById && title && (
          <h2 id={internalTitleId} className="csd-sr-only">
            {title}
          </h2>
        )}
        {children}
      </div>
    </div>
  );
}
