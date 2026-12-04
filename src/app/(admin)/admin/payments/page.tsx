'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useAdminToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';

type Currency='TOMAN'|'USDT';
type PaymentAttempt={_id:string;order:{orderNumber:string;status:string;shipments?:Array<{status:string}>};methodSnapshot:{name:string;type:'bank_transfer'|'cod'|'online'|'crypto'|'other'};amount:string;currency:Currency;status:'pending'|'processing';proofUrl:string;txid:string;network:string;createdAt:string};
type Account={_id:string;name:string;currency:Currency;isActive:boolean};
const nf=new Intl.NumberFormat('fa-IR');
const money=(value:string,currency:Currency)=>currency==='TOMAN'?nf.format(BigInt(value))+' تومان':value+' USDT';
const labels={bank_transfer:'واریز بانکی',cod:'پرداخت در محل',online:'درگاه آنلاین',crypto:'تتر (USDT)',other:'متفرقه'};

export default function PaymentReviewPage(){
 const request=useRequestClient();
 const showToast=useAdminToast();
 const [attempts,setAttempts]=useState<PaymentAttempt[]>([]);
 const [accounts,setAccounts]=useState<Account[]>([]);
 const [loading,setLoading]=useState(true);
 const [selected,setSelected]=useState<PaymentAttempt|null>(null);
 const [accountId,setAccountId]=useState('');
 const [decision,setDecision]=useState<'paid'|'rejected'>('paid');
 const [saving,setSaving]=useState(false);
 const [mounted,setMounted]=useState(false);
 const [error,setError]=useState('');
 useEffect(()=>setMounted(true),[]);
 const load=useCallback(async()=>{
  setLoading(true);
  try{
   const [a,b]=await Promise.all([
    request<PaymentAttempt[]>({url:'/api/admin/payments/attempts',errorTitle:'دریافت درخواست‌های پرداخت'}),
    request<Account[]>({url:'/api/admin/finance/accounts',errorTitle:'دریافت حساب‌های مالی'}),
   ]);
   setAttempts(a?.data??[]);setAccounts((b?.data??[]).filter((x)=>x.isActive));setError('');
  }catch(reason){const message=reason instanceof Error?reason.message:'دریافت درخواست‌ها ناموفق بود';setError(message);showToast('error','دریافت درخواست‌های پرداخت ناموفق بود',message);}
  finally{setLoading(false);}
 },[request,showToast]);
 useEffect(()=>{void load();},[load]);
 const compatible=useMemo(()=>accounts.filter((a)=>a.currency===selected?.currency),[accounts,selected]);
 function openReview(item:PaymentAttempt,status:'paid'|'rejected'){setSelected(item);setDecision(status);setAccountId(accounts.find((a)=>a.currency===item.currency)?._id??'');setError('');}
 async function submit(){
  if(!selected||saving)return;
  if(decision==='paid'&&!accountId){setError('حساب مقصد دریافت وجه را انتخاب کنید');return;}
  setSaving(true);setError('');
  try{
   const response=await request({method:'patch',url:'/api/admin/payments/attempts/'+selected._id,data:{status:decision,...(decision==='paid'?{accountId}:{})},errorTitle:'بررسی پرداخت'});
   if(!response?.success)throw new Error('سرور نتیجه بررسی پرداخت را تأیید نکرد.');
   setSelected(null);showToast('success',decision==='paid'?'دریافت وجه تأیید شد':'درخواست پرداخت رد شد',decision==='paid'?'تراکنش مالی در حساب مقصد ثبت شد.':'درخواستی برای دریافت وجه ثبت نشد.');await load();
  }catch(reason){const message=reason instanceof Error?reason.message:'بررسی پرداخت ناموفق بود';setError(message);showToast('error','بررسی پرداخت ناموفق بود',message);}
  finally{setSaving(false);}
 }
 return <div dir="rtl" className="space-y-7">
  <header className="relative overflow-hidden rounded-[26px] border border-[#e7e1d7] bg-[#faf8f3] px-5 py-7 dark:border-white/10 dark:bg-[#1b2021] sm:px-8 sm:py-8">
   <div className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-[#ff5a1f]/10"/>
   <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between"><div><p className="mb-4 text-[10px] font-semibold text-[#9a9286] dark:text-white/40">عملیات فروشگاه / کنترل دریافت وجه</p><h1 className="text-2xl font-black text-[#202326] dark:text-[#f3f0e9] sm:text-[30px]">بررسی پرداخت‌ها</h1><p className="mt-3 max-w-xl text-xs leading-7 text-[#77766f] dark:text-white/50">رسیدهای بانکی و شناسه تراکنش‌های رمزارز را بررسی کنید. تأیید وجه یک تراکنش مالی قطعی در حساب انتخابی ثبت می‌کند.</p></div><div className="rounded-xl border border-[#e4ded3] bg-white/70 px-4 py-3 dark:border-white/10 dark:bg-white/[0.03]"><p className="text-[9px] text-[#929087] dark:text-white/40">در انتظار بررسی</p><strong className="mt-1 block text-2xl font-black dark:text-white">{attempts.length.toLocaleString('fa-IR')}</strong></div></div>
  </header>
  {error&&!selected&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
  <section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]">
   <div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold dark:text-white">درخواست‌های باز</h2><p className="mt-1 text-[10px] text-[#96938b]">حداکثر ۱۰۰ درخواست اخیر</p></div>
   {loading?<div className="space-y-3 p-5">{[1,2,3].map((n)=><div key={n} className="h-20 animate-pulse rounded-xl bg-[#f2f1ed] dark:bg-white/[0.04]"/>)}</div>:attempts.length===0?<div className="px-6 py-16 text-center"><AppIcon name="check-circle" size={28} className="mx-auto text-emerald-500"/><p className="mt-3 text-sm font-bold dark:text-white">درخواست پرداختی در انتظار بررسی نیست</p></div>:<div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
    {attempts.map((a)=><article key={a._id} className="flex flex-col gap-4 px-5 py-5 sm:flex-row sm:items-start sm:justify-between sm:px-6"><div className="min-w-0 flex-1"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-extrabold dark:text-white">{a.methodSnapshot.name}</h3><span className="rounded-md bg-[#f3f1ec] px-2 py-1 text-[9px] text-[#77766f] dark:bg-white/[0.07]">{labels[a.methodSnapshot.type]}</span><span className="rounded-full bg-amber-50 px-2 py-1 text-[9px] font-bold text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">{a.methodSnapshot.type==='bank_transfer'?(a.proofUrl?'رسید بارگذاری شده · آماده بررسی':'منتظر بارگذاری رسید'):a.methodSnapshot.type==='crypto'?(a.txid?'شناسه تراکنش ثبت شده · آماده بررسی':'منتظر ثبت شناسه تراکنش') :a.methodSnapshot.type==='cod'?(a.order?.shipments?.length ? a.order.shipments.every((shipment)=>shipment.status==='delivered') ? 'تمام محموله‌ها تحویل شده · آماده بررسی' : 'پس از تحویل تمام محموله‌ها' : a.order?.status==='delivered'?'منتظر ثبت وصول وجه':'پس از تحویل قابل بررسی'):a.methodSnapshot.type==='other'?'منتظر بررسی دستی مدیر':'پرداخت درگاه · بررسی خودکار'}</span></div><div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-[10px] text-[#85837c]"><span>سفارش: <b className="font-mono">{a.order?.orderNumber}</b></span><span>مبلغ: <b className="text-[#252a2d] dark:text-white">{money(a.amount,a.currency)}</b></span><span>{new Date(a.createdAt).toLocaleString('fa-IR')}</span></div>
     {a.methodSnapshot.type==='crypto'&&<div className="mt-3 rounded-lg bg-[#f6f4ef] p-3 text-[10px] dark:bg-white/[0.04]"><p>شبکه: <b dir="ltr">{a.network||'—'}</b></p><p className="mt-1 break-all">TXID: <b dir="ltr">{a.txid||'ثبت نشده'}</b></p></div>}
     {a.methodSnapshot.type==='bank_transfer'&&<div className="mt-3 text-[10px]">{a.proofUrl?<a href={'/api/admin/payments/attempts/'+a._id+'/proof'} target="_blank" rel="noreferrer" className="font-bold text-[#ff5a1f]">مشاهده رسید پرداخت</a>:'رسیدی بارگذاری نشده است'}</div>}
     {a.methodSnapshot.type==='cod'&&<p className="mt-3 text-[10px] text-[#85837c]">{a.order?.status==='delivered'?'سفارش تحویل شده':'وصول وجه پس از تحویل سفارش مجاز است'}</p>}
    </div><div className="flex shrink-0 gap-2 pr-[60px] sm:pr-0"><button type="button" disabled={saving||a.methodSnapshot.type==='online'||(a.methodSnapshot.type==='cod'?(a.order?.shipments?.length ? !a.order.shipments.every((shipment)=>shipment.status==='delivered') : a.order?.status!=='delivered'):a.methodSnapshot.type==='other'?false:a.status!=='processing'||(a.methodSnapshot.type==='bank_transfer'&&!a.proofUrl)||(a.methodSnapshot.type==='crypto'&&!a.txid))} onClick={()=>openReview(a,'rejected')} className="h-9 rounded-lg border border-[#e7e4dc] px-3 text-[10px] font-semibold text-rose-600 disabled:cursor-not-allowed disabled:opacity-35 dark:border-white/10">رد</button><button type="button" disabled={saving||a.methodSnapshot.type==='online'||(a.methodSnapshot.type==='cod'?(a.order?.shipments?.length ? !a.order.shipments.every((shipment)=>shipment.status==='delivered') : a.order?.status!=='delivered'):a.methodSnapshot.type==='other'?false:a.status!=='processing'||(a.methodSnapshot.type==='bank_transfer'&&!a.proofUrl)||(a.methodSnapshot.type==='crypto'&&!a.txid))} onClick={()=>openReview(a,'paid')} className="h-9 rounded-lg bg-[#ff5a1f] px-3 text-[10px] font-bold text-white disabled:opacity-35">تأیید دریافت</button></div></article>)}
   </div>}
  </section>
  {mounted&&selected&&createPortal(<div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#111416]/65 p-3 backdrop-blur-[3px]" onMouseDown={(e)=>{if(e.target===e.currentTarget&&!saving)setSelected(null);}}><div dir="rtl" className="w-full max-w-md overflow-hidden rounded-[22px] bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white"><div className="border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10"><p className="text-[10px] font-semibold text-[#f05a25]">بررسی درخواست پرداخت</p><h2 className="mt-1 text-lg font-black">{decision==='paid'?'تأیید دریافت وجه':'رد درخواست پرداخت'}</h2><p className="mt-1 text-[10px] text-[#96938b]">{selected.order?.orderNumber} · {money(selected.amount,selected.currency)}</p></div><div className="space-y-4 px-5 py-6">
   {selected.methodSnapshot.type==='bank_transfer'&&selected.proofUrl&&<div className="overflow-hidden rounded-xl border border-[#e9e5dd] dark:border-white/10"><div className="flex items-center justify-between bg-[#f3f0e9] px-3 py-2 text-[10px] dark:bg-white/[0.04]"><span className="font-bold">پیش‌نمایش رسید پرداخت</span><a href={'/api/admin/payments/attempts/'+selected._id+'/proof'} target="_blank" rel="noreferrer" className="font-bold text-[#ff5a1f]">باز کردن جداگانه</a></div><iframe title="پیش‌نمایش رسید پرداخت" src={'/api/admin/payments/attempts/'+selected._id+'/proof'} className="h-64 w-full bg-white"/></div>}
   {selected.methodSnapshot.type==='bank_transfer'&&!selected.proofUrl&&<p className="rounded-xl bg-amber-50 p-3 text-[10px] leading-6 text-amber-800 dark:bg-amber-500/10 dark:text-amber-300">رسید هنوز بارگذاری نشده است؛ تا زمان دریافت رسید، تأیید پرداخت امکان‌پذیر نیست.</p>}{decision==='paid'&&<label className="block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55">حساب مقصد<select value={accountId} onChange={(e)=>setAccountId(e.target.value)} className="h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs dark:border-white/10 dark:bg-[#202526] dark:text-white"><option value="">انتخاب حساب</option>{compatible.map((a)=><option key={a._id} value={a._id}>{a.name}</option>)}</select></label>}<p className="rounded-xl bg-[#f3f0e9] p-3 text-[10px] leading-6 text-[#77766f] dark:bg-white/[0.04] dark:text-white/50">{decision==='paid'?'با تأیید، یک تراکنش دریافت قطعی ثبت می‌شود.':'درخواست رد می‌شود و هیچ دریافتی ثبت نخواهد شد.'}</p>{error&&<p role="alert" className="text-[10px] text-rose-600">{error}</p>}</div><div className="flex justify-end gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025]"><button type="button" onClick={()=>setSelected(null)} disabled={saving} className="h-10 rounded-xl border border-[#e2ded5] px-4 text-xs dark:border-white/10">انصراف</button><button type="button" onClick={()=>void submit()} disabled={saving} className={decision==='paid'?'h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50':'h-10 rounded-xl bg-rose-600 px-5 text-xs font-bold text-white disabled:opacity-50'}>{saving?'در حال ثبت...':decision==='paid'?'تأیید و ثبت دریافت':'تأیید رد درخواست'}</button></div></div></div>,document.body)}
 </div>;
}
