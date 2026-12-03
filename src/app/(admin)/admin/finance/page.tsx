'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

type Currency='TOMAN'|'USDT';
type AccountType='bank'|'cash'|'crypto_wallet';
type Account={_id:string;name:string;type:AccountType;currency:Currency;openingBalance:string;isActive:boolean;bankName?:string;cardNumber?:string;walletAddress?:string;network?:string};
type Balance={_id:string;name:string;type:AccountType;currency:Currency;balance:string};
type Transaction={_id:string;type:'income'|'expense'|'refund'|'adjustment';amount:string;currency:Currency;category:string;note:string;occurredAt:string;account:{name:string;type:AccountType;currency:Currency}};
type AccountForm={name:string;type:AccountType;currency:Currency;bankName:string;accountHolder:string;cardNumber:string;iban:string;walletAddress:string;network:string;openingBalance:string};
type TransactionForm={accountId:string;type:'income'|'expense'|'refund';amount:string;currency:Currency;category:string;note:string};
const accountEmpty:AccountForm={name:'',type:'bank',currency:'TOMAN',bankName:'',accountHolder:'',cardNumber:'',iban:'',walletAddress:'',network:'',openingBalance:'0'};
const transactionEmpty:TransactionForm={accountId:'',type:'expense',amount:'',currency:'TOMAN',category:'',note:''};
const field='block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55';
const input='h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white';
const nf=new Intl.NumberFormat('fa-IR');
const money=(value:string,currency:Currency)=>currency==='TOMAN'?nf.format(BigInt(value))+' تومان':value+' USDT';
const accountTypes:Record<AccountType,string>={bank:'حساب بانکی',cash:'صندوق نقدی',crypto_wallet:'کیف پول رمزارز'};

