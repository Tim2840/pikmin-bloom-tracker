# PikLog — 專案現況（PROJECT STATUS）

> 這是跨 session 的「導航頁／記憶檔」。新對話開頭請先讀這份 + `CLAUDE.md`。
> 詳細歷史看 `git log`；這裡只記「現在在哪、怎麼運作、下一步」。
> **最後更新：2025（ownership/帳號功能完成並上線後）**

## 一句話
Pikmin Bloom 明信片收發與打蘑菇互動紀錄工具（繁中、PWA；目標對象為一般玩家，不再以長輩為前提）。Vite + React + TS + Tailwind + Zustand + Supabase，部署在 GitHub Pages。

## 線上 / 分支
- 線上：https://tim2840.github.io/pikmin-bloom-tracker/ （push `main` 自動部署）
- `main` 與功能分支 `claude/event-model-ownership-refactor-eid42h` 目前同步、皆已上線。
- 部署綠燈驗證：`mcp__github__actions_list`（deploy.yml）→ conclusion=success。

## 目前最近完成的大功能：多使用者 / 資料歸屬（帳號）
**全部已實作並部署。** 設計如下：

- **匿名優先**：開 App 自動 `signInAnonymously()`（`src/lib/auth.ts` / `useAuthStore`），使用者無感即有帳號與 `user_id` 歸屬。
- **資料歸屬 + RLS**：三張表加 `user_id`、開 Row Level Security（`supabase/migrations/003_add_user_ownership.sql`）。每人只看自己的資料。
- **本機資料遷移**：首次有 session 時把 localStorage 既有資料 upsert 上雲（見各 store 的 `migrateLocalToCloud`，旗標 `piklog_cloud_synced_<uid>`）。
- **帳號（設定頁「帳號與同步」+ 首次提醒 Modal）**：
  - **「用 Google 繼續」一顆按鈕**（`linkGoogle` = linkIdentity 綁定為主）。若該 Google 已綁過、OAuth 導回帶 error → `AuthHashNotice` **自動觸發 `signInWithGoogle` 取回**，以 `sessionStorage['piklog_auth_auto_restore']` 旗標防無限跳轉。
  - **Email 綁定功能已移除**（只留 Google）。先前用 Email 綁定的帳號，改用同一個 Gmail 的 Google 登入即可取回（Supabase 會依相同 email 對應）。`AuthHashNotice` 仍保留 Email 連結導回的處理（舊信件相容）。
  - **登出**：清本機資料 + signOut + reload → 回到新匿名帳號 + 提示（含二次確認）。
- **用語慣例**：用「綁定 / 取回資料」，**不要用「備份 / 登入」**。換裝置動作叫「取回資料」。
- 關鍵檔：`src/lib/auth.ts`、`src/stores/useAuthStore.ts`、`src/components/AuthHashNotice.tsx`、`src/components/EmailBackupModal.tsx`、`src/components/BackupReminderModal.tsx`、`src/pages/SettingsPage.tsx`。

## Supabase 後端（使用者已自行設定完成）
- 專案 ref：`qmamrtarojiyqzfrmmav`（URL `https://qmamrtarojiyqzfrmmav.supabase.co`）。
- ✅ migrations 001/002/003 已套用（含 user_id + RLS policy「own data only」）。
- ✅ Authentication → **Anonymous sign-ins** 已開。
- ✅ **Google provider** 已開（Google Cloud OAuth client，redirect URI = `https://qmamrtarojiyqzfrmmav.supabase.co/auth/v1/callback`）。
- ✅ **URL Configuration**：Site URL = 線上網址；Redirect URLs 含 `https://tim2840.github.io/pikmin-bloom-tracker/**`。
- ✅ GitHub repo secrets：`VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`（部署 build 時注入）。
- anon key 為公開金鑰（受 RLS 保護）；`service_role` 不可外洩。

## 人物「國家」（取代代表顏色）
- 人物表單改選國家（`src/lib/countries.ts`，ISO 代碼 → 旗幟 + 繁中國名）；移除顏色選擇器與「紅/綠皮敏」文案。
- `color` 欄位保留，由國家代碼自動對應（供首頁/月曆/統計區分好友），舊資料沿用原色。
- 🔲 **需在 Supabase SQL Editor 執行 `supabase/migrations/004_add_person_country.sql`**，否則寫入雲端時 `country` 欄位不存在（本地仍正常）。

