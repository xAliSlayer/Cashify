<p align="center"><img src="brand.svg" alt="" width="88" height="88"></p>
<h1 align="center">Cashify</h1>
<p align="center"><strong>Your Personal Cash App</strong></p>
<p align="center">
  <a href="https://github.com/xAliSlayer/Cashify/actions/workflows/windows.yml"><img src="https://github.com/xAliSlayer/Cashify/actions/workflows/windows.yml/badge.svg?branch=main" alt="Windows build and tests on main"></a>
</p>
<p align="center">
  <strong>English</strong> · <a href="README.fa.md" dir="rtl">راهنمای فارسی</a> · <a href="#quick-start">Quick start</a> · <a href="#build-from-source-on-windows">Windows build</a> · <a href="CHANGELOG.md">Changelog</a>
</p>

**How much can I spend today and still stay within budget?** Cashify answers that question using your account balances, savings goals and the days left in the Jalali month. Preview a purchase to see how the answer changes before you record it.

Cashify runs on **Windows x64** and keeps your ledger on your PC. Both the Persian and English interfaces use whole tomans and Jalali dates. No sign-up or bank connection is required.

<p dir="rtl" align="right">با Cashify دخل‌وخرجت رو به تومان ثبت کن و قبل از خرید ببین تا آخر ماه چقدر برای هر روزت می‌مونه. <a href="README.fa.md">راهنمای فارسی</a></p>

![English overview with the demo ledger, balance trend and monthly budget](docs/overview-en.png)

<p align="center"><em>Fictional accounts in the demo ledger</em> · <a href="docs/dashboard.png">Persian overview</a> · <a href="docs/language.png">Language chooser</a></p>

## What if I buy it?

In the example above, there are **7 days left** in Azar, including today. A **3,500,000 toman** purchase would reduce the daily allowance by 500,000 tomans.

| Demo ledger | Before | After purchase |
| :--- | ---: | ---: |
| Total balance (tomans) | 55,070,000 | 51,570,000 |
| Monthly budget left (tomans) | 7,570,000 | 4,070,000 |
| Budget used | 72% | 85% |
| **Daily allowance (tomans)** | **1,081,428** | **581,428** |

On **Overview**, select **What if I buy it?** and enter an amount and category. The planet’s ring previews the new budget usage. Close the preview to discard it, or select **Review expense** to choose an account. Only saving the form changes the ledger.

<p align="center">
  <a href="docs/purchase.png"><img src="docs/purchase.png" width="32%" alt="Purchase preview with a side-by-side comparison"></a>
  <a href="docs/calendar.png"><img src="docs/calendar.png" width="32%" alt="Jalali spending calendar with a day selected"></a>
  <a href="docs/transaction-entry.png"><img src="docs/transaction-entry.png" width="32%" alt="Expense form ready for review"></a>
</p>
<p align="center">Purchase preview · Spending calendar · Transaction entry</p>

## Quick start

**Try the interface in a browser** with Git, Node.js 26 and npm:

