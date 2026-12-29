# Kế hoạch: web app quản lý dinh dưỡng (bản 3, đã duyệt và đã code)

Thay đổi chính so với bản trước: app **không gọi AI**. Người dùng xuất dữ liệu, tự gửi cho Claude (bằng gói Pro của mình), rồi Claude ghi kết quả ngược về app qua API của app.

## 1. Công nghệ

| Việc | Chọn | Lý do |
|---|---|---|
| Khung | React + Vite + TypeScript | Theo yêu cầu |
| Điều hướng | `react-router` dạng HashRouter | Đơn giản |
| IndexedDB | `idb` | Nhỏ, API kiểu Promise |
| Kiểm tra dữ liệu | `zod` | Dùng chung cho app và server |
| API cho Claude | MCP server trên Vercel Function | claude.ai gọi được qua "custom connector" |
| Hộp thư tạm | Redis (Upstash, qua Vercel Marketplace) | Giữ kết quả cho tới khi app lấy về |
| Giao diện | CSS thuần, biểu đồ SVG | Nhẹ |
| Kiểm thử | Vitest | Quy tắc an toàn, lưu trữ, API |

Không còn API key của hãng AI, không chọn model trong app (chọn model ngay trong Claude).

## 2. Cấu trúc thư mục

```
api/
  mcp/[code].ts     MCP server: công cụ save_analysis
  inbox/[code].ts   GET: app lấy kết quả; DELETE: xóa sau khi đã lưu
shared/             schema.ts (zod), types.ts
src/
  app/              App, router, thanh tab dưới
  screens/          Onboarding, Routine, Today, Export, Result, History, Settings
  components/       Button, Card, Sheet, PhotoCard, QuickLog, ErrorBox, BarChart
  storage/          db.ts, local.ts, migrate.ts, backup.ts
  exchange/         prompt.ts, export.ts, inbox.ts, import.ts
  domain/           day.ts, safety.ts, completeness.ts, weekly.ts, allergens.ts
  demo/             dữ liệu mẫu, kết quả giả
```

## 3. Luồng phân tích

1. **Xuất:** bấm "Xuất cho Claude". App tạo lời nhắc (hồ sơ, thói quen, ghi chú, hoạt động, tóm tắt 7 ngày bằng chữ) và các ảnh được đánh số trên ảnh.
2. **Gửi tay:** bấm "Sao chép lời nhắc", rồi "Chia sẻ / Tải ảnh", và đưa cả hai vào Claude.
3. **Claude ghi về:** Claude gọi `save_analysis`. Server kiểm tra schema; nếu sai thì trả lỗi để Claude tự sửa và gọi lại.
4. **Nhận:** mở lại app, app lấy kết quả từ hộp thư, kiểm tra lại, áp quy tắc an toàn và cho xem trước.
5. **Lưu:** người dùng bấm "Lưu". App ghi localStorage, đọc lại để xác nhận, rồi mới xóa ảnh, mục chờ và bản trên server.

**Dự phòng:** nếu chưa cài connector hoặc nó lỗi, dán JSON Claude trả lời vào ô "Nhập kết quả".

### API

| Địa chỉ | Ai gọi | Việc |
|---|---|---|
| `POST /api/mcp/{mã}` | Claude | Công cụ `save_analysis({ exportId, day, model, analysis })` |
| `GET /api/inbox/{mã}` | App | Lấy kết quả đang chờ |
| `DELETE /api/inbox/{mã}?exportId=…` | App | Xóa sau khi đã lưu |

- `{mã}` là chuỗi bí mật ngẫu nhiên 128 bit do app tạo. Người dùng dán URL này vào claude.ai **một lần**.
- Không đăng nhập: **ai có URL đều đọc được kết quả đang chờ và gửi được kết quả giả**. Vì vậy có bước xem trước, và trong Cài đặt có nút đổi mã.
- Server chỉ giữ **kết quả phân tích** (không ảnh, không hồ sơ), tối đa 7 ngày.
- `exportId` giúp khớp kết quả với đúng những mục đã xuất. Mục thêm sau khi xuất vẫn được giữ lại.

