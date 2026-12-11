"use client";

import { Directory, Filesystem } from "@capacitor/filesystem";
import { Share } from "@capacitor/share";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { isCapacitorNative } from "./platform";

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve(idx >= 0 ? result.slice(idx + 1) : result);
    };
    reader.readAsDataURL(blob);
  });
}

export async function saveOrShareBinaryFile(options: {
  blob: Blob;
  fileName: string;
  shareTitle?: string;
}): Promise<{ mode: "native" | "web"; fileName: string }> {
  const safeName = options.fileName.replace(/[^a-zA-Z0-9._-]/g, "_");

  if (!isCapacitorNative()) {
    const url = URL.createObjectURL(options.blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = safeName;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return { mode: "web", fileName: safeName };
  }

  const base64Data = await blobToBase64(options.blob);
  const written = await Filesystem.writeFile({
    path: safeName,
    data: base64Data,
    directory: Directory.Cache,
    recursive: true,
  });

  await Share.share({
    title: options.shareTitle || safeName,
    files: [written.uri],
    dialogTitle: options.shareTitle || "Save or Share WCM Report",
  });

  return { mode: "native", fileName: safeName };
}

export async function triggerNativeHaptic(style: "light" | "medium" = "light"): Promise<void> {
  if (!isCapacitorNative()) return;
  try {
    await Haptics.impact({
      style: style === "medium" ? ImpactStyle.Medium : ImpactStyle.Light,
    });
  } catch {}
}
