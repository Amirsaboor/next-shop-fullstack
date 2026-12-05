'use client';

import AppIcon from '@/components/ui/AppIcon';
import { useToast } from '@/components/admin/toast-provider';
import { useRequestClient } from '@/hooks/use-request-client';
import { useCallback, useEffect, useState } from 'react';

type AttributeOption = { _id: string; name: string; values: string[] };
type FilterCondition = { attributeId: string; values: string[]; sortOrder: number };
type FilterGroup = { name: string; operator: 'AND' | 'OR'; sortOrder: number; conditions: FilterCondition[] };
type FilterConfig = { isEnabled: boolean; operator: 'AND' | 'OR'; groups: FilterGroup[] };

const inputClass = 'h-10 rounded-xl border border-[#e5e7eb] bg-white px-3 text-xs text-[#303740] outline-none focus:border-[#ff9b78] dark:border-white/10 dark:bg-[#1d222a] dark:text-white';
const emptyConfig: FilterConfig = { isEnabled: false, operator: 'AND', groups: [] };

export default function ProductFiltersPage() {
  const request = useRequestClient();
  const showToast = useToast();
  const [config, setConfig] = useState<FilterConfig>(emptyConfig);
  const [attributes, setAttributes] = useState<AttributeOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const result = await request<{ config: FilterConfig; attributes: AttributeOption[] }>({
        url: '/api/admin/product-filters',
        errorTitle: 'دریافت تنظیمات فیلتر',
      });
      setConfig(result?.data?.config ?? emptyConfig);
      setAttributes(result?.data?.attributes ?? []);
      setError('');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'دریافت تنظیمات فیلتر ناموفق بود');
    } finally {
      setLoading(false);
    }
  }, [request]);

  useEffect(() => { void load(); }, [load]);

  function addGroup() {
    setConfig((current) => ({
      ...current,
      groups: [...current.groups, {
        name: 'گروه فیلتر ' + (current.groups.length + 1),
        operator: 'AND',
        sortOrder: current.groups.length,
        conditions: [],
      }],
    }));
  }

  function updateGroup(index: number, patch: Partial<FilterGroup>) {
    setConfig((current) => ({
      ...current,
      groups: current.groups.map((group, i) => i === index ? { ...group, ...patch } : group),
    }));
  }

  function addCondition(groupIndex: number) {
    const usedIds = config.groups.flatMap((group) => group.conditions.map((condition) => condition.attributeId));
    const available = attributes.find((attribute) => !usedIds.includes(attribute._id));
    if (!available) {
      showToast('warning', 'ویژگی جدیدی در دسترس نیست', 'هر ویژگی فقط یک‌بار در تنظیمات فیلتر قابل استفاده است.');
      return;
    }
    const group = config.groups[groupIndex];
    updateGroup(groupIndex, {
      conditions: [...group.conditions, { attributeId: available._id, values: [], sortOrder: group.conditions.length }],
    });
  }

  function updateCondition(groupIndex: number, conditionIndex: number, patch: Partial<FilterCondition>) {
    const group = config.groups[groupIndex];
    updateGroup(groupIndex, {
      conditions: group.conditions.map((condition, i) => i === conditionIndex ? { ...condition, ...patch } : condition),
    });
  }

  function moveGroup(index: number, direction: -1 | 1) {
    const target = index + direction;
    if (target < 0 || target >= config.groups.length) return;
    setConfig((current) => {
      const groups = [...current.groups];
      [groups[index], groups[target]] = [groups[target], groups[index]];
      return { ...current, groups: groups.map((group, i) => ({ ...group, sortOrder: i })) };
    });
  }

  async function save() {
    setSaving(true);
    setError('');
    const payload = {
      ...config,
      groups: config.groups.map((group, groupIndex) => ({
        ...group,
        sortOrder: groupIndex,
        conditions: group.conditions.map((condition, conditionIndex) => ({ ...condition, sortOrder: conditionIndex })),
      })),
    };
    try {
      await request({
        method: 'put',
        url: '/api/admin/product-filters',
        data: payload,
        errorTitle: 'ذخیره تنظیمات فیلتر',
        successMessage: 'تنظیمات فیلتر ذخیره شد',
      });
      setConfig(payload);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'ذخیره تنظیمات ناموفق بود');
    } finally {
      setSaving(false);
    }
  }

  const usedAttributeIds = config.groups.flatMap((group) => group.conditions.map((condition) => condition.attributeId));

  if (loading) {
    return <div dir="rtl" className="space-y-4"><div className="h-8 w-56 animate-pulse rounded-lg bg-[#e9ebef] dark:bg-white/10" /><div className="h-64 animate-pulse rounded-2xl bg-[#e9ebef] dark:bg-white/10" /></div>;
  }

  return (
    <div dir="rtl" className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="mb-2 text-[11px] text-[#9299a3]">مدیریت محصولات / فیلترها</p>
          <h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">فیلتر پیشرفته محصولات</h1>
          <p className="mt-2 text-xs text-[#8d949e]">ویژگی‌ها را انتخاب و ترتیب و منطق ترکیب شرط‌ها را مشخص کنید.</p>
        </div>
        <button type="button" onClick={() => void save()} disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50">
          <AppIcon name="check-circle" size={15} /> {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}
        </button>
      </header>

      <section className="rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-[#303740] dark:text-white">وضعیت فیلترها</h2>
            <p className="mt-1 text-[10px] text-[#9299a3]">با فعال‌سازی، این ساختار در مرحله اتصال به فروشگاه قابل استفاده خواهد بود.</p>
          </div>
          <label className="flex items-center gap-2 text-xs font-semibold text-[#59616c] dark:text-white/70">
            <input type="checkbox" checked={config.isEnabled} onChange={(event) => setConfig((current) => ({ ...current, isEnabled: event.target.checked }))} className="h-4 w-4 accent-[#ff5a1f]" />
            فعال‌سازی تنظیمات
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3 border-t border-[#edf0f3] pt-4 dark:border-white/10">
          <span className="text-xs font-semibold text-[#59616c] dark:text-white/70">منطق بین گروه‌ها:</span>
          <select value={config.operator} onChange={(event) => setConfig((current) => ({ ...current, operator: event.target.value as 'AND' | 'OR' }))} className={inputClass}>
            <option value="AND">AND — همه گروه‌ها برقرار باشند</option>
            <option value="OR">OR — حداقل یک گروه برقرار باشد</option>
          </select>
        </div>
      </section>

      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div><h2 className="text-sm font-bold text-[#303740] dark:text-white">گروه‌های شرط</h2><p className="mt-1 text-[10px] text-[#9299a3]">ترتیب گروه‌ها و ویژگی‌ها اولویت نمایش آن‌ها را مشخص می‌کند.</p></div>
          <button type="button" onClick={addGroup} className="inline-flex h-10 items-center gap-2 rounded-xl border border-[#ff5a1f]/30 px-4 text-xs font-bold text-[#ff5a1f]"><AppIcon name="plus" size={14} /> افزودن گروه</button>
        </div>

        {config.groups.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#d9dde3] bg-white p-12 text-center dark:border-white/15 dark:bg-[#20242c]">
            <p className="text-sm font-semibold text-[#59616c] dark:text-white/70">هنوز گروه شرطی ساخته نشده است.</p>
            <p className="mt-2 text-xs text-[#9299a3]">برای شروع، یک گروه اضافه کنید و ویژگی‌های موردنظر را در آن قرار دهید.</p>
          </div>
        ) : config.groups.map((group, groupIndex) => (
          <article key={groupIndex} className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
            <header className="flex flex-wrap items-center gap-3 border-b border-[#edf0f3] bg-[#f8f8f9] p-4 dark:border-white/10 dark:bg-white/[0.03]">
              <input aria-label="نام گروه" value={group.name} onChange={(event) => updateGroup(groupIndex, { name: event.target.value })} className={inputClass + ' min-w-36 flex-1'} />
              <select aria-label="منطق شرط‌های گروه" value={group.operator} onChange={(event) => updateGroup(groupIndex, { operator: event.target.value as 'AND' | 'OR' })} className={inputClass}>
                <option value="AND">AND — همه شرط‌ها</option><option value="OR">OR — حداقل یک شرط</option>
              </select>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => moveGroup(groupIndex, -1)} disabled={groupIndex === 0} aria-label="انتقال گروه به بالا" className="rounded-lg border border-[#e5e7eb] p-2 disabled:opacity-30 dark:border-white/10"><AppIcon name="chevron" size={14} /></button>
                <button type="button" onClick={() => moveGroup(groupIndex, 1)} disabled={groupIndex === config.groups.length - 1} aria-label="انتقال گروه به پایین" className="rounded-lg border border-[#e5e7eb] p-2 disabled:opacity-30 dark:border-white/10"><AppIcon name="chevron" size={14} className="-rotate-180" /></button>
                <button type="button" onClick={() => setConfig((current) => ({ ...current, groups: current.groups.filter((_, i) => i !== groupIndex).map((item, i) => ({ ...item, sortOrder: i })) }))} aria-label="حذف گروه" className="rounded-lg border border-rose-200 p-2 text-rose-500 dark:border-rose-500/20"><AppIcon name="minus-circle" size={14} /></button>
              </div>
            </header>
            <div className="space-y-3 p-4">
              {group.conditions.map((condition, conditionIndex) => {
                const attribute = attributes.find((item) => item._id === condition.attributeId);
                return (
                  <div key={conditionIndex} className="grid gap-3 rounded-xl border border-[#edf0f3] p-3 dark:border-white/10 md:grid-cols-[minmax(180px,.8fr)_minmax(0,2fr)_auto]">
                    <select value={condition.attributeId} onChange={(event) => updateCondition(groupIndex, conditionIndex, { attributeId: event.target.value, values: [] })} className={inputClass}>
                      {attributes.filter((item) => item._id === condition.attributeId || !usedAttributeIds.includes(item._id)).map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
                    </select>
                    <div className="flex flex-wrap gap-2">
                      {attribute?.values.map((value) => (
                        <label key={value} className={'flex cursor-pointer items-center gap-2 rounded-lg border px-3 py-2 text-[10px] ' + (condition.values.includes(value) ? 'border-[#ff5a1f]/50 bg-[#ff5a1f]/[0.07] text-[#e6531d]' : 'border-[#e5e7eb] text-[#68717d] dark:border-white/10 dark:text-white/65')}>
                          <input type="checkbox" checked={condition.values.includes(value)} onChange={(event) => updateCondition(groupIndex, conditionIndex, { values: event.target.checked ? [...condition.values, value] : condition.values.filter((item) => item !== value) })} className="accent-[#ff5a1f]" />
                          {value}
                        </label>
                      ))}
                      {!attribute?.values.length && <span className="text-[10px] text-[#9299a3]">این ویژگی مقدار قابل انتخاب ندارد.</span>}
                    </div>
                    <button type="button" onClick={() => updateGroup(groupIndex, { conditions: group.conditions.filter((_, i) => i !== conditionIndex).map((item, i) => ({ ...item, sortOrder: i })) })} className="rounded-lg px-3 py-2 text-[10px] text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-500/10">حذف شرط</button>
                  </div>
                );
              })}
              <button type="button" onClick={() => addCondition(groupIndex)} disabled={attributes.length === usedAttributeIds.length} className="inline-flex h-9 items-center gap-2 rounded-lg border border-dashed border-[#d9dde3] px-3 text-[10px] font-semibold text-[#68717d] disabled:opacity-40 dark:border-white/15 dark:text-white/60"><AppIcon name="plus" size={13} /> افزودن شرط ویژگی</button>
            </div>
          </article>
        ))}
      </section>

      {attributes.length === 0 && <p className="rounded-xl bg-amber-50 p-4 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-200">برای ساخت فیلتر ابتدا باید در بخش ویژگی‌ها، ویژگی فعال و دارای مقدار تعریف کنید.</p>}
      {error && <p className="rounded-xl bg-rose-50 p-4 text-xs text-rose-600 dark:bg-rose-500/10 dark:text-rose-300">{error}</p>}
      <div className="flex justify-end"><button type="button" onClick={() => void save()} disabled={saving} className="inline-flex h-11 items-center gap-2 rounded-xl bg-[#ff5a1f] px-5 text-xs font-bold text-white disabled:opacity-50"><AppIcon name="save" size={15} /> {saving ? 'در حال ذخیره...' : 'ذخیره تنظیمات'}</button></div>
    </div>
  );
}
