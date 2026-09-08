import { cn } from "@/lib/utils";

export type MetricSource = "live" | "demo" | "sample";

const labels: Record<MetricSource, string> = {
  live: "Camera thật",
  demo: "Thử nghiệm",
  sample: "Dữ liệu mẫu",
};

const styles: Record<MetricSource, string> = {
  live: "border-emerald-400/40 bg-emerald-400/10 text-emerald-100",
  demo: "border-amber-400/40 bg-amber-400/10 text-amber-100",
  sample: "border-slate-400/40 bg-slate-400/10 text-slate-200",
};

export function SourceBadge({ source }: { source: MetricSource }) {
  return (
    <span
      className={cn(
        "rounded-md border px-1.5 py-0.5 text-[11px] font-medium",
        styles[source],
      )}
    >
      {labels[source]}
    </span>
  );
}
