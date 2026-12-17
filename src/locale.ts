import { d2j } from 'jalaali-js'

export type Language = 'fa' | 'en'

// The Persian strings below are also the category identifiers in version 1 ledgers.
// Only labels are localized; form values, filters and budget lookups use the identifiers.
const englishCategories: Record<string, string> = {
  خوراک: 'Food',
  رفت‌وآمد: 'Transport',
  خرید: 'Shopping',
  خانه: 'Housing',
  'قبض و اشتراک': 'Bills & subscriptions',
  سلامت: 'Health',
  تفریح: 'Entertainment',
  آموزش: 'Education',
  'سایر هزینه‌ها': 'Other expenses',
  حقوق: 'Salary',
  پروژه: 'Projects',
  فروش: 'Sales',
  سود: 'Interest',
  هدیه: 'Gifts',
  'سایر درآمدها': 'Other income',
  انتقال: 'Transfer',
}

export const latin = (s: string) => s.replace(/[۰-۹٠-٩]/g, (d) => String(d.charCodeAt(0) & 15))

function makeLocale(language: Language) {
  const en = language === 'en'
  const text = (fa: string, english: string) => (en ? english : fa)
  const formatter = new Intl.NumberFormat(en ? 'en-US' : 'fa-IR')
  const fmt = (n: number) => formatter.format(n)
  const digits = (value: string | number) => {
    const s = latin(String(value))
    return en ? s : s.replace(/[0-9]/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[Number(d)])
  }
  const months = text(
    'فروردین اردیبهشت خرداد تیر مرداد شهریور مهر آبان آذر دی بهمن اسفند',
    'Farvardin Ordibehesht Khordad Tir Mordad Shahrivar Mehr Aban Azar Dey Bahman Esfand',
  ).split(' ')
  const weekdays = text(
    'شنبه یکشنبه دوشنبه سه‌شنبه چهارشنبه پنجشنبه جمعه',
    'Saturday Sunday Monday Tuesday Wednesday Thursday Friday',
  ).split(' ')
  const monthName = (p: { month: number; year: number }) => `${months[p.month - 1]} ${digits(p.year)}`
  const dateText = (day: number, numeric = false) => {
    const { jy, jm, jd } = d2j(day)
    return numeric
      ? digits(`${jy}/${String(jm).padStart(2, '0')}/${String(jd).padStart(2, '0')}`)
      : `${fmt(jd)} ${months[jm - 1]}`
  }
  const percent = (n: number) => fmt(n) + text('٪', '%')
  const usageText = (spent: number, limit: number) => {
    if (!limit) return ''
    // Integer division avoids losing a percentage point at exact values such as 29/100.
    const value = (BigInt(spent) * 100n) / BigInt(limit)
    if (value > 999n) return text('+۹۹۹٪', '999%+')
    if (spent > limit && value === 100n) return text('بیش از ۱۰۰٪', 'Over 100%')
    return percent(Number(value))
  }
  const unit = text('تومان', 'tomans')
  const money = (n: number) => `${fmt(n)} ${en && Math.abs(n) === 1 ? 'toman' : unit}`
  const count = (n: number, fa: string, english: string) =>
    `${fmt(n)} ${text(fa, n === 1 ? english : english + 's')}`
  const types = {
    expense: text('هزینه', 'Expense'),
    income: text('درآمد', 'Income'),
    transfer: text('انتقال', 'Transfer'),
  }
  const t = {
    language: text('زبان برنامه', 'Language'),
    overview: text('نمای کلی', 'Overview'),
    transactions: text('تراکنش‌ها', 'Transactions'),
    accounts: text('حساب‌ها', 'Accounts'),
    budgets: text('بودجه و هدف‌ها', 'Budget & goals'),
    reports: text('گزارش‌ها', 'Reports'),
    plans: text('سررسیدها', 'Planner'),
    newPlan: text('افزودن سررسید', 'Add plan'),
    editPlan: text('ویرایش سررسید', 'Edit plan'),
    deletePlan: text('حذف سررسید', 'Delete plan'),
    confirmPlan: text('این برنامه حذف بشه؟ هزینه‌های ثبت‌شده در دفتر می‌مونن.', 'Delete this plan? Recorded expenses will stay in your ledger.'),
    invalidPlan: text('عنوان، مبلغ، تاریخ و تعداد پرداخت‌ها رو بررسی کن. مبلغ تسویه‌شده نباید از کل بیشتر باشه.', 'Check the title, amount, date and payment count. The settled amount cannot exceed the total.'),
    planType: text('نوع سررسید', 'Plan type'),
    debt: text('بدهی', 'I owe'),
    credit: text('طلب', 'Owed to me'),
    weekly: text('هزینهٔ هفتگی', 'Weekly expense'),
    monthly: text('هزینهٔ ماهانه', 'Monthly expense'),
    installment: text('اقساط ماهانه', 'Monthly installments'),
    planName: text('عنوان یا نام طرف حساب', 'Title or contact name'),
    paid: text('مبلغ تسویه‌شده تا امروز', 'Amount settled so far'),
    due: text('تاریخ سررسید', 'Due date'),
    firstDue: text('اولین سررسید', 'First due date'),
    count: text('تعداد اقساط', 'Installment count'),
    paymentAmount: text('مبلغ هر پرداخت', 'Amount per payment'),
    planTotal: text('مبلغ کل', 'Total amount'),
    complete: text('تسویه شد', 'Settled'),
    upcoming: text('پیش‌رو', 'Upcoming'),
    late: text('عقب‌افتاده', 'Overdue'),
    dueNow: text('سررسید امروز', 'Due today'),
    pay: text('ثبت پرداخت', 'Record payment'),
    settle: text('ویرایش تسویه', 'Update settlement'),
    planHint: text('بدهی و طلب رو اینجا پیگیری کن. تغییر مبلغ تسویه‌شده، موجودی حساب‌ها رو تغییر نمی‌ده.', 'Track debts and receivables here. Updating a settlement does not change your account balances.'),
    recurringHint: text('برنامه فقط یادآوری می‌کنه. وقتی پرداخت رو ذخیره کنی، هزینه از حساب کم می‌شه.', 'Reminders appear in the app. Your balance changes when you save a payment.'),
    linked: text('این هزینه به یک سررسید وصله. با حذفش، اون سررسید دوباره باز می‌شه.', 'This expense belongs to a plan. Deleting it reopens that payment.'),
    planCount: text('تعداد برنامه‌ها', 'Plans'),
    emptyPlans: text('برای اجاره، قسط، بدهی یا طلبت سررسید بذار.', 'Set a due date for rent, installments, money you owe or money owed to you.'),
    compared: text('مقایسه با', 'Compared with'),
    settings: text('تنظیمات', 'Settings'),
    close: text('بستن', 'Close'),
    personal: text('دفتر شخصی', 'Personal ledger'),
    demo: text('دفتر نمونه', 'Demo ledger'),
    local: text('ذخیره روی دستگاه', 'Stored on device'),
    demoHint: text('دفتر نمونه · تغییرات آزمایشی ذخیره نمی‌شن.', 'Demo ledger · Changes won’t be saved.'),
    exitDemo: text('بازگشت به دفتر شخصی', 'Back to my ledger'),
    enterDemo: text('باز کردن دفتر نمونه', 'Open demo ledger'),
    welcome: text('به Cashify خوش اومدی', 'Welcome to Cashify'),
    start: text('از موجودی امروزت شروع کن', 'Start with your balance'),
    firstAccount: text('اولین حسابت رو با یک اسم و موجودی اولیه بساز.', 'Give your first account a name and opening balance.'),
    localHint: text('اطلاعاتت روی همین دستگاه می‌مونه.', 'Your data stays on this device.'),
    tryDemo: text('امتحان با دادهٔ نمونه', 'Try the demo'),
    myAccounts: text('حساب‌های من', 'My accounts'),
    accountsHint: text('موجودی نقدی و کارت‌هات رو یک‌جا ببین.', 'See your cash and card balances together.'),
    monthlyBudget: text('بودجهٔ ماه', 'Monthly budget'),
    budgetHint: text('سقف خرج ماه رو تعیین کن تا سهم امروزت مشخص بشه.', 'Set a spending cap to see your daily allowance.'),
    savings: text('پس‌انداز', 'Savings'),
    savingsHint: text('برای هدفت پول کنار بذار و پیشرفتت رو ببین.', 'Set money aside and track your progress.'),
    recent: text('تراکنش‌های اخیر', 'Recent transactions'),
    reset: text('پاک کردن فیلترها', 'Clear filters'),
    exportCsv: text('خروجی CSV', 'Export CSV'),
    viewAll: text('مشاهدهٔ همه', 'View all'),
    search: text('جست‌وجو در تراکنش‌ها', 'Search transactions'),
    type: text('نوع تراکنش', 'Transaction type'),
    allTypes: text('همهٔ انواع', 'All types'),
    filterAccount: text('فیلتر حساب', 'Filter by account'),
    allAccounts: text('همهٔ حساب‌ها', 'All accounts'),
    category: text('دسته‌بندی', 'Category'),
    allCategories: text('همهٔ دسته‌ها', 'All categories'),
    filterMonth: text('فیلتر ماه', 'Filter by month'),
    allMonths: text('همهٔ ماه‌ها', 'All months'),
    from: text('از تاریخ', 'From'),
    until: text('تا تاریخ', 'To'),
    range: text('بازهٔ زمانی', 'Date range'),
    today: text('امروز', 'Today'),
    yesterday: text('دیروز', 'Yesterday'),
    week: text('این هفته', 'This week'),
    month: text('این ماه', 'This month'),
    dateOrder: text('تاریخ شروع باید قبل از پایان بازه یا برابر با اون باشه.', 'The start date must be on or before the end date.'),
    invalidDate: text('تاریخ شمسی معتبر وارد کن.', 'Enter a valid Jalali date.'),
    net: text('خالص', 'Net'),
    expenses: text('هزینه', 'Expenses'),
    noMatches: text('تراکنشی با این مشخصات پیدا نشد.', 'No transactions match these filters.'),
    noEntries: text('هنوز تراکنشی ثبت نکردی.', 'No transactions yet.'),
    repeat: text('تکرار', 'Repeat'),
    showMore: text('نمایش بیشتر', 'Show more'),
    goals: text('هدف‌های پس‌انداز', 'Savings goals'),
    addGoal: text('افزودن هدف', 'Add goal'),
    goalPrompt: text('برای خرید بعدی چقدر لازم داری؟', 'How much do you need for your next purchase?'),
    createGoal: text('ساخت هدف', 'Create goal'),
    allGoals: text('همهٔ هدف‌ها', 'All goals'),
    previous: text('نسخه‌های قبلی', 'Previous versions'),
    previousHint: text('تا دو نسخهٔ قبلی روی این دستگاه می‌مونه. برای مقایسه با دفتر فعلی، یک نسخه رو انتخاب کن.', 'Up to two earlier versions are kept on this device. Choose one to compare it with your current ledger.'),
    version: text('نسخهٔ', 'Version'),
    noVersions: text('هنوز نسخهٔ قبلی برای بازیابی نداری.', 'No earlier versions to restore yet.'),
    conflict: text('دفتر در پنجرهٔ دیگه‌ای تغییر کرده. این پنجره رو دوباره باز کن.', 'The ledger changed in another window. Reopen this window to see the latest version.'),
    versionsFailed: text('دسترسی به نسخه‌های قبلی ممکن نشد.', 'Couldn’t load previous versions.'),
    openFailed: text('باز کردن دفتر ممکن نشد', 'Couldn’t open your ledger'),
    openHint: text('اطلاعات قبلی حفظ شده. دسترسی به محل ذخیره رو بررسی کن.', 'Your data is still on this device. Check access to the storage folder.'),
    retry: text('تلاش دوباره', 'Try again'),
    demoChange: text('تغییر در دفتر نمونه اعمال شد', 'Demo ledger updated'),
    exported: text('فایل ذخیره شد', 'File saved'),
    exportFailed: text('ذخیرهٔ فایل انجام نشد. مسیر و پسوند فایل رو بررسی کن.', 'Couldn’t save the file. Check the location and file extension.'),
    versionFailed: text('این نسخه باز نشد. نسخهٔ دیگه‌ای رو بررسی کن.', 'Couldn’t open this version. Try another one.'),
    backupFailed: text('پشتیبان معتبر نیست. تاریخ‌ها و فرمت فایل Cashify رو بررسی کن.', 'Invalid backup. Check the dates and Cashify file format.'),
    backupFuture: text('تاریخ بعضی تراکنش‌ها بعد از امروزه. تاریخ دستگاه رو بررسی کن و دوباره تلاش کن.', 'Some transactions are dated after today. Check the device date and try again.'),
    displayUnsaved: text('تنظیمات نمایش فقط برای این اجرا اعمال شد. ذخیره ممکن نشد.', 'Display settings apply to this session only. Couldn’t save preferences.'),
    recoveryHint: text('این نسخه خوانده نمی‌شه. پشتیبان یا یکی از نسخه‌های قبلی رو قبل از بازیابی بررسی کن.', 'This version is unreadable. Review a backup or an earlier version before restoring it.'),
    totalAccounts: text('مجموع حساب‌ها', 'All accounts'),
    newAccount: text('حساب جدید', 'New account'),
    opening: text('موجودی اولیه', 'Opening balance'),
    accountHistory: text('تراکنش‌های حساب', 'Account transactions'),
    noAccounts: text('برای ثبت موجودی، یک حساب جدید بساز.', 'Add an account to record your balance.'),
    transferHint: text('برای جابه‌جایی پول بین حساب‌ها، موقع ثبت تراکنش «انتقال» رو انتخاب کن.', 'To move money between accounts, choose Transfer when adding a transaction.'),
    reserved: text('پول کنارگذاشته‌شده', 'Money set aside'),
    reserveHint: text('برای تغییر مبلغ پس‌انداز، روی هر هدف کلیک کن. در این بخش مبلغی بین حساب‌ها جابه‌جا نمی‌شه.', 'Select a goal to adjust your savings. This doesn’t move money between accounts.'),
    backups: text('پشتیبان و خروجی', 'Backup & export'),
    backupHint: text('پشتیبان شامل کل دفتره. فایل جدول فقط تراکنش‌ها رو برای اکسل ذخیره می‌کنه. پایگاه داده و فایل‌ها رمزگذاری نشده‌ان.', 'A backup includes your entire ledger. CSV exports only transactions for use in spreadsheets. The database and exported files are unencrypted.'),
    demoBackupHint: text('برای گرفتن پشتیبان یا بازیابی اطلاعات به دفتر شخصی برگرد.', 'Switch to your personal ledger to back up or restore your data.'),
    backup: text('دریافت پشتیبان', 'Save backup'),
    restore: text('بازیابی پشتیبان', 'Restore backup'),
    display: text('نمایش', 'Display'),
    motion: text('حرکت سیاره و انیمیشن‌های رابط', 'Planet motion and interface animations'),
    pause: text('توقف حرکت', 'Pause motion'),
    play: text('فعال کردن حرکت', 'Enable motion'),
    about: text('دربارهٔ Cashify', 'About Cashify'),
    platform: text('برای ویندوز · تقویم شمسی · تومان', 'for Windows · Jalali calendar · Tomans'),
    transferBackup: text('هر دفتر روی همین دستگاه ذخیره می‌شه. برای جابه‌جایی بین دستگاه‌ها از پشتیبان استفاده کن.', 'Your ledger is stored on this device. Use a backup to move it to another device.'),
    amount: text('مبلغ', 'Amount'),
    account: text('حساب', 'Account'),
    source: text('از حساب', 'From account'),
    destination: text('به حساب', 'To account'),
    selectDestination: text('حساب مقصد رو انتخاب کن', 'Select a destination'),
    needsAccount: text('برای انتقال، از بخش حساب‌ها یک حساب دیگه اضافه کن.', 'Add another account in Accounts to make a transfer.'),
    jalaliDate: text('تاریخ شمسی', 'Jalali date'),
    note: text('یادداشت (اختیاری)', 'Note (optional)'),
    noteExample: text('مثلاً خرید هفتگی', 'e.g. Weekly groceries'),
    description: text('شرح تراکنش', 'Transaction details'),
    addEntry: text('ثبت تراکنش', 'Add transaction'),
    addAccount: text('افزودن حساب', 'Add account'),
    editEntry: text('ویرایش تراکنش', 'Edit transaction'),
    editAccount: text('ویرایش حساب', 'Edit account'),
    editGoal: text('ویرایش هدف', 'Edit goal'),
    deleteEntry: text('حذف تراکنش', 'Delete transaction'),
    deleteAccount: text('حذف حساب', 'Delete account'),
    deleteGoal: text('حذف هدف', 'Delete goal'),
    confirmEntry: text('از حذف این تراکنش مطمئنی؟', 'Delete this transaction?'),
    confirmAccount: text('از حذف این حساب مطمئنی؟', 'Delete this account?'),
    confirmGoal: text('از حذف این هدف مطمئنی؟', 'Delete this goal?'),
    accountName: text('نام حساب', 'Account name'),
    goalName: text('نام هدف', 'Goal name'),
    accountExample: text('مثلاً کارت روزمره', 'e.g. Everyday card'),
    goalExample: text('مثلاً سفر به کیش', 'e.g. Trip to Kish'),
    openingHint: text('مبلغ قبل از اولین تراکنش رو وارد کن. این عدد جزو درآمد ماه نیست.', 'Enter the balance before your first transaction. It doesn’t count as monthly income.'),
    target: text('مبلغ هدف', 'Target amount'),
    savedAmount: text('پس‌انداز فعلی', 'Saved so far'),
    savedHint: text('این مبلغ از سهم خرج روزانه کنار گذاشته می‌شه. موجودی حساب‌ها تغییر نمی‌کنه.', 'This amount is reserved before calculating your daily allowance. Your account balances stay the same.'),
    monthlyCap: text('سقف هزینهٔ ماه', 'Monthly spending cap'),
    removeCap: text('برای حذف سقف بودجه مبلغ رو صفر کن.', 'Enter zero to remove the cap.'),
    currentLedger: text('دفتر فعلی', 'Current ledger'),
    backupFile: text('فایل پشتیبان', 'Backup file'),
    unreadable: text('دفتر باز نشد.', 'Ledger unavailable.'),
    replaceHint: text('با تأیید، دفتر فعلی جایگزین می‌شه. این تغییر به‌عنوان نسخهٔ جدید ذخیره می‌شه.', 'Confirm to replace the current ledger. The restored ledger will be saved as a new version.'),
    delete: text('حذف', 'Delete'),
    deleteNow: text('حذف قطعی', 'Confirm deletion'),
    replace: text('تأیید و جایگزینی', 'Confirm and replace'),
    saveChanges: text('ذخیرهٔ تغییرات', 'Save changes'),
    back: text('برگشت', 'Back'),
    deleted: text('حذف شد', 'Deleted'),
    restored: text('دفتر بازیابی شد', 'Ledger restored'),
    saved: text('ذخیره شد', 'Saved'),
    amountFormat: text('مبلغ رو به تومان، با عدد صحیح و حداکثر ۱۵ رقم وارد کن.', 'Enter a whole amount in tomans, up to 15 digits.'),
    usedAccount: text('این حساب تراکنش داره. اول تراکنش‌هاش رو جابه‌جا یا حذف کن.', 'This account has transactions. Move or delete them first.'),
    futureDate: text('تاریخ تراکنش نباید بعد از امروز باشه.', 'The transaction date can’t be in the future.'),
    badFile: text('ساختار فایل با نسخهٔ فعلی Cashify سازگار نیست.', 'This file is incompatible with this version of Cashify.'),
    uniqueAccount: text('برای هر حساب یک نام جدا وارد کن.', 'Enter a unique name for each account.'),
    invalidOpening: text('موجودی اولیه باید صفر یا یک عدد صحیح مثبت باشه.', 'The opening balance must be zero or a positive whole number.'),
    differentAccounts: text('حساب‌های مبدأ و مقصد باید متفاوت باشن.', 'Choose different source and destination accounts.'),
    positiveAmount: text('مبلغ باید عدد صحیح و بیشتر از صفر باشه.', 'Enter a whole amount greater than zero.'),
    invalidGoal: text('نام و مبلغ هدف رو بررسی کن. پس‌انداز نمی‌تونه از هدف بیشتر باشه.', 'Check the goal name and amounts. Savings can’t exceed the target.'),
    badCap: text('سقف بودجه معتبر نیست.', 'Enter a valid spending cap.'),
    tooLarge: text('مجموع مبالغ از محدودهٔ محاسبهٔ دقیق بالاتره.', 'The total is too large to calculate accurately.'),
    sizeLimit: text('اندازهٔ دفتر از ۳۲ مگابایت بیشتر شده.', 'The ledger exceeds the 32 MiB limit.'),
    saveFailed: text('ذخیره انجام نشد. فضای آزاد و دسترسی نوشتن رو بررسی کن.', 'Couldn’t save. Check free space and write access.'),
    afterPurchase: text('بعد از خرید', 'After purchase'),
    beforePurchase: text('قبل از خرید', 'Before purchase'),
    usage: text('مصرف بودجه', 'Budget used'),
    rotate: text('برای چرخش، سیاره رو بکش', 'Drag to rotate the planet'),
    noCap: text('بدون سقف', 'No cap'),
    reached: text('به سقف رسیدی', 'Cap reached'),
    setCap: text('تعیین سقف', 'Set cap'),
    showBalance: text('نمایش موجودی', 'Show balance'),
    hideBalance: text('پنهان کردن موجودی', 'Hide balance'),
    purchase: text('اگه بخرمش چی؟', 'What if I buy it?'),
    balance: text('موجودی کل', 'Balance'),
    totalBalance: text('موجودی کل حساب‌ها', 'Total balance'),
    daily: text('سهم امروز', 'Daily allowance'),
    handoff: text('ادامه به ثبت هزینه', 'Review expense'),
    trend: text('روند موجودی', 'Balance trend'),
    chartRange: text('بازهٔ نمودار', 'Chart range'),
    days: text('روز', 'days'),
    change: text('تغییر در این بازه', 'Change over period'),
    chartUnit: text('موجودی به تومان', 'Balance in tomans'),
    alerts: text('هشدار هزینه‌ها', 'Spending alerts'),
    categoryCaps: text('سقف هزینهٔ دسته‌ها', 'Category caps'),
    categoryHint: text('برای تعیین سقف این ماه روی دسته بزن. از ۸۰٪ به بعد هشدار می‌گیری. این سقف‌ها از سهم امروزت کم نمی‌کنن.', 'Select a category to set a cap for this month. Alerts start at 80%. Category caps don’t reduce your daily allowance.'),
    editBudget: text('ویرایش بودجه', 'Edit budget'),
    used: text('مصرف شده', 'used'),
    cap: text('سقف ماهانه', 'Monthly cap'),
    overBudget: text('بیشتر از بودجه', 'Over budget'),
    nearBudget: text('نزدیک سقف بودجه', 'Near the cap'),
    remaining: text('ماندهٔ بودجه', 'Budget left'),
    setBudgetHint: text('برای خرج‌های ماهت سقف بذار.', 'Set a monthly spending cap.'),
    setBudget: text('تعیین بودجه', 'Set budget'),
    monthlyReport: text('گزارش ماهانه', 'Monthly report'),
    monthlyNet: text('خالص ماه', 'Net this month'),
    breakdown: text('سهم دسته‌ها', 'By category'),
    noCategory: text('تراکنشی در این دسته ثبت نکردی.', 'No transactions in this category.'),
    sixMonths: text('مقایسهٔ شش ماه', 'Six-month comparison'),
    closing: text('موجودی پایان بازه', 'Closing balance'),
    previousMonth: text('ماه قبل', 'Previous month'),
    nextMonth: text('ماه بعد', 'Next month'),
    closeCalendar: text('بستن تقویم', 'Close calendar'),
    calendar: text('تقویم مالی', 'Spending calendar'),
    peak: text('پرخرج‌ترین روز', 'Highest spending day'),
    noSpending: text('این ماه هزینه‌ای ثبت نکردی.', 'No expenses this month.'),
    dayEntries: text('تراکنش‌های این روز', 'View transactions'),
  }
  return {
    language, en, dir: text('rtl', 'ltr'), t, text, fmt, digits, percent, money, unit, types,
    months, weekdays, monthName, dateText, usageText, group: text('٬', ','),
    categoryName: (key: string) => en ? englishCategories[key] ?? key : key,
    entriesCount: (n: number) => count(n, 'تراکنش', 'transaction'),
    accountsCount: (n: number) => count(n, 'حساب', 'account'),
    goalsCount: (n: number) => count(n, 'هدف', 'goal'),
    capsCount: (n: number) => count(n, 'سقف هزینه', 'spending cap'),
    budgetTitle: (name: string) => text(`بودجهٔ ${name}`, `${name} budget`),
    progress: (value: number, target: number) => `${fmt(value)} ${text('از', 'of')} ${money(target)}`,
    capStatus: (limit: number, spent: number) => spent === limit ? t.reached :
      `${money(Math.abs(limit - spent))} ${spent > limit ? text('بیشتر از سقف', 'over the cap') : text('مونده', 'left')}`,
  }
}

export const locales = { fa: makeLocale('fa'), en: makeLocale('en') }
export type Message = keyof typeof locales.fa.t

// Resolve errors at render time, including ones still on screen when the language changes.
export class LedgerError extends Error {
  key: Message
  constructor(key: Message) {
    super(locales.fa.t[key])
    this.key = key
  }
}
