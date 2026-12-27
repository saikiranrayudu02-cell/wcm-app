"use client";

import React, { useEffect, useRef } from "react";
import { AlertCircle, Calendar, Check, Eye, Loader2, Save, Send, ArrowLeft } from "lucide-react";

export type DocumentMode = "edit" | "preview" | "submitted";

export interface DocumentHeaderMeta {
  title: string;
  subtitle: string;
  meetingReferenceId?: string | null;
  churchMinistryName?: string | null;
  scheduledDate?: string | null;
  coordinatorName?: string | null;
  state?: string | null;
  region?: string | null;
  zone?: string | null;
  district?: string | null;
  status?: string | null;
  submittedAt?: string | null;
}

const STATUS_BADGE_MAP: Record<string, { label: string; cls: string }> = {
  PENDING: {
    label: "Draft",
    cls: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  DRAFT: {
    label: "Draft",
    cls: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  },
  SUBMITTED: {
    label: "Submitted • Zonal Review",
    cls: "bg-amber-50 text-amber-800 border-amber-300 dark:bg-amber-950/50 dark:text-amber-200 dark:border-amber-700/60",
  },
  FORWARDED_TO_STATE: {
    label: "Forwarded • State Review",
    cls: "bg-blue-50 text-[#173B70] border-blue-300 dark:bg-blue-950/50 dark:text-blue-200 dark:border-blue-700/60",
  },
  FORWARDED_TO_ADMIN: {
    label: "Forwarded • Admin Review",
    cls: "bg-indigo-50 text-indigo-800 border-indigo-300 dark:bg-indigo-950/50 dark:text-indigo-200 dark:border-indigo-700/60",
  },
  COMPLETED: {
    label: "Approved & Completed",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/60",
  },
  APPROVED: {
    label: "Approved",
    cls: "bg-emerald-50 text-emerald-800 border-emerald-300 dark:bg-emerald-950/50 dark:text-emerald-200 dark:border-emerald-700/60",
  },
  REJECTED: {
    label: "Returned for Corrections",
    cls: "bg-red-50 text-red-800 border-red-300 dark:bg-red-950/50 dark:text-red-200 dark:border-red-700/60",
  },
};

export function formatDocumentStatusBadge(status?: string | null) {
  const key = (status || "PENDING").toUpperCase();
  return STATUS_BADGE_MAP[key] || {
    label: key.replace(/_/g, " "),
    cls: "bg-slate-100 text-slate-700 border-slate-300 dark:bg-slate-800 dark:text-slate-200 dark:border-slate-700",
  };
}

export function MinistryDocumentHeader({
  meta,
  mode,
}: {
  meta: DocumentHeaderMeta;
  mode?: DocumentMode;
}) {
  const badge = formatDocumentStatusBadge(meta.status);
  const geoParts = [meta.state, meta.region, meta.zone, meta.district]
    .map((v) => (v || "").trim())
    .filter(Boolean);

  return (
    <header className="border-b border-[#B99A60]/40 bg-[#FCFBF8] dark:bg-[#14171D]">
      {/* Compact Institutional Top Bar */}
      <div className="bg-[#101F33] text-white px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 border-b border-[#B99A60]/50">
        <div className="flex items-center gap-2.5 min-w-0">
          <img
            src="/wcm-logo.png"
            alt="WCM Logo"
            className="h-7 w-7 rounded object-cover border border-[#B99A60]/60 shrink-0"
          />
          <div className="min-w-0 leading-tight">
            <p className="text-[11px] font-bold tracking-[0.12em] text-[#E8D5AE] truncate">
              WCM • THE WAR OF CARMEL MINISTRIES
            </p>
            <p className="text-[10px] text-slate-300 truncate">
              The Man on God&apos;s Mission — Mission &amp; Outreach
            </p>
          </div>
        </div>
        {meta.meetingReferenceId && (
          <span className="shrink-0 font-mono text-[11px] font-bold px-2 py-0.5 rounded bg-[#173B70] text-[#F4E6C8] border border-[#B99A60]/40">
            {meta.meetingReferenceId}
          </span>
        )}
      </div>

      {/* Document Title & Authoritative Metadata Strip */}
      <div className="px-4 sm:px-6 py-3.5 space-y-2.5">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-[#101F33] dark:text-slate-100">
                {meta.title}
              </h1>
              {mode === "preview" && (
                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-[#173B70] text-white">
                  Preview
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5">
              {meta.subtitle}
            </p>
          </div>
          <span
            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold border shrink-0 ${badge.cls}`}
          >
            {badge.label}
          </span>
        </div>

        {/* Authoritative Meeting Identity Grid */}
        <dl className="grid grid-cols-2 sm:grid-cols-4 gap-x-4 gap-y-1.5 pt-2 border-t border-slate-200/80 dark:border-slate-800 text-xs">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Church / Ministry
            </dt>
            <dd className="font-semibold text-[#101F33] dark:text-slate-100 truncate">
              {meta.churchMinistryName?.trim() || "Not yet entered"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Scheduled Date
            </dt>
            <dd className="font-semibold text-[#101F33] dark:text-slate-100 inline-flex items-center gap-1">
              <Calendar className="h-3 w-3 text-[#B99A60] shrink-0" />
              <span>{meta.scheduledDate || "—"}</span>
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Assigned Coordinator
            </dt>
            <dd className="font-semibold text-[#101F33] dark:text-slate-100 truncate">
              {meta.coordinatorName || "—"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Territory
            </dt>
            <dd className="font-medium text-slate-700 dark:text-slate-300 truncate" title={geoParts.join(" • ")}>
              {geoParts.length > 0 ? geoParts.join(" • ") : "—"}
            </dd>
          </div>
        </dl>
      </div>
    </header>
  );
}

export function MinistryDocumentLayout({
  header,
  mode,
  sections,
  onJumpToSection,
  children,
  footer,
}: {
  header: DocumentHeaderMeta;
  mode: DocumentMode;
  sections?: { id: string; num: string; label: string }[];
  onJumpToSection?: (id: string) => void;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div data-mode={mode} className="ministry-document max-w-4xl mx-auto w-full rounded-xl border border-slate-200 dark:border-slate-800 bg-[#FCFBF8] dark:bg-[#14171D] shadow-xs overflow-x-clip text-left">
      <MinistryDocumentHeader meta={header} mode={mode} />

      {sections && sections.length > 1 && (
        <nav
          aria-label="Document Sections"
          className="px-4 sm:px-6 py-2 bg-slate-50/90 dark:bg-[#101318] border-b border-slate-200/80 dark:border-slate-800 flex items-center gap-1.5 overflow-x-auto no-scrollbar"
        >
          {sections.map((sec) => (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                if (onJumpToSection) {
                  onJumpToSection(sec.id);
                } else {
                  document.getElementById(sec.id)?.scrollIntoView({ behavior: "smooth", block: "start" });
                }
              }}
              className="shrink-0 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-slate-700 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 hover:text-[#173B70] dark:hover:text-[#E8D5AE] border border-transparent hover:border-slate-200 dark:hover:border-slate-700 transition-colors cursor-pointer"
            >
              <span className="font-mono text-[10px] text-[#B99A60]">{sec.num}</span>
              <span>{sec.label}</span>
            </button>
          ))}
        </nav>
      )}

      <div className="px-4 sm:px-6 py-5 space-y-6 bg-white dark:bg-[#181C24]">{children}</div>

      {footer}
    </div>
  );
}

export function DocumentSection({
  id,
  number,
  title,
  subtitle,
  children,
}: {
  id?: string;
  number: string;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <section id={id} className="scroll-mt-16 pt-1">
      <div className="flex items-baseline justify-between gap-2 pb-2 mb-3.5 border-b border-[#173B70]/20 dark:border-[#B99A60]/30">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <span className="font-mono text-xs font-bold text-[#B99A60] shrink-0">
            {number}
          </span>
          <h2 className="text-sm font-bold tracking-tight text-[#101F33] dark:text-slate-100">
            {title}
          </h2>
        </div>
        {subtitle && (
          <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
            {subtitle}
          </span>
        )}
      </div>
      {children}
    </section>
  );
}

export function DocumentReadOnlyValue({
  label,
  value,
  multiline = false,
  highlight = false,
  className = "",
}: {
  label: string;
  value: string | number | boolean | null | undefined;
  multiline?: boolean;
  highlight?: boolean;
  className?: string;
}) {
  let display: string;
  let isUnset = false;
  if (value === null || value === undefined || value === "") {
    display = "Not provided";
    isUnset = true;
  } else if (typeof value === "boolean") {
    display = value ? "Yes" : "No";
  } else if (typeof value === "number") {
    display = Number.isFinite(value) ? String(value) : "Not provided";
  } else {
    display = value;
  }

  return (
    <div className={`space-y-1 ${className}`}>
      <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
        {label}
      </div>
      <div
        className={`text-sm leading-relaxed ${
          multiline ? "whitespace-pre-wrap break-words" : "break-words"
        } ${
          isUnset
            ? "italic text-slate-400 dark:text-slate-500"
            : highlight
            ? "font-bold text-[#173B70] dark:text-[#E8D5AE]"
            : "font-medium text-[#101F33] dark:text-slate-100"
        }`}
      >
        {display}
      </div>
    </div>
  );
}

function FieldLabel({
  htmlFor,
  label,
  required,
}: {
  htmlFor?: string;
  label: string;
  required?: boolean;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
    >
      {label}
      {required && <span className="text-red-600 dark:text-red-400 ml-0.5">*</span>}
    </label>
  );
}

function FieldError({ error }: { error?: string }) {
  if (!error) return null;
  return (
    <p className="text-xs font-medium text-red-600 dark:text-red-400 flex items-center gap-1 mt-1">
      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
      <span>{error}</span>
    </p>
  );
}

const INPUT_BASE_CLASS =
  "document-input w-full min-h-[42px] px-2.5 py-2 text-base sm:text-sm text-[#101F33] dark:text-slate-100 bg-transparent border-0 border-b border-slate-300 dark:border-slate-700 rounded-none focus:outline-none focus:border-[#173B70] dark:focus:border-[#B99A60] focus:bg-slate-50/70 dark:focus:bg-slate-900/50 transition-colors placeholder:text-slate-400 dark:placeholder:text-slate-500";

export function DocumentTextField({
  fieldKey,
  label,
  value,
  onChange,
  required,
  placeholder,
  type = "text",
  mode = "edit",
  error,
  className = "",
}: {
  fieldKey: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  placeholder?: string;
  type?: "text" | "tel";
  mode?: DocumentMode;
  error?: string;
  className?: string;
}) {
  if (mode !== "edit") {
    return <DocumentReadOnlyValue label={label} value={value} className={className} />;
  }
  const id = `doc-${fieldKey}`;
  return (
    <div data-field-key={fieldKey} className={`space-y-1 ${className}`}>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <input
        id={id}
        type={type}
        inputMode={type === "tel" ? "tel" : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${INPUT_BASE_CLASS} ${error ? "border-red-500 dark:border-red-500" : ""}`}
      />
      <FieldError error={error} />
    </div>
  );
}

export function DocumentNumberField({
  fieldKey,
  label,
  value,
  onChange,
  required,
  min = 0,
  placeholder = "0",
  mode = "edit",
  error,
  large = false,
  className = "",
}: {
  fieldKey: string;
  label: string;
  value: number | "";
  onChange: (val: number | "") => void;
  required?: boolean;
  min?: number;
  placeholder?: string;
  mode?: DocumentMode;
  error?: string;
  large?: boolean;
  className?: string;
}) {
  if (mode !== "edit") {
    return (
      <DocumentReadOnlyValue
        label={label}
        value={value === "" ? null : value}
        highlight={large}
        className={className}
      />
    );
  }
  const id = `doc-${fieldKey}`;
  return (
    <div data-field-key={fieldKey} className={`space-y-1 ${className}`}>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <input
        id={id}
        type="number"
        inputMode="numeric"
        min={min}
        step={1}
        value={value}
        onChange={(e) => {
          const raw = e.target.value;
          if (raw === "") {
            onChange("");
            return;
          }
          const parsed = parseInt(raw, 10);
          if (!Number.isNaN(parsed)) {
            onChange(Math.max(min, parsed));
          }
        }}
        placeholder={placeholder}
        className={`${INPUT_BASE_CLASS} tabular-nums ${
          large ? "text-xl sm:text-2xl font-bold text-[#173B70] dark:text-[#E8D5AE]" : ""
        } ${error ? "border-red-500 dark:border-red-500" : ""}`}
      />
      <FieldError error={error} />
    </div>
  );
}

export function DocumentDateField({
  fieldKey,
  label,
  value,
  onChange,
  required,
  mode = "edit",
  error,
  className = "",
}: {
  fieldKey: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  mode?: DocumentMode;
  error?: string;
  className?: string;
}) {
  if (mode !== "edit") {
    return <DocumentReadOnlyValue label={label} value={value} className={className} />;
  }
  const id = `doc-${fieldKey}`;
  return (
    <div data-field-key={fieldKey} className={`space-y-1 ${className}`}>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <input
        id={id}
        type="date"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT_BASE_CLASS} ${error ? "border-red-500 dark:border-red-500" : ""}`}
      />
      <FieldError error={error} />
    </div>
  );
}

export function DocumentSelectField({
  fieldKey,
  label,
  value,
  options,
  onChange,
  required,
  mode = "edit",
  error,
  className = "",
}: {
  fieldKey: string;
  label: string;
  value: string;
  options: { value: string; label: string }[];
  onChange: (val: string) => void;
  required?: boolean;
  mode?: DocumentMode;
  error?: string;
  className?: string;
}) {
  if (mode !== "edit") {
    const matched = options.find((o) => o.value === value);
    return (
      <DocumentReadOnlyValue
        label={label}
        value={matched ? matched.label : value}
        className={className}
      />
    );
  }
  const id = `doc-${fieldKey}`;
  return (
    <div data-field-key={fieldKey} className={`space-y-1 ${className}`}>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`${INPUT_BASE_CLASS} cursor-pointer bg-white dark:bg-[#181C24] ${
          error ? "border-red-500 dark:border-red-500" : ""
        }`}
      >
        {options.map((opt) => (
          <option key={opt.value} value={opt.value}>
            {opt.label}
          </option>
        ))}
      </select>
      <FieldError error={error} />
    </div>
  );
}

export function DocumentChoiceField({
  fieldKey,
  label,
  value,
  options,
  onChange,
  required,
  mode = "edit",
  error,
  className = "",
}: {
  fieldKey: string;
  label: string;
  value: string;
  options: { value: string; label: string; hint?: string; icon?: React.ReactNode }[];
  onChange: (val: string) => void;
  required?: boolean;
  mode?: DocumentMode;
  error?: string;
  className?: string;
}) {
  if (mode !== "edit") {
    const matched = options.find((o) => o.value === value);
    return (
      <DocumentReadOnlyValue
        label={label}
        value={matched ? (matched.hint ? `${matched.label} (${matched.hint})` : matched.label) : value}
        className={className}
      />
    );
  }

  return (
    <div data-field-key={fieldKey} className={`space-y-1.5 ${className}`}>
      <FieldLabel label={label} required={required} />
      <div className="flex flex-wrap gap-1.5">
        {options.map((opt) => {
          const selected = value === opt.value;
          return (
            <button
              key={opt.value}
              type="button"
              onClick={() => onChange(opt.value)}
              aria-pressed={selected}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors cursor-pointer min-h-[38px] ${
                selected
                  ? "bg-[#173B70] text-white border-[#173B70] dark:bg-[#B99A60] dark:text-[#101F33] dark:border-[#B99A60]"
                  : "bg-slate-50/70 dark:bg-slate-900/60 text-slate-700 dark:text-slate-300 border-slate-200 dark:border-slate-700 hover:border-[#173B70]/50 dark:hover:border-[#B99A60]/60"
              }`}
            >
              {opt.icon}
              <span>{opt.label}</span>
              {opt.hint && (
                <span
                  className={`text-[10px] font-normal ${
                    selected ? "opacity-90" : "text-slate-500 dark:text-slate-400"
                  }`}
                >
                  ({opt.hint})
                </span>
              )}
            </button>
          );
        })}
      </div>
      <FieldError error={error} />
    </div>
  );
}