```powershell
git clone https://github.com/xAliSlayer/Cashify.git
cd Cashify
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open [127.0.0.1:1420](http://127.0.0.1:1420), choose **English** or **فارسی**, then select **Try the demo**. Demo edits disappear when you leave. The browser preview uses separate browser storage and never opens the desktop database.

**Use the Windows app** by [building from source](#build-from-source-on-windows) or checking [Releases](https://github.com/xAliSlayer/Cashify/releases) for published builds. For the [0.4.0 preview](docs/releases/v0.4.0.md), the per-user installer can download Microsoft Edge WebView2 if needed. The standalone `Cashify.exe` requires WebView2. Both are unsigned and use the same local ledger.

To start your own ledger, add an account and its opening balance. You can switch languages at any time on **Overview** or under **Settings → Display → Language**. Cashify remembers the choice separately from your financial data.

## Everyday use

- **Accounts and transfers.** Record income and expenses, move money between accounts, or repeat an entry as an editable draft dated today. Transfers update both balances without counting as income or spending.
- **Budgets and goals.** Reserve savings without moving money. Set monthly and category limits, get a warning at 80%, and see the excess in red if you go over. Enter zero to remove a limit.
- **Balance trends and reports.** Compare closing balances over 7, 30 or 90 days on Overview. In Reports, the calendar starts on Saturday. Deeper coral indicates higher spending, mint dots mark income and lilac dots mark transfers. Select a day or category to inspect its transactions.
- **Search and export.** Filter by account, type, category or date range. Totals and CSV exports include every match, even beyond the first 50 visible rows.

<details>
<summary><strong>How is the daily allowance calculated?</strong></summary>

Cashify subtracts money reserved for savings goals from your balance. If you set a monthly cap, it uses the smaller of that available balance and the budget left. It divides the result by the remaining days in the Jalali month, including today, and rounds down to whole tomans. The allowance never falls below zero.

In the example, 4,070,000 tomans divided by 7 days gives 581,428 tomans per day. Category caps only trigger alerts. Future income and bills you haven’t recorded are outside the calculation.

</details>

## Data and backups

> [!IMPORTANT]
> **The database and exported files are unencrypted.** Before upgrading, restoring or uninstalling, use **Settings → Backup & export → Save backup**. Keep the JSON file private. The eye button only hides balances on screen.

Windows stores the ledger in `%LOCALAPPDATA%\app.cashify.finance\cashify.sqlite3` as JSON snapshots in SQLite. The document limit is 32 MiB. If another window saves first, reopen the stale window to load the latest revision. Running the standalone EXE uses this same location, even if you move the EXE.

- **JSON** backs up the current ledger, including accounts, transactions, budgets and goals. Language, display preferences and revision history stay on the device. Backups from 0.1.0 through 0.3.0 are supported. **Restore backup** validates the file and shows a comparison before replacing your ledger.
- **Recovery.** Open **Settings → Previous versions** to compare up to two earlier saves with your current ledger. **Confirm and replace** restores the selected version as a new revision. Cashify retains three revisions in total.
- **CSV** exports transactions for spreadsheets. Settings exports all transactions; Transactions exports the filtered results. The UTF-8 file uses Persian headers, types and categories in both languages. CSV cannot restore a ledger. Windows exports are written to a temporary file and synced before replacing an existing file.

## Build from source on Windows

Install Node.js 26 with npm, stable Rust for `x86_64-pc-windows-msvc`, Visual Studio C++ Build Tools with the Windows SDK, and WebView2. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/). The first build downloads dependencies and NSIS tools.

From the project root, run the following commands. Skip `npm ci` if you already ran it in [Quick start](#quick-start).

```powershell
npm ci --ignore-scripts --no-audit --no-fund
npm test
cargo test --release --locked --manifest-path src-tauri/Cargo.toml
npm run installer
```

The [build script](scripts/installer.mjs) checks for embedded notices and remaps local Rust source paths. The two outputs are:

- App: `src-tauri/target/release/cashify.exe`
- Installer: `src-tauri/target/release/bundle/nsis/Cashify_0.4.0_x64-setup.exe`

Run `npm run test:browser` after `npm run installer` or `npm run build`. It requires Google Chrome and uses a temporary profile with fictional ledgers. The [Windows workflow](.github/workflows/windows.yml) runs the tests and builds the installer on pushes and pull requests to `main` or by manual dispatch. It has read-only repository access.

For native development, `npm run tauri -- dev` opens the same desktop ledger as the installed build. Use the demo ledger for screenshots and issue reports.

## Third-party software

React, TypeScript, Vazirmatn, Lucide and Three.js power the interface. Tauri hosts it, and Rust handles SQLite transactions and exports. See [frontend notices](FRONTEND-NOTICES.txt) and [Windows notices](NATIVE-NOTICES.txt) for the dependencies' terms. These notices do not grant a license to Cashify itself.
