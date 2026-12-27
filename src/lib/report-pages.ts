// Advance by the last scanned record, even when geography filters exclude the entire batch.
export async function loadReportPages(filters = new URLSearchParams()) {
  const params = new URLSearchParams(filters);
  params.set("batch", "1");
  const seen = new Set<string>();
  const rows = new Map<string, any>();
  for (;;) {
    const res = await fetch(`/api/reports?${params}`, { cache: "no-store" });
    if (!res.ok) throw new Error("Could not load reports");
    for (const report of await res.json()) rows.set(report.id, report);
    const next = res.headers.get("X-Next-Report");
    if (!next) return Array.from(rows.values());
    if (seen.has(next)) throw new Error("Repeated report cursor");
    seen.add(next);
    params.set("after", next);
  }
}
