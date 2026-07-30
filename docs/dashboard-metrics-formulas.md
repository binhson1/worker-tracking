# Công thức thống kê Dashboard — Roster vs Realtime

Tài liệu mô tả **cách tính từng chỉ số** trên Dashboard, **trường JSON nào** được dùng, và **phần nào lấy từ WebSocket realtime** vs **roster tĩnh** (`worker-data.json`).

Liên quan:
- Payload WebSocket: [`CLIENT_PAYLOAD.md`](../CLIENT_PAYLOAD.md)
- Dữ liệu mẫu roster: [`/data/worker-data.json`](../data/worker-data.json)
- Logic tính toán: [`src/lib/data-processor.ts`](../src/lib/data-processor.ts), [`src/lib/ppe.ts`](../src/lib/ppe.ts)

---

## 1. Hai nguồn dữ liệu

| Nguồn | File / kênh | Dùng cho gì |
|--------|-------------|-------------|
| **Roster tĩnh** | `worker-data.json` | Danh sách công nhân, ca làm, khu vực, sự cố, biểu đồ lịch sử |
| **Realtime** | WebSocket, mỗi frame một JSON (`type: "frame"`) | Số người camera thấy, PPE theo frame, mật độ khu vực theo camera |

**Kết luận quan trọng:** Số lớn trên thẻ **“Công nhân / ca”** (dạng `X/120`) **không lấy từ WebSocket**. Nó lấy từ roster (`workers[].status`). WebSocket chỉ cập nhật phần **Live** ở dòng phụ và các chỉ số PPE / mật độ theo camera.

---

## 2. Số `12/120` (hoặc `16/120`) lấy từ đâu?

### Công thức hiện tại trên Dashboard

```
Công nhân / ca = (present + onBreak) / expectedHeadcount
```

| Thành phần | Trường JSON | Ý nghĩa |
|------------|-------------|---------|
| **Tử số** | Đếm `workers[]` có `status = "present"` hoặc `"break"` | Số người **đang trong ca** theo roster |
| **Mẫu số** | `shifts[id="shift-morning"].expectedHeadcount` | Kế hoạch ca (hiện tại = **120**) |

**Với dữ liệu mẫu hiện tại:**
- 14 `present` + 2 `break` = **16**
- `expectedHeadcount` = **120**
- → Hiển thị: **`16/120`**, không phải `12/120`

Dòng phụ:

```
Roster {totalWorkers} · Live {liveOccupancy}
```

| Thành phần | Nguồn | Giá trị mẫu |
|------------|-------|-------------|
| `totalWorkers` | `workers.length` | **20** (toàn bộ hồ sơ, mọi trạng thái) |
| `liveOccupancy` | Tổng `occupancy` tất cả camera live | **5** (camera_1: 2 + camera_3: 3 từ `sampleFrames`) |

### Nếu muốn `12/120` từ realtime — code hiện tại **chưa làm vậy**

Muốn kiểu “12 người camera thấy / 120 kế hoạch ca” thì logic sẽ là:

```
liveOccupancy / expectedHeadcount
```

Trong đó:
- `liveOccupancy` = **cộng** trường `occupancy` của mỗi camera (frame WebSocket mới nhất)
- `expectedHeadcount` = vẫn từ `shifts[].expectedHeadcount` trong `worker-data.json`

**Trường WebSocket dùng cho phần “Live”:**

```json
{
  "camera_id": "camera_1",
  "occupancy": 2,
  "tracks": { "1": {...}, "6": {...} }
}
```

- `occupancy` = số người đang được track (bằng `Object.keys(tracks).length`)
- Mỗi camera gửi 1 frame → cộng `occupancy` của tất cả camera → `liveOccupancy`

**Lưu ý:** Một người có thể bị 2 camera đếm → tổng live có thể **lớn hơn** số thực tế.

---

## 3. Các trường WebSocket được dùng / không dùng

