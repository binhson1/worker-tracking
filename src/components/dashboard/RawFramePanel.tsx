"use client";

import { useEffect, useMemo, useState } from "react";
import { Braces, Check, Copy, Pause, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn, relativeTime } from "@/lib/utils";
import { useDashboardStore } from "@/store/useDashboardStore";

export function RawFramePanel() {
  const latestFrames = useDashboardStore((s) => s.latestFrames);
  const liveCameras = useDashboardStore((s) => s.liveCameras);
  const realtimeEnabled = useDashboardStore((s) => s.realtimeEnabled);
  const dataSource = useDashboardStore((s) => s.dataSource);
  const lastTickAt = useDashboardStore((s) => s.lastTickAt);
  const wsUrl = useDashboardStore((s) => s.wsUrl);

  const cameraIds = useMemo(() => {
    const ids = new Set([
      ...Object.keys(latestFrames),
      ...liveCameras.map((c) => c.cameraId),
    ]);
    return [...ids].sort();
  }, [latestFrames, liveCameras]);

  const [selectedCamera, setSelectedCamera] = useState<string>("");
  const [paused, setPaused] = useState(false);
  const [frozenJson, setFrozenJson] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!selectedCamera || !cameraIds.includes(selectedCamera)) {
      setSelectedCamera(cameraIds[0] ?? "");
    }
  }, [cameraIds, selectedCamera]);

  const activeFrame = selectedCamera ? latestFrames[selectedCamera] : undefined;
  const liveJson = useMemo(
    () => (activeFrame ? JSON.stringify(activeFrame, null, 2) : ""),
    [activeFrame],
  );

  useEffect(() => {
    if (!paused) setFrozenJson(null);
  }, [paused, liveJson]);

  const displayJson = paused && frozenJson != null ? frozenJson : liveJson;
  const isLive = realtimeEnabled && dataSource === "live";
  const camState = liveCameras.find((c) => c.cameraId === selectedCamera);

  const onTogglePause = () => {
    if (!paused) {
      setFrozenJson(liveJson);
      setPaused(true);
    } else {
      setPaused(false);
      setFrozenJson(null);
    }
  };

  const onCopy = async () => {
    if (!displayJson) return;
    try {
      await navigator.clipboard.writeText(displayJson);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore clipboard failures
    }
  };

  return (
    <Card className="h-full">
      <CardHeader className="flex-row flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Braces className="h-4 w-4 text-cyan-300" />
          <div>
            <CardTitle>Dữ liệu thô từ camera</CardTitle>
            <p className="mt-0.5 text-[12px] text-slate-500">
              JSON kỹ thuật từ phần mềm AI
              {isLive ? ` · ${wsUrl}` : " · dữ liệu mẫu hoặc lần nhận gần nhất"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span
            className={cn(
              "rounded border px-2 py-0.5 text-[11px] font-medium",
              isLive
                ? "border-emerald-400/30 bg-emerald-400/10 text-emerald-200"
                : paused
                  ? "border-amber-400/30 bg-amber-400/10 text-amber-100"
                  : "border-white/10 bg-white/5 text-slate-400",
            )}
          >
            {paused ? "Tạm dừng" : isLive ? "Đang chạy" : "Dữ liệu mẫu"}
          </span>

          <select
            value={selectedCamera}
            onChange={(e) => setSelectedCamera(e.target.value)}
            disabled={cameraIds.length === 0}
            className="h-8 rounded-md border border-white/15 bg-slate-950/80 px-2 font-mono text-xs text-slate-200 outline-none focus:border-cyan-400/40"
            aria-label="Chọn camera"
          >
            {cameraIds.length === 0 ? (
              <option value="">Chưa có hình</option>
            ) : (
              cameraIds.map((id) => (
                <option key={id} value={id}>
                  {id.replace(/^camera[_-]?/i, "Camera ")}
                </option>
              ))
            )}
          </select>

          <Button
            variant="outline"
            size="sm"
            onClick={onTogglePause}
            disabled={!displayJson}
            className="gap-1.5"
          >
            {paused ? (
              <>
                <Play className="h-3.5 w-3.5" />
                Tiếp tục
              </>
            ) : (
              <>
                <Pause className="h-3.5 w-3.5" />
                Tạm dừng
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={onCopy}
            disabled={!displayJson}
            className="gap-1.5"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5 text-emerald-300" />
                Đã chép
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Sao chép
              </>
            )}
          </Button>
        </div>
      </CardHeader>

      <CardContent className="space-y-2">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-slate-500">
          <span>
            Số người{" "}
            <span className="font-mono text-cyan-200">
              {activeFrame?.occupancy ?? "—"}
            </span>
          </span>
          <span>
            Người trên hình{" "}
            <span className="font-mono text-cyan-200">
              {activeFrame ? Object.keys(activeFrame.tracks).length : "—"}
            </span>
          </span>
          <span>
            Tác vụ{" "}
            <span className="font-mono text-cyan-200">
              {activeFrame
                ? Object.keys(activeFrame.tasks ?? {})
                    .filter((k) => k !== "detect_meta")
                    .join(", ") || "—"
                : "—"}
            </span>
          </span>
          {activeFrame?.tasks?.detect_meta && (
            <span>
              meta{" "}
              <span className="text-cyan-200">
                {activeFrame.tasks.detect_meta.detect_mode} ·{" "}
                {activeFrame.tasks.detect_meta.crop_mode}
              </span>
            </span>
          )}
          <span>
            Cập nhật{" "}
            <span className="text-slate-300">
              {camState?.lastUpdated
                ? relativeTime(camState.lastUpdated)
                : lastTickAt
                  ? relativeTime(lastTickAt)
                  : "—"}
            </span>
          </span>
        </div>

        <ScrollArea className="h-80 rounded-lg border border-white/10 bg-black/40">
          {displayJson ? (
            <pre className="p-3 font-mono text-[11px] leading-relaxed text-emerald-100/90 whitespace-pre-wrap break-all">
              {displayJson}
            </pre>
          ) : (
            <p className="p-6 text-center text-sm text-slate-500">
              {realtimeEnabled
                ? "Chờ hình từ camera…"
                : "Chưa có hình. Bấm «Kết nối camera» hoặc đợi dữ liệu mẫu."}
            </p>
          )}
        </ScrollArea>
      </CardContent>
    </Card>
  );
}