## 同步合併（防資料消失）
- 修正：舊版 `fetch*` 在雲端有/無資料時會**直接覆蓋本機**；若寫入雲端失敗（斷線、專案暫停、缺 `country` 欄位）重新整理後本機資料會被清空。
- 現在改為 `src/lib/syncMerge.ts` 聯集合併（同 id 雲端為準），本機獨有的資料自動補傳雲端。三個 store 皆適用。
- 好友上限 20 → 100（`MAX_PEOPLE`，在 `usePeopleStore.ts`）。
- 取捨：A 裝置刪除、B 裝置本機仍有時，B 重新整理會把它補傳回來（寧可多不可少）。

## 互動紀錄：連續新增
- 「新增紀錄」儲存後**不關視窗**，停在同一位好友／品項／方向／日期，只清空備註；按「完成」才關閉（`RecordForm` 的 `continuous` 模式，編輯模式不受影響）。
- 儲存失敗時不重設表單；儲存中按鈕 disabled 防連點重複新增。
- **編輯紀錄**只顯示該筆的好友（不列全部名冊）；僅當好友已被刪除時才退回選單。
- **日期欄位**改為「年／月／日」三個下拉（`src/components/DateSelect.tsx`），取代原生 `<input type="date">`——手機上選完年月選單會自動關閉、日期得重開再選。不可選未來日期，改年月時日數自動夾回合法範圍（3/31 → 2 月 = 2/28）。

## 新增紀錄的好友下拉 / 資料匯出
- 「新增互動紀錄」選好友改用 `components/PersonPicker`（取代原生下拉）：好友 ≥ 6 位時有搜尋框（姓名／暱稱／國家，沿用 `filterPeople`），清單可捲動；在搜尋框按 Enter = 選第一位，且**不會送出整張表單**；選好後收成一列名字＋「更換」，連續新增時好友停在原位。編輯仍只顯示該筆好友（好友已被刪除才退回選單）。
- 設定頁「匯出資料」：匯出好友名單、互動紀錄為 CSV（UTF-8 含 BOM，Excel / Google 試算表可開）。邏輯在 `src/lib/exportData.ts`（含測試）；開頭為 `= + - @` 的文字會加單引號防公式注入。
- 檔名刻意用英文（`PikLog_people_日期.csv`、`PikLog_records_日期.csv`）：部分瀏覽器會吃掉非 ASCII 檔名。
- 匯出前會先 `fetchPeople/fetchRecords` 同步一次。目前沒有「匯入」。

## 好友往來 / 搜尋 / 久未互動 / 測試閘門
- **好友上限 450**（`MAX_PEOPLE`，對齊遊戲好友上限；原 100）。
- **好友往來頁** `/people/:id`（`FriendDetailPage`）：人物管理點頭像／姓名進入；顯示四個累計數字、最近互動（幾天前）、完整時間軸（30 筆一頁、可「顯示更多」）。`/people/quick-actions` 仍為獨立靜態路由。
- **好友搜尋**：人物管理好友 ≥ 6 位時出現搜尋框（姓名／暱稱／國家名）；搜尋中停用排序鈕（排序以全名單為準）。
- **很久沒互動**：統計頁底部，門檻 30 天、不受上方時間範圍影響；從沒紀錄的好友排最後。點名字進往來頁。
- 純邏輯在 `src/services/peopleService.ts`（`filterPeople`、`findInactiveFriends`、`recordsOfPerson`），皆有單元測試。
- **自動測試閘門**：`deploy.yml` 的 build job 在打包前跑 `npm test`；測試失敗 → build 失敗 → 不部署。**CI 紅燈先看是不是測試掛了。**
- 目前測試皆為純函式單元測試（無 jsdom / 元件測試；要加需新增相依，須先問使用者）。

## 後續想法（待使用者決定）
- 首頁「今天還沒寄給誰」清單；快捷鈕誤點「復原」與同日重複寄出提醒；匯入 CSV；字級修正（仍有數處 `text-xs`，低於 16px 規則）。

