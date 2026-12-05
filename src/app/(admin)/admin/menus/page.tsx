'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from 'react';

type MenuLocation = 'header' | 'footer';
type MenuTargetType = 'category' | 'brand' | 'page' | 'custom';
type MenuItem = {
  _id?: string;
  label: string;
  targetType: MenuTargetType;
  targetId?: string;
  href: string;
  target: '_self' | '_blank';
  isActive: boolean;
  children: MenuItem[];
};
type MenuData = Record<MenuLocation, MenuItem[]>;
type MenuOption = { id: string; label: string; href: string };
type ItemForm = {
  label: string;
  targetType: MenuTargetType;
  targetId: string;
  href: string;
  target: '_self' | '_blank';
  isActive: boolean;
};

const emptyMenus: MenuData = { header: [], footer: [] };
const emptyForm: ItemForm = { label: '', targetType: 'custom', targetId: '', href: '', target: '_self', isActive: true };
const inputClass = 'h-11 w-full rounded-xl border border-[#e5e0d7] bg-white px-3 text-xs text-[#252a2d] outline-none transition placeholder:text-[#b0aca3] focus:border-[#ff9b78] focus:ring-3 focus:ring-[#ff5a1f]/10 dark:border-white/10 dark:bg-[#202526] dark:text-white dark:placeholder:text-white/25';
const fieldClass = 'block space-y-2 text-[10px] font-semibold text-[#77766f] dark:text-white/60';

function updateItem(items: MenuItem[], id: string, updater: (item: MenuItem) => MenuItem): MenuItem[] {
  return items.map((item) => item._id === id
    ? updater(item)
    : { ...item, children: updateItem(item.children, id, updater) });
}

function removeItem(items: MenuItem[], id: string): MenuItem[] {
  return items.filter((item) => item._id !== id).map((item) => ({ ...item, children: removeItem(item.children, id) }));
}

function appendItem(items: MenuItem[], parentId: string | null, item: MenuItem): MenuItem[] {
  if (!parentId) return [...items, item];
  return items.map((current) => current._id === parentId
    ? { ...current, children: [...current.children, item] }
    : { ...current, children: appendItem(current.children, parentId, item) });
}

function moveItem(items: MenuItem[], id: string, direction: -1 | 1): MenuItem[] {
  const index = items.findIndex((item) => item._id === id);
  if (index >= 0) {
    const nextIndex = index + direction;
    if (nextIndex < 0 || nextIndex >= items.length) return items;
    const reordered = [...items];
    [reordered[index], reordered[nextIndex]] = [reordered[nextIndex], reordered[index]];
    return reordered;
  }
  return items.map((item) => ({ ...item, children: moveItem(item.children, id, direction) }));
}

function createId() {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID().replaceAll('-', '').slice(0, 24) : Math.random().toString(16).slice(2, 26).padEnd(24, '0');
}

function ensureItemIds(items: MenuItem[]): MenuItem[] {
  return items.map((item) => ({
    ...item,
    _id: item._id || createId(),
    targetType: item.targetType ?? 'custom',
    targetId: item.targetId ?? undefined,
    href: item.href ?? '',
    children: ensureItemIds(item.children ?? []),
  }));
}

