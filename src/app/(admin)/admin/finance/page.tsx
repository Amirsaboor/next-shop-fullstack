'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useAdminToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';

type Currency = 'TOMAN' | 'USDT';
type AccountType = 'bank' | 'cash' | 'crypto_wallet';
type Account = { _id: string; name: string; type: AccountType; currency: Currency; openingBalance: string; isActive: boolean; bankName?: string; cardNumber?: string; walletAddress?: string; network?: string };
type Balance = { _id: string; name: string; type: AccountType; currency: Currency; balance: string };
type Transaction = {
  _id: string; type: 'income' | 'expense' | 'refund' | 'adjustment'; amount: string; currency: Currency;
  category: string; note: string; counterpartyName?: string; status: 'pending' | 'confirmed' | 'cancelled';
  occurredAt: string; confirmedAt?: string | null; account: { name: string; type: AccountType; currency: Currency } | null;
  orderId?: string; orderNumber?: string; customerName?: string; customerMobile?: string; paymentMethodName?: string; paymentMethodType?: string;
};
type OrderPreview = {
  _id: string; orderNumber: string; status: string; createdAt: string; total: number; subtotal: number; shippingCost: number; discount: number;
  currency: Currency; customerNote: string; shippingMethod?: { name: string; estimatedMinDays: number | null; estimatedMaxDays: number | null } | null;
  user: { firstName: string; lastName: string; mobile: string; email: string } | null;
  shippingAddress: { recipientName: string; mobile: string; province: string; city: string; address: string; postalCode: string };
  items: Array<{ name: string; productCode: string; quantity: number; unitPrice: number; lineTotal: number }>;
  payment: { status: string; provider: string; paidAt: string | null };
};
type Obligations = {
  receivables: Array<{ orderId: string; orderNumber: string; customerName: string; customerMobile: string; amount: string; currency: Currency; paymentMethod: string; createdAt: string; status: string }>;
  payables: Array<{ _id: string; counterpartyName: string; category: string; amount: string; currency: Currency; note: string; dueAt: string | null; account: { name: string } | null }>;
};
type AccountForm = { name: string; type: AccountType; currency: Currency; bankName: string; accountHolder: string; cardNumber: string; iban: string; walletAddress: string; network: string; openingBalance: string };
type TransactionForm = { accountId: string; type: 'income' | 'expense' | 'refund'; amount: string; currency: Currency; category: string; counterpartyName: string; status: 'pending' | 'confirmed'; dueAt: string; note: string };

const accountEmpty: AccountForm = { name: '', type: 'bank', currency: 'TOMAN', bankName: '', accountHolder: '', cardNumber: '', iban: '', walletAddress: '', network: '', openingBalance: '0' };
const transactionEmpty: TransactionForm = { accountId: '', type: 'expense', amount: '', currency: 'TOMAN', category: '', counterpartyName: '', status: 'confirmed', dueAt: '', note: '' };
const field = 'block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55';
const input = 'h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white';
const nf = new Intl.NumberFormat('fa-IR');
const money = (value: string | number, currency: Currency | string) => currency === 'TOMAN' ? nf.format(BigInt(String(value))) + ' تومان' : String(value) + ' USDT';
const accountTypes: Record<AccountType, string> = { bank: 'حساب بانکی', cash: 'صندوق نقدی', crypto_wallet: 'کیف پول رمزارز' };
const paymentTypeLabels: Record<string, string> = { cod: 'پرداخت در محل', online: 'پرداخت آنلاین', bank_transfer: 'کارت‌به‌کارت / واریز بانکی', crypto: 'رمزارز', other: 'متفرقه' };
const orderStatusLabels: Record<string, string> = { pending_payment: 'در انتظار پرداخت', paid: 'پرداخت‌شده', processing: 'در حال پردازش', shipped: 'ارسال‌شده', delivered: 'تحویل‌شده', cancelled: 'لغوشده', refunded: 'مرجوع‌شده' };

