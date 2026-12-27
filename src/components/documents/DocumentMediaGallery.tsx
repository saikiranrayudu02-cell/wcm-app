"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  Camera,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ImagePlus,
  Loader2,
  Maximize2,
  RefreshCw,
  Replace,
  Trash2,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { MediaItem } from "@/lib/form-schemas";
import { isNativeAndroid } from "@/lib/native/platform";
import { captureNativePhoto } from "@/lib/native/native-media";

interface UploadTask {
  localId: string;
  file: File;
  fileName: string;
  previewUrl: string;
  progress: number;
  status: "uploading" | "error";
  error?: string;
  replaceKey?: string;
  xhr?: XMLHttpRequest;
}

export function DocumentMediaGallery({
  images,
  onChange,
  onBlocked,
  category = "VERIFICATION_IMAGE",
  recordId = "draft",
  minImages = 1,
  maxImages = 5,
  editable = true,
  label = "Photographic Evidence",
  error,
}: {
  images: MediaItem[];
  onBlocked?: (blocked: boolean) => void;
  onChange?: (next: MediaItem[]) => void;
  category?: "VERIFICATION_IMAGE" | "EVALUATION_IMAGE";
  recordId?: string;
  minImages?: number;
  maxImages?: number;
  editable?: boolean;
  label?: string;
  error?: string;
}) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const cameraInputRef = useRef<HTMLInputElement | null>(null);
  const replaceInputRef = useRef<HTMLInputElement | null>(null);
  const replaceKeyRef = useRef<string | null>(null);

  const [tasks, setTasks] = useState<UploadTask[]>([]);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [zoom, setZoom] = useState(1);
  const touchStartX = useRef<number | null>(null);

  React.useLayoutEffect(() => { onBlocked?.(tasks.length > 0); }, [tasks.length, onBlocked]);
  const imagesRef = useRef(images);
  imagesRef.current = images;

  const uploadFile = (file: File, replaceKey?: string) => {
    const allowedExt = ["jpg", "jpeg", "png", "webp"];
    const ext = file.name.split(".").pop()?.toLowerCase() || "";
    if (!allowedExt.includes(ext) && !file.type.startsWith("image/")) {
      setTasks((prev) => [
        ...prev,
        {
          localId: `${Date.now()}-${Math.random()}`,
          file, replaceKey,
          fileName: file.name,
          previewUrl: "",
          progress: 0,
          status: "error",
          error: "Unsupported format. Use JPG, PNG, or WEBP.",
        },
      ]);
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      setTasks((prev) => [
        ...prev,
        {
          localId: `${Date.now()}-${Math.random()}`,
          file, replaceKey,
          fileName: file.name,
          previewUrl: "",
          progress: 0,
          status: "error",
          error: "Image exceeds 10 MB limit.",
        },
      ]);
      return;
    }

    const localId = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const previewUrl = URL.createObjectURL(file);
    const xhr = new XMLHttpRequest();

    const task: UploadTask = {
      localId,
      file,
      fileName: file.name,
      previewUrl,
      progress: 5,
      status: "uploading",
      replaceKey,
      xhr,
    };

    setTasks((prev) => [...prev, task]);

    const fd = new FormData();
    fd.append("file", file);
    fd.append("category", category);
    fd.append("recordId", recordId || "draft");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) {
        const pct = Math.min(95, Math.max(5, Math.round((e.loaded / e.total) * 100)));
        setTasks((prev) => prev.map((t) => (t.localId === localId ? { ...t, progress: pct } : t)));
      }
    };

    xhr.onload = () => {
      let json: any = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        json = null;
      }

      if (xhr.status >= 200 && xhr.status < 300 && json?.media) {
        URL.revokeObjectURL(previewUrl);
        setTasks((prev) => prev.filter((t) => t.localId !== localId));
        const uploaded: MediaItem = {
          fileName: json.media.fileName,
          storagePath: json.media.storagePath,
          fileUrl: json.media.fileUrl,
          fileSize: json.media.fileSize,
          mimeType: json.media.mimeType,
          mediaType: "IMAGE",
        };
        if (onChange) {
          const current = [...imagesRef.current];
          if (replaceKey !== undefined) {
            const index = current.findIndex(item => (item.storagePath || item.fileUrl) === replaceKey);
            if (index < 0) return;
            current[index] = uploaded;
          } else {
            if (current.length >= maxImages) return;
            current.push(uploaded);
          }
          imagesRef.current = current;
          onChange(current);
        }
      } else {
        const msg =
          json?.error ||
          (xhr.status === 413
            ? "File exceeds server upload size limit."
            : `Upload failed (${xhr.status || "network error"})`);
        setTasks((prev) =>
          prev.map((t) => (t.localId === localId ? { ...t, status: "error", error: msg } : t))
        );
      }
    };

    xhr.onerror = () => {
      setTasks((prev) =>
        prev.map((t) =>
          t.localId === localId ? { ...t, status: "error", error: "Network error during upload." } : t
        )
      );
    };

    xhr.open("POST", "/api/media/upload");
    xhr.send(fd);
  };

  const handleFilesSelected = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    const activeUploads = tasks.filter((t) => !t.replaceKey).length;
    const remaining = Math.max(0, maxImages - images.length - activeUploads);
    const chosen = Array.from(fileList).slice(0, remaining);
    chosen.forEach((f) => uploadFile(f));
  };

  const handleRemove = async (idx: number) => {
    const target = images[idx];
    if (!onChange) return;
    imagesRef.current = imagesRef.current.filter(item => item !== target);
    onChange(imagesRef.current);
    // Only immediately delete unsaved draft uploads; saved records are cleaned up on form commit
    if (target?.storagePath && !target.id && target.storagePath.includes("/draft_")) {
      fetch("/api/media/upload", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ storagePath: target.storagePath }),
      }).catch(() => {});
    }
  };

  const handleRetryTask = (task: UploadTask) => {
    if (task.previewUrl) URL.revokeObjectURL(task.previewUrl);
    setTasks((prev) => prev.filter((t) => t.localId !== task.localId));
    uploadFile(task.file, task.replaceKey);
  };

  const handleDismissTask = (task: UploadTask) => {
    task.xhr?.abort();
    if (task.previewUrl) URL.revokeObjectURL(task.previewUrl);
    setTasks((prev) => prev.filter((t) => t.localId !== task.localId));
  };

  const openLightbox = (idx: number) => {
    setZoom(1);
    setLightboxIdx(idx);
  };

  const canAddMore = editable && images.length + tasks.filter((t) => !t.replaceKey).length < maxImages;

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            {label}
            {editable && <span className="text-red-600 dark:text-red-400 ml-0.5">*</span>}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            {images.length} / {maxImages} uploaded {editable ? `(minimum ${minImages} required, max 10 MB each)` : ""}
          </p>
        </div>

        {editable && (
            <input
              ref={replaceInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/jpg"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                const idx = replaceKeyRef.current;
                replaceKeyRef.current = null;
                e.target.value = "";
                if (file && idx !== null) uploadFile(file, idx);
              }}
            />
        )}
        {canAddMore && (
          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp,image/jpg"
              multiple
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
            <input
              ref={cameraInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={(e) => {
                handleFilesSelected(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              onClick={async () => {
                if (isNativeAndroid()) {
                  try {
                    const photoFile = await captureNativePhoto();
                    if (photoFile) {
                      uploadFile(photoFile);
                      return;
                    }
                  } catch {
                    // User cancelled or camera unavailable; fallback to system file input if needed
                  }
                }
                cameraInputRef.current?.click();
              }}
              className="h-9 px-3 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-[#101F33] dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="h-3.5 w-3.5 text-[#173B70] dark:text-[#B99A60]" />
              <span>Camera</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="h-9 px-3 rounded-lg border border-[#173B70]/40 dark:border-[#B99A60]/50 bg-[#173B70]/5 dark:bg-[#B99A60]/10 text-xs font-semibold text-[#173B70] dark:text-[#E8D5AE] hover:bg-[#173B70]/10 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <ImagePlus className="h-3.5 w-3.5" />
              <span>Add Photos</span>
            </button>
          </div>
        )}
      </div>

      {/* Photo Grid */}
      {images.length === 0 && tasks.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          {editable ? "No photographs uploaded yet. Tap Add Photos to attach meeting photographs." : "No photographs attached."}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2.5">
          {images.map((img, idx) => (
            <div
              key={`${img.storagePath || img.fileUrl}-${idx}`}
              className="group relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-900 aspect-[4/3]"
            >
              <button
                type="button"
                onClick={() => openLightbox(idx)}
                className="w-full h-full block cursor-zoom-in focus:outline-none"
                aria-label={`View ${img.fileName}`}
              >
                <img
                  src={img.fileUrl}
                  alt={img.fileName || `Photo ${idx + 1}`}
                  loading="lazy"
                  className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-105"
                />
              </button>

              <div className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-black/65 text-white text-[10px] font-medium">
                <CheckCircle2 className="h-2.5 w-2.5 text-emerald-400" />
                <span>#{idx + 1}</span>
              </div>

              <div className="absolute top-1.5 right-1.5 flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => openLightbox(idx)}
                  aria-label="Open full-screen preview"
                  className="h-6 w-6 rounded bg-black/65 text-white hover:bg-black/85 flex items-center justify-center cursor-pointer"
                >
                  <Maximize2 className="h-3 w-3" />
                </button>
                {editable && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        replaceKeyRef.current = img.storagePath || img.fileUrl;
                        replaceInputRef.current?.click();
                      }}
                      disabled={tasks.some(t => t.replaceKey === (img.storagePath || img.fileUrl))}
                      aria-label={`Replace ${img.fileName}`}
                      title="Replace photo"
                      className="h-6 w-6 rounded bg-black/65 text-white hover:bg-black/85 flex items-center justify-center cursor-pointer"
                    >
                      <Replace className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={tasks.some(t => t.replaceKey === (img.storagePath || img.fileUrl))}
                      onClick={() => handleRemove(idx)}
                      aria-label={`Remove ${img.fileName}`}
                      title="Remove photo"
                      className="h-6 w-6 rounded bg-red-600/90 text-white hover:bg-red-700 flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}

          {tasks.map((task) => (
            <div
              key={task.localId}
              className="relative rounded-lg overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-900 aspect-[4/3] flex flex-col items-center justify-center p-2 text-center"
            >
              {task.previewUrl && (
                <img
                  src={task.previewUrl}
                  alt={task.fileName}
                  className="absolute inset-0 w-full h-full object-cover opacity-35"
                />
              )}
              <div className="relative z-10 w-full space-y-1.5">
                {task.status === "uploading" ? (
                  <>
                    <Loader2 className="h-5 w-5 text-white animate-spin mx-auto" />
                    <div className="w-full h-1.5 bg-white/25 rounded-full overflow-hidden">
                      <div
                        className="h-full bg-[#B99A60] transition-all"
                        style={{ width: `${task.progress}%` }}
                      />
                    </div>
                    <p className="text-[10px] font-semibold text-white">{task.progress}%</p>
                  </>
                ) : (
                  <>
                    <AlertCircle className="h-5 w-5 text-red-400 mx-auto" />
                    <p className="text-[10px] text-red-200 line-clamp-2">{task.error}</p>
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleRetryTask(task)}
                        className="px-2 py-0.5 rounded bg-[#173B70] text-white text-[10px] font-semibold inline-flex items-center gap-1 cursor-pointer"
                      >
                        <RefreshCw className="h-2.5 w-2.5" />
                        Retry
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDismissTask(task)}
                        className="px-2 py-0.5 rounded bg-slate-700 text-white text-[10px] font-semibold cursor-pointer"
                      >
                        Dismiss
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p className="text-xs font-medium text-red-600 dark:text-red-400 flex items-center gap-1">
          <AlertCircle className="h-3.5 w-3.5 shrink-0" />
          <span>{error}</span>
        </p>
      )}

      {/* Full-screen Lightbox with Swipe & Zoom */}
      {lightboxIdx !== null && images[lightboxIdx] && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Full-screen photo viewer"
          className="fixed inset-0 z-[100] bg-black/95 flex flex-col justify-between"
          onTouchStart={(e) => {
            touchStartX.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            if (touchStartX.current === null || zoom > 1) return;
            const endX = e.changedTouches[0]?.clientX ?? touchStartX.current;
            const dx = endX - touchStartX.current;
            if (dx > 50 && lightboxIdx > 0) setLightboxIdx(lightboxIdx - 1);
            if (dx < -50 && lightboxIdx < images.length - 1) setLightboxIdx(lightboxIdx + 1);
            touchStartX.current = null;
          }}
        >
          <div className="flex items-center justify-between px-4 py-3 text-white border-b border-white/10">
            <div className="text-xs font-medium truncate">
              Photo {lightboxIdx + 1} of {images.length} — {images[lightboxIdx].fileName}
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.5).toFixed(1))))}
                aria-label="Zoom out"
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <span className="text-xs font-mono w-10 text-center">{zoom}x</span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(3, Number((z + 0.5).toFixed(1))))}
                aria-label="Zoom in"
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => setLightboxIdx(null)}
                aria-label="Close viewer"
                className="h-8 w-8 rounded-lg bg-white/10 hover:bg-white/20 flex items-center justify-center cursor-pointer ml-1"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="relative flex-1 flex items-center justify-center overflow-auto p-4 touch-pinch-zoom">
            {lightboxIdx > 0 && (
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setLightboxIdx(lightboxIdx - 1);
                }}
                aria-label="Previous photo"
                className="absolute left-3 z-10 h-10 w-10 rounded-full bg-black/70 text-white hover:bg-black flex items-center justify-center cursor-pointer"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            <img
              src={images[lightboxIdx].fileUrl}
              alt={images[lightboxIdx].fileName}
              style={{ transform: `scale(${zoom})` }}
              className="max-h-full max-w-full object-contain transition-transform duration-150 select-none"
            />

            {lightboxIdx < images.length - 1 && (
              <button
                type="button"
                onClick={() => {
                  setZoom(1);
                  setLightboxIdx(lightboxIdx + 1);
                }}
                aria-label="Next photo"
                className="absolute right-3 z-10 h-10 w-10 rounded-full bg-black/70 text-white hover:bg-black flex items-center justify-center cursor-pointer"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