## 更新進度條（已上線）
- 按「更新」後蓋上全螢幕的「更新中 ○○%」進度畫面（`UpdatePrompt.tsx` 的 `UpdatingOverlay`，`z-[70]`，擋住操作），跑到 100% 後才重新載入，接著由 `WhatsNewModal` 告訴使用者更新了什麼。
- **百分比的意義**：新版在背景就已下載完（出現「有新版本」時已完成），按下後只剩切換與重新載入，本身不到一秒，所以百分比是「更新動作」的進度，不是下載位元組。進度邏輯在 `lib/updateProgress.ts`：未完成前最多跑到 90%；新版接管且已顯示至少 1.2 秒才衝到 100%；等超過 6 秒就放棄等待直接重新載入，避免卡住。
- 進度畫面現在由新機制驅動：按「更新」→ 送 `APPROVE_LATEST` → 收到 `APPROVED` 視為「新版已接管」，進度才可衝到 100% 並重新載入（舊版這裡是靠 `vite-plugin-pwa` 的 `onNeedReload`，已不再使用）。
- 實測：舊版開著 → 重新打包 → 切回 → 按「更新」→ 每 100 毫秒取樣進度，0% 平順升到 100%（約 1.8 秒）→ 載入新版、畫面消失。

## 更新後彈出「更新了什麼」（已上線）
- `components/WhatsNewModal.tsx`（掛在 `App.tsx` 最後面，才會蓋在導覽列上）：更新完成後第一次打開，彈出這次更新的內容，按鈕「知道了」與「查看更新紀錄」；點空白處或 Esc 等同「知道了」。
- 判斷在 `lib/changelog.ts`：`piklog_changelog_seen` 記著上次看到的版本。已看過目前版本 → 不彈；全新使用者（沒有版本記錄、也沒用過 App）→ 不彈，但先記下版本；用過 App 卻沒有版本記錄（舊使用者）→ 只列最新一筆；跨多個版本 → 列出之後的每一筆，最多 3 筆。
- 「用過 App」= localStorage 有 `piklog_tutorial_seen`、`piklog_people` 或 `piklog_records` 其中之一。
- 與 `UpdatePrompt` 搭配：使用者按「更新」→ 重新載入 → 這個彈窗接著告訴他更新了什麼。
- 記錄的版本比目前版本還新（例如舊版快取跑出來）時沒有東西可說：不彈出空視窗，並把記錄校正為目前版本（`WhatsNewModal.decide`）。
- 首頁「本月足跡」卡片為三個數字並排的緊湊版（高約 126px，原本疊成三列約 230px）；數字 `text-2xl`、標籤維持 16px。

## 更新紀錄（已上線）
- 設定頁「更新紀錄」入口（顯示目前版本，沒看過這版時有「新」標記）→ `/changelog`（`ChangelogPage`），由新到舊列出每個版本的日期與說明。資料在 `src/lib/changelog.ts`，`APP_VERSION` 取第一筆；「看過」記在 `piklog_changelog_seen`。
- **維護規則（已寫進 `CLAUDE.md`）**：每次有使用者看得到的改動上線，同一個 PR 在最前面新增一筆並把版本號往上加（新功能 minor、修正 patch）；白話、簡短、不用括號。`changelog.test.ts` 檢查版本遞減、日期格式、不含括號。
- 1.0.0 到 1.8.0 是依 git 歷史回填的；日期為台灣時間。
- 順手加了 `ScrollToTop`：換頁自動捲回頂端（之前從長頁面下方點進新頁會停在中段，好友往來頁也有）。

## 使用說明頁（public/guide.html）
- 已含「綁定與換手機」段落與 iPhone Safari／主畫面是不同帳號的提醒；「資料會消失嗎？」已改為依是否綁定說明。只保留 `public/guide.html` 一份，與帳號、儲存相關的改動要一起更新它（規則在 CLAUDE.md）。

## 新版本通知與更新機制（1.14.1 起改為自訂 Service Worker）
- **目標**：按「更新」之前，App 一律維持舊版；新版在背景下載好之後只出現「有新版本［更新］」，不會自己換上。
- **為什麼要自己做**：瀏覽器預設在「所有頁面都關掉」後，會讓背景下載好的新版自動接手，結果使用者沒按更新、重新打開 App 就已經是新版（用腳本重現過）。`vite-plugin-pwa` 的 prompt 模式擋不住這點。
- **做法**（`strategies: 'injectManifest'`，Service Worker 是 `src/sw.ts`，邏輯在 `src/lib/swLogic.ts`）：
  - 每個版本各存一份快取 `piklog-<版本代號>`（代號 = 打包清單的雜湊），另外記一個「已核准版本」在 `piklog-meta`。
  - 新版安裝時下載全部檔案進自己的快取，然後立刻接手（`skipWaiting` + `clients.claim`），但**提供網頁時一律看「已核准版本」的快取**；接手不會讓畫面變新版。
  - 頁面用訊息溝通：`GET_STATE` → `STATE {approved, latest}`；使用者按「更新」→ 送 `APPROVE_LATEST` → Service Worker 改核准最新版、清掉舊快取、回 `APPROVED` → 進度畫面跑完後重新載入。
  - 頁面載入時的版本 = 當時的 `approved`；`latest` 與它不同才顯示提示（`needsRefresh`）。重開 App 仍會再次顯示提示。