export default function FinancePage(){
  const request=useRequestClient();
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [balances,setBalances]=useState<Balance[]>([]);
  const [transactions,setTransactions]=useState<Transaction[]>([]);
  const [loading,setLoading]=useState(true);
  const [dialog,setDialog]=useState<'account'|'transaction'|null>(null);
  const [mounted,setMounted]=useState(false);
  const [saving,setSaving]=useState(false);
  const [error,setError]=useState('');
  const [accountForm,setAccountForm]=useState<AccountForm>(accountEmpty);
  const [transactionForm,setTransactionForm]=useState<TransactionForm>(transactionEmpty);
  const [currencyFilter,setCurrencyFilter]=useState<'all'|Currency>('all');
  useEffect(()=>setMounted(true),[]);

  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const [a,b,t]=await Promise.all([
        request<Account[]>({url:'/api/admin/finance/accounts',errorTitle:'دریافت حساب‌های مالی'}),
        request<Balance[]>({url:'/api/admin/finance/summary',errorTitle:'دریافت مانده حساب‌ها'}),
        request<Transaction[]>({url:'/api/admin/finance/transactions?page=1&limit=30&status=confirmed',errorTitle:'دریافت گردش مالی'}),
      ]);
      setAccounts(a?.data??[]);setBalances(b?.data??[]);setTransactions(t?.data??[]);setError('');
    }catch(reason){setError(reason instanceof Error?reason.message:'دریافت اطلاعات مالی ناموفق بود');}
    finally{setLoading(false);}
  },[request]);
  useEffect(()=>{void load();},[load]);

  const visibleBalances=useMemo(()=>currencyFilter==='all'?balances:balances.filter((item)=>item.currency===currencyFilter),[balances,currencyFilter]);
  const activeAccounts=accounts.filter((account)=>account.isActive);

  function openAccount(){setAccountForm(accountEmpty);setError('');setDialog('account');}
  function openTransaction(){
    const first=activeAccounts[0];
    setTransactionForm({...transactionEmpty,accountId:first?._id??'',currency:first?.currency??'TOMAN'});
    setError('');setDialog('transaction');
  }

  async function submitAccount(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError('');
    try{
      await request({method:'post',url:'/api/admin/finance/accounts',data:accountForm,errorTitle:'ثبت حساب مالی'});
      setDialog(null);await load();
    }catch(reason){setError(reason instanceof Error?reason.message:'ثبت حساب مالی ناموفق بود');}
    finally{setSaving(false);}
  }

  async function submitTransaction(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();setSaving(true);setError('');
    try{
      await request({method:'post',url:'/api/admin/finance/transactions',data:transactionForm,errorTitle:'ثبت تراکنش مالی'});
      setDialog(null);await load();
    }catch(reason){setError(reason instanceof Error?reason.message:'ثبت تراکنش مالی ناموفق بود');}
    finally{setSaving(false);}
  }

  return <div dir="rtl" className="space-y-7">
    <header className="relative overflow-hidden rounded-[26px] border border-[#e7e1d7] bg-[#faf8f3] px-5 py-7 dark:border-white/10 dark:bg-[#1b2021] sm:px-8 sm:py-8">
      <div className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-[#ff5a1f]/10"/>
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="mb-4 text-[10px] font-semibold text-[#9a9286] dark:text-white/40">عملیات فروشگاه / مدیریت پول</p><h1 className="text-2xl font-black text-[#202326] dark:text-[#f3f0e9] sm:text-[30px]">مدیریت مالی</h1><p className="mt-3 max-w-xl text-xs leading-7 text-[#77766f] dark:text-white/50">ثبت دریافت‌ها، هزینه‌ها و گردش حساب‌ها. این بخش حسابداری دوطرفه نیست و مانده‌ها بر اساس تراکنش‌های تأییدشده محاسبه می‌شوند.</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" onClick={openAccount} className="inline-flex h-11 items-center gap-2 rounded-xl border border-[#ded9cf] bg-white px-4 text-xs font-bold text-[#525854] hover:border-[#ffb69b] hover:text-[#e9541d] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/70"><AppIcon name="plus" size={15}/>حساب جدید</button><button type="button" onClick={openTransaction} disabled={!activeAccounts.length} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#ff5a1f] px-4 text-xs font-bold text-white shadow-lg shadow-[#ff5a1f]/20 hover:bg-[#ed4d15] disabled:opacity-40"><AppIcon name="plus" size={15}/>ثبت تراکنش</button></div>
      </div>
    </header>

    {error&&!dialog&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
    <section className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3"><div><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">مانده حساب‌ها</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">موجودی افتتاحیه + دریافت‌های تأییدشده − پرداخت‌ها و بازپرداخت‌ها</p></div><div className="flex gap-1 rounded-xl bg-[#eeece6] p-1 dark:bg-white/[0.05]"><button type="button" onClick={()=>setCurrencyFilter('all')} className={currencyFilter==='all'?'rounded-lg bg-white px-3 py-2 text-[10px] font-bold shadow-sm dark:bg-white/10':'rounded-lg px-3 py-2 text-[10px] text-[#85837c]'}>همه</button><button type="button" onClick={()=>setCurrencyFilter('TOMAN')} className={currencyFilter==='TOMAN'?'rounded-lg bg-white px-3 py-2 text-[10px] font-bold shadow-sm dark:bg-white/10':'rounded-lg px-3 py-2 text-[10px] text-[#85837c]'}>تومان</button><button type="button" onClick={()=>setCurrencyFilter('USDT')} className={currencyFilter==='USDT'?'rounded-lg bg-white px-3 py-2 text-[10px] font-bold shadow-sm dark:bg-white/10':'rounded-lg px-3 py-2 text-[10px] text-[#85837c]'}>USDT</button></div></div>
      {loading?<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{[1,2,3].map((i)=><div key={i} className="h-32 animate-pulse rounded-2xl bg-[#eeece6] dark:bg-white/[0.04]"/>)}</div>:visibleBalances.length===0?<div className="rounded-2xl border border-dashed border-[#d9d4ca] px-6 py-12 text-center dark:border-white/10"><AppIcon name="layers" size={26} className="mx-auto text-[#aaa69c]"/><p className="mt-3 text-xs font-bold dark:text-white">حساب مالی ثبت نشده است</p><button type="button" onClick={openAccount} className="mt-3 text-[10px] font-bold text-[#ff5a1f]">ثبت اولین حساب</button></div>:<div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{visibleBalances.map((balance)=><article key={balance._id} className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] text-[#929087] dark:text-white/40">{accountTypes[balance.type]}</p><h3 className="mt-1 text-sm font-extrabold text-[#252a2d] dark:text-white">{balance.name}</h3></div><span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#f3f0e9] text-[#555b5a] dark:bg-white/[0.06] dark:text-white/60"><AppIcon name={balance.type==='crypto_wallet'?'box':balance.type==='cash'?'activity':'layers'} size={17}/></span></div><strong className="mt-5 block text-2xl font-black tabular-nums text-[#202326] dark:text-white">{money(balance.balance,balance.currency)}</strong></article>)}</div>}
    </section>

    <section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]">
      <div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">آخرین گردش‌های مالی</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">فقط تراکنش‌های تأییدشده در این فهرست نمایش داده می‌شوند.</p></div>
      {loading?<div className="space-y-3 p-5">{[1,2,3].map((i)=><div key={i} className="h-14 animate-pulse rounded-lg bg-[#f2f1ed] dark:bg-white/[0.04]"/>)}</div>:transactions.length===0?<div className="px-6 py-14 text-center text-xs text-[#96938b] dark:text-white/40">هنوز تراکنشی ثبت نشده است.</div>:<div className="overflow-x-auto"><table className="w-full min-w-[700px] text-right"><thead className="bg-[#f6f4ef] text-[10px] text-[#8d8a82] dark:bg-white/[0.03] dark:text-white/40"><tr><th className="px-5 py-3">شرح</th><th className="px-4 py-3">حساب</th><th className="px-4 py-3">نوع</th><th className="px-4 py-3">مبلغ</th><th className="px-4 py-3">تاریخ</th></tr></thead><tbody className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{transactions.map((item)=><tr key={item._id}><td className="px-5 py-4"><p className="text-xs font-bold text-[#303638] dark:text-white">{item.category}</p><p className="mt-1 text-[9px] text-[#96938b] dark:text-white/40">{item.note}</p></td><td className="px-4 py-4 text-xs text-[#555b58] dark:text-white/65">{item.account?.name}</td><td className="px-4 py-4 text-[10px]">{item.type==='income'?'دریافت':item.type==='expense'?'هزینه':item.type==='refund'?'بازپرداخت':'اصلاح'}</td><td className={item.type==='income'?'px-4 py-4 text-xs font-bold text-emerald-700 dark:text-emerald-300':'px-4 py-4 text-xs font-bold text-rose-600 dark:text-rose-300'}>{item.type==='income'?'+':'−'} {money(item.amount,item.currency)}</td><td className="px-4 py-4 text-[10px] text-[#85837c] dark:text-white/45">{new Date(item.occurredAt).toLocaleDateString('fa-IR')}</td></tr>)}</tbody></table></div>}
    </section>

    {mounted&&dialog&&createPortal(<div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#111416]/65 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(e)=>{if(e.target===e.currentTarget&&!saving)setDialog(null);}}>
      {dialog==='account'?<form onSubmit={submitAccount} dir="rtl" className="my-auto w-full max-w-xl overflow-hidden rounded-[22px] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
        <div className="border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10"><p className="text-[10px] font-semibold text-[#f05a25]">زیرساخت مالی</p><h2 className="mt-1 text-lg font-black">افزودن حساب مالی</h2></div>
        <div className="grid gap-4 px-5 py-6 sm:grid-cols-2">
          <label className={field}>نام حساب<input required value={accountForm.name} onChange={(e)=>setAccountForm(v=>({...v,name:e.target.value}))} className={input}/></label>
          <label className={field}>نوع حساب<select value={accountForm.type} onChange={(e)=>setAccountForm(v=>({...v,type:e.target.value as AccountType,currency:e.target.value==='crypto_wallet'?'USDT':v.currency}))} className={input}><option value="bank">حساب بانکی</option><option value="cash">صندوق نقدی</option><option value="crypto_wallet">کیف پول رمزارز</option></select></label>
          <label className={field}>واحد پول<select value={accountForm.currency} onChange={(e)=>setAccountForm(v=>({...v,currency:e.target.value as Currency}))} className={input}><option value="TOMAN">تومان</option><option value="USDT">USDT</option></select></label>
          <label className={field}>موجودی افتتاحیه<input required value={accountForm.openingBalance} onChange={(e)=>setAccountForm(v=>({...v,openingBalance:e.target.value}))} className={input} dir="ltr" placeholder={accountForm.currency==='TOMAN'?'25000000':'125.50'}/></label>
          {accountForm.type==='bank'&&<>
            <label className={field}>نام بانک<input value={accountForm.bankName} onChange={(e)=>setAccountForm(v=>({...v,bankName:e.target.value}))} className={input}/></label>
            <label className={field}>صاحب حساب<input value={accountForm.accountHolder} onChange={(e)=>setAccountForm(v=>({...v,accountHolder:e.target.value}))} className={input}/></label>
            <label className={field}>شماره کارت<input value={accountForm.cardNumber} onChange={(e)=>setAccountForm(v=>({...v,cardNumber:e.target.value}))} className={input} dir="ltr"/></label>
            <label className={field}>شماره شبا<input value={accountForm.iban} onChange={(e)=>setAccountForm(v=>({...v,iban:e.target.value}))} className={input} dir="ltr"/></label>
          </>}
          {accountForm.type==='crypto_wallet'&&<>
            <label className={field}>شبکه<input required value={accountForm.network} onChange={(e)=>setAccountForm(v=>({...v,network:e.target.value.toUpperCase()}))} className={input}/></label>
            <label className={field+' sm:col-span-2'}>آدرس کیف پول<input required value={accountForm.walletAddress} onChange={(e)=>setAccountForm(v=>({...v,walletAddress:e.target.value}))} className={input} dir="ltr"/></label>
          </>}
          {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" onClick={()=>setDialog(null)} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs dark:border-white/10">انصراف</button><button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving?'در حال ذخیره...':'ثبت حساب'}</button></div>
      </form>:<form onSubmit={submitTransaction} dir="rtl" className="my-auto w-full max-w-xl overflow-hidden rounded-[22px] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
        <div className="border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10"><p className="text-[10px] font-semibold text-[#f05a25]">گردش حساب</p><h2 className="mt-1 text-lg font-black">ثبت تراکنش مالی</h2><p className="mt-1 text-[10px] text-[#96938b]">تراکنش پس از ثبت، قطعی و در سابقه مالی نگهداری می‌شود.</p></div>
        <div className="grid gap-4 px-5 py-6 sm:grid-cols-2">
          <label className={field+' sm:col-span-2'}>حساب مالی<select required value={transactionForm.accountId} onChange={(e)=>{const account=activeAccounts.find((a)=>a._id===e.target.value);setTransactionForm(v=>({...v,accountId:e.target.value,currency:account?.currency??'TOMAN'}));}} className={input}><option value="">انتخاب حساب</option>{activeAccounts.map((a)=><option key={a._id} value={a._id}>{a.name} · {a.currency}</option>)}</select></label>
          <label className={field}>نوع تراکنش<select value={transactionForm.type} onChange={(e)=>setTransactionForm(v=>({...v,type:e.target.value as TransactionForm['type']}))} className={input}><option value="income">دریافت وجه</option><option value="expense">هزینه</option><option value="refund">بازپرداخت</option></select></label>
          <label className={field}>مبلغ ({transactionForm.currency==='TOMAN'?'تومان':'USDT'})<input required value={transactionForm.amount} onChange={(e)=>setTransactionForm(v=>({...v,amount:e.target.value}))} className={input} dir="ltr" placeholder={transactionForm.currency==='TOMAN'?'2500000':'25.50'}/></label>
          <label className={field}>دسته‌بندی<input required value={transactionForm.category} onChange={(e)=>setTransactionForm(v=>({...v,category:e.target.value}))} className={input} placeholder="اجاره، خرید کالا، فروش"/></label>
          <label className={field+' sm:col-span-2'}>توضیحات<input required minLength={3} value={transactionForm.note} onChange={(e)=>setTransactionForm(v=>({...v,note:e.target.value}))} className={input}/></label>
          {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" onClick={()=>setDialog(null)} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs dark:border-white/10">انصراف</button><button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving?'در حال ثبت...':'ثبت قطعی تراکنش'}</button></div>
      </form>}
    </div>,document.body)}
  </div>;
}
