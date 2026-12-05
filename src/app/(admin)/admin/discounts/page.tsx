'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useMemo, useState } from 'react';

type Scope = 'all' | 'category' | 'subcategory' | 'brand' | 'products';
type Discount = {
  _id: string; title: string; code: string | null; type: 'percentage' | 'fixed'; value: number;
  scope: Scope; targetIds: string[]; startsAt: string; endsAt: string; minOrderAmount: number;
  maxDiscountAmount: number | null; usageLimit: number | null; perUserLimit: number | null;
  usageCount: number; isActive: boolean;
};
type Option = { _id: string; name: string; parent?: string | null };
type FormState = {
  title: string; code: string; type: 'percentage' | 'fixed'; value: string; scope: Scope;
  targetIds: string[]; startsAt: string; endsAt: string; minOrderAmount: string;
  maxDiscountAmount: string; usageLimit: string; perUserLimit: string;
};
const empty: FormState = {
  title: '', code: '', type: 'percentage', value: '', scope: 'all', targetIds: [],
  startsAt: '', endsAt: '', minOrderAmount: '0', maxDiscountAmount: '', usageLimit: '', perUserLimit: '',
};
const input = 'h-11 w-full rounded-xl border border-[#e7e9ed] bg-white px-3 text-xs text-[#303740] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';
const scopeLabels: Record<Scope, string> = {
  all: 'کل محصولات', category: 'دسته‌بندی', subcategory: 'زیر‌دسته‌بندی', brand: 'برند', products: 'محصولات انتخابی',
};
const numberFormat = new Intl.NumberFormat('fa-IR');