### Được dùng cho thống kê

| Trường | Công dụng |
|--------|-----------|
| `camera_id` | Map camera → khu vực (`zones[].cameraIds`) |
| `occupancy` | Số người / camera, tổng live, mật độ zone |
| `tracks` | Đếm `trackCount` (hiện ít dùng trên UI) |
| `tasks.ppe` | Helmet, găng tay, compliance PPE |

### Không dùng cho công thức Dashboard

| Trường | Ghi chú |
|--------|---------|
| `task_status` | Chuỗi debug, không vào logic nghiệp vụ |
| `pose_position` | Dùng cho visualization 3D, không vào thống kê Overview |
| `coordinate_frame` | Metadata tọa độ |

---

## 4. Công thức PPE từ `tasks.ppe` (WebSocket)

Mỗi key trong `tasks.ppe` = **1 người** (theo `track_id`).

### Quy tắc đọc từng người

```
Có mũ (helmet)?
  → tasks.ppe[track_id].helmet != null VÀ helmet.detected = true

Có găng tay?
  → gloves.left != null
     HOẶC gloves.right != null
     HOẶC gloves.other.length > 0

Đạt chuẩn PPE (compliant)?
  → Có mũ VÀ có ít nhất 1 găng
```

### Tính theo 1 frame / 1 camera

```
total        = số entry trong tasks.ppe
helmets      = số người có mũ
gloves       = số người có ít nhất 1 găng
compliant    = số người có cả mũ lẫn găng

helmetRate       = (helmets / total) × 100
gloveRate        = (gloves / total) × 100
complianceRate   = (compliant / total) × 100
```

**Ví dụ `web-socket.json`:** `tasks.ppe` có 3 người (3, 4, 24), tất cả `helmet: null` → helmet 0%, glove 0%, compliance 0%.

**Ví dụ `sampleFrames`:** camera_1: 2 người, compliance 50%; camera_3: 3 người, compliance 66.7%.

### Gộp nhiều camera (khi bật Live)

```
Safety compliance =
  (tổng ppeCompliant tất cả camera) / (tổng ppeDetected tất cả camera) × 100

ppeHelmetRate = trung bình helmetRate của các camera có ppeDetected > 0
ppeGloveRate  = trung bình gloveRate của các camera có ppeDetected > 0
```

**Fallback khi chưa có live:** dùng `workers[].ppeCompliant` (roster) hoặc `sampleFrames[].tasks.ppe`.

---

## 5. Toàn bộ công thức Dashboard — dễ hiểu

### A. Thẻ số trên Overview (6 thẻ)

#### 1) Công nhân / ca — `16/120`

| | |
|---|---|
| **Số trên** | `(present + onBreak) / expectedHeadcount` |
| **JSON roster** | `workers[].status`, `shifts[].expectedHeadcount` |
| **Realtime?** | **Không** — chỉ roster |
| **Dòng phụ** | `Roster = workers.length`, `Live = Σ occupancy` (WebSocket) |

#### 2) Năng suất ca — ví dụ `87%`

```
Trung bình productivityScore của người active
active = status "present" hoặc "break"
= (cộng productivityScore) / (số active)
```

**Nguồn:** `workers[].productivityScore`, `workers[].status` — **không từ WebSocket**.

#### 3) Safety compliance — ví dụ `87.5%`

```
Nếu có camera live với PPE detect:
  = (tổng người compliant) / (tổng người detect PPE) × 100
  từ tasks.ppe trên WebSocket

Nếu không:
  = (số active có ppeCompliant=true) / (số active) × 100
  từ workers[].ppeCompliant
```

**Dòng phụ:** `Helmet X% · Gloves Y%` — từ `tasks.ppe` (live) hoặc roster/sampleFrames.

#### 4) Sự cố hôm nay / tháng — ví dụ `3 / 12`

