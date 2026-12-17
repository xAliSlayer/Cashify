# Cashify changelog

## 0.5.0

- Track debts, receivables and settlements in Planner. These records are separate from account balances.
- See in-app reminders for due and overdue plans. Review weekly or monthly expenses and monthly installments before saving each payment. Deleting a linked payment reopens its due date. Removing the plan keeps recorded expenses.
- Compare monthly income and spending with the same elapsed portion of the previous Jalali month, or compare full months when closed.
- Recover an unreadable ledger from a backup after preview and confirmation when its current revision is known. Keep older backups readable and include plans in new JSON backups.
- Explain device-date conflicts during restore, exclude future rows from recent activity, and apply display preferences for the session when saving fails.

[Windows preview notes and upgrade instructions](docs/releases/v0.5.0.md)

## 0.4.0

- Choose Persian or English on first launch. Switch on Overview or in Settings without restarting. The preference is stored separately from the ledger.
- Localize forms, reports, messages, layout direction and numbers. Keep Jalali dates, whole tomans, account names, notes and existing category identifiers.
- Include frontend and native dependency notices in Windows builds and remap local Rust source paths.

[Windows preview notes and upgrade instructions](docs/releases/v0.4.0.md)

## 0.3.0

- Preview a purchase against your balance, daily allowance and spending caps before recording it.
- Explore a Saturday-first Jalali spending calendar, open a day's transactions and pick dates in forms.
- Add quick date filters and shortcuts from accounts to their transactions.

## 0.2.0

- Add category caps with 80% warnings, transaction filters, filtered CSV exports, editable repeats and report drill-downs.
- Compare and restore two recent saves. Protect existing exports when a replacement fails.
- Remember hidden balances and correct first-day chart changes, transfer destination handling and amount validation.

## 0.1.0

- Initial Windows preview with a local ledger, accounts, income, expenses, transfers, budgets, savings goals, reports and a demo ledger.
