"use client";

import React, { useEffect, useState } from "react";
import type { Action, ExternalToast } from "sonner";
import {
  AlertCircle,
  AlertTriangle,
  Info,
  Loader2,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";

export type SoftToastVariant =
  | "success"
  | "error"
  | "warning"
  | "info"
  | "loading"
  | "uploading"
  | "saved"
  | "deleted";

export interface SoftNativeToastProps {
  toastId: string | number;
  variant: SoftToastVariant;
  title: React.ReactNode;
  description?: React.ReactNode;
  duration: number;
  revision: number;
  customIcon?: React.ReactNode;
  action?: Action | React.ReactNode;
  cancel?: Action | React.ReactNode;
  actionButtonStyle?: React.CSSProperties;
  cancelButtonStyle?: React.CSSProperties;
  closeButton?: boolean;
  onDismissClick: (id: string | number) => void;
}

function isActionObject(value: Action | React.ReactNode | undefined): value is Action {
  return (
    typeof value === "object" &&
    value !== null &&
    !React.isValidElement(value) &&
    "label" in value &&
    "onClick" in value &&
    typeof (value as Action).onClick === "function"
  );
}

function getTone(variant: SoftToastVariant): "success" | "error" | "warning" | "info" {
  switch (variant) {
    case "success":
    case "saved":
      return "success";
    case "error":
      return "error";
    case "warning":
    case "deleted":
      return "warning";
    case "info":
    case "loading":
    case "uploading":
      return "info";
  }
}

export function SoftToastIcon({
  variant,
  revision,
}: {
  variant: SoftToastVariant;
  revision?: number;
}) {
  const tone = getTone(variant);

  return (
    <span
      key={`${variant}-${revision ?? 0}`}
      className={`wcm-toast-icon wcm-toast-icon--${tone}`}
      aria-hidden="true"
    >
      {variant === "success" || variant === "saved" ? (
        <svg
          viewBox="0 0 20 20"
          fill="none"
          width="18"
          height="18"
          className="wcm-toast-check-svg"
        >
          <path
            d="M4.5 10.4L8.2 14.1L15.6 6.5"
            stroke="#FFFFFF"
            strokeWidth="2.4"
            strokeLinecap="round"
            strokeLinejoin="round"
            className="wcm-toast-check-path"
          />
        </svg>
      ) : variant === "error" ? (
        <AlertCircle className="h-[18px] w-[18px] text-white" strokeWidth={2.2} />
      ) : variant === "warning" ? (
        <AlertTriangle className="h-[18px] w-[18px] text-white" strokeWidth={2.2} />
      ) : variant === "deleted" ? (
        <Trash2 className="h-[18px] w-[18px] text-white" strokeWidth={2.1} />
      ) : variant === "uploading" ? (
        <UploadCloud
          className="h-[18px] w-[18px] text-white wcm-toast-upload-icon"
          strokeWidth={2.1}
        />
      ) : variant === "loading" ? (
        <Loader2
          className="h-[18px] w-[18px] text-white wcm-toast-spinner"
          strokeWidth={2.3}
        />
      ) : (
        <Info className="h-[18px] w-[18px] text-white" strokeWidth={2.2} />
      )}
    </span>
  );
}

/**
 * Renders the WCM soft-colored native mobile notification card inside Sonner's
 * outer toast wrapper so Sonner keeps full control of positioning and swipe gestures.
 */
export function SoftNativeToast({
  toastId,
  variant,
  title,
  description,
  duration,
  revision,
  customIcon,
  action,
  cancel,
  actionButtonStyle,
  cancelButtonStyle,
  closeButton,
  onDismissClick,
}: SoftNativeToastProps) {
  const tone = getTone(variant);
  const isIndeterminate =
    variant === "loading" ||
    variant === "uploading" ||
    !Number.isFinite(duration) ||
    duration <= 0;

  const hasInteractiveControls = Boolean(action || cancel || closeButton);
  const [tabHidden, setTabHidden] = useState(
    typeof document !== "undefined" ? document.hidden : false
  );
  const [hoverPaused, setHoverPaused] = useState(false);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => setTabHidden(document.hidden);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const isPaused = tabHidden || hoverPaused;
  const role = variant === "error" || variant === "warning" ? "alert" : "status";
  const ariaLive = variant === "error" ? "assertive" : "polite";

  return (
    <div
      className={`wcm-toast-card wcm-toast-card--${tone}`}
      data-variant={variant}
      data-tone={tone}
      data-interactive={hasInteractiveControls ? "true" : "false"}
      data-paused={isPaused ? "true" : "false"}
      role={role}
      aria-live={ariaLive}
      aria-atomic="true"
      onMouseEnter={hasInteractiveControls ? () => setHoverPaused(true) : undefined}
      onMouseLeave={hasInteractiveControls ? () => setHoverPaused(false) : undefined}
    >
      <div className="wcm-toast-body">
        {customIcon ? (
          <span
            className={`wcm-toast-icon wcm-toast-icon--${tone}`}
            aria-hidden="true"
          >
            {customIcon}
          </span>
        ) : (
          <SoftToastIcon variant={variant} revision={revision} />
        )}

        <div className="wcm-toast-content">
          <div className="wcm-toast-title">{title}</div>
          {description ? (
            <div className="wcm-toast-description">{description}</div>
          ) : null}
        </div>

        {hasInteractiveControls ? (
          <div className="wcm-toast-actions">
            {cancel ? (
              isActionObject(cancel) ? (
                <button
                  type="button"
                  data-cancel="true"
                  className="wcm-toast-btn wcm-toast-btn--cancel"
                  style={cancelButtonStyle}
                  onClick={(e) => {
                    cancel.onClick(e);
                    if (!e.defaultPrevented) onDismissClick(toastId);
                  }}
                >
                  {cancel.label}
                </button>
              ) : (
                cancel
              )
            ) : null}

            {action ? (
              isActionObject(action) ? (
                <button
                  type="button"
                  data-button="true"
                  className="wcm-toast-btn wcm-toast-btn--action"
                  style={action.actionButtonStyle ?? actionButtonStyle}
                  onClick={(e) => {
                    action.onClick(e);
                    if (!e.defaultPrevented) onDismissClick(toastId);
                  }}
                >
                  {action.label}
                </button>
              ) : (
                action
              )
            ) : null}

            {closeButton ? (
              <button
                type="button"
                data-close-button="true"
                aria-label="Dismiss notification"
                className="wcm-toast-close"
                onClick={() => onDismissClick(toastId)}
              >
                <X className="h-3.5 w-3.5" strokeWidth={2.2} />
              </button>
            ) : null}
          </div>
        ) : null}
      </div>

      {/* Bottom 2px auto-dismiss / indeterminate progress bar */}
      <div className="wcm-toast-progress-track" aria-hidden="true">
        {isIndeterminate ? (
          <div
            key={`indeterminate-${variant}-${revision}`}
            className="wcm-toast-progress-indeterminate"
          />
        ) : (
          <div
            key={`countdown-${variant}-${duration}-${revision}`}
            className="wcm-toast-progress-fill"
            style={
              {
                "--wcm-toast-duration": `${duration}ms`,
              } as React.CSSProperties
            }
          />
        )}
      </div>
    </div>
  );
}

export type ResolvedToastContent = {
  title: React.ReactNode;
  description?: React.ReactNode;
};

export function resolveToastContent(
  message: React.ReactNode | (() => React.ReactNode),
  data?: ExternalToast
): ResolvedToastContent {
  const title = typeof message === "function" ? message() : message;
  const description =
    typeof data?.description === "function" ? data.description() : data?.description;
  return { title, description };
}
