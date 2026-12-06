"use client";

import React, { Suspense } from "react";
import { useParams, useSearchParams } from "next/navigation";
import { DashboardLayout } from "@/components/dashboard-layout";
import { MeetingWorkspace } from "@/components/forms/MeetingWorkspace";

function ReportWorkspaceContent() {
  const params = useParams();
  const searchParams = useSearchParams();
  const id = (params?.id as string) || "";

  const stepParam = searchParams.get("step") || searchParams.get("tab") || "1";
  let initialStep: 1 | 2 | 3 = 1;
  if (stepParam === "2" || stepParam === "attendance") initialStep = 2;
  else if (stepParam === "3" || stepParam === "evaluation" || stepParam === "after-meeting") {
    initialStep = 3;
  }

  return (
    <DashboardLayout>
      <MeetingWorkspace
        targetId={id}
        initialStep={initialStep}
        backHref="/coordinator/dashboard"
      />
    </DashboardLayout>
  );
}

export default function CoordinatorReportWorkspacePage() {
  return (
    <Suspense
      fallback={
        <div className="flex h-screen w-full items-center justify-center">
          <div className="h-8 w-8 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </div>
      }
    >
      <ReportWorkspaceContent />
    </Suspense>
  );
}