export default function MenusPage() {
  const request = useRequestClient();
  const [location, setLocation] = useState<MenuLocation>('header');
  const [menus, setMenus] = useState<MenuData>(emptyMenus);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [parentId, setParentId] = useState<string | null>(null);
  const [form, setForm] = useState<ItemForm>(emptyForm);
  const [options, setOptions] = useState<MenuOption[]>([]);
  const [optionsLoading, setOptionsLoading] = useState(false);

  const loadMenus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await request<MenuData>({ url: '/api/admin/menus', errorTitle: 'دریافت منوها' });
      const data = result?.data ?? emptyMenus;
      setMenus({
        header: ensureItemIds(data.header),
        footer: ensureItemIds(data.footer),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت منوها ناموفق بود.');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void loadMenus(); }, [loadMenus]);

  useEffect(() => {
    if (!modalOpen || form.targetType === 'custom') {
      setOptions([]);
      return;
    }

    let isCurrent = true;
    setOptionsLoading(true);

    void request<MenuOption[]>({
      url: '/api/admin/menus/options?type=' + form.targetType,
      errorTitle: 'دریافت مقصدهای منو',
    }).then((result) => {
      if (isCurrent) setOptions(result?.data ?? []);
    }).catch((reason) => {
      if (isCurrent) {
        setOptions([]);
        setError(reason instanceof Error ? reason.message : 'دریافت مقصدها ناموفق بود.');
      }
    }).finally(() => {
      if (isCurrent) setOptionsLoading(false);
    });

    return () => { isCurrent = false; };
  }, [modalOpen, form.targetType, request]);

  const items = menus[location];

  function openCreate(targetParentId: string | null = null) {
    setEditingId(null);
    setParentId(targetParentId);
    setForm(emptyForm);
    setError('');
    setModalOpen(true);
  }

  function openEdit(item: MenuItem) {
    setEditingId(item._id ?? null);
    setParentId(null);
    setForm({
      label: item.label,
      targetType: item.targetType ?? 'custom',
      targetId: item.targetId ?? '',
      href: item.href ?? '',
      target: item.target,
      isActive: item.isActive,
    });
    setError('');
    setModalOpen(true);
  }

  function submitItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const selectedOption = options.find((option) => option.id === form.targetId);
    if (form.targetType !== 'custom' && !form.targetId) {
      setError('یک مقصد از فهرست انتخاب کنید.');
      return;
    }

    const itemData = {
      ...form,
      targetId: form.targetType === 'custom' ? undefined : form.targetId,
      href: form.targetType === 'custom' ? form.href : selectedOption?.href ?? '',
    };

    if (editingId) {
      setMenus((current) => ({
        ...current,
        [location]: updateItem(current[location], editingId, (item) => ({ ...item, ...itemData })),
      }));
    } else {
      const newItem: MenuItem = { ...itemData, _id: createId(), children: [] };
      setMenus((current) => ({
        ...current,
        [location]: appendItem(current[location], parentId, newItem),
      }));
    }
    setModalOpen(false);
  }

  function toggleItem(id: string) {
    setMenus((current) => ({
      ...current,
      [location]: updateItem(current[location], id, (item) => ({ ...item, isActive: !item.isActive })),
    }));
  }

  function deleteItem(item: MenuItem) {
    if (!window.confirm(`آیتم «${item.label}» و زیرمنوهای آن حذف شود؟`)) return;
    setMenus((current) => ({ ...current, [location]: removeItem(current[location], item._id ?? '') }));
  }

  function reorderItem(id: string, direction: -1 | 1) {
    setMenus((current) => ({ ...current, [location]: moveItem(current[location], id, direction) }));
  }

  async function saveCurrentMenu() {
    setSaving(true);
    setError('');
    setSuccess('');
    try {
      const result = await request({
        method: 'put',
        url: '/api/admin/menus',
        data: { location, items },
        errorTitle: 'ذخیره منو',
        successMessage: 'تغییرات منو ذخیره شد.',
      });
      if (!result?.success) throw new Error('ذخیره منو توسط سرور تأیید نشد.');
      setSuccess('تغییرات این منو با موفقیت ذخیره شد.');
      await loadMenus();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره منو ناموفق بود.');
    } finally {
      setSaving(false);
    }
  }

  function renderItems(list: MenuItem[], depth = 0): ReactNode {
    if (list.length === 0) {
      return depth === 0 ? <div className="rounded-xl border border-dashed border-[#dcd7cd] px-5 py-12 text-center dark:border-white/15"><AppIcon name="menu" size={26} className="mx-auto text-[#aaa69c]" /><p className="mt-3 text-xs font-bold">هنوز آیتمی در این منو وجود ندارد</p><p className="mt-1 text-[10px] text-[#929087]">اولین لینک منو را اضافه کنید.</p></div> : null;
    }

    return <div className={depth ? 'mt-3 space-y-2 border-r-2 border-[#eee8df] pr-4 dark:border-white/10' : 'space-y-3'}>
      {list.map((item, index) => (
        <article key={item._id} className={`rounded-xl border bg-white p-3 transition dark:bg-[#1b2021] ${item.isActive ? 'border-[#e7e2d9] dark:border-white/10' : 'border-dashed border-[#d8d2c8] opacity-60 dark:border-white/15'}`}>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="flex min-w-0 flex-1 items-center gap-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#f3f0e9] text-[10px] font-bold text-[#77766f] dark:bg-white/[0.06] dark:text-white/60">{index + 1}</span>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-[#252a2d] dark:text-white">{item.label}</p>
                <p dir="ltr" className="mt-1 truncate text-left font-mono text-[9px] text-[#929087]">{item.href}</p>
              </div>
              {!item.isActive && <span className="rounded-full bg-amber-50 px-2 py-1 text-[9px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">غیرفعال</span>}
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={() => reorderItem(item._id ?? '', -1)} disabled={index === 0} title="انتقال به بالا" className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e7e2d9] text-[#77766f] hover:text-[#ff5a1f] disabled:opacity-30 dark:border-white/10"><AppIcon name="arrow" size={14} /></button>
              <button type="button" onClick={() => reorderItem(item._id ?? '', 1)} disabled={index === list.length - 1} title="انتقال به پایین" className="flex h-8 w-8 rotate-180 items-center justify-center rounded-lg border border-[#e7e2d9] text-[#77766f] hover:text-[#ff5a1f] disabled:opacity-30 dark:border-white/10"><AppIcon name="arrow" size={14} /></button>
              {depth < 2 && <button type="button" onClick={() => openCreate(item._id ?? null)} className="h-8 rounded-lg border border-[#e7e2d9] px-2.5 text-[9px] font-bold hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10">زیرمنو +</button>}
              <button type="button" onClick={() => toggleItem(item._id ?? '')} className="h-8 rounded-lg border border-[#e7e2d9] px-2.5 text-[9px] font-bold dark:border-white/10">{item.isActive ? 'غیرفعال' : 'فعال'}</button>
              <button type="button" onClick={() => openEdit(item)} className="h-8 rounded-lg border border-[#e7e2d9] px-2.5 text-[9px] font-bold hover:text-[#ff5a1f] dark:border-white/10">ویرایش</button>
              <button type="button" onClick={() => deleteItem(item)} className="h-8 rounded-lg border border-rose-200 px-2.5 text-[9px] font-bold text-rose-600 hover:bg-rose-50 dark:border-rose-500/20 dark:hover:bg-rose-500/10">حذف</button>
            </div>
          </div>
          {item.children.length > 0 && renderItems(item.children, depth + 1)}
        </article>
      ))}
    </div>;
  }

  return (
    <div dir="rtl" className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-[#e4dfd5] pb-5 sm:flex-row sm:items-end sm:justify-between dark:border-white/10">
        <div>
          <p className="text-[10px] font-semibold text-[#ff5a1f]">محتوای فروشگاه / ساختار ناوبری</p>
          <h1 className="mt-2 text-2xl font-black text-[#202326] dark:text-white">مدیریت منوها</h1>
          <p className="mt-2 max-w-2xl text-xs leading-6 text-[#85877f] dark:text-white/45">لینک‌های هدر و فوتر را جداگانه مدیریت و مرتب کنید. تغییرات تا زمان ذخیره به سایت اعمال نمی‌شوند.</p>
        </div>
        <div className="flex gap-2">
          <button type="button" onClick={() => openCreate()} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#e5e0d7] bg-white px-4 text-xs font-bold transition hover:border-[#ffb69c] hover:text-[#ff5a1f] dark:border-white/10 dark:bg-white/[0.04]"><AppIcon name="plus" size={15} /> افزودن آیتم</button>
          <button type="button" onClick={() => void saveCurrentMenu()} disabled={saving || loading} className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white transition hover:bg-[#ed4d16] disabled:opacity-50">{saving ? 'در حال ذخیره...' : 'ذخیره منو'}</button>
        </div>
      </header>

      <section className="overflow-hidden rounded-2xl border border-[#e7e2d9] bg-white dark:border-white/10 dark:bg-[#1b2021]">
        <div role="tablist" aria-label="انتخاب محل منو" className="flex border-b border-[#eeeae2] px-4 dark:border-white/10 sm:px-6">
          <button type="button" role="tab" aria-selected={location === 'header'} onClick={() => { setLocation('header'); setError(''); setSuccess(''); }} className={`relative min-w-28 px-5 py-4 text-xs font-bold transition ${location === 'header' ? 'text-[#ff5a1f]' : 'text-[#85877f] hover:text-[#252a2d] dark:hover:text-white'}`}>منوی هدر{location === 'header' && <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-[#ff5a1f]" />}</button>
          <button type="button" role="tab" aria-selected={location === 'footer'} onClick={() => { setLocation('footer'); setError(''); setSuccess(''); }} className={`relative min-w-28 px-5 py-4 text-xs font-bold transition ${location === 'footer' ? 'text-[#ff5a1f]' : 'text-[#85877f] hover:text-[#252a2d] dark:hover:text-white'}`}>منوی فوتر{location === 'footer' && <span className="absolute inset-x-4 bottom-0 h-0.5 rounded-full bg-[#ff5a1f]" />}</button>
        </div>
        <div className="p-4 sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div><h2 className="text-sm font-extrabold">{location === 'header' ? 'آیتم‌های هدر' : 'آیتم‌های فوتر'}</h2><p className="mt-1 text-[10px] text-[#929087]">حداکثر سه سطح زیرمنو قابل تعریف است.</p></div>
            <span className="rounded-lg bg-[#f3f0e9] px-3 py-2 text-[10px] font-bold text-[#77766f] dark:bg-white/[0.06] dark:text-white/55">{items.length.toLocaleString('fa-IR')} آیتم اصلی</span>
          </div>
          {error && <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-700 dark:border-rose-500/20 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
          {success && <p role="status" className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs text-emerald-700 dark:border-emerald-500/20 dark:bg-emerald-500/10 dark:text-emerald-300">{success}</p>}
          {loading ? <div className="space-y-3">{[1,2,3].map((item) => <div key={item} className="h-16 animate-pulse rounded-xl bg-[#f1efe9] dark:bg-white/[0.04]" />)}</div> : renderItems(items)}
        </div>
      </section>

      {modalOpen && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center overflow-y-auto bg-[#111416]/70 p-4 backdrop-blur-[2px]" onMouseDown={(event) => { if (event.target === event.currentTarget) setModalOpen(false); }}>
          <form onSubmit={submitItem} dir="rtl" className="w-full max-w-lg rounded-2xl border border-[#e7e2d9] bg-[#faf9f6] p-5 text-[#252a2d] shadow-2xl dark:border-white/10 dark:bg-[#1b2021] dark:text-white sm:p-6">
            <div className="mb-5 flex items-start justify-between"><div><p className="text-[10px] font-bold text-[#ff5a1f]">{location === 'header' ? 'منوی هدر' : 'منوی فوتر'}</p><h2 className="mt-1 text-lg font-black">{editingId ? 'ویرایش آیتم منو' : parentId ? 'افزودن زیرمنو' : 'افزودن آیتم منو'}</h2></div><button type="button" onClick={() => setModalOpen(false)} aria-label="بستن" className="rounded-lg p-2 text-[#85877f] hover:bg-[#efede8] dark:hover:bg-white/[0.06]"><AppIcon name="close" /></button></div>
            <div className="space-y-4">
              <label className={fieldClass}>عنوان نمایشی<input required maxLength={80} autoFocus value={form.label} onChange={(event) => setForm((current) => ({ ...current, label: event.target.value }))} placeholder="مثلاً محصولات" className={inputClass} /></label>
              <label className={fieldClass}>نوع مقصد
                <select value={form.targetType} onChange={(event) => setForm((current) => ({ ...current, targetType: event.target.value as MenuTargetType, targetId: '', href: '' }))} className={inputClass}>
                  <option value="category">دسته‌بندی</option>
                  <option value="brand">برند</option>
                  <option value="page">صفحه ثابت منتشرشده</option>
                  <option value="custom">لینک سفارشی</option>
                </select>
              </label>
              {form.targetType === 'custom' ? (
                <label className={fieldClass}>آدرس لینک
                  <input required maxLength={500} value={form.href} onChange={(event) => setForm((current) => ({ ...current, href: event.target.value }))} placeholder="/products یا https://example.com" className={inputClass} dir="ltr" />
                </label>
              ) : (
                <label className={fieldClass}>انتخاب مقصد
                  <select required value={form.targetId} onChange={(event) => {
                    const selected = options.find((option) => option.id === event.target.value);
                    setForm((current) => ({ ...current, targetId: event.target.value, href: selected?.href ?? '', label: selected?.label ?? current.label }));
                  }} className={inputClass} disabled={optionsLoading}>
                    <option value="">{optionsLoading ? 'در حال دریافت فهرست...' : 'یک مورد انتخاب کنید'}</option>
                    {options.map((option) => <option key={option.id} value={option.id}>{option.label}</option>)}
                  </select>
                  {form.targetId && <span dir="ltr" className="block rounded-lg bg-[#f0eee8] px-3 py-2 text-left font-mono text-[10px] text-[#77766f] dark:bg-white/[0.05] dark:text-white/50">{options.find((option) => option.id === form.targetId)?.href ?? form.href}</span>}
                  {!optionsLoading && options.length === 0 && <span className="text-[10px] font-medium text-amber-600">مورد فعالی برای این نوع مقصد پیدا نشد.</span>}
                </label>
              )}
              <label className={fieldClass}>نحوه باز شدن لینک<select value={form.target} onChange={(event) => setForm((current) => ({ ...current, target: event.target.value as ItemForm['target'] }))} className={inputClass}><option value="_self">همان تب</option><option value="_blank">تب جدید</option></select></label>
              <label className="flex items-center gap-2 text-xs text-[#555d68] dark:text-white/70"><input type="checkbox" checked={form.isActive} onChange={(event) => setForm((current) => ({ ...current, isActive: event.target.checked }))} className="h-4 w-4 accent-[#ff5a1f]" /> این آیتم فعال باشد</label>
            </div>
            <div className="mt-6 flex justify-end gap-2 border-t border-[#e9e5dd] pt-4 dark:border-white/10"><button type="button" onClick={() => setModalOpen(false)} className="h-10 rounded-xl border border-[#ded9cf] px-4 text-xs dark:border-white/10">انصراف</button><button type="submit" className="h-10 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white">{editingId ? 'ثبت تغییرات' : 'افزودن آیتم'}</button></div>
          </form>
        </div>
      )}
    </div>
  );
}