```
incidentsToday  = đếm incidents[] có occurredAt cùng ngày hôm nay
incidentsMonth  = đếm incidents[] cùng tháng
```

**Nguồn:** `incidents[]` — **không từ WebSocket**.

#### 5) Giờ làm TB — ví dụ `4.2h`

```
Trung bình hoursToday của active workers
= (cộng hoursToday) / (số active)
```

**Nguồn:** `workers[].hoursToday` — **không từ WebSocket**.

#### 6) PPE alerts — ví dụ `2`

```
Đếm workers có status="present" VÀ ppeCompliant=false
```

**Nguồn:** roster — **không từ WebSocket** (dù Safety có thể lấy từ camera).

---

### B. Biểu đồ “Chấm công & PPE” (AttendanceDonut)

#### Donut giữa — `% Có mặt`

```
presentRate = (present / total) × 100
total = present + absent + onLeave + onBreak
```

**Nguồn:** `workers[].status` — roster.

#### 3 đồng hồ — Safety / Helmet / Gloves

- **Safety** = `safetyComplianceRate` (xem mục A.3)
- **Helmet** = `ppeHelmetRate`
- **Gloves** = `ppeGloveRate`

#### 4 ô số dưới donut

Đếm trực tiếp: `present`, `absent`, `onLeave`, `onBreak` từ roster.

---

### C. Mật độ lao động theo khu vực (ZoneDensityBars — top 5)

**Khi Live:**

```
occupancy(zone) = Σ occupancy của camera thuộc zone
                = cộng frame.occupancy theo zones[].cameraIds

density = occupancy / zone.capacity
pct hiển thị = density × 100 (%)
```

**Khi không Live:**

```
occupancy(zone) = đếm workers có zoneId = zone
                  VÀ status "present" hoặc "break"
density = occupancy / capacity
```

**JSON:**
- Live: `occupancy`, `camera_id` + `zones[].cameraIds`, `zones[].capacity`
- Offline: `workers[].zoneId`, `workers[].status`, `zones[].capacity`

---

### D. Heatmap khu vực / tầng

Cùng công thức occupancy/density như mục C. Hiển thị `occupancy/capacity` và `% density` trên từng ô.

**Live khi:** `realtimeEnabled && dataSource === "live" && liveCameras.length > 0`.

---

### E. Live camera feeds

Mỗi camera:

```
Số người     = frame.occupancy
PPE %        = (ppeCompliant / ppeDetected) × 100
               (ppeDetected = số entry trong tasks.ppe)
```

**JSON WebSocket:** `occupancy`, `tasks.ppe`, `camera_id`.

---

### F. Năng suất & hiện diện theo giờ (ProductivityTrend)

Vẽ trực tiếp `hourlyMetrics[]`:

| Trường | Ý nghĩa |
|--------|---------|
| `present` | Số hiện diện theo giờ |
| `productivity` | Năng suất % |
| `safetyRate` | Safety % |
| `incidents` | Sự cố trong giờ đó |

**Không tính từ WebSocket** — dữ liệu lịch sử có sẵn trong JSON.

---

### G. Xu hướng 7 ngày (DailyTrendChart)

Vẽ `dailyTrends[]`: `safetyRate`, `productivity` theo `date`. Cũng **không từ WebSocket**.

---

### H. Trang Analytics

| Biểu đồ | Công thức | Nguồn |
|---------|-----------|-------|
| Năng suất theo vai trò | Nhóm active theo `role`, đếm + TB `productivityScore` | `workers[]` |
| Occupancy theo tầng | Đếm active theo `floorId`, TB score | `workers[]`, `floors[]` |
| ProductivityTrend / DailyTrend | Giống Overview | `hourlyMetrics`, `dailyTrends` |

**Analytics không dùng WebSocket.**

---

### I. Trang Reports