- **提示**（`components/UpdatePrompt.tsx`）：每小時與切回 App 時呼叫 `registration.update()` 檢查新版；離線略過。`z-40`、手機在底部導覽上方、電腦在右下。只在正式版啟用（`import.meta.env.PROD`）。
- **踩過的雷**：
  - 回應帶 `Vary: Origin` 時，載入 JS 模組（會帶 Origin）比對不到快取 → 快取比對一定要 `ignoreVary: true`，否則 JS 會落到網路，舊檔不在了就變成 HTML。
  - 安裝時抓檔要用 `cache: 'reload'`，避免把瀏覽器暫存的舊 `index.html` 存進新版快取。
  - `sw.ts` 不納入 tsc（`tsconfig.app.json` exclude，頂端 `@ts-nocheck`）；改它務必跑下面的情境驗證。
  - 提示條的 `animate-scale-up` 會覆蓋 `transform`，置中不能用 `-translate-x-1/2`，要用 `inset-x-0 mx-auto w-max`。
- **快取共用的雷**：`xxx.github.io` 底下所有專案共用同一個 Cache Storage。清快取只能動 `piklog-*` 與名稱結尾是自己 scope 的 workbox 快取（`cachesToDelete` 的 `scope` 參數），**不可**用 `workbox-*` 一刀切，否則會刪到同網域其他網頁 App 的離線快取。
- **升級相容**：從舊機制（workbox 產生的 Service Worker）升級時，新 Service Worker 啟動會把當前版本設為已核准、清掉自己路徑（scope）的舊 `workbox-*` 快取；這是一次性的靜默換新，之後才有「按更新才換」。也處理舊頁面送來的 `SKIP_WAITING`。
- **驗證情境**（腳本做法：build → 起 `vite preview` → 在頁面載入並讓 SW 接管 → 改一條樣式重新 build → 觸發 `visibilitychange`；重新 build 會讓舊檔從硬碟消失，才能證明是從快取提供）：①新版出現後仍是舊版且出現提示 ②關掉頁面再開（沒按更新）仍是舊版、提示再出現 ③離線可開 ④按更新 → 進度畫面 → 新版、舊快取清掉 ⑤更新後重開維持新版 ⑥再出新版重複一次 ⑦用舊版打包（`git worktree`）模擬舊機制升級。

## 互動紀錄搜尋（1.14.0）
- 互動紀錄頁篩選區最上面有搜尋框：比對好友名（以現在名冊為準）、暱稱、**備註**（備註常寫地點，例如「黑西格海姆-大電」）、品項、方向用語、日期（`2026/12/13`、`12/13`；輸入 `-` 也行）。空白或全形空白隔開的每個詞都要符合；不分大小寫。邏輯在 `recordService.matchesQuery` / `filterRecords(…, people)`（有測試）。
- 搜尋框（互動紀錄、人物管理、新增紀錄的選好友）都用 `type="search"` 加自己的 ✕；瀏覽器內建的清除鈕在 `index.css` 隱藏，否則會同時出現兩個叉叉。
- 搜尋可與好友、品項篩選合用；有任何篩選或搜尋時顯示全部符合的結果，不受「最近 30 筆」限制。「清除」會一併清掉搜尋。

## 紀錄標籤配色（1.13.2）
- 紀錄標籤（pill）顏色由 `recordLabels.actionStyle(itemType, actionType)` 決定：**明信片橘黃系**（往外 amber、往內 orange）、**蘑菇紫系**（往外 violet、往內 fuchsia），底色 `-100`、文字 `-800`；首頁、紀錄、月曆的標籤字級由 12px 放大到 16px；舊資料 `helped` 視同往外。首頁今日互動、互動紀錄、月曆、好友往來頁、統計頁的數字標籤都用同一個函式。原本的 `ACTION_STYLE`（只看方向）已移除。

## 新增紀錄：兩個入口都是連續新增
- 「互動紀錄」頁與**首頁**「+ 新增紀錄」的彈窗都用 `RecordForm continuous`：存完不關、只清備註、顯示「已連續記錄 N 筆」、按「完成」才關。首頁原本漏改（存完就關），1.13.1 修正。**日後新增 `RecordForm` 的入口要記得加 `continuous` 與 `cancelLabel="完成"`。**
- 首頁的快捷鈕則是一鍵直接記，本來就不開彈窗。

