# Công thức thống kê — JSON camera vs PostgreSQL

Payload: [`CLIENT_PAYLOAD.md`](../CLIENT_PAYLOAD.md), mẫu [`web-socket.json`](../web-socket.json).
Logic: [`src/lib/ppe.ts`](../src/lib/ppe.ts), [`src/lib/data-processor.ts`](../src/lib/data-processor.ts), [`src/lib/line-cross.ts`](../src/lib/line-cross.ts).

## Nguồn

| Nguồn | Dùng cho |
|--------|----------|
| WebSocket `type: "frame"` | Occupancy, vị trí, PPE live, vạch tích lũy, quá sát |
| PostgreSQL telemetry | Occupancy/PPE/vạch theo giờ, heatmap, ppe_alerts |
| Cấu hình PG (zones, cameras, capacity) | Map camera → khu, sức chứa |
| Roster JSON | Fallback offline / sự cố mẫu — **không** là KPI occupancy |

`observed_at` = giờ backend nhận frame (JSON Python không có timestamp).

## Occupancy

`liveOccupancy` = tổng `occupancy` mọi camera đang có frame. Cộng nhiều camera **có thể trùng người**. UI ghi theo camera.

Mật độ khu = tổng occupancy các `zones.cameraIds` / `capacity`. Camera `zone_id` NULL không vào khu.

Lịch sử: `occupancy_snapshots` → `vision_metrics_hourly` (avg, peak).

## PPE — worn / missing / unknown

Ưu tiên `tasks.ppe` nếu có người; không thì `tasks.detect`. Bỏ key `_unknown` khỏi đếm người.

| Trạng thái | Khi nào |
|------------|---------|
| worn | `helmet`/`glove` dương |
| missing | `no-helmet` / `no-glove` gắn **track** |
| unknown | ô `null` |

Người: missing nếu có slot missing; worn chỉ khi mũ **và** găng worn; còn lại unknown.

```
known = worn + missing
compliance = worn / known    (null nếu known = 0)
```

Không lấy roster `ppeCompliant`. `_unknown` chỉ HUD (`unassignedCount`).

Alert DB (`ppe_alerts`): chỉ khi **explicit missing**, không khi unknown.

## Vạch

Parse `task_status` chứa `crossing_line` `in=` `out=` (số **tích lũy**).
Lượt mới = max(0, hiện − trước). Frame đầu delta = 0.

## Quá sát

Khoảng cách XZ hai `world_point` cùng camera < 1 m.

## Camera stale

`lastUpdated` > 15 giây khi đang live.

## Không tính từ JSON này

Tên NV, chấm công, năng suất, giờ làm.
