"use client";

import { ReactNode } from "react";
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

// ─── MetricCard ─────────────────────────────────────────────────────────────

export function MetricCard({
  label,
  value,
  unit,
  color,
  icon,
  subtext,
}: {
  label: string;
  value: string | number;
  unit?: string;
  color?: string;
  icon?: ReactNode;
  subtext?: string;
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
        {value}
        {unit && (
          <span className="text-xs font-normal text-slate-500 ml-0.5">
            {unit}
          </span>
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

export function Btn({
  active,
  children,
  onClick,
  className = "",
  title,
  style,
}: {
  active?: boolean;
  children: ReactNode;
  onClick?: () => void;
  className?: string;
  title?: string;
  style?: React.CSSProperties;
}) {
  return (
    <button
      onClick={onClick}
      title={title}
      className={`
        inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium
        transition-all duration-150 outline-none cursor-pointer border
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
