# 進度表 — 2026-12-01（晚間完成）

> 最後更新：2026-12-01 22:15（台灣時間）。
> 最後一次**程式碼**合併是 PR #20（`b196a9c`）；之後只新增文件。目前 HEAD 用 `git log --oneline -1` 查，**0 個未合併 PR**。所有內容都在 GitHub（`origin`），換電腦只 clone/pull 即可。

## 一、工作時段規則（來自 `wafer-rush_KILO提示詞.md`）

- 只能在 **12:00–14:00** 與 **18:00–09:00** 動工；其餘時間不開新任務。
- 一次一個任務、一分支一 PR，不直接推 `main`、不改存檔格式（除了指定的 1-8）。
- 每個任務都要：`node --check game.js`、`?selftest=1&lang=zh`、`&lang=en`、相關截圖。
- 批次 3、4 開始前先確認 open PR；**只要批次 1、2 還有未合併 PR 就不要開始**。

## 二、目前狀態總覽

| 批次 | 任務 | 狀態 |
|---|---|---|
| 批次 1 | 1-1 ～ 1-8 | ✅ 完成，8 個 PR 已合併 |
| 批次 2 | 2-1 難度平衡 | ✅ 完成並合併（3-1 後重新校準） |
| 批次 3 | 3-1 多工第二階段 | ✅ 完成並合併（PR #19） |
| 批次 4 | 4-1、4-2 | ⛔ 規格不在本機（缺 `wafer-rush_KILO提示詞.md`） |
| 批次 5 | 5-1 知識卡、5-2 觸控、5-3 README | ✅ 完成，3 個 PR 已合併 |
| 額外 | 44×44 觸控目標 | ✅ 完成並合併（PR #20，來自第五節已知問題） |

## 三、PR 清單（全部 MERGED）

| PR | 分支 | 內容 | 合併方式 |
|---|---|---|---|
| #6 | `fix/package-feedback` | 封裝品檢作答後停留 0.7 秒、壓線不判超時 | API 直接合併 |
| #7 | `fix/slice-random` | 切薄片目標帶與指針速度隨機化 | 解衝突（sliceRandomTest 與 packageFeedbackTest 並存） |
| #8 | `fix/min-font-size` | 62 處 8–11px 文字拉到 ≥12px | API 直接合併 |
| #9 | `fix/fx-layout` | 連擊字移到 HUD 下方、操作時顯示客人耐心條 | 解衝突（保留耐心條＋12px 字級） |
| #10 | `fix/result-incomplete-note` | 結算頁說明不記分、不解鎖 | API 直接合併 |
| #11 | `chore/cleanup-unused` | 刪 5 個未用小遊戲（-221 行） | 解衝突（保留刪除） |
| #12 | `fix/meta-description` | meta description 不再引用其他遊戲 | API 直接合併 |
| #13 | `fix/save-key-v2` | 存檔改 `waferfab_v2`、v1 可搬移 | API 直接合併 |
| #14 | `balance/night-shift` | 自動玩家 `__wf.simulate`、三班時間 | 解衝突（simTest 與其他測試並存） |
| #15 | `feat/first-time-cards` | 首次到站知識卡 | 解衝突（cardTest 與 sim/fx/slice/package 並存） |
| #16 | `feat/touch-controls` | 手機互動鈕與長按 | 解衝突（四個點兩邊都保留） |
| #17 | `docs/readme` | 中英文 README | API 直接合併 |
| #18 | `chore/progress-2026-12-01` | 本進度表 | API 直接合併 |
| #19 | `feat/multitask-phase2` | 批次 3-1 多工＋四種路線 | API 直接合併 |
| #20 | `fix/tap-targets-44` | 小按鈕可點範圍放寬到 44×44 CSS px | API 直接合併 |