## 人物管理：建立新人物改為彈窗（已上線）
- 頁面頂端是兩顆按鈕「建立新人物」「快捷動作設定」（原本的快捷動作鈕在右上角，被固定的「？」按鈕蓋住一半），下面直接是好友名冊（3 欄網格）；表單搬進 `ModalShell` 彈窗。
- 比照新增紀錄的連續新增：加完彈窗不關，只清空姓名與暱稱（國家、圖樣保留），游標回到姓名欄，顯示「已連續新增 N 位」，按「完成」或點背景才關閉；重新開啟時計數歸零。
- 新手教學：「建立新人物」那一步改指向新按鈕，並拿掉原本指向表單內「國家」欄的步驟（欄位在彈窗裡，頁面上找不到）。
- **提示（toast）置中的雷**：`left-1/2 -translate-x-1/2` 會被 `animate-fade-in` 的 `transform` 蓋掉而偏右、被切掉，且寬度只剩半個螢幕。四個頁面的提示都改成 `inset-x-0 mx-auto w-max max-w-[calc(100vw-2rem)]`，層級 `z-[60]` 高於彈窗。

## 彈窗行為（已上線）
- 所有彈窗共用 `components/ModalShell`：開啟時用 `lib/scrollLock.ts` 把頁面定住（`position: fixed`，iOS 也擋得住），關閉後捲回原位；點背景空白處或按 Esc 關閉；要「按下與放開都在背景」才關，避免在輸入框拖曳選字時誤關。
- 共 7 個彈窗已套用：新增／編輯／刪除紀錄、編輯／刪除好友、刪除快捷動作、首頁新增紀錄；首次登入提醒（`BackupReminderModal`）點背景 = 按「稍後」。
- 點背景關閉時不會儲存也不會刪除，輸入到一半的內容會丟掉。
- `TutorialOverlay`（教學導覽）不是這種彈窗，沒有改。
- 這部分是瀏覽器行為，目前只有手動／腳本實測，沒有放進 CI 自動測試。

## 自製圖示與特效（已上線）
- **圖示**：`src/lib/pikIcons.ts` 畫 SVG 字串（A 貼紙風：小蘑菇、信封明信片、小芽、愛心、星星），`PikIcon` / `ItemIcon` 元件使用。已取代各頁品項 emoji（首頁、紀錄、月曆、統計、往來頁、快捷動作、導覽列 logo）。好友「代表圖樣」仍是原本 8 個 Lucide 圖示（資料相容）；底部導覽圖示尚未重畫。
- **桌面／App 圖示**：`public/` 的 `pwa-192/512.png`、`pwa-maskable-512.png`（蘑菇縮到中央 60%，落在遮罩安全圈內）、`apple-touch-icon.png`、`icons/icon-*.png` 都已換成新小蘑菇（綠底＋貼紙風蘑菇）。這些 PNG 由 `pikIcon('mushroom','happy')` 渲染而成；日後改造型要重新產生這幾張。
- **首頁吉祥物**：蘑菇依 `mascotMood` 換表情——今天有互動開心、1–6 天沒互動普通、7 天以上打瞌睡。
- **小慶祝**：快捷鈕與紀錄表單（連續新增）儲存成功時圖示彈一下＋飄愛心星星（9 個，1.2 秒內連點減為 3 個）；`pointer-events: none`、不到 1 秒。
- **里程碑**：累計 10／50／100／200／500／1000 筆時一次性彩帶＋「第 N 筆！」（約 2.6 秒、不接收點擊），已慶祝的記在 `piklog_milestones_shown`，刪除再補回不重複。
- **開關**：設定頁「特效」可整個關閉（`settings.effects`，預設開）；系統「減少動態」時只留柔和光圈、無彩帶。
- 測試：`pikIcons`、`effects`（粒子減量）、`milestones`、`mascotMood`。
- **驗證指令注意**：`npx tsc --noEmit` 會漏錯，請用 `npx tsc -b`。

