"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, Film, Loader2, RefreshCw, Replace, Trash2, Upload, X } from "lucide-react";
import { MediaItem } from "@/lib/form-schemas";
import { DocumentVideoPlayer } from "@/components/documents/DocumentVideoPlayer";

export function DocumentVideoUploader({
  videos,
  onChange,
  onBlocked,
  recordId = "draft",
  editable = true,
  label = "Meeting Video Recording",
  error,
}: {
  videos: MediaItem[];
  onBlocked?: (blocked: boolean) => void;
  onChange?: (next: MediaItem[]) => void;
  recordId?: string;
  editable?: boolean;
  label?: string;
  error?: string;
}) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const xhrRef = useRef<XMLHttpRequest | null>(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [uploadError, setUploadError] = useState<string | null>(null);
  React.useLayoutEffect(() => { onBlocked?.(uploading || !!uploadError); }, [uploading, uploadError, onBlocked]);
  const [lastFile, setLastFile] = useState<File | null>(null);

  const currentVideo = videos[0] || null;

  const startUpload = (file: File) => {
    setLastFile(null);
    setUploadError(null);
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    const allowedExt = ["mp4", "mov", "webm", "m4v"];
    if (!allowedExt.includes(ext) && !file.type.startsWith("video/")) {
      setUploadError("Unsupported video format. Please upload MP4, MOV, or WEBM.");
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      setUploadError("Video exceeds maximum 50 MB size limit.");
      return;
    }

    setLastFile(file);
    setUploading(true);
    setProgress(5);

    const xhr = new XMLHttpRequest();
    xhrRef.current = xhr;

    const fd = new FormData();
    fd.append("file", file);
    fd.append("category", "EVALUATION_VIDEO");
    fd.append("recordId", recordId || "draft");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        setProgress(Math.min(95, Math.max(5, Math.round((e.loaded / e.total) * 100))));
      }
    };

    xhr.onload = () => {
      setUploading(false);
      xhrRef.current = null;
      let json: any = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && json?.media) {
        const uploaded: MediaItem = {
          fileName: json.media.fileName,
          storagePath: json.media.storagePath,
          fileUrl: json.media.fileUrl,
          fileSize: json.media.fileSize,
          mimeType: json.media.mimeType,
          mediaType: "VIDEO",
        };
        onChange?.([uploaded]);
      } else {
        setUploadError(
          json?.error ||
            (xhr.status === 413
              ? "Video exceeds server payload limit (4.5 MB on serverless hosting). Please compress to a smaller MP4 clip."
              : `Video upload failed (${xhr.status || "network error"}).`)
        );
      }
    };

    xhr.onerror = () => {
      setUploading(false);
      xhrRef.current = null;
      setUploadError("Network error while uploading video.");
    };

    xhr.onabort = () => {
      setUploading(false);
      xhrRef.current = null;
    };

    xhr.open("POST", "/api/media/upload");
    xhr.send(fd);
  };

  const handleRemove = () => {
    if (!currentVideo || !onChange) return;
    onChange([]);
    // Only immediately delete unsaved draft uploads; saved records are cleaned up on form commit
    if (currentVideo.storagePath && !currentVideo.id && currentVideo.storagePath.includes("/draft_")) {
      fetch("/api/media/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storagePath: currentVideo.storagePath }),
      }).catch(() => {});
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {label}
            {editable && <span className="text-red-600 dark:text-red-400 ml-0.5">*</span>}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {editable ? "1 required video (MP4 recommended, max 50 MB)" : currentVideo ? "1 video attached" : "No video attached"}
          </p>
        </div>

        {editable && (
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              type="file"
              accept="video/mp4,video/quicktime,video/webm,.mp4,.mov,.webm"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                e.target.value = "";
                if (file) startUpload(file);
              }}
            />
            {currentVideo && !uploading && (
              <>
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#101F33] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Replace className="h-3.5 w-3.5" />
                  <span>Replace</span>
                </button>
                <button
                  type="button"
                  onClick={handleRemove}
                  className="h-9 px-3 rounded-lg border border-red-200 dark:border-red-900/50 bg-red-50 dark:bg-red-950/30 text-xs font-semibold text-red-700 dark:text-red-300 hover:bg-red-100 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Remove</span>
                </button>
              </>
            )}
            {!currentVideo && !uploading && (
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="h-9 px-3 rounded-lg border border-[#173B70]/40 dark:border-[#B99A60]/50 bg-[#173B70]/5 dark:bg-[#B99A60]/10 text-xs font-semibold text-[#173B70] dark:text-[#E8D5AE] hover:bg-[#173B70]/10 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload Video</span>
              </button>
            )}
          </div>
        )}
      </div>

      {uploading && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/60 p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-semibold text-[#101F33] dark:text-slate-100">
            <span className="inline-flex items-center gap-2">
              <Loader2 className="h-4 w-4 animate-spin text-[#173B70] dark:text-[#B99A60]" />
              Uploading {lastFile?.name || "video"}...
            </span>
            <div className="flex items-center gap-2">
              <span className="tabular-nums">{progress}%</span>
              <button
                type="button"
                onClick={() => xhrRef.current?.abort()}
                aria-label="Cancel video upload"
                className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
          <div className="h-2 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full bg-[#173B70] dark:bg-[#B99A60] transition-all"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {uploadError && (
        <div className="rounded-xl border border-red-200 dark:border-red-900/60 bg-red-50/70 dark:bg-red-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-red-700 dark:text-red-300">
          <span className="inline-flex items-center gap-1.5">
            <AlertCircle className="h-4 w-4 shrink-0" />
            {uploadError}
          </span>
          <button type="button" onClick={() => { setUploadError(null); setLastFile(null); }}>Dismiss</button>
          {lastFile && (
            <button
              type="button"
              onClick={() => startUpload(lastFile)}
              className="px-2.5 py-1 rounded bg-[#173B70] text-white font-semibold inline-flex items-center gap-1 cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Retry
            </button>
          )}
        </div>
      )}

      {currentVideo ? (
        <DocumentVideoPlayer video={currentVideo} />
      ) : !uploading ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-1.5">
          <Film className="h-5 w-5 text-slate-400" />
          <span>{editable ? "No video uploaded yet. Tap Upload Video to attach the meeting video." : "No video attached."}</span>
        </div>
      ) : null}

      {error && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400 flex items-center gap-1">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}