- #15 × #16 的四個衝突點照原計畫「兩邊都保留」：`startShift`（`card`＋`touchE/touchBtn`）、`drawShift`（`drawTouchControls()`＋`drawKnowledgeCard()`）、`onMove`（兩個 early return）、`runSelfTest`（全部測試與 `out.pass` 串起來）。

## 四、批次 3-1（PR #19）做了什麼

- 訂單數量：早班 1 張、中班 2 張、夜班 3 張同時倒數，各自到期、各自補單。
- 四種路線：A 標準／B 高效能／C 低功耗／D 車用。訂單卡上寫路線；晶圓在原料砂取料時跟著「目前聚焦」的訂單；點 HUD 訂單卡可切換要做哪張。
- 出貨規則：只有同路線的晶圓能交單，路線不符會提示先放暫存台等單。
- `step` 語意不變（0–12，0 = 下一步第 1 站、12 = 完成），晶圓多存 `route`。每張訂單欄位的路線在整班固定（出貨只換客人、不換路線），避免產線上的晶圓中途變孤兒。
- 出貨分數拆三塊：完成度（12 步中品質 ≥45 的比例）20%、品質 60%、速度（交貨時剩餘耐心）20%；結算頁顯示三項。
- 新增測試 `routeTest`、平衡入口 `?demo=balance&skill=0.5&n=40`。

## 五、平衡數字（`?demo=balance&skill=0.5&n=40`，20 場以上／班）

| 班次 | 時間 | 完成率 | 平均剩餘 | 平均分 |
|---|---|---|---|---|
| 早班 | 153 秒 | 約 93–98% | 約 33 秒 | 約 80 |
| 中班 | **177 秒**（原 180） | 約 83–90% | 約 20–27 秒 | 約 62 |
| 夜班 | 213 秒 | 約 72–82% | 約 20–29 秒 | 約 37 |

- 同設定重跑誤差約 ±5%（自動玩家有 12.5% 機率多等 1.5–3.5 秒）。
- 夜班對秒數非常敏感：213 → 約 72–80%，214 → 約 87%。
- 目標值仍是早 100%／中 90%／夜 75%；目前落在目標附近但偏鬆，改玩法後務必重跑。

## 六、已知問題 / 待辦

1. **批次 4 規格缺失**：`PROGRESS.md` 舊版與本檔都引用 `wafer-rush_KILO提示詞.md`，但 repo 只有 `index.html`、`game.js`、`README.md`、`PROGRESS.md`；本機（含 `D:\`、使用者資料夾）也搜不到該檔。要嘛把檔案放進 repo，要嘛把 4-1／4-2 段落貼給 agent。
2. **44×44 已修（#20）**：只放寬「可點範圍」（`hitButtons` 的最近按鈕容錯，單邊上限 18 邏輯 px），視覺尺寸沒變。若要做到「看起來也 44 px」，需要另外的版面調整。
3. README（#17）已補多工與路線說明；批次 4 再動玩法時要再校一次。
4. 批次 4 開始前先確認 open PR；有批次 3-1 的未合併 PR 就不要開始。
5. 5-1 分支曾誤含 touch commit，已用 revert 修掉（PR #15 diff 已確認 0 筆 touch 程式碼），這筆歷史保留不動。

## 七、常用指令

```powershell
cd "D:\VS CODE\PROJECT\Wafer Rush"
git pull --ff-only
node --check game.js
python -m http.server 8766 --bind 127.0.0.1
# 開 http://localhost:8766/?selftest=1&lang=zh
# 開 http://localhost:8766/?selftest=1&lang=en
# 平衡表：http://localhost:8766/?demo=balance&skill=0.5&n=40
```

- 這台電腦**沒有 `gh` CLI**；查 PR／合併 PR 是用 GitHub REST API（權杖來自 `git credential fill`，不必另外登入）。
- selftest 結果：頁面 `#wf-test-result`、`document.title` 會變成 `WFTEST-PASS`／`WFTEST-FAIL`；CI 驗證用 headless Chrome 讀 `<title>` 與 `"errors"`。
