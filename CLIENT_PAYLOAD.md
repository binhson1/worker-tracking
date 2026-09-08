# Cấu trúc dữ liệu gửi sang client (WebSocket)

Tài liệu mô tả **payload JSON** mà Production broadcast tới client mỗi khi xử lý xong một frame.

- Kênh: WebSocket (`manifest.json` → `websocket`, mặc định `ws://0.0.0.0:8765`)
- Nguồn: `CameraPipeline.process_frame` → `SkeletonWebSocketServer.send_frame_info`
- Serialize: `infrastructure/network/serialize.py`

Client nhận **một message JSON mỗi frame / mỗi camera**. Không gửi ảnh video qua WebSocket — chỉ metadata + kết quả AI.

---

## 1. Envelope chung (`type: "frame"`)

```json
{
  "type": "frame",
  "camera_id": "camera_1",
  "occupancy": 2,
  "coordinate_frame": "world",
  "pose_position": { "...": [x, y, z] },
  "tracks": { "...": { } },
  "tasks": {
    "ppe": { "...": { } },
    "detect": { "...": { } },
    "detect_meta": { "detect_mode": "pseudo", "crop_mode": "part", "targets": ["glove", "helmet"] }
  },
  "task_status": ["ppe: segment: 3 masks | ...", "detect: 2 boxes | ..."]
}
```

| Trường | Ngữ nghĩa |
|--------|-----------|
| `type` | Luôn `"frame"` — phân biệt với legacy `"pose"` (chỉ occupancy + vị trí). |
| `camera_id` | Camera nguồn của frame này (`camera_1`, `camera_2`, …). Client dùng để map UI / zone. |
| `occupancy` | Số người đang được track trên frame = `len(tracks)`. |
| `coordinate_frame` | Hệ tọa độ của `pose_position`: `"world"` (phòng, Y = độ cao) hoặc `"camera"`. |
| `pose_position` | Vị trí 3D chân mỗi người (rút gọn từ `tracks`), key = `track_id` dạng string. |
| `tracks` | Chi tiết từng người: bbox, điểm chân, depth, tọa độ 3D. |
| `tasks` | Kết quả plugin: `ppe` (segment), `detect` (box), `detect_meta` (mode). |
| `task_status` | Chuỗi HUD ngắn (debug), không dùng làm logic nghiệp vụ. |

---

## 2. `tracks` — người trong khung hình

Key = `track_id` (string sau serialize, ví dụ `"1"`, `"2"`).

```json
"tracks": {
  "1": {
    "raw_center": [842, 956],
    "center": [842, 956],
    "bbox": [720, 410, 980, 960],
    "ankles": [[810, 950], [874, 962]],
    "feet_source": "pose",
    "z_cam": 2.31,
    "world_point": [-0.5, 0.0, 1.2],
    "camera_point": [0.1, 0.3, 2.31]
  }
}
```

| Trường | Ngữ nghĩa |
|--------|-----------|
| `bbox` | `[x1, y1, x2, y2]` — khung người trên ảnh (pixel). |
| `center` / `raw_center` | Điểm neo chân trên ảnh (pixel). Dùng giao tia–sàn để ra 3D. |
| `ankles` | `[[trái_x, trái_y] \| null, [phải_x, phải_y] \| null]`. |
| `feet_source` | `"pose"` = lấy từ mắt cá; `"bbox"` = fallback đáy bbox. |
| `z_cam` | Độ sâu dọc trục +Z camera (mét), từ giao tia với sàn Y=0. |
| `world_point` | `[X, Y, Z]` trong hệ phòng (mét). `Y ≈ 0` nếu điểm nằm trên sàn. |
| `camera_point` | `[X, Y, Z]` trong hệ camera OpenCV. |

`pose_position["1"]` chính là `world_point` (hoặc `camera_point` nếu `coordinate_frame = "camera"`) của track đó — bản rút gọn để client vẽ skeleton / occupancy map.

---

## 3. `tasks.ppe` — PPE theo từng người

Key = `track_id` (string), **cùng id với `tracks`**.

