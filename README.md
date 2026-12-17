<p align="center"><img src="brand.svg" alt="Cashify logo" width="72" height="72"></p>
<h1 align="center">Cashify</h1>
<p align="center"><strong>Your Personal Cash App</strong></p>
<p align="center">
  <a href="https://github.com/xAliSlayer/Cashify/releases/latest"><strong>Download for Windows</strong></a> · <a href="README.fa.md">راهنمای فارسی</a> · <a href="#build-from-source">Build from source</a>
</p>
<p align="center">
  <a href="https://github.com/xAliSlayer/Cashify/actions/workflows/windows.yml"><img src="https://github.com/xAliSlayer/Cashify/actions/workflows/windows.yml/badge.svg?branch=main" alt="Windows build and tests"></a>
</p>

Cashify is a personal finance app for **Windows**. Track your accounts, income and expenses, set budgets and savings goals, and preview a purchase before recording it.

Your ledger stays on your PC. The app supports **Persian and English**, uses **Jalali dates and tomans** in both languages, and requires no sign-up or bank connection.

![Cashify overview in English with fictional demo accounts](docs/overview-en.png)

<p align="center">Demo data · <a href="docs/dashboard.png">Persian interface</a> · <a href="#screenshots">More screenshots</a></p>

## Download and get started

The current release is [Cashify 0.5.0](https://github.com/xAliSlayer/Cashify/releases/tag/v0.5.0), a Windows x64 preview.

1. Download and run the [Windows installer](https://github.com/xAliSlayer/Cashify/releases/download/v0.5.0/Cashify_0.5.0_x64-setup.exe).
2. Choose **English** or **فارسی** on first launch.
3. Add your first account and its opening balance, or choose **Try the demo** to explore with fictional data.

Prefer to run the app directly? Download [Cashify.exe](https://github.com/xAliSlayer/Cashify/releases/latest/download/Cashify.exe). It requires Microsoft Edge WebView2; the installer can download WebView2 if needed. Both versions use the same local ledger.

The preview is unsigned. Download checksums and upgrade notes are available on the [release page](https://github.com/xAliSlayer/Cashify/releases/tag/v0.5.0). Before updating, save a JSON backup from Settings.

## What you can do

- **Track accounts and transactions.** Record income and expenses, transfer money between accounts, and repeat an entry as an editable draft.
- **Set budgets and savings goals.** Use monthly and category limits, with a warning at 80% of a cap.
- **See your daily allowance.** Find out how much you can spend each day based on your balance, savings goals and the remaining monthly budget.
- **Preview a purchase.** Compare your balance, budget use and daily allowance before saving an expense.
- **Plan payments.** Track debts and receivables, set reminders for weekly or monthly expenses and follow installment progress. Review each payment before saving it.
- **Explore spending.** Compare income and expenses with the previous month, see category totals and open individual days in the Jalali calendar.
- **Find and export transactions.** Filter by account, type, category or date, then export every match to CSV.

## Purchase preview

On **Overview**, select **What if I buy it?** and enter an amount. The comparison and planet ring update as you type. Select **Review expense** to continue to an editable form. Only saving that form changes your ledger.

<details>
<summary>A worked example from the demo</summary>

With seven days left in the month, including today, a 3,500,000 toman purchase changes the demo ledger as follows:

| Demo ledger | Before | After purchase |
| :--- | ---: | ---: |
| Total balance (tomans) | 55,070,000 | 51,570,000 |
| Monthly budget left (tomans) | 7,570,000 | 4,070,000 |
| Budget used | 72% | 85% |
| Daily allowance (tomans) | 1,081,428 | 581,428 |

Cashify sets aside savings goals and divides the available balance by the remaining days, rounding down. If you set a monthly cap, the calculation uses the smaller of your available balance and the budget left. Category caps trigger alerts without reducing the allowance a second time. Unrecorded future income and bills are outside this calculation.

</details>

## Screenshots

<details>
<summary>Purchase preview, calendar, transaction entry and language chooser</summary>

**Purchase preview**

![Balance and daily allowance before and after a purchase](docs/purchase.png)

**Spending calendar**

![Jalali calendar with a day's transactions](docs/calendar.png)

**Transaction entry**

![Expense form with account, amount, category and date](docs/transaction-entry.png)

**Language chooser**

![First-launch Persian and English language choice](docs/language.png)

</details>

## Your data and backups

Cashify stores your ledger locally. **The database, JSON backups and CSV exports are unencrypted.** Keep backups private; hiding the balance on screen does not encrypt it.

Use **Settings → Backup & export → Save backup** before updating, restoring or uninstalling. JSON backups contain your accounts, transactions, budgets, goals and plans. **Restore backup** shows a comparison before replacing your ledger. CSV is for spreadsheets and cannot restore a ledger. Its headers, transaction types and categories stay in Persian in both interface languages.

<details>
<summary>Storage and recovery details</summary>

The Windows ledger is stored at:

```text
%LOCALAPPDATA%\app.cashify.finance\cashify.sqlite3
```

The installer and standalone EXE share this ledger. Moving the EXE does not move your data. Language and display preferences stay on the device and are separate from JSON backups.

The app retains three saves in total. **Settings → Previous versions** lets you compare and restore either of the two earlier saves as a new revision. Backups from 0.1.0 through 0.4.0 are supported. If Cashify can identify the latest save but cannot read its contents, you can restore a JSON backup from the error screen. If another window saves first, reopen the stale window to load the latest revision.

</details>

## Build from source

### Browser preview

With Git, Node.js 26 and npm installed:

```powershell
git clone https://github.com/xAliSlayer/Cashify.git
cd Cashify
npm ci --ignore-scripts --no-audit --no-fund
npm run dev
```

Open [127.0.0.1:1420](http://127.0.0.1:1420), select a language and choose **Try the demo**. The browser preview uses its own storage and does not open the desktop ledger. Demo changes disappear when you leave the demo.

### Windows app

Also install stable Rust for `x86_64-pc-windows-msvc`, Visual Studio C++ Build Tools with the Windows SDK, and WebView2. See the [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/).

After cloning the repository and installing npm dependencies as above, run these commands from the project root:

```powershell
npm test
cargo test --release --locked --manifest-path src-tauri/Cargo.toml
npm run installer
```

Build outputs:

- App: `src-tauri/target/release/cashify.exe`
- Installer: `src-tauri/target/release/bundle/nsis/Cashify_0.5.0_x64-setup.exe`

With Google Chrome installed, run `npm run test:browser` after building to check both languages with temporary demo profiles. The [Windows workflow](.github/workflows/windows.yml) runs the tests and builds the installer on pushes and pull requests to `main`.

`npm run tauri -- dev` opens the same desktop ledger as the installed app. Use the demo for screenshots and issue reports.

## Project information

Built with React, TypeScript, Tauri, Rust and SQLite. See the [changelog](CHANGELOG.md) and [release notes](docs/releases/v0.5.0.md) for version details.

Dependency terms are listed in [frontend notices](FRONTEND-NOTICES.txt) and [Windows notices](NATIVE-NOTICES.txt). They do not grant a license to Cashify itself.