## 4. Cấu trúc dữ liệu

### 4.1 localStorage

| Khóa | Nội dung | Có trong file sao lưu |
|---|---|---|
| `hd.version` | Số phiên bản dữ liệu | có |
| `hd.profile` | `Profile` | có |
| `hd.routine` | `Routine` | có |
| `hd.results` | `Record<DayKey, DayResult>` | có |
| `hd.exports` | `ExportRecord[]` đang chờ kết quả | có |
| `hd.inboxCode` | Mã hộp thư | **không** |

```ts
type DayKey = string            // 'YYYY-MM-DD' theo giờ máy

interface Profile {
  age: number
  sex: 'nam' | 'nu'
  heightCm: number
  weightKg: number
  activityLevel: 'it' | 'nhe' | 'vua' | 'nhieu'
  goal: 'giu_can' | 'giam_can' | 'tang_can' | 'an_lanh_manh'
  allergies: string[]
  dislikes: string[]
  conditions: string[]
  medications: string[]
  pregnancy: 'khong' | 'mang_thai' | 'cho_con_bu'
  eatingDisorderHistory: boolean
  updatedAt: string
}

interface RoutineItem {
  id: string
  kind: 'thuc_day' | 'di_ngu' | 'tam' | 'an' | 'lam_viec_hoc' | 'van_dong' | 'khac'
  label: string
  start: string                 // 'HH:mm'
  end?: string
  days: 'hang_ngay' | 'ngay_thuong' | 'cuoi_tuan'
  fixed: boolean                // true = AI không được dời
}
interface Routine { items: RoutineItem[]; note: string; updatedAt: string }

interface ExportRecord { exportId: string; day: DayKey; entryIds: string[]; createdAt: string }
```

### 4.2 IndexedDB (dữ liệu chờ phân tích)

```ts
type Entry = { id: string; day: DayKey; createdAt: string } & (
  | { kind: 'meal'; photoId?: string; note: string }
  | { kind: 'water'; ml: number }
  | { kind: 'sleep'; bedTime: string; wakeTime: string; quality?: 'kem' | 'thuong' | 'tot' }
  | { kind: 'habit'; label: string; time: string }
  | { kind: 'exercise'; name: string; minutes: number; intensity: 'nhe' | 'vua' | 'manh' }
)
interface Photo { id: string; blob: Blob; width: number; height: number } // JPEG, cạnh dài ≤ 1024
interface DayMeta { day: DayKey; loggedAllMeals: boolean }
```

### 4.3 Kết quả phân tích

```ts
type FoodGroup = 'rau' | 'trai_cay' | 'tinh_bot' | 'ngu_coc_nguyen_hat' | 'thit_do'
  | 'gia_cam' | 'ca_hai_san' | 'trung' | 'sua' | 'dau_hat' | 'do_ngot' | 'do_chien' | 'ruou_bia'

type Range = { min: number; max: number }

interface AiAnalysis {
  meals: { entryId: string; description: string; foodGroups: FoodGroup[];
           confidence: 'thap' | 'vua' | 'cao' }[]
  estimate: { kcal: Range; proteinG: Range; carbG: Range; fatG: Range; fiberG: Range }
  dayLooksComplete: boolean
  positives: string[]
  improvements: { type: 'thieu' | 'thua' | 'thoi_quen'; text: string }[]
  suggestions: { title: string; detail: string; ingredients: string[] }[]   // 2-3 mục
  supplements: { name: string; reason: string; caution: string }[]
  routine: { time: string; activity: string; reason: string | null; changed: boolean }[]
  eatingDisorderSignals: boolean
  seeProfessional: string | null
}

interface DayResult {
  day: DayKey
  analyzedAt: string
  model: string                 // do Claude tự khai
  completeness: 'du' | 'chua_du'
  analysis: AiAnalysis
  foodGroups: FoodGroup[]
  totals: { waterMl: number; sleepHours: number | null; exerciseMin: number }
}
```

