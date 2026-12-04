'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

type Currency='TOMAN'|'USDT';
type AccountType='bank'|'cash'|'crypto_wallet';
type Account={_id:string;name:string;type:AccountType;currency:Currency;openingBalance:string;isActive:boolean;bankName?:string;cardNumber?:string;walletAddress?:string;network?:string};
type Balance={_id:string;name:string;type:AccountType;currency:Currency;balance:string};
type Transaction={_id:string;type:'income'|'expense'|'refund'|'adjustment';amount:string;currency:Currency;category:string;note:string;counterpartyName?:string;status:'pending'|'confirmed'|'cancelled';occurredAt:string;confirmedAt?:string|null;account:{name:string;type:AccountType;currency:Currency}|null;orderNumber?:string;customerName?:string;customerMobile?:string;paymentMethodName?:string;paymentMethodType?:string};
type Obligations={receivables:Array<{orderId:string;orderNumber:string;customerName:string;customerMobile:string;amount:string;currency:Currency;paymentMethod:string;createdAt:string;status:string}>;payables:Array<{_id:string;counterpartyName:string;category:string;amount:string;currency:Currency;note:string;dueAt:string|null;account:{name:string}|null}>};
type AccountForm={name:string;type:AccountType;currency:Currency;bankName:string;accountHolder:string;cardNumber:string;iban:string;walletAddress:string;network:string;openingBalance:string};
type TransactionForm={accountId:string;type:'income'|'expense'|'refund';amount:string;currency:Currency;category:string;counterpartyName:string;status:'pending'|'confirmed';dueAt:string;note:string};
const accountEmpty:AccountForm={name:'',type:'bank',currency:'TOMAN',bankName:'',accountHolder:'',cardNumber:'',iban:'',walletAddress:'',network:'',openingBalance:'0'};
const transactionEmpty:TransactionForm={accountId:'',type:'expense',amount:'',currency:'TOMAN',category:'',counterpartyName:'',status:'confirmed',dueAt:'',note:''};
const field='block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55';
const input='h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white';
const nf=new Intl.NumberFormat('fa-IR');
const money=(value:string,currency:Currency)=>currency==='TOMAN'?nf.format(BigInt(value))+' تومان':value+' USDT';
const accountTypes:Record<AccountType,string>={bank:'حساب بانکی',cash:'صندوق نقدی',crypto_wallet:'کیف پول رمزارز'};
const paymentTypeLabels:Record<string,string>={cod:'پرداخت در محل',online:'پرداخت آنلاین',bank_transfer:'کارت‌به‌کارت / واریز بانکی',crypto:'رمزارز',other:'متفرقه'};