```json
"tasks": {
  "ppe": {
    "1": {
      "helmet": { /* SegmentEntry | null */ },
      "gloves": {
        "left":  { /* SegmentEntry | null */ },
        "right": { /* SegmentEntry | null */ },
        "other": [ /* SegmentEntry[] */ ]
      }
    }
  }
}
```

### 3.1 Ý nghĩa các ô PPE

| Ô | Nghĩa nghiệp vụ |
|---|-----------------|
| `helmet` | Mũ bảo hộ trên **đầu** người đó. `null` = chưa thấy / không detect. |
| `gloves.left` | Găng **tay trái** (theo keypoint cổ tay trái). |
| `gloves.right` | Găng **tay phải**. |
| `gloves.other` | Găng đã detect nhưng **không gắn được trái/phải** (thường gặp ở mode `person`). |

### 3.2 `SegmentEntry` — một vật PPE đã segment

```json
{
  "detected": true,
  "name": "glove",
  "part": "left_hand",
  "conf": 0.86,
  "bbox": [100, 200, 180, 280],
  "anchor": [110, 270],
  "colors": [
    { "hex": "#FFCC00", "ratio": 0.72, "rgb": [255, 204, 0] }
  ],
  "ignored": false,
  "ignore_reason": null
}
```

| Trường | Ngữ nghĩa |
|--------|-----------|
| `detected` | Luôn `true` nếu object này tồn tại trong payload. Ô `null` nghĩa là **không có object**. |
| `name` | Class segment: `"helmet"` \| `"glove"` (chỉ positive; không gửi `no-glove` / `no-helmet` vào màu). |
| `part` | Bộ phận cơ thể đã crop để segment — xem mục 4. |
| `conf` | Độ tin cậy model segment (0–1). |
| `bbox` | `[x1,y1,x2,y2]` vùng PPE trên frame gốc. |
| `anchor` | Điểm gắn nhãn màu (gần chân mask), pixel. |
| `colors` | 1–2 màu chiếm ưu thế trong mask (hex + tỉ lệ). Rỗng nếu bị ignore. |
| `ignored` | `true` = mask quá nhỏ / quá xám / màu dominant yếu → **không dùng màu để quyết định**. |
| `ignore_reason` | Lý do ignore: `too_few_pixels`, `too_few_saturated_pixels`, `low_dominant_ratio`, … |

**Quy tắc màu gửi client**

- Chỉ phân tích màu cho class **positive** (`helmet`, `glove`).
- Tối đa **2 màu** dominant.
- Nếu chênh tỉ lệ giữa màu 1 và màu 2 ≥ `ratio_gap_threshold` → chỉ giữ **1 màu lớn nhất**.

---

## 4. Hai mode crop PPE

Cấu hình trong `manifest.json` → `tasks[].crop_mode`:

| Giá trị | Tên nội bộ | Ý nghĩa ngắn |
|---------|------------|--------------|
| `"part"` | `part_crop` | Crop từng bộ phận (đầu / tay trái / tay phải) rồi segment. |
| `"person"` | `person_crop` | Crop cả người rồi segment toàn bộ PPE trong crop đó. |

Schema JSON gửi client **giống nhau** ở cả hai mode. Khác ở **ngữ nghĩa `part` và cách đổ `gloves.left` / `right` / `other`**.

---

### 4.1 Mode `part` (crop theo bộ phận)

**Luồng ý nghĩa**

1. Pose track mỗi người → lấy keypoint.
2. Crop **đầu** → chỉ chấp nhận class `helmet`.
3. Crop **cổ tay trái** → chỉ chấp nhận class `glove` → gắn `gloves.left`.
4. Crop **cổ tay phải** → chỉ chấp nhận class `glove` → gắn `gloves.right`.

**Giá trị `part`**

| `part` | Nghĩa |
|--------|--------|
| `"head"` | Crop vùng đầu → kết quả vào `helmet`. |
| `"left_hand"` | Crop tay trái → kết quả vào `gloves.left`. |
| `"right_hand"` | Crop tay phải → kết quả vào `gloves.right`. |

**Đặc điểm cho client**

