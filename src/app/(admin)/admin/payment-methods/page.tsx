'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useAdminToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

type MethodType = 'bank_transfer' | 'cod' | 'online' | 'crypto' | 'other';
type PaymentMethod = {
  _id: string; name: string; code: string; type: MethodType; description: string;
  isActive: boolean; sortOrder: number;
  bankTransfer?: { bankName?: string; accountHolder?: string; cardNumber?: string; iban?: string; accountNumber?: string };
  crypto?: { asset: 'USDT'; network: string; walletAddress: string };
  online?: { providerCode: string };
  cod?: { maxOrderAmount?: number | null; instructions?: string };
};
type MethodForm = {
  name: string; code: string; type: MethodType; description: string; sortOrder: number;
  bankName: string; accountHolder: string; cardNumber: string; iban: string; accountNumber: string;
  network: string; walletAddress: string; providerCode: string; maxOrderAmount: string; instructions: string;
};
const empty: MethodForm = {
  name:'',code:'',type:'bank_transfer',description:'',sortOrder:0,
  bankName:'',accountHolder:'',cardNumber:'',iban:'',accountNumber:'',
  network:'TRC20',walletAddress:'',providerCode:'',maxOrderAmount:'',instructions:'',
};
const field='block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/55';
const input='h-11 w-full rounded-xl border border-[#e4e1da] bg-white px-3 text-xs text-[#252a2d] outline-none transition focus:border-[#ff8c62] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white';

const typeLabels: Record<MethodType,string> = {
  bank_transfer:'کارت‌به‌کارت / واریز بانکی',
  cod:'پرداخت در محل',
  online:'درگاه آنلاین',
  crypto:'پرداخت با تتر',
  other:'متفرقه · تأیید دستی مدیر',
};