export function DocumentMultiCheckField({
  fieldKey,
  label,
  values,
  options,
  onToggle,
  mode = "edit",
  className = "",
}: {
  fieldKey: string;
  label: string;
  values: string[];
  options: readonly string[];
  onToggle: (opt: string) => void;
  mode?: DocumentMode;
  className?: string;
}) {
  if (mode !== "edit") {
    return (
      <div className={`space-y-1.5 ${className}`}>
        <div className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
          {label}
        </div>
        {values.length === 0 ? (
          <p className="text-sm italic text-slate-400 dark:text-slate-500">None selected</p>
        ) : (
          <div className="flex flex-wrap gap-1.5">
            {values.map((v) => (
              <span
                key={v}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold bg-[#173B70]/10 text-[#173B70] dark:bg-[#B99A60]/20 dark:text-[#E8D5AE] border border-[#173B70]/20 dark:border-[#B99A60]/30"
              >
                <Check className="h-3 w-3" />
                {v}
              </span>
            ))}
          </div>
        )}
      </div>
    );
  }

  return (
    <div data-field-key={fieldKey} className={`space-y-2 ${className}`}>
      <FieldLabel label={label} />
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
        {options.map((opt) => {
          const checked = values.includes(opt);
          return (
            <label
              key={opt}
              className={`flex items-center gap-2.5 px-3 py-2 rounded-lg border text-xs font-semibold cursor-pointer transition-colors min-h-[40px] ${
                checked
                  ? "bg-[#173B70]/8 border-[#173B70] text-[#101F33] dark:bg-[#B99A60]/15 dark:border-[#B99A60] dark:text-[#F4E6C8]"
                  : "bg-slate-50/60 dark:bg-slate-900/40 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300 dark:hover:border-slate-600"
              }`}
            >
              <input
                type="checkbox"
                checked={checked}
                onChange={() => onToggle(opt)}
                className="h-4 w-4 accent-[#173B70] dark:accent-[#B99A60] rounded cursor-pointer"
              />
              <span>{opt}</span>
            </label>
          );
        })}
      </div>
    </div>
  );
}

export function DocumentTextArea({
  fieldKey,
  label,
  value,
  onChange,
  required,
  placeholder,
  minRows = 3,
  mode = "edit",
  error,
  className = "",
}: {
  fieldKey: string;
  label: string;
  value: string;
  onChange: (val: string) => void;
  required?: boolean;
  placeholder?: string;
  minRows?: number;
  mode?: DocumentMode;
  error?: string;
  className?: string;
}) {
  const ref = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.max(el.scrollHeight, minRows * 24)}px`;
  }, [value, minRows, mode]);

  if (mode !== "edit") {
    return (
      <DocumentReadOnlyValue
        label={label}
        value={value}
        multiline
        className={className}
      />
    );
  }

  const id = `doc-${fieldKey}`;
  return (
    <div data-field-key={fieldKey} className={`space-y-1 ${className}`}>
      <FieldLabel htmlFor={id} label={label} required={required} />
      <textarea
        ref={ref}
        id={id}
        rows={minRows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`w-full px-3 py-2.5 text-base sm:text-sm leading-relaxed text-[#101F33] dark:text-slate-100 bg-slate-50/50 dark:bg-slate-900/40 border border-slate-300 dark:border-slate-700 rounded-lg focus:outline-none focus:border-[#173B70] dark:focus:border-[#B99A60] resize-none overflow-hidden placeholder:text-slate-400 dark:placeholder:text-slate-500 ${
          error ? "border-red-500 dark:border-red-500" : ""
        }`}
      />
      <FieldError error={error} />
    </div>
  );
}

export function DocumentActionBar({
  mode,
  saving,
  submitting,
  blocked,
  onSaveDraft,
  onPreview,
  onBackToEdit,
  onSubmit,
  submitLabel = "Submit Document",
  canEdit = true,
}: {
  mode: DocumentMode;
  saving?: boolean;
  submitting?: boolean;
  blocked?: boolean;
  onSaveDraft?: () => void;
  onPreview?: () => void;
  onBackToEdit?: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  canEdit?: boolean;
}) {
  if (!canEdit || mode === "submitted") return null;
  const busy = Boolean(saving || submitting || blocked);

  return (
    <div className="document-actions sticky bottom-[calc(5.25rem+var(--sab,0px))] z-[35] px-4 sm:px-6 py-3 pb-[calc(0.75rem+env(safe-area-inset-bottom))] bg-[#FCFBF8]/95 dark:bg-[#14171D]/95 backdrop-blur border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
      {blocked && <p role="status" className="w-full text-center text-xs font-medium">Finish uploads or dismiss failed files to continue.</p>}
      {mode === "edit" ? (
        <>
          <div className="flex items-center gap-2">
            {onSaveDraft && (
              <button
                type="button"
                disabled={busy}
                onClick={onSaveDraft}
                className="h-10 px-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#101F33] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Save className="h-3.5 w-3.5" />}
                <span>Save Draft</span>
              </button>
            )}
            {onPreview && (
              <button
                type="button"
                disabled={busy}
                onClick={onPreview}
                className="h-10 px-3.5 rounded-lg border border-[#173B70]/40 dark:border-[#B99A60]/50 bg-[#173B70]/5 dark:bg-[#B99A60]/10 text-xs font-semibold text-[#173B70] dark:text-[#E8D5AE] hover:bg-[#173B70]/10 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Preview Document</span>
              </button>
            )}
          </div>
          {onSubmit && (
            <button
              type="button"
              disabled={busy}
              onClick={onSubmit}
              className="h-10 px-5 rounded-lg bg-[#173B70] hover:bg-[#102A52] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>{submitting ? "Submitting..." : submitLabel}</span>
            </button>
          )}
        </>
      ) : (
        <>
          <button
            type="button"
            disabled={busy}
            onClick={onBackToEdit}
            className="h-10 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#101F33] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Edit</span>
          </button>
          {onSubmit && (
            <button
              type="button"
              disabled={busy}
              onClick={onSubmit}
              className="h-10 px-5 rounded-lg bg-[#173B70] hover:bg-[#102A52] text-white text-xs font-bold inline-flex items-center gap-1.5 disabled:opacity-50 cursor-pointer shadow-xs"
            >
              {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
              <span>{submitting ? "Submitting..." : `Confirm & ${submitLabel}`}</span>
            </button>
          )}
        </>
      )}
    </div>
  );
}