export default function FinancePage(){
  const request=useRequestClient();
  const [accounts,setAccounts]=useState<Account[]>([]);
  const [balances,setBalances]=useState<Balance[]>([]);
  const [transactions,setTransactions]=useState<Transaction[]>([]);
  const [obligations,setObligations]=useState<Obligations>({receivables:[],payables:[]});
  const [activeTab,setActiveTab]=useState<'receipts'|'expenses'|'obligations'>('receipts');
  const [chartMode,setChartMode]=useState<'bar'|'line'|'donut'|'table'|'none'>('bar');
  const [chartCurrency,setChartCurrency]=useState<Currency>('TOMAN');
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
      const [a,b,t,o]=await Promise.all([
        request<Account[]>({url:'/api/admin/finance/accounts',errorTitle:'دریافت حساب‌های مالی'}),
        request<Balance[]>({url:'/api/admin/finance/summary',errorTitle:'دریافت مانده حساب‌ها'}),
        request<Transaction[]>({url:'/api/admin/finance/transactions?page=1&limit=100&status=all',errorTitle:'دریافت گردش مالی'}),
        request<Obligations>({url:'/api/admin/finance/obligations',errorTitle:'دریافت بدهکاران و بستانکاران'}),
      ]);
      setAccounts(a?.data??[]);setBalances(b?.data??[]);setTransactions(t?.data??[]);setObligations(o?.data??{receivables:[],payables:[]});setError('');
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

  const settlePayable=async(id:string)=>{
    setSaving(true);setError('');
    try{await request({method:'patch',url:'/api/admin/finance/transactions/'+id,errorTitle:'ثبت پرداخت هزینه'});await load();}
    catch(reason){setError(reason instanceof Error?reason.message:'ثبت تسویه هزینه ناموفق بود');}
    finally{setSaving(false);}
  };
  const visibleTransactions=transactions.filter((item)=>item.currency===chartCurrency);
  const chartDays=useMemo(()=>{
    const days=Array.from({length:7},(_,index)=>{const date=new Date();date.setDate(date.getDate()-(6-index));return date;});
    return days.map((date)=>{
      const key=date.toISOString().slice(0,10);
      const daily=visibleTransactions.filter((item)=>new Date(item.confirmedAt??item.occurredAt).toISOString().slice(0,10)===key&&item.status==='confirmed');
      return {label:date.toLocaleDateString('fa-IR',{day:'numeric',month:'short'}),income:daily.filter((item)=>item.type==='income').reduce((sum,item)=>sum+Number(item.amount),0),expense:daily.filter((item)=>item.type==='expense'||item.type==='refund').reduce((sum,item)=>sum+Number(item.amount),0)};
    });
  },[visibleTransactions]);
  const chartMax=Math.max(1,...chartDays.flatMap((item)=>[item.income,item.expense]));
  const incomeTotal=chartDays.reduce((sum,item)=>sum+item.income,0);
  const expenseTotal=chartDays.reduce((sum,item)=>sum+item.expense,0);
  const chartPoints=(key:'income'|'expense')=>chartDays.map((item,index)=>(24+index*52)+','+(120-(item[key]/chartMax)*100)).join(' ');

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
      await request({method:'post',url:'/api/admin/finance/transactions',data:{...transactionForm,dueAt:transactionForm.dueAt?new Date(transactionForm.dueAt+'T12:00:00').toISOString():undefined},errorTitle:'ثبت تراکنش مالی'});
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

    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-xl border border-[#e9e5dd] bg-white p-1 dark:border-white/10 dark:bg-[#1b2021]">
          <button type="button" onClick={()=>setActiveTab('receipts')} className={activeTab==='receipts'?'rounded-lg bg-[#202326] px-4 py-2.5 text-[10px] font-bold text-white dark:bg-[#ff5a1f]':'rounded-lg px-4 py-2.5 text-[10px] text-[#77766f] dark:text-white/55'}>دریافت‌های سفارش</button>
          <button type="button" onClick={()=>setActiveTab('expenses')} className={activeTab==='expenses'?'rounded-lg bg-[#202326] px-4 py-2.5 text-[10px] font-bold text-white dark:bg-[#ff5a1f]':'rounded-lg px-4 py-2.5 text-[10px] text-[#77766f] dark:text-white/55'}>هزینه‌ها و پرداخت‌ها</button>
          <button type="button" onClick={()=>setActiveTab('obligations')} className={activeTab==='obligations'?'rounded-lg bg-[#202326] px-4 py-2.5 text-[10px] font-bold text-white dark:bg-[#ff5a1f]':'rounded-lg px-4 py-2.5 text-[10px] text-[#77766f] dark:text-white/55'}>بدهکاران و بستانکاران</button>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {activeTab!=='obligations'&&<><select value={chartCurrency} onChange={(e)=>setChartCurrency(e.target.value as Currency)} className={input+' w-auto'}><option value="TOMAN">نمودار تومان</option><option value="USDT">نمودار USDT</option></select><select value={chartMode} onChange={(e)=>setChartMode(e.target.value as typeof chartMode)} className={input+' w-auto'}><option value="bar">نمودار میله‌ای</option><option value="line">نمودار خطی</option><option value="donut">نمودار حلقه‌ای</option><option value="table">جدول روزانه</option><option value="none">بدون نمودار</option></select></>}
        </div>
      </div>

      {activeTab!=='obligations'&&chartMode!=='none'&&(
        <div className="rounded-[22px] border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]">
          <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">{activeTab==='receipts'?'روند دریافت سفارش‌ها':'روند هزینه‌های ثبت‌شده'}</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">۷ روز اخیر · فقط تراکنش‌های تأییدشده از ۱۰۰ تراکنش اخیر · {chartCurrency==='TOMAN'?'تومان':'USDT'}</p></div><div className="flex gap-3 text-[9px]"><span className="text-emerald-600">● دریافت</span><span className="text-[#ff5a1f]">● هزینه</span></div></div>
          {chartMode==='bar'&&<div className="mt-6 flex h-44 items-end justify-around gap-2 border-b border-[#e9e5dd] pb-2 dark:border-white/10">{chartDays.map((day,index)=><div key={day.label+index} className="flex h-full flex-1 items-end justify-center gap-1"><div title={'دریافت: '+day.income} className="w-3 rounded-t bg-emerald-500/80" style={{height:Math.max(day.income?4:0,day.income/chartMax*100)+'%'}}/><div title={'هزینه: '+day.expense} className="w-3 rounded-t bg-[#ff5a1f]/85" style={{height:Math.max(day.expense?4:0,day.expense/chartMax*100)+'%'}}/></div>)}</div>}
          {chartMode==='line'&&<svg viewBox="0 0 360 140" role="img" aria-label="نمودار خطی دریافت و هزینه" className="mt-5 h-44 w-full overflow-visible"><path d="M24 120 H336" stroke="currentColor" opacity=".15"/><polyline points={chartPoints('income')} fill="none" stroke="#16a36a" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/><polyline points={chartPoints('expense')} fill="none" stroke="#ff5a1f" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>{chartDays.map((day,index)=><text key={index} x={24+index*52} y="137" textAnchor="middle" fontSize="8" fill="currentColor" opacity=".6">{day.label}</text>)}</svg>}
          {chartMode==='donut'&&<div className="flex flex-col items-center gap-5 py-5 sm:flex-row sm:justify-center"><div className="relative h-40 w-40 rounded-full" style={{background:'conic-gradient(#16a36a 0 '+(incomeTotal+expenseTotal?incomeTotal/(incomeTotal+expenseTotal)*100:0)+'%, #ff5a1f 0 100%)'}}><div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-white text-center dark:bg-[#1b2021]"><b className="text-lg tabular-nums">{nf.format(incomeTotal+expenseTotal)}</b><span className="text-[9px] text-[#92938b]">جمع گردش</span></div></div><div className="space-y-3 text-[10px]"><p className="text-emerald-600">دریافت: {nf.format(incomeTotal)} {chartCurrency==='TOMAN'?'تومان':'USDT'}</p><p className="text-[#ff5a1f]">هزینه: {nf.format(expenseTotal)} {chartCurrency==='TOMAN'?'تومان':'USDT'}</p></div></div>}
          {chartMode==='table'&&<div className="mt-4 overflow-x-auto"><table className="w-full min-w-[420px] text-right text-[10px]"><thead><tr className="text-[#92938b]"><th className="py-2">روز</th><th>دریافت</th><th>هزینه</th><th>خالص گردش</th></tr></thead><tbody>{chartDays.map((day,index)=><tr key={index} className="border-t border-[#efede8] dark:border-white/[0.06]"><td className="py-3">{day.label}</td><td className="text-emerald-600">{nf.format(day.income)}</td><td className="text-[#ff5a1f]">{nf.format(day.expense)}</td><td>{nf.format(day.income-day.expense)}</td></tr>)}</tbody></table></div>}
        </div>
      )}

      {activeTab==='receipts'&&<section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">دریافت‌های تأییدشده از سفارش‌ها</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">هر ردیف به یک پرداخت تأییدشده و شماره سفارش مرتبط است.</p></div>{loading?<div className="p-8 text-center text-xs">در حال دریافت...</div>:<div className="overflow-x-auto"><table className="w-full min-w-[850px] text-right"><thead className="bg-[#f6f4ef] text-[10px] text-[#8d8a82] dark:bg-white/[0.03] dark:text-white/40"><tr><th className="px-4 py-3">سفارش</th><th className="px-4 py-3">مشتری</th><th className="px-4 py-3">روش پرداخت</th><th className="px-4 py-3">حساب مقصد</th><th className="px-4 py-3">مبلغ</th><th className="px-4 py-3">تاریخ دریافت</th></tr></thead><tbody className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{transactions.filter((item)=>item.type==='income'&&item.status==='confirmed').map((item)=><tr key={item._id}><td className="px-4 py-3 text-xs font-bold">{item.orderNumber||'بدون سفارش'}</td><td className="px-4 py-3 text-[10px]"><p>{item.customerName||item.counterpartyName||'—'}</p><p className="mt-1 text-[#96938b]">{item.customerMobile||''}</p></td><td className="px-4 py-3 text-[10px]"><p>{paymentTypeLabels[item.paymentMethodType??'']||item.paymentMethodName||item.category}</p>{item.paymentMethodType&&item.paymentMethodName&&<p className="mt-1 text-[9px] text-[#96938b]">{item.paymentMethodName}</p>}</td><td className="px-4 py-3 text-[10px]">{item.account?.name??'ثبت نشده'}</td><td className="px-4 py-3 text-xs font-bold text-emerald-600">{money(item.amount,item.currency)}</td><td className="px-4 py-3 text-[10px]">{new Date(item.confirmedAt??item.occurredAt).toLocaleDateString('fa-IR')}</td></tr>)}</tbody></table></div>}</section>}

      {activeTab==='expenses'&&<section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">هزینه‌ها و پرداخت‌های فروشگاه</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">هزینه‌های پرداخت‌شده و تعهدات پرداخت‌نشده در یک فهرست.</p></div><div className="overflow-x-auto"><table className="w-full min-w-[750px] text-right"><thead className="bg-[#f6f4ef] text-[10px] text-[#8d8a82] dark:bg-white/[0.03] dark:text-white/40"><tr><th className="px-4 py-3">شرح</th><th className="px-4 py-3">طرف حساب</th><th className="px-4 py-3">حساب</th><th className="px-4 py-3">مبلغ</th><th className="px-4 py-3">وضعیت</th><th className="px-4 py-3">عملیات</th></tr></thead><tbody className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{transactions.filter((item)=>item.type==='expense'||item.type==='refund').map((item)=><tr key={item._id}><td className="px-4 py-3"><p className="text-xs font-bold">{item.type==='refund'?'بازپرداخت · ':''}{item.category}</p><p className="mt-1 text-[9px] text-[#96938b]">{item.note}</p></td><td className="px-4 py-3 text-[10px]">{item.counterpartyName||'—'}</td><td className="px-4 py-3 text-[10px]">{item.account?.name??'—'}</td><td className="px-4 py-3 text-xs font-bold text-[#ff5a1f]">{money(item.amount,item.currency)}</td><td className="px-4 py-3 text-[10px]">{item.status==='pending'?'پرداخت‌نشده':'پرداخت‌شده'}</td><td className="px-4 py-3">{item.status==='pending'&&<button type="button" disabled={saving} onClick={()=>void settlePayable(item._id)} className="rounded-lg bg-[#fff0e9] px-3 py-2 text-[9px] font-bold text-[#d94a17] disabled:opacity-50">ثبت پرداخت</button>}</td></tr>)}</tbody></table></div></section>}

      {activeTab==='obligations'&&<div className="grid gap-4 xl:grid-cols-2"><section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold">بدهکاران به فروشگاه</h2><p className="mt-1 text-[10px] text-[#96938b]">سفارش‌هایی که هنوز پرداخت آن‌ها تأیید نشده است.</p></div><div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{obligations.receivables.length===0?<p className="p-6 text-center text-[10px] text-[#96938b]">موردی وجود ندارد.</p>:obligations.receivables.map((item)=><article key={item.orderId} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-xs">{item.customerName}</b><p className="mt-1 text-[9px] text-[#96938b]">{item.orderNumber} · {item.paymentMethod}</p><p className="mt-1 text-[9px] text-[#96938b]">{item.customerMobile}</p></div><b className="text-xs text-emerald-600">{money(item.amount,item.currency)}</b></article>)}</div></section><section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]"><div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold">بستانکاران فروشگاه</h2><p className="mt-1 text-[10px] text-[#96938b]">هزینه‌هایی که ثبت شده‌اند اما هنوز پرداخت نشده‌اند.</p></div><div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">{obligations.payables.length===0?<p className="p-6 text-center text-[10px] text-[#96938b]">موردی وجود ندارد.</p>:obligations.payables.map((item)=><article key={item._id} className="flex flex-wrap items-center justify-between gap-3 p-4"><div><b className="text-xs">{item.counterpartyName}</b><p className="mt-1 text-[9px] text-[#96938b]">{item.category} · {item.note}</p><p className="mt-1 text-[9px] text-[#96938b]">سررسید: {item.dueAt ? new Date(item.dueAt).toLocaleDateString('fa-IR')+(new Date(item.dueAt).getTime()<Date.now()?' · سررسید گذشته':'') : 'تعیین نشده'}</p></div><div className="text-left"><b className="text-xs text-[#ff5a1f]">{money(item.amount,item.currency)}</b><button type="button" disabled={saving} onClick={()=>void settlePayable(item._id)} className="mt-2 block text-[9px] font-bold text-[#ff5a1f]">ثبت تسویه</button></div></article>)}</div></section></div>}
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
          <label className={field}>نوع تراکنش<select value={transactionForm.type} onChange={(e)=>setTransactionForm(v=>({...v,type:e.target.value as TransactionForm['type'],status:e.target.value==='expense'?v.status:'confirmed'}))} className={input}><option value="income">دریافت دستی</option><option value="expense">هزینه</option><option value="refund">بازپرداخت</option></select></label>
          <label className={field}>مبلغ ({transactionForm.currency==='TOMAN'?'تومان':'USDT'})<input required value={transactionForm.amount} onChange={(e)=>setTransactionForm(v=>({...v,amount:e.target.value}))} className={input} dir="ltr" placeholder={transactionForm.currency==='TOMAN'?'2500000':'25.50'}/></label>
          <label className={field}>دسته‌بندی<input required value={transactionForm.category} onChange={(e)=>setTransactionForm(v=>({...v,category:e.target.value}))} className={input} placeholder="اجاره، خرید کالا، بسته‌بندی"/></label>
          {transactionForm.type==='expense'&&<><label className={field}>سررسید پرداخت<input type="date" value={transactionForm.dueAt} onChange={(e)=>setTransactionForm(v=>({...v,dueAt:e.target.value}))} className={input}/></label><label className={field}>طرف حساب / تأمین‌کننده<input value={transactionForm.counterpartyName} onChange={(e)=>setTransactionForm(v=>({...v,counterpartyName:e.target.value}))} className={input} placeholder="نام شخص یا شرکت"/></label><label className={field}>وضعیت هزینه<select value={transactionForm.status} onChange={(e)=>setTransactionForm(v=>({...v,status:e.target.value as 'pending'|'confirmed'}))} className={input}><option value="confirmed">پرداخت شده</option><option value="pending">پرداخت نشده (بستانکار)</option></select></label></>}
          <label className={field+' sm:col-span-2'}>توضیحات<input required minLength={3} value={transactionForm.note} onChange={(e)=>setTransactionForm(v=>({...v,note:e.target.value}))} className={input}/></label>
          {error&&<p role="alert" className="rounded-lg bg-rose-50 p-3 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" onClick={()=>setDialog(null)} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs dark:border-white/10">انصراف</button><button disabled={saving} className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">{saving?'در حال ثبت...':'ثبت قطعی تراکنش'}</button></div>
      </form>}
    </div>,document.body)}
  </div>;
}