export default function PaymentMethodsPage() {
  const request=useRequestClient();
  const showToast=useAdminToast();
  const [methods,setMethods]=useState<PaymentMethod[]>([]);
  const [form,setForm]=useState<MethodForm>(empty);
  const [editing,setEditing]=useState<PaymentMethod|null>(null);
  const [loading,setLoading]=useState(true);
  const [saving,setSaving]=useState(false);
  const [busyMethodId,setBusyMethodId]=useState<string|null>(null);
  const [modalOpen,setModalOpen]=useState(false);
  const [mounted,setMounted]=useState(false);
  const [error,setError]=useState('');

  useEffect(()=>setMounted(true),[]);
  const load=useCallback(async()=>{
    setLoading(true);
    try{
      const result=await request<PaymentMethod[]>({url:'/api/admin/payment-methods',errorTitle:'دریافت روش‌های پرداخت'});
      setMethods(result?.data??[]);
      setError('');
    }catch(reason){const message=reason instanceof Error?reason.message:'دریافت روش‌های پرداخت ناموفق بود';setError(message);showToast('error','دریافت روش‌های پرداخت ناموفق بود',message);}
    finally{setLoading(false);}
  },[request,showToast]);
  useEffect(()=>{void load();},[load]);

  function openCreate(){
    setEditing(null);setForm(empty);setError('');setModalOpen(true);
  }
  function openEdit(method:PaymentMethod){
    setEditing(method);
    setForm({
      ...empty,name:method.name,code:method.code,type:method.type,description:method.description??'',sortOrder:method.sortOrder??0,
      bankName:method.bankTransfer?.bankName??'',accountHolder:method.bankTransfer?.accountHolder??'',
      cardNumber:method.bankTransfer?.cardNumber??'',iban:method.bankTransfer?.iban??'',
      accountNumber:method.bankTransfer?.accountNumber??'',network:method.crypto?.network??'TRC20',
      walletAddress:method.crypto?.walletAddress??'',providerCode:method.online?.providerCode??'',
      maxOrderAmount:method.cod?.maxOrderAmount==null?'':String(method.cod.maxOrderAmount),
      instructions:method.cod?.instructions??'',
    });
    setError('');setModalOpen(true);
  }

  async function submit(event:React.FormEvent<HTMLFormElement>){
    event.preventDefault();if(saving)return;setSaving(true);setError('');
    const payload={
      name:form.name,code:form.code.toLowerCase(),type:form.type,description:form.description,sortOrder:form.sortOrder,
      ...(form.type==='bank_transfer'?{bankTransfer:{bankName:form.bankName,accountHolder:form.accountHolder,cardNumber:form.cardNumber,iban:form.iban,accountNumber:form.accountNumber}}:{}),
      ...(form.type==='crypto'?{crypto:{asset:'USDT',network:form.network,walletAddress:form.walletAddress}}:{}),
      ...(form.type==='online'?{online:{providerCode:form.providerCode}}:{}),
      ...(form.type==='cod'?{cod:{maxOrderAmount:form.maxOrderAmount?Number(form.maxOrderAmount):null,instructions:form.instructions}}:{}),
    };
    try{
      const response = await request<PaymentMethod>({
        method:editing?'put':'post',
        url:editing?'/api/admin/payment-methods/'+editing._id:'/api/admin/payment-methods',
        data:payload,errorTitle:editing?'ویرایش روش پرداخت':'ثبت روش پرداخت',
      });
      if (!response?.success) throw new Error('سرور ذخیره روش پرداخت را تأیید نکرد.');
      setModalOpen(false);showToast('success',editing?'روش پرداخت ویرایش شد':'روش پرداخت اضافه شد');await load();
    }catch(reason){const message=reason instanceof Error?reason.message:'ذخیره روش پرداخت ناموفق بود';setError(message);showToast('error','ذخیره روش پرداخت ناموفق بود',message);}
    finally{setSaving(false);}
  }

  async function toggle(method:PaymentMethod){
    if(busyMethodId)return;
    setBusyMethodId(method._id);setError('');
    try{
      const response = await request({method:'patch',url:'/api/admin/payment-methods/'+method._id,data:{isActive:!method.isActive},errorTitle:'تغییر وضعیت روش پرداخت'});
      if (!response?.success) throw new Error('سرور تغییر وضعیت روش پرداخت را تأیید نکرد.');
      showToast('success',method.isActive?'روش پرداخت غیرفعال شد':'روش پرداخت فعال شد');
      await load();
    }catch(reason){const message=reason instanceof Error?reason.message:'تغییر وضعیت ناموفق بود';setError(message);showToast('error','تغییر وضعیت روش پرداخت ناموفق بود',message);}
    finally{setBusyMethodId(null);}
  }

  const activeCount=methods.filter((method)=>method.isActive).length;

  return <div dir="rtl" className="space-y-7">
    <header className="relative overflow-hidden rounded-[26px] border border-[#e7e1d7] bg-[#faf8f3] px-5 py-7 dark:border-white/10 dark:bg-[#1b2021] sm:px-8 sm:py-8">
      <div className="pointer-events-none absolute -left-12 -top-20 h-64 w-64 rounded-full border border-[#ff5a1f]/10"/>
      <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div><p className="mb-4 text-[10px] font-semibold text-[#9a9286] dark:text-white/40">تنظیمات فروشگاه / دریافت وجه</p><h1 className="text-2xl font-black text-[#202326] dark:text-[#f3f0e9] sm:text-[30px]">روش‌های پرداخت</h1><p className="mt-3 max-w-xl text-xs leading-7 text-[#77766f] dark:text-white/50">روش‌های قابل انتخاب در زمان ثبت سفارش را مدیریت کنید. اطلاعات هر روش در سفارش‌های قدیمی به‌صورت Snapshot حفظ خواهد شد.</p></div>
        <button type="button" disabled={saving||busyMethodId!==null} onClick={openCreate} className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white shadow-lg shadow-[#ff5a1f]/20 transition hover:bg-[#ed4d15]"><AppIcon name="plus" size={16}/>افزودن روش پرداخت</button>
      </div>
    </header>

    <section className="grid gap-3 sm:grid-cols-3">
      <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#929087] dark:text-white/40">تمام روش‌ها</p><strong className="mt-3 block text-3xl font-black dark:text-white">{methods.length.toLocaleString('fa-IR')}</strong></div>
      <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#929087] dark:text-white/40">روش‌های فعال</p><strong className="mt-3 block text-3xl font-black text-emerald-700 dark:text-emerald-300">{activeCount.toLocaleString('fa-IR')}</strong></div>
      <div className="rounded-2xl border border-[#e9e5dd] bg-white p-5 dark:border-white/10 dark:bg-[#1b2021]"><p className="text-[10px] text-[#929087] dark:text-white/40">روش‌های غیرفعال</p><strong className="mt-3 block text-3xl font-black text-[#77766f] dark:text-white/55">{(methods.length-activeCount).toLocaleString('fa-IR')}</strong></div>
    </section>

    {error&&!modalOpen&&<p role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
    <section className="overflow-hidden rounded-[22px] border border-[#e9e5dd] bg-white dark:border-white/10 dark:bg-[#1b2021]">
      <div className="border-b border-[#efede8] px-5 py-4 dark:border-white/[0.07]"><h2 className="text-sm font-extrabold text-[#252a2d] dark:text-white">روش‌های تعریف‌شده</h2><p className="mt-1 text-[10px] text-[#96938b] dark:text-white/40">تغییر وضعیت روی سفارش‌های قبلی اثر نمی‌گذارد.</p></div>
      {loading?<div className="space-y-3 p-5">{[1,2,3].map((n)=><div key={n} className="h-20 animate-pulse rounded-xl bg-[#f2f1ed] dark:bg-white/[0.04]"/>)}</div>:methods.length===0?<div className="px-6 py-16 text-center"><AppIcon name="layers" size={28} className="mx-auto text-[#aaa69c]"/><h3 className="mt-4 text-sm font-bold dark:text-white">روش پرداختی ثبت نشده است</h3><button type="button" disabled={saving||busyMethodId!==null} onClick={openCreate} className="mt-4 text-xs font-bold text-[#ff5a1f]">افزودن اولین روش</button></div>:<div className="divide-y divide-[#efede8] dark:divide-white/[0.06]">
        {methods.map((method)=><article key={method._id} className="flex flex-col gap-4 px-5 py-5 transition hover:bg-[#fcfbf8] dark:hover:bg-white/[0.02] sm:flex-row sm:items-center sm:justify-between sm:px-6">
          <div className="flex min-w-0 items-start gap-4"><div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#f3f0e9] text-[#4c5352] dark:bg-white/[0.06] dark:text-white/60"><AppIcon name={method.type==='crypto'?'box':method.type==='online'?'activity':method.type==='cod'?'truck':'layers'} size={19}/></div><div className="min-w-0"><div className="flex flex-wrap items-center gap-2"><h3 className="text-sm font-extrabold text-[#252a2d] dark:text-white">{method.name}</h3><span className="rounded-md bg-[#f3f1ec] px-2 py-1 font-mono text-[9px] text-[#77766f] dark:bg-white/[0.07] dark:text-white/50">{method.code}</span><span className={method.isActive?'rounded-full bg-emerald-50 px-2 py-1 text-[9px] font-bold text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300':'rounded-full bg-[#f0efec] px-2 py-1 text-[9px] font-bold text-[#77766f] dark:bg-white/[0.07] dark:text-white/45'}>{method.isActive?'فعال':'غیرفعال'}</span></div><p className="mt-2 text-[10px] text-[#85837c] dark:text-white/45">{typeLabels[method.type]}</p><p className="mt-1 truncate text-[10px] text-[#a09d95] dark:text-white/35">{method.description||'توضیحی ثبت نشده است'}</p></div></div>
          <div className="flex shrink-0 items-center gap-2 pr-[60px] sm:pr-0"><button type="button" disabled={saving||busyMethodId!==null} onClick={()=>openEdit(method)} className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#e7e4dc] px-3 text-[10px] font-semibold text-[#5d625f] hover:border-[#ffb69b] hover:text-[#ed571f] dark:border-white/10 dark:text-white/65"><AppIcon name="edit" size={13}/>ویرایش</button><button type="button" disabled={saving||busyMethodId!==null} onClick={()=>void toggle(method)} className="h-9 rounded-lg border border-[#e7e4dc] px-3 text-[10px] font-semibold text-[#5d625f] hover:border-rose-200 hover:text-rose-600 dark:border-white/10 dark:text-white/65">{busyMethodId===method._id?'در حال تغییر...':method.isActive?'غیرفعال‌سازی':'فعال‌سازی'}</button></div>
        </article>)}
      </div>}
    </section>

    {mounted&&modalOpen&&createPortal(<div className="fixed inset-0 z-[120] flex items-center justify-center overflow-y-auto bg-[#111416]/65 p-3 backdrop-blur-[3px] sm:p-6" onMouseDown={(e)=>{if(e.target===e.currentTarget&&!saving)setModalOpen(false);}}>
      <form onSubmit={submit} dir="rtl" className="my-auto w-full max-w-2xl overflow-hidden rounded-[22px] border border-white/10 bg-[#faf9f6] text-[#252a2d] shadow-2xl dark:bg-[#1b2021] dark:text-white">
        <div className="flex items-start justify-between border-b border-[#e9e5dd] px-5 py-5 dark:border-white/10 sm:px-7"><div><p className="text-[10px] font-semibold text-[#f05a25]">دریافت وجه</p><h2 className="mt-1.5 text-lg font-black">{editing?'ویرایش روش پرداخت':'تعریف روش پرداخت'}</h2></div><button type="button" disabled={saving} onClick={()=>setModalOpen(false)} aria-label="بستن" className="flex h-9 w-9 items-center justify-center rounded-lg text-[#77766f] hover:bg-[#efede8] dark:text-white/50 dark:hover:bg-white/[0.06]"><AppIcon name="close" size={18}/></button></div>
        <div className="grid gap-4 px-5 py-6 sm:grid-cols-2 sm:px-7">
          <label className={field}>نام روش <span className="text-rose-500">*</span><input required value={form.name} onChange={(e)=>setForm(v=>({...v,name:e.target.value}))} className={input}/></label>
          <label className={field}>کد یکتا <span className="text-rose-500">*</span><input required pattern="[a-z0-9_-]+" value={form.code} onChange={(e)=>setForm(v=>({...v,code:e.target.value.toLowerCase()}))} className={input} dir="ltr" placeholder="bank-transfer"/></label>
          <label className={field}>نوع روش پرداخت<select value={form.type} onChange={(e)=>setForm(v=>({...v,type:e.target.value as MethodType}))} className={input}><option value="bank_transfer">کارت‌به‌کارت / واریز بانکی</option><option value="cod">پرداخت در محل</option><option value="online">درگاه آنلاین</option><option value="crypto">تتر (USDT)</option><option value="other">متفرقه (تأیید دستی)</option></select></label>
          <label className={field}>اولویت نمایش<input type="number" min={0} value={form.sortOrder} onChange={(e)=>setForm(v=>({...v,sortOrder:Number(e.target.value)}))} className={input}/></label>
          <label className={field+' sm:col-span-2'}>توضیحات<textarea rows={2} maxLength={500} value={form.description} onChange={(e)=>setForm(v=>({...v,description:e.target.value}))} className={input+' h-auto py-3'}/></label>
          {form.type==='bank_transfer'&&<>
            <label className={field}>نام بانک<input value={form.bankName} onChange={(e)=>setForm(v=>({...v,bankName:e.target.value}))} className={input}/></label>
            <label className={field}>نام صاحب حساب<input value={form.accountHolder} onChange={(e)=>setForm(v=>({...v,accountHolder:e.target.value}))} className={input}/></label>
            <label className={field}>شماره کارت<input value={form.cardNumber} onChange={(e)=>setForm(v=>({...v,cardNumber:e.target.value}))} className={input} dir="ltr"/></label>
            <label className={field}>شماره شبا<input value={form.iban} onChange={(e)=>setForm(v=>({...v,iban:e.target.value}))} className={input} dir="ltr"/></label>
            <label className={field+' sm:col-span-2'}>شماره حساب<input value={form.accountNumber} onChange={(e)=>setForm(v=>({...v,accountNumber:e.target.value}))} className={input} dir="ltr"/></label>
          </>}
          {form.type==='crypto'&&<>
            <label className={field}>شبکه انتقال<select value={form.network} onChange={(e)=>setForm(v=>({...v,network:e.target.value}))} className={input}><option value="TRC20">TRC20</option><option value="ERC20">ERC20</option><option value="BEP20">BEP20</option></select></label>
            <label className={field+' sm:col-span-2'}>آدرس کیف پول USDT<input required value={form.walletAddress} onChange={(e)=>setForm(v=>({...v,walletAddress:e.target.value}))} className={input} dir="ltr"/></label>
          </>}
          {form.type==='online'&&<label className={field+' sm:col-span-2'}>شناسه درگاه (provider code)<input required value={form.providerCode} onChange={(e)=>setForm(v=>({...v,providerCode:e.target.value}))} className={input} dir="ltr" placeholder="zarinpal"/></label>}
          {form.type==='cod'&&<>
            <label className={field}>حداکثر مبلغ سفارش (تومان)<input type="number" min={1} value={form.maxOrderAmount} onChange={(e)=>setForm(v=>({...v,maxOrderAmount:e.target.value}))} className={input}/></label>
            <label className={field}>راهنمای مشتری<input value={form.instructions} onChange={(e)=>setForm(v=>({...v,instructions:e.target.value}))} className={input}/></label>
          </>}
          {error&&<p role="alert" className="rounded-xl bg-rose-50 px-3 py-2.5 text-[11px] text-rose-700 dark:bg-rose-500/10 dark:text-rose-300 sm:col-span-2">{error}</p>}
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-[#e9e5dd] bg-[#f5f3ed] px-5 py-4 dark:border-white/10 dark:bg-white/[0.025] sm:flex-row sm:justify-end sm:px-7"><button type="button" disabled={saving} onClick={()=>setModalOpen(false)} className="h-11 rounded-xl border border-[#e2ded5] px-5 text-xs font-semibold dark:border-white/10">انصراف</button><button disabled={saving} className="h-11 rounded-xl bg-[#ff5a1f] px-6 text-xs font-bold text-white disabled:opacity-50">{saving?'در حال ذخیره...':editing?'ذخیره تغییرات':'ثبت روش پرداخت'}</button></div>
      </form>
    </div>,document.body)}
  </div>;
}