export default function FinancePage() {
  const request = useRequestClient();
  const showToast = useAdminToast();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [balances, setBalances] = useState<Balance[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [obligations, setObligations] = useState<Obligations>({ receivables: [], payables: [] });
  const [activeTab, setActiveTab] = useState<'receipts' | 'expenses' | 'obligations'>('receipts');
  const [currencyFilter, setCurrencyFilter] = useState<'all' | Currency>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dialog, setDialog] = useState<'account' | 'transaction' | null>(null);
  const [mounted, setMounted] = useState(false);
  const [error, setError] = useState('');
  const [accountForm, setAccountForm] = useState<AccountForm>(accountEmpty);
  const [transactionForm, setTransactionForm] = useState<TransactionForm>(transactionEmpty);
  const [viewingOrder, setViewingOrder] = useState<OrderPreview | null>(null);
  const [orderLoading, setOrderLoading] = useState(false);

  useEffect(() => setMounted(true), []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [accountResponse, balanceResponse, transactionResponse, obligationResponse] = await Promise.all([
        request<Account[]>({ url: '/api/admin/finance/accounts', errorTitle: 'دریافت حساب‌های مالی' }),
        request<Balance[]>({ url: '/api/admin/finance/summary', errorTitle: 'دریافت مانده حساب‌ها' }),
        request<Transaction[]>({ url: '/api/admin/finance/transactions?page=' + page + '&limit=20&status=all', errorTitle: 'دریافت گردش مالی' }),
        request<Obligations>({ url: '/api/admin/finance/obligations', errorTitle: 'دریافت بدهکاران و بستانکاران' }),
      ]);
      setAccounts(accountResponse?.data ?? []);
      setBalances(balanceResponse?.data ?? []);
      setTransactions(transactionResponse?.data ?? []);
      const pagination = transactionResponse?.pagination as { totalPages?: number } | undefined;
      setTotalPages(Number(pagination?.totalPages ?? 1));
      setObligations(obligationResponse?.data ?? { receivables: [], payables: [] });
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'دریافت اطلاعات مالی ناموفق بود.';
      setError(message);
      showToast('error', 'دریافت اطلاعات مالی ناموفق بود', message);
    } finally {
      setLoading(false);
    }
  }, [request, page, showToast]);

  useEffect(() => { void load(); }, [load]);

  const activeAccounts = accounts.filter((account) => account.isActive);
  const visibleBalances = useMemo(() => currencyFilter === 'all' ? balances : balances.filter((item) => item.currency === currencyFilter), [balances, currencyFilter]);
  const visibleReceivables = obligations.receivables.filter((item) => currencyFilter === 'all' || item.currency === currencyFilter);
  const visiblePayables = obligations.payables.filter((item) => currencyFilter === 'all' || item.currency === currencyFilter);
  const visibleTransactions = useMemo(() => transactions.filter((item) => {
    const matchesCurrency = currencyFilter === 'all' || item.currency === currencyFilter;
    const query = search.trim().toLocaleLowerCase('fa-IR');
    const matchesSearch = !query || [item.orderNumber, item.customerName, item.customerMobile, item.category, item.counterpartyName, item.note, item.paymentMethodName]
      .some((value) => value?.toLocaleLowerCase('fa-IR').includes(query));
    const matchesTab = activeTab === 'receipts'
      ? item.type === 'income' && item.status === 'confirmed'
      : activeTab === 'expenses'
        ? item.type === 'expense' || item.type === 'refund'
        : false;
    return matchesCurrency && matchesSearch && matchesTab;
  }), [transactions, currencyFilter, search, activeTab]);

  const receivableTotal = obligations.receivables.reduce((sum, item) => sum + (item.currency === 'TOMAN' ? BigInt(item.amount) : 0n), 0n);
  const payableTotal = obligations.payables.reduce((sum, item) => sum + (item.currency === 'TOMAN' ? BigInt(item.amount) : 0n), 0n);
  const receivableUsdt = obligations.receivables.filter((item) => item.currency === 'USDT').reduce((sum, item) => sum + Number(item.amount), 0);
  const payableUsdt = obligations.payables.filter((item) => item.currency === 'USDT').reduce((sum, item) => sum + Number(item.amount), 0);

  function openAccount() { setAccountForm(accountEmpty); setError(''); setDialog('account'); }
  function openTransaction() {
    const first = activeAccounts[0];
    setTransactionForm({ ...transactionEmpty, accountId: first?._id ?? '', currency: first?.currency ?? 'TOMAN' });
    setError('');
    setDialog('transaction');
  }

  async function viewOrder(orderId?: string) {
    if (!orderId || orderLoading) return;
    setOrderLoading(true);
    try {
      const response = await request<OrderPreview>({ url: '/api/admin/orders/' + orderId, errorTitle: 'دریافت سفارش مرتبط' });
      if (!response?.data) throw new Error('اطلاعات سفارش دریافت نشد.');
      setViewingOrder(response.data);
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'نمایش سفارش ناموفق بود.';
      showToast('error', 'سفارش باز نشد', message);
    } finally {
      setOrderLoading(false);
    }
  }

  async function settlePayable(id: string) {
    if (saving) return;
    setSaving(true);
    try {
      const response = await request({ method: 'patch', url: '/api/admin/finance/transactions/' + id, errorTitle: 'ثبت پرداخت هزینه' });
      if (!response?.success) throw new Error('سرور نتیجه پرداخت هزینه را تأیید نکرد.');
      showToast('success', 'پرداخت هزینه ثبت شد', 'مانده حساب و فهرست تعهدات به‌روزرسانی شد.');
      await load();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'ثبت تسویه هزینه ناموفق بود.';
      showToast('error', 'ثبت تسویه ناموفق بود', message);
    } finally {
      setSaving(false);
    }
  }

  async function submitAccount(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const response = await request({ method: 'post', url: '/api/admin/finance/accounts', data: accountForm, errorTitle: 'ثبت حساب مالی' });
      if (!response?.success) throw new Error('سرور ایجاد حساب مالی را تأیید نکرد.');
      setDialog(null);
      showToast('success', 'حساب مالی ایجاد شد');
      await load();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'ثبت حساب مالی ناموفق بود.';
      setError(message);
      showToast('error', 'ثبت حساب مالی ناموفق بود', message);
    } finally {
      setSaving(false);
    }
  }

  async function submitTransaction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    try {
      const response = await request({
        method: 'post',
        url: '/api/admin/finance/transactions',
        data: { ...transactionForm, dueAt: transactionForm.dueAt ? new Date(transactionForm.dueAt + 'T12:00:00').toISOString() : undefined },
        errorTitle: 'ثبت تراکنش مالی',
      });
      if (!response?.success) throw new Error('سرور ثبت تراکنش مالی را تأیید نکرد.');
      setDialog(null);
      showToast('success', 'تراکنش مالی ثبت شد');
      await load();
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : 'ثبت تراکنش مالی ناموفق بود.';
      setError(message);
      showToast('error', 'ثبت تراکنش ناموفق بود', message);
    } finally {
      setSaving(false);
    }
  }

  const modalLayer = mounted && (dialog || viewingOrder) ? createPortal(
    <div className="fixed inset-0 z-[130] flex items-center justify-center overflow-y-auto bg-[#111416]/65 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(event) => { if (event.target === event.currentTarget && !saving && !orderLoading) { setDialog(null); setViewingOrder(null); } }}>
      {viewingOrder ? (
        <section dir="rtl" className="my-auto max-h-[92vh] w-full max-w-3xl overflow-hidden rounded-[24px] border border-[#e7e2d9] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:border-white/10 dark:bg-[#1b2021] dark:text-white">
          <header className="flex items-start justify-between gap-3 border-b border-[#e9e5dd] px-5 py-4 dark:border-white/10">
            <div><p className="text-[10px] font-bold text-[#ff5a1f]">سفارش مرتبط با تراکنش</p><h2 className="mt-1 text-lg font-black">{viewingOrder.orderNumber}</h2><p className="mt-1 text-[10px] text-[#92938b]">{new Date(viewingOrder.createdAt).toLocaleString('fa-IR')}</p></div>
            <button type="button" onClick={() => setViewingOrder(null)} className="rounded-lg p-2 text-[#92938b] hover:bg-black/5 dark:hover:bg-white/10"><AppIcon name="close"/></button>
          </header>
          <div className="max-h-[calc(92vh-76px)] space-y-4 overflow-y-auto p-5">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-4 dark:bg-white/[0.04]"><p className="text-[9px] text-[#92938b]">مشتری</p><b className="mt-2 block text-xs">{viewingOrder.user ? [viewingOrder.user.firstName, viewingOrder.user.lastName].filter(Boolean).join(' ') : 'کاربر حذف‌شده'}</b><p className="mt-1 text-[10px] text-[#92938b]">{viewingOrder.user?.mobile ?? viewingOrder.shippingAddress.mobile}</p></div>
              <div className="rounded-xl bg-white p-4 dark:bg-white/[0.04]"><p className="text-[9px] text-[#92938b]">وضعیت سفارش / پرداخت</p><b className="mt-2 block text-xs">{orderStatusLabels[viewingOrder.status] ?? viewingOrder.status}</b><p className="mt-1 text-[10px] text-[#92938b]">{viewingOrder.payment.status === 'paid' ? 'پرداخت موفق' : 'پرداخت تأیید نشده'}</p></div>
            </div>
            <section className="rounded-xl bg-white p-4 dark:bg-white/[0.04]"><h3 className="text-xs font-bold">اقلام سفارش</h3><div className="mt-3 divide-y divide-[#eeeae2] dark:divide-white/10">{viewingOrder.items.map((item, index) => <div key={index} className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"><div><p className="text-[11px] font-bold">{item.name}</p><p className="mt-1 text-[9px] text-[#92938b]">{item.productCode} · {nf.format(item.quantity)} عدد</p></div><b className="text-[10px]">{money(item.lineTotal, viewingOrder.currency)}</b></div>)}</div></section>
            <section className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-xl bg-white p-4 dark:bg-white/[0.04]"><h3 className="text-xs font-bold">نشانی تحویل</h3><p className="mt-2 text-[10px] font-bold">{viewingOrder.shippingAddress.recipientName}</p><p className="mt-1 text-[10px] text-[#92938b]">{viewingOrder.shippingAddress.mobile}</p><p className="mt-2 text-[10px] leading-6 text-[#777a78] dark:text-white/60">{viewingOrder.shippingAddress.province}، {viewingOrder.shippingAddress.city}، {viewingOrder.shippingAddress.address}</p></div>
              <div className="rounded-xl bg-white p-4 dark:bg-white/[0.04]"><h3 className="text-xs font-bold">خلاصه مبلغ</h3><div className="mt-3 space-y-2 text-[10px]"><p className="flex justify-between"><span>محصولات</span><b>{money(viewingOrder.subtotal, viewingOrder.currency)}</b></p><p className="flex justify-between"><span>روش ارسال</span><b>{viewingOrder.shippingMethod?.name ?? 'ثبت نشده'}</b></p><p className="flex justify-between"><span>زمان تخمینی</span><b>{viewingOrder.shippingMethod?.estimatedMinDays && viewingOrder.shippingMethod.estimatedMaxDays ? `${viewingOrder.shippingMethod.estimatedMinDays} تا ${viewingOrder.shippingMethod.estimatedMaxDays} روز` : '—'}</b></p><p className="flex justify-between"><span>ارسال</span><b>{money(viewingOrder.shippingCost, viewingOrder.currency)}</b></p><p className="flex justify-between"><span>تخفیف</span><b>{money(viewingOrder.discount, viewingOrder.currency)}</b></p><p className="flex justify-between border-t border-[#eeeae2] pt-2 text-xs"><b>مبلغ نهایی</b><b className="text-[#ff5a1f]">{money(viewingOrder.total, viewingOrder.currency)}</b></p></div></div>
            </section>
          </div>
        </section>
      ) : dialog === 'account' ? (
        <form onSubmit={submitAccount} dir="rtl" className="my-auto w-full max-w-xl overflow-hidden rounded-[22px] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
          <div className="border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10"><p className="text-[10px] font-semibold text-[#f05a25]">زیرساخت مالی</p><h2 className="mt-1 text-lg font-black">افزودن حساب مالی</h2></div>
          <div className="grid gap-4 px-5 py-6 sm:grid-cols-2">
            <label className={field}>نام حساب<input required value={accountForm.name} onChange={(event) => setAccountForm((value) => ({ ...value, name: event.target.value }))} className={input}/></label>
            <label className={field}>نوع حساب<select value={accountForm.type} onChange={(event) => setAccountForm((value) => ({ ...value, type: event.target.value as AccountType, currency: event.target.value === 'crypto_wallet' ? 'USDT' : value.currency }))} className={input}><option value="bank">حساب بانکی</option><option value="cash">صندوق نقدی</option><option value="crypto_wallet">کیف پول رمزارز</option></select></label>
            <label className={field}>واحد پول<select value={accountForm.currency} onChange={(event) => setAccountForm((value) => ({ ...value, currency: event.target.value as Currency }))} className={input}><option value="TOMAN">تومان</option><option value="USDT">USDT</option></select></label>
            <label className={field}>موجودی افتتاحیه<input required value={accountForm.openingBalance} onChange={(event) => setAccountForm((value) => ({ ...value, openingBalance: event.target.value }))} className={input} dir="ltr"/></label>
            {accountForm.type === 'bank' && <><label className={field}>نام بانک<input value={accountForm.bankName} onChange={(event) => setAccountForm((value) => ({ ...value, bankName: event.target.value }))} className={input}/></label><label className={field}>صاحب حساب<input value={accountForm.accountHolder} onChange={(event) => setAccountForm((value) => ({ ...value, accountHolder: event.target.value }))} className={input}/></label><label className={field}>شماره کارت<input value={accountForm.cardNumber} onChange={(event) => setAccountForm((value) => ({ ...value, cardNumber: event.target.value }))} className={input} dir="ltr"/></label><label className={field}>شماره شبا<input value={accountForm.iban} onChange={(event) => setAccountForm((value) => ({ ...value, iban: event.target.value }))} className={input} dir="ltr"/></label></>}
            {accountForm.type === 'crypto_wallet' && <><label className={field}>شبکه<input required value={accountForm.network} onChange={(event) => setAccountForm((value) => ({ ...value, network: event.target.value.toUpperCase() }))} className={input}/></label><label className={field + ' sm:col-span-2'}>آدرس کیف پول<input required value={accountForm.walletAddress} onChange={(event) => setAccountForm((value) => ({ ...value, walletAddress: event.target.value }))} className={input} dir="ltr"/></label></>}
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" disabled={saving} onClick={() => setDialog(null)} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs disabled:opacity-50 dark:border-white/10">انصراف</button><button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'در حال ذخیره...' : 'ثبت حساب'}</button></div>
        </form>
      ) : (
        <form onSubmit={submitTransaction} dir="rtl" className="my-auto w-full max-w-xl overflow-hidden rounded-[22px] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
          <div className="border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10"><p className="text-[10px] font-semibold text-[#f05a25]">گردش حساب</p><h2 className="mt-1 text-lg font-black">ثبت تراکنش مالی</h2><p className="mt-1 text-[10px] text-[#96938b]">تراکنش ثبت‌شده در سوابق مالی باقی می‌ماند.</p></div>
          <div className="grid gap-4 px-5 py-6 sm:grid-cols-2">
            <label className={field + ' sm:col-span-2'}>حساب مالی<select required value={transactionForm.accountId} onChange={(event) => { const account = activeAccounts.find((item) => item._id === event.target.value); setTransactionForm((value) => ({ ...value, accountId: event.target.value, currency: account?.currency ?? 'TOMAN' })); }} className={input}><option value="">انتخاب حساب</option>{activeAccounts.map((account) => <option key={account._id} value={account._id}>{account.name} · {account.currency}</option>)}</select></label>
            <label className={field}>نوع تراکنش<select value={transactionForm.type} onChange={(event) => setTransactionForm((value) => ({ ...value, type: event.target.value as TransactionForm['type'], status: event.target.value === 'expense' ? value.status : 'confirmed' }))} className={input}><option value="income">دریافت دستی</option><option value="expense">هزینه</option><option value="refund">بازپرداخت</option></select></label>
            <label className={field}>مبلغ ({transactionForm.currency === 'TOMAN' ? 'تومان' : 'USDT'})<input required value={transactionForm.amount} onChange={(event) => setTransactionForm((value) => ({ ...value, amount: event.target.value }))} className={input} dir="ltr"/></label>
            <label className={field}>دسته‌بندی<input required value={transactionForm.category} onChange={(event) => setTransactionForm((value) => ({ ...value, category: event.target.value }))} className={input}/></label>
            {transactionForm.type === 'expense' && <><label className={field}>سررسید پرداخت<input type="date" value={transactionForm.dueAt} onChange={(event) => setTransactionForm((value) => ({ ...value, dueAt: event.target.value }))} className={input}/></label><label className={field}>طرف حساب / تأمین‌کننده<input value={transactionForm.counterpartyName} onChange={(event) => setTransactionForm((value) => ({ ...value, counterpartyName: event.target.value }))} className={input}/></label><label className={field}>وضعیت هزینه<select value={transactionForm.status} onChange={(event) => setTransactionForm((value) => ({ ...value, status: event.target.value as 'pending' | 'confirmed' }))} className={input}><option value="confirmed">پرداخت شده</option><option value="pending">پرداخت نشده (بستانکار)</option></select></label></>}
            <label className={field + ' sm:col-span-2'}>توضیحات<input required minLength={3} value={transactionForm.note} onChange={(event) => setTransactionForm((value) => ({ ...value, note: event.target.value }))} className={input}/></label>
            {error && <p role="alert" className="rounded-lg bg-rose-50 p-3 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
          </div>
          <div className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" disabled={saving} onClick={() => setDialog(null)} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs disabled:opacity-50 dark:border-white/10">انصراف</button><button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving ? 'در حال ثبت...' : 'ثبت تراکنش'}</button></div>
        </form>
      )}
    </div>,
    document.body,
  ) : null;

  return (
    <div dir="rtl" className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#e4dfd5] pb-5 dark:border-white/10 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="text-[10px] font-semibold text-[#ff5a1f]">امور مالی فروشگاه</p><h1 className="mt-2 text-2xl font-black text-[#202326] dark:text-white">مالی و حسابداری</h1><p className="mt-2 text-xs text-[#85877f] dark:text-white/45">مدیریت دریافت‌ها، هزینه‌ها، حساب‌ها و تعهدات مالی در یک نمای یکپارچه.</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" disabled={loading || saving} onClick={() => void load()} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#ded9cf] bg-white px-4 text-[10px] font-bold text-[#555b57] disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"><AppIcon name="activity" size={14}/>بروزرسانی</button><button type="button" disabled={saving} onClick={openAccount} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#ded9cf] bg-white px-4 text-[10px] font-bold disabled:opacity-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65"><AppIcon name="plus" size={14}/>حساب جدید</button><button type="button" disabled={saving || !activeAccounts.length} onClick={openTransaction} className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-[10px] font-bold text-white disabled:opacity-40"><AppIcon name="plus" size={14}/>ثبت تراکنش</button></div>
      </header>

      {error && !dialog && <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</div>}

      <section className="grid gap-3 sm:grid-cols-3">
        <article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#85877f]">دریافتنی از مشتریان</p><strong className="mt-2 block text-xl font-black text-emerald-600">{money(String(receivableTotal), 'TOMAN')}</strong><p className="mt-1 text-[9px] text-[#92938b]">{nf.format(obligations.receivables.length)} سفارش پرداخت‌نشده</p>{receivableUsdt > 0 && <p className="mt-1 text-[10px] font-bold text-emerald-600">{money(String(receivableUsdt), 'USDT')}</p>}</article>
        <article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#85877f]">پرداختنی به طرف حساب‌ها</p><strong className="mt-2 block text-xl font-black text-[#d65a35]">{money(String(payableTotal), 'TOMAN')}</strong><p className="mt-1 text-[9px] text-[#92938b]">{nf.format(obligations.payables.length)} هزینه تسویه‌نشده</p>{payableUsdt > 0 && <p className="mt-1 text-[10px] font-bold text-[#d65a35]">{money(String(payableUsdt), 'USDT')}</p>}</article>
        <article className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#85877f]">حساب‌های فعال</p><strong className="mt-2 block text-xl font-black">{nf.format(activeAccounts.length)}</strong><p className="mt-1 text-[9px] text-[#92938b]">حساب بانکی، صندوق و کیف پول</p></article>
      </section>

      <section className="space-y-3">
        <div><h2 className="text-sm font-extrabold">مانده حساب‌های فعال</h2><p className="mt-1 text-[10px] text-[#92938b]">موجودی افتتاحیه به‌علاوه دریافت‌های قطعی، منهای هزینه‌ها و بازپرداخت‌ها.</p></div>
        {loading ? <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((item) => <div key={item} className="h-24 animate-pulse rounded-2xl bg-[#eeece6] dark:bg-white/[0.04]"/>)}</div> : balances.length === 0 ? <p className="rounded-xl border border-dashed border-[#ded9cf] p-6 text-center text-[10px] text-[#92938b] dark:border-white/10">حساب مالی فعالی برای نمایش وجود ندارد.</p> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{balances.map((balance) => <article key={balance._id} className="rounded-2xl border border-[#e7e2d9] bg-white p-4 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[9px] text-[#92938b]">{accountTypes[balance.type]}</p><h3 className="mt-1 text-xs font-bold">{balance.name}</h3><strong className="mt-3 block text-lg font-black tabular-nums">{money(balance.balance, balance.currency)}</strong></article>)}</div>}
      </section>

      <section className="space-y-4">
        <div className="flex flex-col gap-3 border-b border-[#e7e2d9] pb-3 dark:border-white/10 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap gap-1">
            {([{ id: 'receipts', label: 'دریافت‌های سفارش' }, { id: 'expenses', label: 'هزینه‌ها و پرداخت‌ها' }, { id: 'obligations', label: 'بدهکاران و بستانکاران' }] as const).map((tab) => <button key={tab.id} type="button" onClick={() => setActiveTab(tab.id)} className={'rounded-lg px-4 py-2.5 text-[10px] font-bold transition ' + (activeTab === tab.id ? 'bg-[#202326] text-white dark:bg-[#ff5a1f]' : 'text-[#777a72] hover:bg-white dark:text-white/55 dark:hover:bg-white/[0.05]')}>{tab.label}</button>)}
          </div>
          <div className="flex flex-wrap gap-2"><select value={currencyFilter} onChange={(event) => setCurrencyFilter(event.target.value as 'all' | Currency)} className={input + ' w-auto'}><option value="all">همه واحدها</option><option value="TOMAN">تومان</option><option value="USDT">USDT</option></select>{activeTab !== 'obligations' && <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="جست‌وجو در تراکنش‌ها..." className={input + ' min-w-48'}/>}</div>
        </div>

        {activeTab === 'receipts' && <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#eeeae2] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-extrabold">دریافت‌های تأییدشده سفارش‌ها</h2><p className="mt-1 text-[10px] text-[#92938b]">هر دریافت به شماره سفارش و مشتری آن متصل است.</p></div>{loading ? <p className="p-8 text-center text-xs text-[#92938b]">در حال دریافت اطلاعات...</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-right"><thead className="bg-[#f6f4ef] text-[10px] text-[#85877f] dark:bg-white/[0.03]"><tr>{['سفارش','مشتری','روش پرداخت','حساب مقصد','مبلغ','تاریخ دریافت','نمایش'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#efede8] text-[#303431] dark:divide-white/[0.06] dark:text-white/80">{visibleTransactions.map((item) => <tr key={item._id}><td className="px-4 py-3 text-xs font-bold">{item.orderNumber || 'بدون سفارش'}</td><td className="px-4 py-3 text-[10px]"><p>{item.customerName || item.counterpartyName || '—'}</p><p className="mt-1 text-[#92938b]">{item.customerMobile || ''}</p></td><td className="px-4 py-3 text-[10px]">{paymentTypeLabels[item.paymentMethodType ?? ''] || item.paymentMethodName || item.category}</td><td className="px-4 py-3 text-[10px]">{item.account?.name ?? 'ثبت نشده'}</td><td className="px-4 py-3 text-xs font-bold text-emerald-600">{money(item.amount, item.currency)}</td><td className="px-4 py-3 text-[10px]">{new Date(item.confirmedAt ?? item.occurredAt).toLocaleDateString('fa-IR')}</td><td className="px-4 py-3">{item.orderId ? <button type="button" disabled={orderLoading} onClick={() => void viewOrder(item.orderId)} className="rounded-lg border border-[#e5e0d7] px-3 py-2 text-[9px] font-bold text-[#ff5a1f] disabled:opacity-40 dark:border-white/10">{orderLoading ? 'در حال دریافت...' : 'نمایش سفارش'}</button> : <span className="text-[9px] text-[#92938b]">—</span>}</td></tr>)}</tbody></table>{visibleTransactions.length === 0 && <p className="p-8 text-center text-[10px] text-[#92938b]">تراکنشی مطابق فیلترها پیدا نشد.</p>}</div>}</section>}

        {activeTab === 'expenses' && <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#eeeae2] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-extrabold">هزینه‌ها و پرداخت‌های فروشگاه</h2><p className="mt-1 text-[10px] text-[#92938b]">هزینه‌های پرداخت‌شده، بازپرداخت‌ها و تعهدات پرداخت‌نشده.</p></div>{loading ? <p className="p-8 text-center text-xs text-[#92938b]">در حال دریافت اطلاعات...</p> : <div className="overflow-x-auto"><table className="w-full min-w-[820px] text-right"><thead className="bg-[#f6f4ef] text-[10px] text-[#85877f] dark:bg-white/[0.03]"><tr>{['شرح','طرف حساب','حساب','مبلغ','وضعیت','عملیات'].map((label) => <th key={label} className="px-4 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#efede8] text-[#303431] dark:divide-white/[0.06] dark:text-white/80">{visibleTransactions.map((item) => <tr key={item._id}><td className="px-4 py-3"><p className="text-xs font-bold">{item.type === 'refund' ? 'بازپرداخت · ' : ''}{item.category}</p><p className="mt-1 text-[9px] text-[#92938b]">{item.note}</p></td><td className="px-4 py-3 text-[10px]">{item.counterpartyName || '—'}</td><td className="px-4 py-3 text-[10px]">{item.account?.name ?? '—'}</td><td className="px-4 py-3 text-xs font-bold text-[#d65a35]">{money(item.amount, item.currency)}</td><td className="px-4 py-3 text-[10px]">{item.status === 'pending' ? 'پرداخت‌نشده' : 'پرداخت‌شده'}</td><td className="px-4 py-3"><div className="flex items-center gap-2">{item.orderId && <button type="button" disabled={orderLoading} onClick={() => void viewOrder(item.orderId)} className="rounded-lg border border-[#e5e0d7] px-3 py-2 text-[9px] font-bold text-[#ff5a1f] disabled:opacity-40 dark:border-white/10">سفارش</button>}{item.status === 'pending' && item.type === 'expense' && <button type="button" disabled={saving} onClick={() => void settlePayable(item._id)} className="rounded-lg bg-[#fff0e9] px-3 py-2 text-[9px] font-bold text-[#d94a17] disabled:opacity-40">ثبت پرداخت</button>}</div></td></tr>)}</tbody></table>{visibleTransactions.length === 0 && <p className="p-8 text-center text-[10px] text-[#92938b]">تراکنشی مطابق فیلترها پیدا نشد.</p>}</div>}</section>}

        {activeTab === 'obligations' && <div className="grid gap-4 xl:grid-cols-2"><section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#eeeae2] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-extrabold">بدهکاران به فروشگاه</h2><p className="mt-1 text-[10px] text-[#92938b]">سفارش‌هایی که هنوز پرداخت آن‌ها تأیید نشده است.</p></div><div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{visibleReceivables.length === 0 ? <p className="p-6 text-center text-[10px] text-[#92938b]">موردی وجود ندارد.</p> : visibleReceivables.map((item) => <article key={item.orderId} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-xs">{item.customerName}</b><p className="mt-1 text-[9px] text-[#92938b]">{item.orderNumber} · {item.paymentMethod}</p><p className="mt-1 text-[9px] text-[#92938b]">{item.customerMobile}</p><button type="button" disabled={orderLoading} onClick={() => void viewOrder(item.orderId)} className="mt-2 text-[9px] font-bold text-[#ff5a1f] disabled:opacity-40">نمایش سفارش</button></div><b className="text-xs text-emerald-600">{money(item.amount, item.currency)}</b></article>)}</div></section><section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#eeeae2] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-extrabold">بستانکاران فروشگاه</h2><p className="mt-1 text-[10px] text-[#92938b]">هزینه‌هایی که ثبت شده‌اند اما هنوز پرداخت نشده‌اند.</p></div><div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{visiblePayables.length === 0 ? <p className="p-6 text-center text-[10px] text-[#92938b]">موردی وجود ندارد.</p> : visiblePayables.map((item) => <article key={item._id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-xs">{item.counterpartyName}</b><p className="mt-1 text-[9px] text-[#92938b]">{item.category} · {item.note}</p><p className="mt-1 text-[9px] text-[#92938b]">سررسید: {item.dueAt ? new Date(item.dueAt).toLocaleDateString('fa-IR') : 'تعیین نشده'}</p></div><div className="text-left"><b className="text-xs text-[#d65a35]">{money(item.amount, item.currency)}</b><button type="button" disabled={saving} onClick={() => void settlePayable(item._id)} className="mt-2 block text-[9px] font-bold text-[#ff5a1f] disabled:opacity-40">ثبت تسویه</button></div></article>)}</div></section></div>}
      </section>

      <div className="flex items-center justify-between border-t border-[#e7e2d9] pt-4 dark:border-white/10"><p className="text-[10px] text-[#92938b]">صفحه {nf.format(page)} از {nf.format(totalPages)}</p><div className="flex gap-2"><button type="button" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))} className="h-9 rounded-lg border border-[#ded9cf] px-4 text-[10px] disabled:opacity-40 dark:border-white/10">قبلی</button><button type="button" disabled={page >= totalPages || loading} onClick={() => setPage((value) => Math.min(totalPages, value + 1))} className="h-9 rounded-lg border border-[#ded9cf] px-4 text-[10px] disabled:opacity-40 dark:border-white/10">بعدی</button></div></div>

      {modalLayer}
    </div>
  );
}
