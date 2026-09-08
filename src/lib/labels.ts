/** Nhãn tiếng Việt cho giao diện — không dùng thuật ngữ kỹ thuật trên UI. */

export function cameraLabel(cameraId: string): string {
  const match = cameraId.match(/^camera[_-]?(.+)$/i);
  if (match) return `Camera ${match[1]}`;
  return cameraId.replace(/_/g, " ");
}

export function ppeViolationLabel(type: string): string {
  switch (type) {
    case "helmet":
      return "Thiếu mũ bảo hộ";
    case "glove":
      return "Thiếu găng tay";
    case "both":
      return "Thiếu mũ và găng tay";
    case "missing":
      return "Thiếu bảo hộ";
    default:
      return type;
  }
}

export function alertStatusLabel(open: boolean): string {
  return open ? "Đang xảy ra" : "Đã hết";
}

export function liveStatusLabel(opts: {
  realtimeEnabled: boolean;
  dataSource: string;
}): string {
  if (!opts.realtimeEnabled) return "Dữ liệu mẫu";
  if (opts.dataSource === "live") return "Đang kết nối camera";
  if (opts.dataSource === "connecting") return "Đang kết nối…";
  if (opts.dataSource === "simulated") return "Dữ liệu mẫu";
  return "Chưa kết nối";
}
