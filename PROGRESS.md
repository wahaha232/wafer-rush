# 進度表 — 2026-12-01（晚間收尾）

> 最後更新：2026-12-02 00:40（台灣時間）。
> 最後一次程式碼合併是 PR #27（`ff33d8c`）；之後只新增文件。HEAD 用 `git log --oneline -1` 查，**0 個未合併 PR**。
> 所有內容都在 GitHub（`origin`），換電腦只 clone/pull 即可。

## 一、工作時段規則（來自 `wafer-rush_KILO提示詞.md`）

- 只能在 **12:00–14:00** 與 **18:00–09:00** 動工；其餘時間不開新任務。
- 一次一個任務、一分支一 PR，不直接推 `main`、不改存檔格式（除了指定的 1-8）。
- 每個任務都要：`node --check game.js`、`?selftest=1&lang=zh`、`&lang=en`、相關截圖。
- 批次 3、4 開始前先確認 open PR；**只要批次 1、2 還有未合併 PR 就不要開始**。

## 二、狀態總覽

| 批次 | 任務 | 狀態 |
|---|---|---|
| 批次 1 | 1-1 ～ 1-8 | ✅ 完成，8 個 PR 已合併 |
| 批次 2 | 2-1 難度平衡 | ✅ 完成（3-1 後重新校準兩次） |
| 批次 3 | 3-1 多工第二階段 | ✅ 完成並合併（PR #19） |
| 批次 4 | 4-1、4-2 | ⛔ 規格不在本機（缺 `wafer-rush_KILO提示詞.md`），未開始 |
| 批次 5 | 5-1 知識卡、5-2 觸控、5-3 README | ✅ 完成，3 個 PR 已合併 |
| 收尾 | 44×44 觸控目標、平衡收緊、多尺寸驗證、README | ✅ 完成（PR #20、#24、#25、#26、#27） |

## 三、PR 清單（全部 MERGED）

| PR | 分支 | 內容 | 合併方式 |
|---|---|---|---|
| #6 | `fix/package-feedback` | 封裝品檢作答後停留 0.7 秒、壓線不判超時 | API |
| #7 | `fix/slice-random` | 切薄片目標帶與指針速度隨機化 | 解衝突（兩個測試並存） |
| #8 | `fix/min-font-size` | 62 處 8–11px 文字 → ≥12px | API |
| #9 | `fix/fx-layout` | 連擊字位置、操作時顯示客人耐心條 | 解衝突 |
| #10 | `fix/result-incomplete-note` | 結算頁說明不記分、不解鎖 | API |
| #11 | `chore/cleanup-unused` | 刪 5 個未用小遊戲（-221 行） | 解衝突（保留刪除） |
| #12 | `fix/meta-description` | meta description 修正 | API |
| #13 | `fix/save-key-v2` | 存檔 `waferfab_v2`、v1 可搬移 | API |
| #14 | `balance/night-shift` | 自動玩家 `__wf.simulate`、三班時間 | 解衝突 |
| #15 | `feat/first-time-cards` | 首次到站知識卡 | 解衝突 |
| #16 | `feat/touch-controls` | 手機互動鈕與長按 | 解衝突（四點兩邊都保留） |
| #17 | `docs/readme` | 中英文 README | API |
| #18 | `chore/progress-2026-12-01` | 進度表 | API |
| #19 | `feat/multitask-phase2` | 批次 3-1 多工＋四種路線 | API |
| #20 | `fix/tap-targets-44` | 可點範圍放寬到 44×44 CSS px | API |
| #21–#23 | `chore/progress-*` | 進度表更新 | API |
| #24 | `balance/3-1-tune` | 3-1 後重新校準（160／182／211） | API |
| #25 | `fix/tap-visual` | 按鈕視覺 ≥44 邏輯 px、容錯上限 22 | API |
| #26 | `docs/release-readme` | README 更新（時間／觸控／平衡） | API |
| #27 | `balance/final-tune` | 夜班 211→210.5 秒 | API |

## 四、目前平衡（`?demo=balance&skill=0.5&n=120`）

