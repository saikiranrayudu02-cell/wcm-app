"use client";

import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { isCapacitorNative } from "./platform";

async function webPathToFile(webPath: string, fileName: string, mimeType: string): Promise<File> {
  const res = await fetch(webPath);
  const blob = await res.blob();
  const resolvedType = blob.type || mimeType || "image/jpeg";
  return new File([blob], fileName, { type: resolvedType });
}

export async function getCameraPermissionStatus(): Promise<
  "granted" | "denied" | "prompt" | "prompt-with-rationale" | "limited" | "unsupported"
> {
  if (!isCapacitorNative()) return "unsupported";
  try {
    const status = await Camera.checkPermissions();
    return status.camera;
  } catch {
    return "unsupported";
  }
}

export async function requestCameraPermissionStatus(): Promise<string> {
  if (!isCapacitorNative()) return "unsupported";
  try {
    const status = await Camera.requestPermissions({ permissions: ["camera"] });
    return status.camera;
  } catch {
    return "denied";
  }
}

export async function captureNativePhoto(): Promise<File | null> {
  if (!isCapacitorNative()) return null;
  const photo = await Camera.getPhoto({
    quality: 85,
    allowEditing: false,
    resultType: CameraResultType.Uri,
    source: CameraSource.Camera,
    correctOrientation: true,
  });

  if (!photo.webPath) return null;
  const ext = photo.format || "jpeg";
  const fileName = `wcm_photo_${Date.now()}.${ext}`;
  return webPathToFile(photo.webPath, fileName, `image/${ext}`);
}

export async function pickNativePhotos(limit = 5): Promise<File[]> {
  if (!isCapacitorNative()) return [];
  const res = await Camera.pickImages({
    quality: 85,
    limit,
    correctOrientation: true,
  });

  const files: File[] = [];
  for (let i = 0; i < res.photos.length; i++) {
    const p = res.photos[i];
    if (!p.webPath) continue;
    const ext = p.format || "jpeg";
    const file = await webPathToFile(p.webPath, `wcm_gallery_${Date.now()}_${i}.${ext}`, `image/${ext}`);
    files.push(file);
  }
  return files;
}
