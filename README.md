# 晶圓製造大作戰！ / Wafer Rush!

把沙子一步步變成可以出貨的晶片。12 個工作站、即時搬運與加工、會催你的訂單客人。
Turn sand into chips you can ship. 12 stations, real-time hauling and processing, and customers who keep asking where their order is.

## 怎麼玩 / How to Play

**開始 / Start**
- 直接用瀏覽器打開 `index.html`，按「開始遊戲 / Start Game」。
  Open `index.html` in a browser and press **Start Game**.
- 也可以在這個資料夾執行 `python -m http.server`，再打開顯示的網址（例如 `http://localhost:8000`）。
  Or run `python -m http.server` in this folder and open the URL it prints (for example `http://localhost:8000`).
- 不用註冊、不用安裝。進度只存在這台裝置的瀏覽器裡。
  No account and no install. Progress is stored only in this browser on this device.

**一班怎麼跑 / One shift**
1. 到左側「原料砂」拿一片晶圓。
   Grab a wafer from **Raw Sand** on the left.
2. 依照 STEP 1 → 12 的順序加工：手動站要玩小遊戲，自動設備放進去後會自己跑。
   Process STEP 1 → 12 in order. Manual stations open a mini-game; automatic machines run by themselves once loaded.
3. 晶圓完成後帶到左側「出貨台」交給客人。
   When the wafer is done, take it to **Shipping** and hand it over.
4. 在時間結束前出完訂單就過關；客人耐心歸零會扣分。
   Ship the required orders before time runs out. Running out of customer patience costs points.

**操作 / Controls**
- 移動：`WASD` 或方向鍵；也可以點擊／拖曳畫面讓角色走過去。
  Move: `WASD` or arrow keys, or click/drag the floor to walk there.
- 互動：`E` 或 `Space`，或點擊工作站／原料區／出貨台。
  Interact: `E` or `Space`, or click a station, Raw Sand, or Shipping.
- 手機／平板：右側有大顆「互動 / Use」按鈕（等於 `E`），按住可以維持互動狀態。
  Phone/tablet: use the large **Use** button on the right (same as `E`); hold it to keep interacting.
- 暫停：`Esc`（時間、耐心、自動設備都會停）。
  Pause: `Esc` (time, patience, and machines all stop).
- 靜音：`M`；右上角也可以調整速度（1×／2×）。
  Mute: `M`. Speed (1× / 2×) is in the top-right corner.

## 現在有幾班 / What's in the Game

- **三個班次 / Three shifts**：早班出貨 2 片（160 秒）、中班 3 片（182 秒）、夜班 4 片（211 秒）；時間與客人耐心一班比一班緊。
  Morning ships 2 chips (160s), Day 3 (182s), Night 4 (211s). Time and customer patience get tighter each shift.
- **12 個工作站 / 12 stations**：洗沙子、拉晶棒、切薄片、磨成鏡面、長保護膜、塗感光膠、照光印電路、挖出線路、打入原子、找瑕疵、切小晶片、包裝品檢。
  Wash sand, pull crystal, slice, polish, grow film, coat, print with light, carve, add atoms, find flaws, dice, pack & check.
- **自動設備 / AUTO machines**：第 2、5、6、8、9 站放進去會自己加工；完成後要回來取出，放太久會報廢。
  Stations 2, 5, 6, 8, 9 run on their own once loaded. Come back to collect; leave a wafer too long and it is scrapped.
- **按鈕觸控容錯 / Tap targets**：按鈕視覺高度至少 44 邏輯 px；可點範圍會依畫面縮放再放寬，橫向手機（≥812×375）與桌面上都達 44×44 CSS px。直向手機會顯示「轉橫向」提示，此時可點範圍約 34 CSS px（固定 960×540 畫布的限制）。
  Buttons are at least 44 logical px tall, and the tap area expands with the canvas scale so landscape phones (≥812×375) and desktops reach 44×44 CSS px. In portrait the game shows a rotate hint and targets are about 34 CSS px because the canvas keeps a fixed 960×540 aspect.
- **暫存台 / Racks**：中間三個暫存台可以暫時放晶圓，最多同時有 4 片在產線上。
  Three middle racks let you park wafers. Up to 4 wafers can be on the line at once.
- **多工與路線 / Multitask & routes**：早班同時 1 張、中班 2 張、夜班 3 張訂單；每張訂單指定一種路線（A 標準／B 高效能／C 低功耗／D 車用）。晶圓在原料砂拿取時就跟著目前聚焦的訂單，路線不符不能交單；點上方訂單卡可以切換要做哪一張。出貨分數拆成完成度、品質、速度三塊。
  Orders are concurrent: 1 in the morning, 2 in the day, 3 at night. Each names a route (A Standard / B High Perf / C Low Power / D Automotive). A wafer takes the route of the focused order when you grab it, and only a matching route can fill an order; click an order card to switch. Delivery scores split into completion, quality, and speed.
- **知識卡 / Station cards**：第一次走到某個工站會暫停並顯示一張卡，解釋這站在做什麼、為什麼要做、怎麼玩。看過的紀錄存在瀏覽器；暫停畫面可以選「重看知識卡 / Replay station cards」。
  The first time you reach a station, the game pauses and shows a card explaining what it does, why it matters, and how to play. Seen cards are stored in the browser; use **Replay station cards** on the pause screen to show them again.

## 檔案 / Files

- `index.html`：畫布、版面與頁面設定（title／meta description）。
  Canvas, layout, and page metadata.
- `game.js`：全部遊戲邏輯、繪圖、音效、存檔與自我測試。
  All game logic, drawing, audio, saving, and self-tests.

## 開發者備註 / For Developers

- 自我測試：開 `index.html?selftest=1`，標題會變成 `WFTEST-PASS` 或 `WFTEST-FAIL`，詳細結果在頁面的 `#wf-test-result`。
  Self-test: open `index.html?selftest=1`. The title becomes `WFTEST-PASS` or `WFTEST-FAIL`; details are in `#wf-test-result`.
- 除錯快速入口：`?demo=title|map|briefing|play|result|final|action&step=N|card&step=N|balance&skill=0.5&n=120`。
  Debug entry points: `?demo=title|map|briefing|play|result|final|action&step=N|card&step=N|balance&skill=0.5&n=120`.
- 平衡模擬：`?demo=balance&skill=0.5&n=120` 會跑三班各 n 場，結果在 `#wf-balance`（JSON）。失敗場次附 `failed`（最後一刻的產線快照），方便查卡住的原因。
  Balance sim: `?demo=balance&skill=0.5&n=120` runs n games per shift and writes JSON to `#wf-balance`. Incomplete runs include `failed` (a snapshot of the line at the last tick) for debugging.
- 目前校準（skill 0.5、n=120）：早班 100%、中班 92.5%、夜班 77.5%。夜班對秒數很敏感，改玩法後要重跑。
  Current calibration (skill 0.5, n=120): Morning 100%, Day 92.5%, Night 77.5%. Night is very sensitive to its time limit, so re-run after gameplay changes.
- 瀏覽器 console 可用 `__wf.state()`、`__wf.tick(dt, n)`、`__wf.jump(shift)`、`__wf.simulateBatch(shift, skill, n)`（難度模擬）。
  In the browser console: `__wf.state()`, `__wf.tick(dt, n)`, `__wf.jump(shift)`, `__wf.simulateBatch(shift, skill, n)` (balance simulation).