- Biết **tay nào** đang đeo găng.
- `gloves.other` thường **rỗng**.
- Í nào `null` = bộ phận đó **không detect được** PPE (không crop được keypoint / model không thấy object).
- Í hơn khi cần compliance kiểu: “phải có găng **cả hai tay**”.

**Ví dụ (2 người)**

```json
"tasks": {
  "ppe": {
    "1": {
      "helmet": {
        "detected": true,
        "name": "helmet",
        "part": "head",
        "conf": 0.91,
        "bbox": [740, 420, 820, 510],
        "anchor": [750, 500],
        "colors": [{ "hex": "#E8E8E8", "ratio": 0.81, "rgb": [232, 232, 232] }],
        "ignored": false,
        "ignore_reason": null
      },
      "gloves": {
        "left": {
          "detected": true,
          "name": "glove",
          "part": "left_hand",
          "conf": 0.84,
          "bbox": [700, 700, 760, 780],
          "anchor": [710, 770],
          "colors": [{ "hex": "#FFCC00", "ratio": 0.70, "rgb": [255, 204, 0] }],
          "ignored": false,
          "ignore_reason": null
        },
        "right": {
          "detected": true,
          "name": "glove",
          "part": "right_hand",
          "conf": 0.79,
          "bbox": [900, 710, 960, 790],
          "anchor": [910, 780],
          "colors": [
            { "hex": "#FFCC00", "ratio": 0.55, "rgb": [255, 204, 0] },
            { "hex": "#333333", "ratio": 0.40, "rgb": [51, 51, 51] }
          ],
          "ignored": false,
          "ignore_reason": null
        },
        "other": []
      }
    },
    "2": {
      "helmet": null,
      "gloves": {
        "left": { "detected": true, "name": "glove", "part": "left_hand", "conf": 0.72, "...": "..." },
        "right": null,
        "other": []
      }
    }
  }
}
```

Ngữ nghĩa ví dụ trên:

- Người `#1`: có mũ; có găng cả hai tay; tay phải có 2 màu gần ngang nhau nên client nhận cả hai hex.
- Người `#2`: không mũ; chỉ thấy găng tay trái; tay phải `null`.

---

### 4.2 Mode `person` (crop toàn thân)

**Luồng ý nghĩa**

1. Pose track mỗi người → bbox người.
2. Crop **cả thân** (có pad) → segment mọi PPE trong crop đó.
3. Gắn `part = "person"` cho mọi mask từ crop này.

**Giá trị `part`**

| `part` | Nghĩa |
|--------|--------|
| `"person"` | Object nằm trong crop toàn thân — **không biết** thuộc đầu hay tay nào từ pipeline crop. |

**Cách đổ vào `helmet` / `gloves`**

| Object | Đi đâu |
|--------|--------|
| `name = "helmet"` | → `helmet` |
| `name = "glove"` | → `gloves.other[]` (vì không phân trái/phải) |
| `gloves.left` / `gloves.right` | Thường **`null`** |

**Đặc điểm cho client**

- Biết người đó **có / không có** mũ và **có bao nhiêu găng**, nhưng **không biết tay nào**.
- Nhiều găng trên cùng người → nhiều phần tử trong `gloves.other`.
- Dễ false-positive hơn mode `part` (segment trên vùng lớn hơn).
- Phù hợp khi chỉ cần “có đeo PPE hay không”, không cần chi tiết tay trái/phải.

**Ví dụ**

```json
"tasks": {
  "ppe": {
    "1": {
      "helmet": {
        "detected": true,
        "name": "helmet",
        "part": "person",
        "conf": 0.88,
        "bbox": [740, 420, 820, 510],
        "anchor": [750, 500],
        "colors": [{ "hex": "#DDDDDD", "ratio": 0.76, "rgb": [221, 221, 221] }],
        "ignored": false,
        "ignore_reason": null
      },
      "gloves": {
        "left": null,
        "right": null,
        "other": [
          {
            "detected": true,
            "name": "glove",
            "part": "person",
            "conf": 0.80,
            "bbox": [700, 700, 760, 780],
            "anchor": [710, 770],
            "colors": [{ "hex": "#FFCC00", "ratio": 0.68, "rgb": [255, 204, 0] }],
            "ignored": false,
            "ignore_reason": null
          },
          {
            "detected": true,
            "name": "glove",
            "part": "person",
            "conf": 0.74,
            "bbox": [900, 710, 960, 790],
            "anchor": [910, 780],
            "colors": [{ "hex": "#FFAA00", "ratio": 0.61, "rgb": [255, 170, 0] }],
            "ignored": false,
            "ignore_reason": null
          }
        ]
      }
    }
  }
}
```