## 介面文字精簡（已套用）
- 規則寫在 `CLAUDE.md`「介面文字精簡規則」。已套用：人物管理、快捷動作、月曆、統計、設定匯出、好友往來頁、新增／編輯紀錄表單。
- 數量一律用 `CountPill`（`src/components/CountPill.tsx`）；匯出完成訊息不再顯示檔名；往來頁「最近互動」只顯示幾天前。
- 月曆選日的標題仍是「10月24日 (六)」，星期的括號是日期格式（`formatDateLong`），暫時保留；若要統一可改成「週六」。
- 教學（`tutorialData`）、安裝步驟、錯誤訊息、空狀態引導、刪除確認不在精簡範圍。

## 統計頁：雙向明細
- 摘要卡拆為：寄出明信片／收到明信片／我邀請他打蘑菇／他邀請我打蘑菇（原本「寄出明信片」「打蘑菇」把兩個方向混算）。
- 「每位好友明細」每人顯示四個數字（📮寄出／收到、🍄我邀他／他邀我）。
- 計數邏輯在 `recordService.countByDirection`（含測試）；文案在 `recordLabels.STAT_LABELS`；舊資料 `helped` 算往外。

## 協作分工（主管制，省 token）
- 主 session 兼「主管」：統整、驗證、向使用者報告，並負責最後合併與確認部署。
- 預設**不另開 session**：單一頁面／小型修改由主 session 直接做（讀檔 → 改 → tsc/test/build → 實測 → 合併）。
- 只有符合「跨多個獨立面向」或「需長時間獨立驗證」才開子 session，且每個子 session 角色固定：
  1. **功能實作**：UI／頁面／store 改動。
  2. **驗證 QA**：好操作規則（48px、字級、確認 Modal）檢查＋手機視窗實測＋回歸測試。
  3. **後端同步**：Supabase migration、RLS、同步合併邏輯（沙箱連不到 Supabase，只能做程式面）。
- 子 session 一律在各自分支開發、只回報結果摘要；合併到 `main` 與部署確認由主管做。

## 發佈規則（使用者長期授權）
- 使用者已授權：**修好（bug 修正、使用者要求的小功能）後，驗證通過就直接開 PR、squash 合併到 `main` 並確認 Deploy 成功，再向使用者回報**，不必每次先問。
- 前提：`npx tsc --noEmit`、`npm test`、`npm run build` 都綠燈；有畫面改動要先實測。
- 仍須先問的情況：改 `package.json` 相依、動 auth／資料遷移／Supabase 結構、刪除資料或其他不易回復的動作。

## 待驗收 / 已知事項
- 🔴 線上「Supabase 連線失敗 (TypeError: Failed to fetch)」：瀏覽器連不到 Supabase 主機。最常見原因＝免費專案閒置 7 天被**暫停**（Dashboard → Restore project）；其次是 GitHub secret `VITE_SUPABASE_URL` 填錯。沙箱連不到 Supabase，無法代測。
- 🔲 使用者實機驗收「用 Google 繼續」自動取回流程（沙箱連不到 Google/Supabase，無法代測）。已綁過情境會閃一下 Google 第二次跳轉（自動取回）。
- ℹ️ npm audit 5 個漏洞**全為 dev 相依**（`npm audit --omit=dev` = 0），不影響線上。
- ℹ️ 已安裝的桌面捷徑圖示是系統快取的：需「刪舊捷徑 → 重新加入主畫面」才會換成新圖示（網頁本身重開即可更新）。
- 💤 之前提過、未做：async session hook、Apple 登入（需 $99/年）。（測試已綁進部署 CI。）

## 開發指令
- 型別/打包：`npx tsc --noEmit`、`npm run build`（`tsc -b && vite build`）。
- 測試：`npm test`（Vitest；測試在 `src/lib/*.test.ts`）。
- UI 截圖（看畫面）：`npm run screenshot:setup`（每容器一次）→ 或全域 `webshot --url <preview> --routes "/,settings" --out /tmp/x`。詳見 `tools/README.md`。
- 部署：push `main` 觸發 `deploy.yml`；CI 用 `npm ci || npm install`。改 `package.json` 必同步 `package-lock.json` 一起 commit。

## 重要雲端/帳號慣例（勿違反）
- 所有 user-facing 文案用「綁定 / 取回資料」，避免「備份 / 登入」。
- Google 入口只留一顆「用 Google 繼續」；不要再加獨立「取回」按鈕（自動處理）。不要再加回 Email 綁定。
- iPhone：Safari 與「加到主畫面」的 App 儲存/登入各自獨立，同時用兩邊會變成兩個帳號；建議只用一邊。
- 動 auth 流程時，務必保留：匿名 fallback、本機資料遷移、AuthHashNotice 的防跳轉旗標。