## 5. Quy tắc an toàn (lời nhắc dặn AI, code kiểm tra lại)

- **Chế độ bảo vệ:** dưới 18 tuổi, mang thai, cho con bú, tiền sử rối loạn ăn uống, BMI < 18,5 mà chọn giảm cân, hoặc có dấu hiệu rối loạn ăn uống. Không đặt mục tiêu giảm calo, khuyên gặp chuyên gia.
- **Dị ứng, món không thích:** code lọc lại gợi ý theo `ingredients`, giữ dấu tiếng Việt. Vẫn có thể sót (ví dụ nước mắm có cá), nên màn hình Kết quả nhắc kiểm tra thành phần.
- **Ngày chưa đủ:** ẩn mọi mục `thieu`.
- **Theo dõi tuần:** code đếm nhóm thực phẩm 7 ngày gần nhất; chỉ nhắc khi có ít nhất 5 ngày ghi đủ.
- **Thực phẩm bổ sung:** luôn khuyên hỏi bác sĩ/dược sĩ; ẩn khi dưới 18 tuổi.
- Số liệu ghi nhãn "ước tính". Không chẩn đoán bệnh.

## 6. Trường hợp đặc biệt

- **Lịch ngày mai:** giữ mục `fixed`, chỉ đổi 1-3 điểm, có lý do. Thói quen chỉ đổi khi bấm "Áp dụng".
- **Quên phân tích:** app nhắc và cho xuất ngày cũ.
- **Ăn thêm sau khi đã lưu:** xuất lại, món cũ đi kèm dạng chữ.
- **Ngày mới:** bắt đầu lúc 0:00.
- **iPhone:** manifest "Thêm vào màn hình chính", `navigator.storage.persist()`, nhắc sao lưu.
- **Vercel:** dùng tên miền chính, vì link preview có kho dữ liệu riêng.
- **Sao lưu:** gồm hồ sơ, thói quen, kết quả, dữ liệu chờ kèm ảnh. File không mã hóa.
- **Xóa toàn bộ:** xóa cả hộp thư trên server.
- **Chế độ thử:** dữ liệu lưu riêng, kết quả giả, không gọi server.

**Nhiều người dùng (tối đa 4 trên một máy):** khóa localStorage có dạng `hd.u.<id>.profile|routine|results|exports`; `hd.device` giữ danh sách người dùng và mã hộp thư (một mã cho mỗi máy). Dữ liệu IndexedDB có `userId`. `exportId` quyết định kết quả thuộc về ai. Cách đặt khóa này thay cho bảng ở mục 4.1.

## 7. Các bước code

| Bước | Nội dung | Bạn kiểm tra được gì |
|---|---|---|
| 1 | Khung dự án, lưu trữ, chế độ thử | Mở app, chuyển tab |
| 2 | Hồ sơ, thói quen | Nhập và sửa |
| 3 | Màn hình Hôm nay: ảnh, ghi nhanh, sửa/xóa | Ghi một ngày thật |
| 4 | Xuất cho Claude, nhập JSON bằng tay, quy tắc an toàn, màn hình Kết quả | Dùng được trọn vòng |
| 5 | API trên Vercel và connector | Claude tự ghi kết quả về |
| 6 | Lịch sử, xu hướng 7 ngày | Xem biểu đồ |
| 7 | Sao lưu, nhập, xóa | Xuất, xóa, nhập lại |
| 8 | Hoàn thiện giao diện, manifest | Dùng trên điện thoại |

## Ngoài phạm vi bản đầu

Gọi AI trực tiếp từ app, thông báo nhắc nhở, đồng bộ nhiều máy, dùng khi mất mạng.