Ngữ nghĩa: người `#1` có mũ + **2 găng** (không gắn trái/phải). Client không nên suy ra `other[0]` là tay trái.

---

## 5. So sánh nhanh hai mode (cho client)

| Câu hỏi nghiệp vụ | `part` | `person` |
|-------------------|--------|----------|
| Người này có mũ không? | `helmet != null` | `helmet != null` |
| Có găng tay trái không? | `gloves.left != null` | Không trả lời trực tiếp |
| Có găng tay phải không? | `gloves.right != null` | Không trả lời trực tiếp |
| Có ít nhất một găng? | `left` hoặc `right` != null | `len(other) > 0` |
| Màu găng tay trái? | `gloves.left.colors` | Không tách được |
| `part` trên entry | `head` / `left_hand` / `right_hand` | luôn `person` |

**Gợi ý đọc an toàn trên client**

```js
function hasHelmet(person) {
  return person.helmet != null && person.helmet.detected;
}

function gloveCount(person) {
  let n = 0;
  if (person.gloves.left) n++;
  if (person.gloves.right) n++;
  n += (person.gloves.other || []).length;
  return n;
}

function dominantHex(entry) {
  if (!entry || entry.ignored || !entry.colors?.length) return null;
  return entry.colors[0].hex; // màu chiếm tỉ lệ lớn nhất
}
```

---

## 6. Liên kết `tracks` ↔ `tasks.ppe`

Cùng một `track_id`:

```text
tracks["1"]          → vị trí / bbox người #1
tasks.ppe["1"]       → PPE của người #1
pose_position["1"]   → tọa độ 3D chân người #1
```

Nếu có track trong `tracks` nhưng chưa có entry PPE → coi như chưa detect PPE frame đó (hoặc task ppe tắt).  
Nếu có PPE với key `"_unknown"` → mask không gắn được track (hiếm; client có thể bỏ qua).

---

## 7. Legacy payload (`type: "pose"`)

API cũ `send_pose_frame` chỉ gửi:

```json
{
  "type": "pose",
  "occupancy": 2,
  "pose_position": { "1": [x, y, z] },
  "coordinate_frame": "world",
  "camera_id": "camera_1"
}
```

Runtime hiện tại dùng **`type: "frame"`**. Client mới nên parse `"frame"`; giữ tương thích `"pose"` nếu cần.

---

## 8. Cấu hình liên quan

```json
{
  "websocket": { "enabled": true, "host": "0.0.0.0", "port": 8765 },
  "cameras": [{
    "tasks": [{
      "task": "ppe",
      "crop_mode": "part",
      "color_check": {
        "enabled": true,
        "min_pixels": 80,
        "min_saturation": 30,
        "min_dominant_ratio": 0.15,
        "ratio_gap_threshold": 0.20
      }
    }]
  }]
}
```

- `crop_mode`: `"part"` \| `"person"` — quyết định ngữ nghĩa mục 4.
- `color_check`: ngưỡng ignore / gap màu — quyết định `ignored` và số phần tử trong `colors`.

---

## 9. `tasks.detect` — detect box theo người (song song segment)

Cùng schema nhóm theo `track_id` như `tasks.ppe`, nhưng **entry là box** (không có `colors` / `anchor` / `ignored`).

```json
"tasks": {
  "detect": {
    "1": {
      "helmet": {
        "detected": true,
        "name": "helmet",
        "part": "head",
        "conf": 0.88,
        "bbox": [740, 420, 820, 510],
        "track_id": 1
      },
      "gloves": {
        "left": {
          "detected": true,
          "name": "glove",
          "part": "left_hand",
          "conf": 0.81,
          "bbox": [700, 700, 760, 780],
          "track_id": 1
        },
        "right": null,
        "other": []
      }
    }
  },
  "detect_meta": {
    "detect_mode": "single",
    "crop_mode": "part",
    "targets": ["glove", "helmet"],
    "source_task": "detect"
  }
}
```

