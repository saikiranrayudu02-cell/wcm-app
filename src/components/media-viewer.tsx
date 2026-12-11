"use client";

import React from "react";
import { MediaItem } from "@/lib/form-schemas";
import { DocumentMediaGallery } from "@/components/documents/DocumentMediaGallery";
import { DocumentVideoPlayer } from "@/components/documents/DocumentVideoPlayer";

interface MediaViewerProps {
  media: MediaItem[];
  kind?: "IMAGES" | "VIDEOS" | "ALL";
  title?: string;
}

export function MediaViewer({ media = [], kind = "ALL", title }: MediaViewerProps) {
  const images = media.filter(
    (m) =>
      m.mediaType === "IMAGE" ||
      (!m.mediaType &&
        (m.mimeType?.startsWith("image/") ||
          /\.(jpg|jpeg|png|webp)$/i.test(m.fileName)))
  );
  const videos = media.filter(
    (m) =>
      m.mediaType === "VIDEO" ||
      (!m.mediaType &&
        (m.mimeType?.startsWith("video/") ||
          /\.(mp4|mov|webm|m4v)$/i.test(m.fileName)))
  );

  if (media.length === 0) {
    return (
      <div className="rounded-lg border border-dashed border-slate-300 dark:border-slate-700 p-4 text-center text-xs text-slate-500 dark:text-slate-400">
        No media files attached.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {title && (
        <h4 className="text-xs font-bold text-[#101F33] dark:text-slate-200">{title}</h4>
      )}

      {(kind === "IMAGES" || kind === "ALL") && images.length > 0 && (
        <DocumentMediaGallery
          images={images}
          editable={false}
          maxImages={images.length}
          label={`Photographs (${images.length})`}
        />
      )}

      {(kind === "VIDEOS" || kind === "ALL") && videos.length > 0 && (
        <div className="space-y-2.5">
          <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
            Video Evidence ({videos.length})
          </p>
          <div className="space-y-3">
            {videos.map((vid, idx) => (
              <DocumentVideoPlayer
                key={`${vid.storagePath || vid.fileUrl}-${idx}`}
                video={vid}
              />
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
