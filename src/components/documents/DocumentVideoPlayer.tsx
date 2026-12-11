"use client";

import React, { useRef, useState } from "react";
import { AlertCircle, Download, Film, Loader2, RefreshCw } from "lucide-react";

export interface VideoMediaItem {
  id?: string;
  fileName: string;
  fileUrl: string;
  fileSize?: number;
  mimeType?: string;
}

export function DocumentVideoPlayer({
  video,
  className = "",
}: {
  video: VideoMediaItem;
  className?: string;
}) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [buffering, setBuffering] = useState(false);
  const [playbackError, setPlaybackError] = useState<string | null>(null);
  const [duration, setDuration] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const formatDuration = (secs: number) => {
    if (!Number.isFinite(secs) || secs <= 0) return "";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const formatSize = (bytes?: number) => {
    if (!bytes || bytes <= 0) return "";
    if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
    return `${Math.round(bytes / 1024)} KB`;
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-950 overflow-hidden ${className}`}
    >
      <div className="relative w-full bg-black flex items-center justify-center">
        <video
          key={`${video.fileUrl}-${reloadKey}`}
          ref={videoRef}
          src={video.fileUrl}
          controls
          playsInline
          preload="metadata"
          controlsList="nodownload"
          onLoadStart={() => setPlaybackError(null)}
          onWaiting={() => setBuffering(true)}
          onCanPlay={() => setBuffering(false)}
          onLoadedMetadata={(e) => {
            setBuffering(false);
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setDuration(d);
          }}
          onError={() => {
            setBuffering(false);
            setPlaybackError(
              "Unable to play this video in the current browser. You can retry or download the file directly."
            );
          }}
          className="w-full max-h-80 object-contain bg-black"
        />

        {buffering && !playbackError && (
          <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-black/35">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-black/75 text-white text-xs font-medium">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>Loading video...</span>
            </div>
          </div>
        )}

        {playbackError && (
          <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 bg-slate-950/95 text-center">
            <AlertCircle className="h-7 w-7 text-amber-400" />
            <p className="text-xs text-slate-200 max-w-sm">{playbackError}</p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setPlaybackError(null);
                  setReloadKey((k) => k + 1);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#173B70] text-white text-xs font-semibold hover:bg-[#102A52] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Retry Playback</span>
              </button>
              <a
                href={video.fileUrl}
                download={video.fileName}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 text-slate-100 text-xs font-semibold hover:bg-slate-700"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </a>
            </div>
          </div>
        )}
      </div>

      <div className="px-3 py-2 bg-[#101F33] text-slate-200 flex items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2 min-w-0">
          <Film className="h-3.5 w-3.5 text-[#B99A60] shrink-0" />
          <span className="truncate font-medium">{video.fileName}</span>
        </div>
        <div className="flex items-center gap-2 shrink-0 text-[11px] text-slate-300">
          {duration !== null && <span>{formatDuration(duration)}</span>}
          {video.fileSize ? <span>{formatSize(video.fileSize)}</span> : null}
          <a
            href={video.fileUrl}
            download={video.fileName}
            className="inline-flex items-center gap-1 text-[#E8D5AE] hover:underline"
          >
            <Download className="h-3 w-3" />
            <span>Save</span>
          </a>
        </div>
      </div>
    </div>
  );
}