| Chỉ số | Công thức | Nguồn |
|--------|-----------|-------|
| Safety rate | `metrics.safetyComplianceRate` | Live hoặc roster |
| Incidents today/month | Giống Overview | `incidents[]` |
| PPE non-compliant | Đếm `present` + `!ppeCompliant` | `workers[]` |
| Danh sách vi phạm | Lọc cùng điều kiện | `workers[]` |

---

## 6. Sơ đồ: Realtime ảnh hưởng chỉ số nào?

```mermaid
flowchart TB
  subgraph static ["worker-data.json (Roster)"]
    W["workers[]"]
    S["shifts[].expectedHeadcount"]
    Z["zones[].capacity, cameraIds"]
    I["incidents[]"]
    H["hourlyMetrics[], dailyTrends[]"]
  end

  subgraph ws ["WebSocket frame JSON"]
    O["occupancy"]
    P["tasks.ppe"]
    C["camera_id"]
  end

  W --> A1["Công nhân/ca: present+break / 120"]
  S --> A1
  W --> A2["Năng suất, Giờ làm, PPE alerts"]
  W --> A3["Donut chấm công"]
  I --> A4["Sự cố"]
  H --> A5["Biểu đồ giờ / ngày"]

  O --> L1["Live occupancy"]
  C --> L2["Map zone"]
  O --> L3["Mật độ khu vực (live)"]
  Z --> L3
  P --> L4["Safety / Helmet / Gloves %"]
```

---

## 7. Tóm tắt cho người không kỹ thuật

1. **`X/120` trên thẻ chính** = “Bao nhiêu người **trong danh sách ca** đang có mặt hoặc nghỉ giữa ca” chia cho “Ca này **dự kiến** bao nhiêu người”. **Không** phải số camera đếm được.

2. **“Live 5”** = Camera **đang thấy** tổng cộng 5 người (cộng tất cả camera). Lấy từ `occupancy` mỗi frame WebSocket.

3. **PPE %** = Trong số người AI nhận diện được, bao nhiêu % **có mũ và có găng**. Đọc từ `tasks.ppe` khi bật Live.

4. **Mật độ khu vực** = “Số người trong khu” ÷ “Sức chứa khu”. Live: số người từ camera; Offline: đếm từ roster.

5. **Năng suất, giờ làm, chấm công donut, sự cố, biểu đồ giờ/ngày** = Dữ liệu **mẫu / roster** trong `worker-data.json`, **không** cập nhật theo WebSocket.

---

## 8. Gap quan trọng nếu triển khai realtime thật

| Chỉ số | Hiện tại | Muốn “realtime thật” |
|--------|----------|----------------------|
| Công nhân/ca `X/120` | Roster `status` | Cần quyết định: giữ roster hay đổi sang `liveOccupancy/120` |
| PPE alerts | Roster `ppeCompliant` | Nên lấy từ `tasks.ppe` live |
| Năng suất / giờ làm | Roster | Cần nguồn khác (MES, chấm công) |
| Chấm công donut | Roster | Cần tích hợp HR / turnstile |

---

## 9. Tham chiếu code

| File | Vai trò |
|------|---------|
| `src/lib/data-processor.ts` | `computeMetrics()`, `frameToCameraState()`, zone density |
| `src/lib/ppe.ts` | `hasHelmet()`, `hasAnyGlove()`, `isPpeCompliant()`, `summarizeFramePpe()` |
| `src/components/dashboard/OverviewDashboard.tsx` | Hiển thị 6 thẻ metric |
| `src/components/dashboard/AttendanceDonut.tsx` | Donut + gauge PPE |
| `src/components/dashboard/ZoneHeatmap.tsx` | Heatmap live/offline |
| `src/components/dashboard/ZoneDensityBars.tsx` | Top 5 mật độ zone |
| `src/components/dashboard/LiveCameraPanel.tsx` | Panel camera live |
| `src/store/useDashboardStore.ts` | Gộp frame WS → `liveCameras` → `metrics` |