| 班次 | 時間 | 完成率（多次量測） | 平均剩餘 | 平均分 |
|---|---|---|---|---|
| 早班 | 160 秒 | 99–100% | 約 39–41 秒 | 約 83 |
| 中班 | 182 秒 | 87.5–92.5% | 約 26–29 秒 | 約 65 |
| 夜班 | 210.5 秒（畫面顯示 211） | 69–81%，最後一次 75.0% | 約 19–24 秒 | 約 35–39 |

- 夜班對秒數極敏感：210→69–73%、210.5→75%、211→77–81%、213→83%。
- 每次 n=120 仍有 ±3–4% 變異，數字請當「帶狀」看，不要當單點。
- 失敗場次多半是「最後一片差一點」，`?demo=balance` 的 `failed` 欄位會給最後一刻的產線快照。

## 五、批次 3-1 規則（已完成）

- 訂單：早 1 張、中 2 張、夜 3 張同時倒數，各自到期、各自補單。
- 路線：A 標準／B 高效能／C 低功耗／D 車用。訂單卡寫路線；取原料時晶圓跟著「目前聚焦」的訂單；點 HUD 訂單卡切換。
- 出貨：只有同路線能交單，不符會提示先放暫存台；每張訂單欄位的路線整班固定，避免晶圓變孤兒。
- 計分：完成度（12 步中品質 ≥45 的比例）20%＋品質 60%＋速度（交貨時剩餘耐心）20%，結算頁顯示三項。
- 測試：`routeTest`、`tapTest`。

## 六、驗證紀錄（最後一輪，main）

| 項目 | 結果 |
|---|---|
| `node --check game.js` | 通過 |
| `?selftest=1&lang=zh`（1280×720） | WFTEST-PASS、errors 空 |
| `?selftest=1&lang=en`（812×375） | WFTEST-PASS、errors 空 |
| 真 375×667 直向（iframe 量測） | WFTEST-PASS；canvas 375×210、body 無橫向溢出 |
| 812×375 橫向 | canvas 666×375、無溢出 |
| 1024×768、1920×1080 | WFTEST-PASS |
| `file://` 直接開（無伺服器） | WFTEST-PASS、`storage: true` |
| 截圖 | 班表／簡報／封裝品檢／結算／夜班 HUD 皆無重疊或跑版 |

- 註：headless Chrome 的視窗最小寬度約 518 CSS px，`--window-size=320/375/480` 會被夾住；要測真小尺寸請用 iframe 量測（本次 375×667 就是這樣測的）。
- 沒有 `gh` CLI，PR 查詢／合併都用 GitHub REST API（權杖由 `git credential fill` 取得）。

## 七、已知限制與待辦

1. **批次 4 規格缺失**：repo 與本機都找不到 `wafer-rush_KILO提示詞.md`。要接批次 4（4-1、4-2），請把檔案放進 repo 或貼上該段落。
2. **直向觸控**：固定 960×540 畫布，直向（375 寬）可點範圍約 34×34 CSS px，畫面會顯示「轉橫向」提示；要真的 44 px 需改響應式 HUD（設計任務）。
3. **未在真機測**：iOS Safari／Android Chrome 只做過 headless 模擬；上架前建議實機走一輪（音效解鎖、觸控手感）。
4. **發布設定**：repo 沒有 LICENSE、沒有 GitHub Pages 網址、沒有 OG 圖（提示詞第六節明說不加，需另行授權）。
5. 5-1 分支曾誤含 touch commit，已 revert；歷史保留不動。

## 八、常用指令

```powershell
cd "D:\VS CODE\PROJECT\Wafer Rush"
git pull --ff-only
node --check game.js
python -m http.server 8766 --bind 127.0.0.1
# 自我測試：http://localhost:8766/?selftest=1&lang=zh
# 平衡模擬：http://localhost:8766/?demo=balance&skill=0.5&n=120
# 除錯畫面：?demo=title|map|briefing|play|result|final|action&step=N|card&step=N
```

- selftest 結果在 `#wf-test-result`、`document.title`；CI 驗證用 headless Chrome 讀 `<title>` 與 `"errors"`。
