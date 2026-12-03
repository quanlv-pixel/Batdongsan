---
name: squad
description: >-
  Orchestrates a strict 1 Orchestrator + 3-5 Parallel Workers squad workflow combining
  agent-skills (Addy Osmani) and pstack (blast-radius + 2 anti-bloat principles),
  avoiding .git/index.lock collisions via sequential per-worker atomic commits.
  Use when invoking /squad or breaking a large task into 3-5 parallel subagents.
---

# Workflow: /squad (1 Orchestrator + 3–5 Parallel Workers)

> **Nguyên tắc bất di bất dịch:**
> 1. **Quản lý (Orchestrator) KHÔNG tự viết code** — chỉ phân tích, khoanh vùng `blast-radius`, chia việc, chạy Verification Gate và thực hiện commit/push tuần tự.
> 2. **Phân tách tệp tuyệt đối (Disjoint File Allowlists)** — không bao giờ có 2 Worker cùng sửa 1 tệp.
> 3. **Tránh xung đột `.git/index.lock`:** Các Worker chạy song song **tuyệt đối không chạy `git commit` hay `git push`**; Quản lý sẽ nghiệm thu xong rồi mới commit & push tuần tự từng Worker.

---

## Giai đoạn 1: Quản lý phân tích & khoanh vùng (Orchestrator — KHÔNG tự viết code)

1. **Quét `blast-radius` & lập kế hoạch:**
   - Kích hoạt phân tích `blast-radius` kết hợp skill `planning-and-task-breakdown` (thuộc `agent-skills`) để quét toàn bộ tệp, module, DTO/types, API routes và tests liên quan đến yêu cầu.
   - Đọc trước các hợp đồng giao tiếp (interfaces/contracts) để đảm bảo các phần ghép nối khớp nhau.
2. **Chia nhiệm vụ lớn thành 3 đến 5 đầu việc độc lập (Workers):**
   - **Ràng buộc cứng:** Không có 2 Worker nào sửa trùng cùng một tệp ($\text{Files}(W_i) \cap \text{Files}(W_j) = \emptyset$).
3. **Xuất bảng phân công rõ ràng trước khi chạy Worker:**

| Worker | Danh sách file cụ thể được phép sửa (Allowlist) | Tiêu chí nghiệm thu (Acceptance Criteria) |
| :--- | :--- | :--- |
| **Worker 1** | `<đường_dẫn_1>`, `<đường_dẫn_2>` | `<hành vi mong đợi + lệnh lint/test cần pass>` |
| **Worker 2** | `<đường_dẫn_3>`, `<đường_dẫn_4>` | `<hành vi mong đợi + lệnh lint/test cần pass>` |
| **Worker 3..N** | `<đường_dẫn_...>` | `<hành vi mong đợi + lệnh lint/test cần pass>` |

---

## Giai đoạn 2: Thực thi song song (Parallel Subagents)

1. **Khởi chạy đồng thời các Subagent:**
   - Gọi `invoke_subagent` song song cho từng Worker đã chia ở Giai đoạn 1 với `Role` phân biệt rõ.
2. **Mỗi Worker BẮT BUỘC tuân thủ:**
   - **Allowlist cứng:** Chỉ được tạo/sửa đúng các tệp trong danh sách được giao. Nếu cần sửa tệp ngoài Allowlist, phải dừng và báo `BLOCKED` cho Quản lý.
   - **2 Principle của `pstack` (Chống viết thừa):**
     1. *Minimal Sufficient Change:* Chỉ viết code tối thiểu giải quyết đúng vấn đề và đạt Acceptance Criteria.
     2. *Strict Blast-Radius:* Tuyệt đối không viết thừa, không tự ý refactor hay sửa format ngoài phạm vi được giao.
   - **Cấm thao tác Git ghi trong lúc chạy song song:**
     - **Không chạy `git add`, `git commit`, hay `git push`** trong lúc chạy song song (tránh xung đột khóa `.git/index.lock`).
     - Chỉ viết code, chạy `lint` / `type-check` / `test` kiểm tra các tệp trong phạm vi của mình rồi báo cáo kết quả (danh sách tệp đã sửa + kết quả kiểm tra) cho Quản lý.

---

## Giai đoạn 3: Quản lý nghiệm thu & Đẩy Atomic Commits tuần tự

1. **Verification Gate toàn dự án:**
   - Sau khi tất cả Worker hoàn tất, Agent Quản lý chạy kiểm tra tổng thể toàn dự án (`build`, `test`, `lint`, `git diff`, `git status -sb`) kết hợp tiêu chí từ `code-review-and-quality`.
   - Nếu phát hiện Worker nào viết thừa code, chạm tệp ngoài vùng `blast-radius`, hoặc gây lỗi tích hợp: Quản lý **không tự sửa**, chỉ định đích danh Worker đó qua `send_message` để sửa lại đúng phạm vi và chạy lại kiểm tra.
2. **Atomic Commit tuần tự cho từng Worker (không gộp chung):**
   - Khi toàn bộ code đã đạt chuẩn `build` / `test` / `lint` (và không chạm các tệp nhạy cảm/riêng tư như `.env*`, `GEMINI.md`, `backend/check-db-fingerprint.mjs`, `phase2d2-review.patch`, `frontend/uploads/`):
   - Với từng Worker `i` (từ `1` đến `N`), thực hiện tuần tự:
     ```bash
     git add -- <các-file-của-Worker-i>
     git commit -m "<type>(<scope>): <mô-tả-công-việc-Worker-i>"
     git push
     ```
   - *(Bỏ qua bước commit/push nếu người dùng yêu cầu chế độ chỉ đọc hoặc không commit/push.)*

---

## Giai đoạn 4: Báo cáo bàn giao (Final Report)

Sau khi push xong toàn bộ Atomic Commits của các Worker, Quản lý báo cáo ngắn gọn cho người dùng:
1. Bảng kết quả từng Worker kèm mã commit hash đã push.
2. Kết quả `test`, `lint`, `build` toàn dự án sau chỉnh sửa cuối cùng.
3. Kết quả `git status -sb` sạch (không sót tệp rác hay tệp nhạy cảm).
