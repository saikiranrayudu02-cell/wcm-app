"use client";

import React, { Suspense } from "react";
import { CoordinatorFormEntry } from "@/components/forms/CoordinatorFormEntry";

export default function CoordinatorVerificationPage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      }
    >
      <CoordinatorFormEntry step={1} title="Verification Form" />
    </Suspense>
  );
}