function toDateTimeLocal(value: string) {
  const date = new Date(value);
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export default function DiscountsPage() {
  const request = useRequestClient();
  const [items, setItems] = useState<Discount[]>([]);
  const [categories, setCategories] = useState<Option[]>([]);
  const [brands, setBrands] = useState<Option[]>([]);
  const [products, setProducts] = useState<Option[]>([]);
  const [form, setForm] = useState<FormState>(empty);
  const [editing, setEditing] = useState<Discount | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [discounts, categoryList, brandList, productList] = await Promise.all([
        request<Discount[]>({ url: '/api/admin/discounts', errorTitle: 'دریافت تخفیف‌ها' }),
        request<Option[]>({ url: '/api/admin/categories?status=all', errorTitle: 'دریافت دسته‌بندی‌ها' }),
        request<Option[]>({ url: '/api/admin/brands', errorTitle: 'دریافت برندها' }),
        request<Option[]>({ url: '/api/admin/products?limit=100&status=all', errorTitle: 'دریافت محصولات' }),
      ]);
      setItems(discounts?.data ?? []);
      setCategories(categoryList?.data ?? []);
      setBrands(brandList?.data ?? []);
      setProducts(productList?.data ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت اطلاعات ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  const targetOptions = useMemo(() => {
    if (form.scope === 'brand') return brands;
    if (form.scope === 'products') return products;
    if (form.scope === 'category') return categories.filter((item) => !item.parent);
    if (form.scope === 'subcategory') return categories.filter((item) => Boolean(item.parent));
    return [];
  }, [brands, categories, form.scope, products]);

  function change<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function reset() {
    setForm(empty);
    setEditing(null);
    setError('');
  }

  function edit(item: Discount) {
    setEditing(item);
    setForm({
      title: item.title, code: item.code ?? '', type: item.type, value: String(item.value),
      scope: item.scope, targetIds: item.targetIds.map(String),
      startsAt: toDateTimeLocal(item.startsAt),
      endsAt: toDateTimeLocal(item.endsAt),
      minOrderAmount: String(item.minOrderAmount ?? 0),
      maxDiscountAmount: item.maxDiscountAmount == null ? '' : String(item.maxDiscountAmount),
      usageLimit: item.usageLimit == null ? '' : String(item.usageLimit),
      perUserLimit: item.perUserLimit == null ? '' : String(item.perUserLimit),
    });
    setError('');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError('');
    const payload = {
      title: form.title.trim(), code: form.code.trim() || null, type: form.type,
      value: Number(form.value), scope: form.scope,
      targetIds: form.scope === 'all' ? [] : form.targetIds,
      startsAt: new Date(form.startsAt).toISOString(), endsAt: new Date(form.endsAt).toISOString(),
      minOrderAmount: Number(form.minOrderAmount || 0),
      maxDiscountAmount: form.maxDiscountAmount ? Number(form.maxDiscountAmount) : null,
      usageLimit: form.usageLimit ? Number(form.usageLimit) : null,
      perUserLimit: form.perUserLimit ? Number(form.perUserLimit) : null,
    };
    try {
      await request<Discount>({
        method: editing ? 'patch' : 'post',
        url: editing ? '/api/admin/discounts/' + editing._id : '/api/admin/discounts',
        data: payload,
        errorTitle: editing ? 'ویرایش تخفیف' : 'ایجاد تخفیف',
        successMessage: editing ? 'تخفیف ویرایش شد' : 'تخفیف ایجاد شد',
      });
      reset();
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره تخفیف ناموفق بود');
    } finally {
      setSaving(false);
    }
  }

  async function toggle(item: Discount) {
    try {
      if (item.isActive) {
        await request({ method: 'delete', url: '/api/admin/discounts/' + item._id, errorTitle: 'غیرفعال‌سازی تخفیف', successMessage: 'تخفیف غیرفعال شد' });
      } else {
        await request({ method: 'patch', url: '/api/admin/discounts/' + item._id, data: { isActive: true }, errorTitle: 'فعال‌سازی تخفیف', successMessage: 'تخفیف فعال شد' });
      }
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'تغییر وضعیت تخفیف ناموفق بود');
    }
  }

  function targetLabel(item: Discount) {
    if (item.scope === 'all') return 'تمام محصولات';
    const options = item.scope === 'brand' ? brands : item.scope === 'products' ? products : categories;
    return item.targetIds.map((id) => options.find((option) => option._id === id)?.name ?? 'هدف حذف‌شده').join('، ');
  }

  return (
    <div dir="rtl" className="space-y-6">
      <header>
        <p className="mb-2 text-[11px] text-[#9299a3]">مدیریت فروش / تخفیف‌ها</p>
        <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">مدیریت تخفیف‌ها</h1>
        <p className="mt-2 text-xs text-[#8d949e]">تخفیف‌های زمان‌بندی‌شده و کدهای تخفیف را مدیریت کنید.</p>
      </header>

      <section className="rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-sm font-bold text-[#303740] dark:text-white">{editing ? 'ویرایش تخفیف' : 'ایجاد تخفیف جدید'}</h2>
          {editing && <button type="button" onClick={reset} className="text-xs text-[#e94b12]">انصراف از ویرایش</button>}
        </div>
        <form onSubmit={submit} className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">عنوان داخلی<input required minLength={2} maxLength={120} value={form.title} onChange={(e) => change('title', e.target.value)} className={input} placeholder="مثلاً تخفیف ویژه ASUS" /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">کد تخفیف (اختیاری)<input value={form.code} onChange={(e) => change('code', e.target.value.toUpperCase())} className={input} dir="ltr" placeholder="SUMMER20" /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">محدوده اعمال<select value={form.scope} onChange={(e) => setForm((v) => ({ ...v, scope: e.target.value as Scope, targetIds: [] }))} className={input}>{Object.entries(scopeLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
          {form.scope !== 'all' && <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60 md:col-span-2 xl:col-span-3">انتخاب هدف‌ها<select multiple value={form.targetIds} onChange={(e) => change('targetIds', Array.from(e.target.selectedOptions, (option) => option.value))} className="min-h-32 w-full rounded-xl border border-[#e7e9ed] bg-white p-3 text-xs outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white">{targetOptions.map((option) => <option key={option._id} value={option._id}>{option.name}</option>)}</select><span className="block text-[9px] font-normal text-[#9299a3]">برای انتخاب چند مورد، کلید Ctrl را نگه دارید.</span></label>}
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">نوع تخفیف<select value={form.type} onChange={(e) => change('type', e.target.value as FormState['type'])} className={input}><option value="percentage">درصدی</option><option value="fixed">مبلغ ثابت (تومان)</option></select></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">مقدار تخفیف<input required type="number" min="0.01" max={form.type === 'percentage' ? 100 : undefined} step="any" value={form.value} onChange={(e) => change('value', e.target.value)} className={input} /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">حداقل مبلغ سفارش (تومان)<input type="number" min="0" value={form.minOrderAmount} onChange={(e) => change('minOrderAmount', e.target.value)} className={input} /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">سقف مبلغ تخفیف (اختیاری)<input type="number" min="0" value={form.maxDiscountAmount} onChange={(e) => change('maxDiscountAmount', e.target.value)} className={input} /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">محدودیت کل استفاده<input type="number" min="1" value={form.usageLimit} onChange={(e) => change('usageLimit', e.target.value)} className={input} placeholder="بدون محدودیت" /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">محدودیت هر کاربر<input type="number" min="1" value={form.perUserLimit} onChange={(e) => change('perUserLimit', e.target.value)} className={input} placeholder="بدون محدودیت" /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">شروع تخفیف<input required type="datetime-local" value={form.startsAt} onChange={(e) => change('startsAt', e.target.value)} className={input} /></label>
          <label className="space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60">پایان تخفیف<input required type="datetime-local" value={form.endsAt} onChange={(e) => change('endsAt', e.target.value)} className={input} /></label>
          {error && <p className="rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300 md:col-span-2 xl:col-span-3">{error}</p>}
          <div className="flex items-end gap-2"><button disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"><AppIcon name="plus" size={14} />{saving ? 'در حال ذخیره...' : editing ? 'ذخیره تغییرات' : 'ثبت تخفیف'}</button></div>
        </form>
      </section>

      <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
        <div className="flex items-center justify-between border-b border-[#edf0f3] px-5 py-4 dark:border-white/10"><h2 className="text-sm font-bold text-[#303740] dark:text-white">فهرست تخفیف‌ها</h2><span className="text-[10px] text-[#9299a3]">{numberFormat.format(items.length)} مورد</span></div>
        {loading ? <div className="space-y-3 p-5">{Array.from({ length: 4 }).map((_, i) => <div key={i} className="h-14 animate-pulse rounded-lg bg-[#f0f1f3] dark:bg-white/[0.05]" />)}</div> : items.length === 0 ? <p className="p-12 text-center text-xs text-[#9299a3]">هنوز تخفیفی ثبت نشده است.</p> : <div className="overflow-x-auto"><table className="w-full min-w-[900px] text-right text-[11px]"><thead className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.03]"><tr>{['عنوان','کد','محدوده','مقدار','بازه زمانی','وضعیت','عملیات'].map((label) => <th key={label} className="border-b border-[#edf0f3] px-4 py-3 dark:border-white/10">{label}</th>)}</tr></thead><tbody>{items.map((item) => <tr key={item._id} className="border-b border-[#f0f1f3] dark:border-white/[0.06]"><td className="px-4 py-4 font-bold">{item.title}</td><td className="px-4 py-4 font-mono">{item.code ?? 'خودکار'}</td><td className="px-4 py-4"><span>{scopeLabels[item.scope]}</span><p className="mt-1 max-w-52 truncate text-[9px] text-[#9299a3]">{targetLabel(item)}</p></td><td className="px-4 py-4 font-semibold">{item.type === 'percentage' ? numberFormat.format(item.value) + '٪' : numberFormat.format(item.value) + ' تومان'}</td><td className="px-4 py-4 text-[10px] text-[#9299a3]">{new Date(item.startsAt).toLocaleString('fa-IR')}<p className="mt-1">{new Date(item.endsAt).toLocaleString('fa-IR')}</p></td><td className="px-4 py-4">{item.isActive ? 'فعال' : 'غیرفعال'}</td><td className="px-4 py-4"><div className="flex gap-2"><button type="button" onClick={() => edit(item)} className="rounded-lg border border-[#e7e9ed] px-3 py-2 dark:border-white/10">ویرایش</button><button type="button" onClick={() => void toggle(item)} className="rounded-lg border border-[#e7e9ed] px-3 py-2 dark:border-white/10">{item.isActive ? 'غیرفعال' : 'فعال‌سازی'}</button></div></td></tr>)}</tbody></table></div>}
      </section>

      <section className="rounded-2xl border border-[#e9ebef] bg-[#faf9f6] p-5 dark:border-white/10 dark:bg-white/[0.025]">
        <h2 className="text-xs font-bold">ترتیب ثابت اعمال تخفیف</h2>
        <ol className="mt-3 grid gap-2 text-[10px] text-[#68717d] dark:text-white/60 sm:grid-cols-2 lg:grid-cols-3">
          {['تخفیف مستقیم محصول','محصولات انتخابی','برند','زیر‌دسته‌بندی','دسته‌بندی','کل محصولات'].map((label, index) => <li key={label} className="flex items-center gap-2"><span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#17191d] text-[10px] font-bold text-white dark:bg-[#ff5a1f]">{index + 1}</span>{label}</li>)}
        </ol>
      </section>
    </div>
  );
}
