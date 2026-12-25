import React, { type ReactNode } from "react";
import { Users, Files, Mail, Inbox, Clock3, CircleCheck } from "lucide-react";

type Counts = [number | null, number | null, number | null];

export function DashboardOverview({ children, counts, coordinator = false }: {
  children: ReactNode;
  counts: Counts;
  coordinator?: boolean;
}) {
  const metrics = coordinator
    ? [{ label: "Assigned", Icon: Inbox }, { label: "In Review", Icon: Clock3 }, { label: "Approved", Icon: CircleCheck }]
    : [{ label: "People", Icon: Users }, { label: "Reports", Icon: Files }, { label: "Messages", Icon: Mail }];

  return (
    <div className="dashboard-overview md:contents">
      <div className="dashboard-banner md:contents">
        <svg className="md:hidden" viewBox="0 0 360 156" preserveAspectRatio="xMaxYMax slice" aria-hidden="true">
          <circle cx="301" cy="54" r="44" fill="#ffe8ab" />
          <circle cx="301" cy="54" r="55" fill="none" stroke="#fff" strokeOpacity=".3" />
          <path fill="#5f9ed5" d="M0 94 Q65 56 151 96 T360 44 V156 H0Z" />
          <path fill="#2862a2" d="M0 88 Q100 138 214 88 T360 84 V156 H0Z" />
          <path fill="#16467f" d="M0 124 Q72 66 185 110 T360 90 V156 H0Z" />
        </svg>
        {children}
      </div>
      <dl className="dashboard-counts md:hidden">
        {metrics.map(({ label, Icon }, index) => (
          <div key={label}>
            <dt><Icon size={19} aria-hidden="true" />{label}</dt>
            <dd className={(counts[index] ?? 0) > 99 ? "wide-count" : undefined}>{counts[index] ?? "…"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
