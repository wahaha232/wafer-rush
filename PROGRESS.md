# 進度表 — 2026-12-01（離峰時段工作）

> 給 18:00 從家裡接續的 session 看。所有內容都在 GitHub（`origin`），家裡不需要這台電腦的本地分支。
> 最後更新：2026-12-01 13:55（台灣時間）。

## 一、工作時段規則（來自 `wafer-rush_KILO提示詞.md`）

- 只能在 **12:00–14:00** 與 **18:00–09:00** 動工；其餘時間不開新任務。
- 一次一個任務、一分支一 PR，不直接推 `main`、不改存檔格式（除了指定的 1-8）。
- 每個任務都要：`node --check game.js`、`?selftest=1&lang=zh`、`&lang=en`、相關截圖。
- 批次 3、4 開始前先 `gh pr list --state open`；**只要批次 1、2 還有未合併 PR 就不要開始**。

## 二、目前狀態總覽

| 批次 | 任務 | 狀態 |
|---|---|---|
| 批次 1 | 1-1 ～ 1-8 | ✅ 完成，8 個 PR 待合併 |
| 批次 2 | 2-1 難度平衡 | ✅ 完成（含合併後重新校準），PR 待合併 |
| 批次 3 | 3-1 多工第二階段 | ⛔ 依規則暫停：批次 1、2 PR 未合併 |
| 批次 4 | 4-1、4-2 | ⛔ 尚未開始（需先完成 3-1） |
| 批次 5 | 5-1 知識卡、5-2 觸控、5-3 README | ✅ 完成，3 個 PR 待合併 |

## 三、PR 清單（全部 OPEN，尚未合併）

| PR | 分支 | HEAD | 內容 |
|---|---|---|---|
| #6 | `fix/package-feedback` | `cd26a4a` | 封裝品檢作答後停留 0.7 秒、壓線不判超時 |
| #7 | `fix/slice-random` | `417361e` | 切薄片目標帶與指針速度隨機化 |
| #8 | `fix/min-font-size` | `a86ce87` | 62 處 8–11px 文字拉到 ≥12px；重要數值 14–16px |
| #9 | `fix/fx-layout` | `cc15a9f` | 連擊字移到 HUD 下方；操作時顯示客人耐心條 |
| #10 | `fix/result-incomplete-note` | `2d20751` | 結算頁說明「不記分、不解鎖下一班」 |
| #11 | `chore/cleanup-unused` | `3f21130` | 刪 5 個未用小遊戲（-221 行）、雙語評語、自動站 demo |
| #12 | `fix/meta-description` | `540fdf2` | meta description 不再引用其他遊戲 |
| #13 | `fix/save-key-v2` | `bafde70` | 存檔改 `waferfab_v2`，v1 三班格式可搬移 |
| #14 | `balance/night-shift` | `c77d480` | 自動玩家 `__wf.simulate`；時間 153／180／**213** 秒 |
| #15 | `feat/first-time-cards` | `3f968c7` | 首次到站知識卡；只對晶圓下一步彈卡 |
| #16 | `feat/touch-controls` | `f2413ed` | 手機右側互動鈕（812×375 約 60 CSS px）、長按狀態 |
| #17 | `docs/readme` | `bd7eca7` | 中英文 README（含 `?demo=card`、`simulateBatch`） |

PR 留言補充：
- #14：合併後重新校準夜班 204 → 213 秒的完整表格。
- #15：修正出生點誤彈知識卡（只對晶圓下一步彈卡）。
- #16：與 #15 的 4 個衝突點與「兩邊都保留」解法。

## 四、驗證結果

- 每個 PR 分支：`node --check` 通過；`?selftest=1&lang=zh`、`&lang=en` 皆 `WFTEST-PASS`，並有對應截圖。
- **合併演練分支**：`integration/merge-2026-12-01`（已推上 GitHub，僅供驗證，**不要直接合併**）。
  - 依序合併 #6–#17，解決衝突後 `?selftest=1` 中英文都是 `WFTEST-PASS`。
  - `checks` 全部 true：`package, slice, fxLayout, sim, cards, touch, machines, actions, chain, nav, storage, levels, draws, shiftCount, storageOk…`。
  - 812×375 手機模擬：廚房、知識卡、觸控鈕（開卡時隱藏）都正常。
- **合併後平衡（20 場／格）**：
  - 早班 skill 0.5 = 100%（153 秒）
  - 中班 skill 0.5 = 90%（180 秒）
  - 夜班 skill 0.5 = 75%（213 秒）；skill 0.3 = 85%
  - 夜班對秒數非常敏感：204→45%、210→50%、213→75%、216→90%。

## 五、已知問題 / 合併注意

1. **#15 與 #16 會衝突**，解衝突時四個地方「兩邊都保留」：
   - `startShift`：`card` + `touchE/touchBtn`。
   - `drawShift`：`drawTouchControls()` + `drawKnowledgeCard()`。
   - `onMove`：`shift.card != null` 與 `shift.touchE` 兩個 early return。
   - `runSelfTest`：所有測試與 `out.pass` 旗標串起來（package／slice／fxLayout／sim／cards／touch）。
2. 舊有選單／面板按鈕在手機縮放後仍小於 44×44 CSS px（PASS/FAIL 約 75×22）。只有新的互動鈕達標；已在 #16 標記，尚未修。
3. README（#17）描述的是「批次 1、2、5 合併後」的狀態；請在相關 PR 之後合併或再校一次。
4. #17 沒有新增 LICENSE、沒有上線網址／GitHub Pages、沒有改 repo 簡介（依提示詞第六節）。
5. 5-1 分支曾誤含 touch commit，已用 revert 修掉；`gh pr diff 15` 已確認沒有 touch 程式碼（0 筆）。

## 六、18:00 接續步驟（家裡）

```powershell
cd <repo>
git fetch origin
gh pr list --state open
```

- **若批次 1（#6–#13）或批次 2（#14）還有 OPEN**：
  - 依規則不要開始批次 3、4；回報「等待使用者合併批次 1、2 的 PR」後停止。
  - 可先合併 PR（建議順序 #6 → #7 → #8 → #9 → #10 → #11 → #12 → #13 → #14 → #15 → #16 → #17），
    合 #16 前先看第五節的衝突解法。
- **若批次 1、2 都合併完成**：
  1. `git checkout main && git pull`
  2. 重新檢查 `gh pr list --state open`（避免和別的分支衝突）。
  3. 開始 **批次 3-1**：分支 `feat/multitask-phase2`，規格見 `wafer-rush_KILO提示詞.md`：
     - 多張訂單同時存在、四種晶片不同路線（A 標準／B 高效能／C 低功耗／D 車用），路線由提示詞決定。
     - 重整 step 語意、出貨規則（只有指定路線能交單）、計分拆「完成度／品質／速度」。
     - 沿用既有 `testSetWaferReady`、`?demo=action`、`runSelfTest` 的做法擴充測試。
  4. 每個任務都要跑 `node --check`、中英文 selftest；一分支一 PR。
- **時間**：只能 18:00–09:00；09:00 前停止新任務，wip 要 commit。

## 七、常用指令

```powershell
node --check game.js
python -m http.server 8766 --bind 127.0.0.1
# 開 http://localhost:8766/?selftest=1&lang=zh
# 開 http://localhost:8766/?selftest=1&lang=en
gh pr list --state open
gh run list --limit 1   # 這個 repo 沒有 Actions，不會用到
```