### 9.1 `detect_mode` — single vs pseudo

| Mode | Ngữ nghĩa | Weights |
|------|-----------|---------|
| `single` | Chỉ detect class trong `targets` (vd. chỉ glove, hoặc chỉ helmet). Có thể 1 file / class hoặc 1 file chung. | `models.detect` = path **hoặc** `{ "glove": "...", "helmet": "..." }` |
| `pseudo` | Một model multi-class; detect **all** targets (mặc định glove+helmet). | `models.detect` = một file |

Alias manifest:

- `task: "human_glove"` → `detect_mode=single`, `targets=["glove"]`
- `task: "human_helmet"` → `detect_mode=single`, `targets=["helmet"]`
- `task: "detect"` → dùng `detect_mode` + `targets` trong entry

Kết quả client luôn nằm ở **`tasks.detect`** (kể cả khi chạy alias).

### 9.2 `crop_mode` — part / person / frame

| Mode | `part` trên box | `gloves.left/right` | `gloves.other` |
|------|-----------------|---------------------|----------------|
| `part` | `head` / `left_hand` / `right_hand` | Gắn đúng tay | Thường rỗng |
| `person` | luôn `person` | Thường `null` | Găng nằm ở đây |
| `frame` | `person` (detect cả frame) | Thường `null` | Găng nằm ở đây; `track_id` gắn bằng IoU với pose |

Alias của `frame`: `full`, `full_frame`, `whole`.

### 9.3 So sánh `ppe` (segment) vs `detect` (box)

| | `tasks.ppe` | `tasks.detect` |
|---|-------------|----------------|
| Hình học | Mask polygon → bbox + màu | Chỉ bbox |
| Màu hex | Có (`colors`) | Không |
| Gắn người | `track_id` | `track_id` |
| Crop | `part` \| `person` | `part` \| `person` \| `frame` |
| Chọn class | Model segment | `detect_mode` + `targets` |

---

## 10. Cấu hình liên quan

```json
{
  "websocket": { "enabled": true, "host": "0.0.0.0", "port": 8765 },
  "cameras": [{
    "tasks": [
      {
        "task": "ppe",
        "crop_mode": "part",
        "color_check": {
          "enabled": true,
          "min_pixels": 80,
          "min_saturation": 30,
          "min_dominant_ratio": 0.15,
          "ratio_gap_threshold": 0.20
        }
      },
      {
        "task": "detect",
        "enabled": true,
        "detect_mode": "pseudo",
        "targets": ["glove", "helmet"],
        "crop_mode": "part",
        "models": {
          "detect": "models/detect.pt",
          "pose": "models/yolo26n-pose.pt"
        }
      }
    ]
  }]
}
```

**Single từng bộ (ví dụ chỉ glove):**

```json
{
  "task": "detect",
  "detect_mode": "single",
  "targets": ["glove"],
  "crop_mode": "part",
  "models": { "detect": "models/glove.pt", "pose": "models/yolo26n-pose.pt" }
}
```

**Single nhiều bộ, weights riêng:**

```json
{
  "task": "detect",
  "detect_mode": "single",
  "targets": ["glove", "helmet"],
  "crop_mode": "person",
  "models": {
    "detect": {
      "glove": "models/glove.pt",
      "helmet": "models/helmet.pt"
    },
    "pose": "models/yolo26n-pose.pt"
  }
}
```

---

## 11. Tóm tắt một dòng

Client nhận mỗi frame: **ai ở đâu** (`tracks`) + **PPE segment** (`tasks.ppe`, có màu) và/hoặc **PPE detect box** (`tasks.detect`, gắn `track_id`). Crop `part` tách trái–phải–đầu; crop `person` gom găng vào `other`. Detect thêm `detect_mode` single (chọn bộ) / pseudo (all).
