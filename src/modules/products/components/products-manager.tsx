'use client';
import AppIcon from '@/components/ui/AppIcon';
import { useToast } from '@/components/admin/toast-provider';
import ProductInventoryManager from '@/modules/products/components/product-inventory-manager';
import ProductWizardNavigation from '@/modules/products/components/product-wizard-navigation';
import ProductWizardFooter from '@/modules/products/components/product-wizard-footer';
import { useRequestClient } from '@/hooks/use-request-client';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type Category = { _id: string; name: string; parent: string | null; isActive?: boolean };
type Brand = { _id: string; name: string; isActive: boolean };
type Attribute = { _id: string; name: string; values: string[]; isActive: boolean };
type ImageItem = { url: string; alt?: string; isPrimary?: boolean };
type Variant = { _id?: string; name: string; sku: string; price: number; compareAtPrice?: number | null; stock: number; isActive: boolean; attributes?: { name: string; value: string }[] };
type Product = {
  _id: string; name: string; productCode: string; slug: string; description?: string; summary?: string;
  category: string | Category; categories?: (string | Category)[]; brand?: string;
  brandId?: string | { _id: string; name: string } | null;
  attributes?: { attribute: string | { _id: string; name: string; values: string[] }; value?: string; values?: string[] }[];
  images: ImageItem[]; price: number; compareAtPrice?: number | null; discountPercent?: number | null;
  stock: number; hasVariants: boolean; variants: Variant[]; tags: string[]; seoTitle?: string;
  metaDescription?: string; metaKeywords?: string[]; isActive: boolean; isFeatured: boolean; sortOrder: number;
};
type Form = {
  name: string; productCode: string; slug: string; categories: string[]; brandId: string;
  price: string; compareAtPrice: string; discountPercent: string; stock: string;
  hasVariants: boolean; variants: Variant[]; images: ImageItem[]; summary: string; description: string;
  attributes: { attributeId: string; values: string[] }[]; tags: string;
  seoTitle: string; metaDescription: string; metaKeywords: string;
  isFeatured: boolean; isActive: boolean; sortOrder: string;
};
type Filters = { search: string; category: string; status: string; sort: string; limit: string };
type Pagination = { page: number; limit: number; total: number; totalPages: number; hasNextPage: boolean; hasPreviousPage: boolean };
const steps = ['اطلاعات پایه','قیمت و تنوع','تصاویر','توضیحات و ویژگی‌ها','سئو','بازبینی','موجودی انبارها'];
const empty: Form = { name:'', productCode:'', slug:'', categories:[], brandId:'', price:'', compareAtPrice:'', discountPercent:'', stock:'0', hasVariants:false, variants:[], images:[], summary:'', description:'', attributes:[], tags:'', seoTitle:'', metaDescription:'', metaKeywords:'', isFeatured:false, isActive:true, sortOrder:'0' };
const initialFilters: Filters = { search:'', category:'', status:'all', sort:'newest', limit:'12' };
const nf = new Intl.NumberFormat('fa-IR');
const money = (value:number) => nf.format(value) + ' تومان';
const input = 'h-11 w-full rounded-xl border border-[#e7e9ed] bg-white px-3 text-[11px] text-[#343a43] outline-none focus:border-[#ff9b78] disabled:opacity-60 dark:border-white/10 dark:bg-[#1d222a] dark:text-white';
const field = 'block space-y-1.5 text-[10px] font-semibold text-[#68717d] dark:text-white/60';
const button = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[11px] font-bold transition disabled:opacity-40';
function idOf(value: string | Category | undefined) { return typeof value === 'string' ? value : value?._id ?? ''; }
function stockOf(product: Product) { return product.hasVariants ? (product.variants ?? []).reduce((sum,item) => sum + (item.isActive ? item.stock : 0),0) : product.stock; }
function toForm(product: Product): Form {
  const categoryIds = product.categories?.map(idOf).filter(Boolean) ?? [];
  return {
    ...empty, name:product.name ?? '', productCode:product.productCode ?? '', slug:product.slug ?? '',
    categories:categoryIds.length ? categoryIds : [idOf(product.category)].filter(Boolean),
    brandId:typeof product.brandId === 'string' ? product.brandId : product.brandId?._id ?? '',
    price:String(product.price ?? ''), compareAtPrice:product.compareAtPrice == null ? '' : String(product.compareAtPrice),
    discountPercent:product.discountPercent == null ? '' : String(product.discountPercent), stock:String(product.stock ?? 0),
    hasVariants:product.hasVariants ?? false, variants:product.variants ?? [], images:product.images ?? [],
    summary:product.summary ?? '', description:product.description ?? '',
    attributes:product.attributes?.map((item) => ({ attributeId:typeof item.attribute === 'string' ? item.attribute : item.attribute._id, values:item.values ?? (item.value ? [item.value] : []) })) ?? [],
    tags:(product.tags ?? []).join(', '), seoTitle:product.seoTitle ?? '', metaDescription:product.metaDescription ?? '',
    metaKeywords:(product.metaKeywords ?? []).join(', '), isFeatured:product.isFeatured ?? false,
    isActive:product.isActive ?? true, sortOrder:String(product.sortOrder ?? 0),
  };
}

export type ProductsPageProps = { editorOnly?: boolean; editorProductId?: string; initialBrandId?: string; initialCategoryId?: string; onEditorCancel?: () => void; onProductSaved?: () => void; onInventoryChanged?: () => void };

export default function ProductsManager({ editorOnly = false, editorProductId, initialBrandId, initialCategoryId, onEditorCancel, onProductSaved, onInventoryChanged }: ProductsPageProps) {
  const request = useRequestClient();
  const showToast = useToast();
  const requestId = useRef(0);
  const [products,setProducts] = useState<Product[]>([]);
  const [categories,setCategories] = useState<Category[]>([]);
  const [brands,setBrands] = useState<Brand[]>([]);
  const [catalog,setCatalog] = useState<Attribute[]>([]);
  const [filters,setFilters] = useState<Filters>({ ...initialFilters, category: initialCategoryId ?? '' });
  const [applied,setApplied] = useState<Filters>({ ...initialFilters, category: initialCategoryId ?? '' });
  const [page,setPage] = useState(1);
  const [pagination,setPagination] = useState<Pagination>({page:1,limit:12,total:0,totalPages:0,hasNextPage:false,hasPreviousPage:false});
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState('');
  const [reload,setReload] = useState(0);
  const [mode,setMode] = useState<'view'|'create'|'edit'|null>(null);
  const [selected,setSelected] = useState<Product|null>(null);
  const [form,setForm] = useState<Form>(empty);
  const [step,setStep] = useState(0);
  const [formError,setFormError] = useState('');
  const [saving,setSaving] = useState(false);
  const [uploading,setUploading] = useState(false);
  const [detailsLoading,setDetailsLoading] = useState(false);
  const [archiveConfirm,setArchiveConfirm] = useState(false);
  const [quickAttributeOpen,setQuickAttributeOpen] = useState(false);
  const [categoryPickerOpen,setCategoryPickerOpen] = useState(false);
  const [categorySearch,setCategorySearch] = useState('');
  const categoryPickerRef = useRef<HTMLDivElement>(null);
  const categoryDropdownRef = useRef<HTMLDivElement>(null);
  const productModalRef = useRef<HTMLElement>(null);
  const [categoryPickerPosition, setCategoryPickerPosition] = useState<{ top: number; left: number; width: number; maxHeight: number } | null>(null);
  const [quickAttributeName,setQuickAttributeName] = useState('');
  const [quickAttributeSlug,setQuickAttributeSlug] = useState('');
  const [quickAttributeValues,setQuickAttributeValues] = useState('');
  const [mounted,setMounted] = useState(false);

  useEffect(() => { setMounted(true); },[]);
  useEffect(() => {
    if (!categoryPickerOpen) return;

    const updatePosition = () => {
      const anchor = categoryPickerRef.current?.getBoundingClientRect();
      if (!anchor) return;

      const modalBounds = productModalRef.current?.getBoundingClientRect();
      const safeTop = modalBounds ? modalBounds.top + 132 : 12;
      const safeBottom = modalBounds ? modalBounds.bottom - 76 : window.innerHeight - 12;
      const spaceBelow = Math.max(0, safeBottom - anchor.bottom - 8);
      const spaceAbove = Math.max(0, anchor.top - safeTop - 8);
      const openBelow = spaceBelow >= spaceAbove || spaceAbove < 140;
      const availableSpace = openBelow ? spaceBelow : spaceAbove;
      const maxHeight = Math.max(100, Math.min(320, availableSpace));
      const top = openBelow
        ? anchor.bottom + 8
        : anchor.top - maxHeight - 8;

      setCategoryPickerPosition({
        top,
        left: Math.max(8, Math.min(anchor.left, window.innerWidth - anchor.width - 8)),
        width: Math.min(anchor.width, window.innerWidth - 16),
        maxHeight,
      });
    };

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (!categoryPickerRef.current?.contains(target) && !categoryDropdownRef.current?.contains(target)) {
        setCategoryPickerOpen(false);
      }
    };

    updatePosition();
    document.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
    };
  }, [categoryPickerOpen]);

  useEffect(() => {
    if (!mode || editorOnly) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [mode, editorOnly]);
  useEffect(() => {
    setFilters((current) => ({ ...current, category: initialCategoryId ?? '' }));
    setApplied((current) => ({ ...current, category: initialCategoryId ?? '' }));
    setPage(1);
  }, [initialCategoryId]);
  useEffect(() => {
    let active = true;
    Promise.all([
      request<Category[]>({url:'/api/admin/categories?status=all'}),
      request<Brand[]>({url:'/api/admin/brands'}),
      request<Attribute[]>({url:'/api/admin/attributes'}),
    ]).then(([c,b,a]) => {
      if (!active) return;
      setCategories(c?.data ?? []);
      setBrands(b?.data ?? []);
      setCatalog(a?.data ?? []);
    }).catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'دریافت اطلاعات پایه ناموفق بود'); });
    return () => { active = false; };
  },[request]);

  useEffect(() => {
    if (!editorOnly || !editorProductId) return;
    let active = true;
    setDetailsLoading(true);
    request<Product>({ url: '/api/admin/products/' + editorProductId, errorTitle: 'دریافت محصول برای ویرایش' })
      .then((result) => {
        if (!active) return;
        if (!result?.data) {
          setError('محصول موردنظر پیدا نشد.');
          return;
        }
        setSelected(result.data);
        setForm(toForm(result.data));
        setStep(0);
        setFormError('');
        setMode('edit');
      })
      .catch((reason) => { if (active) setError(reason instanceof Error ? reason.message : 'دریافت محصول برای ویرایش ناموفق بود'); })
      .finally(() => { if (active) setDetailsLoading(false); });
    return () => { active = false; };
  }, [editorOnly, editorProductId, request]);

  const load = useCallback(async () => {
    const id = ++requestId.current;
    setLoading(true); setError('');
    const params = new URLSearchParams({page:String(page),limit:applied.limit,status:applied.status,sort:applied.sort});
    if (applied.search.trim()) params.set('search',applied.search.trim());
    if (applied.category) params.set('category',applied.category);
    if (initialBrandId) params.set('brand',initialBrandId);
    try {
      const result = await request<Product[]>({url:'/api/admin/products?'+params.toString(),errorTitle:'دریافت محصولات'});
      if (id !== requestId.current) return;
      setProducts(result?.data ?? []);
      if (result?.pagination) setPagination(result.pagination as Pagination);
    } catch (reason) {
      if (id !== requestId.current) return;
      setProducts([]);
      setError(reason instanceof Error ? reason.message : 'دریافت محصولات ناموفق بود');
    } finally { if (id === requestId.current) setLoading(false); }
  },[request,page,applied,initialBrandId]);
  useEffect(() => { if (!editorOnly) void load(); },[load,reload,editorOnly]);

  function update<K extends keyof Form>(key:K,value:Form[K]) { setForm((current) => ({...current,[key]:value})); }
  function close() { setMode(null); setSelected(null); setForm(empty); setStep(0); setFormError(''); setArchiveConfirm(false); if (editorOnly) onEditorCancel?.(); }
  function openCreate() { setSelected(null); setForm(empty); setStep(0); setFormError(''); setMode('create'); }
  async function openProduct(product:Product,next:'view'|'edit') {
    setSelected(product); setForm(toForm(product)); setStep(0); setFormError(''); setMode(next); setDetailsLoading(true);
    try {
      const result = await request<Product>({url:'/api/admin/products/'+product._id,errorTitle:'دریافت جزئیات محصول'});
      if (result?.data) { setSelected(result.data); setForm(toForm(result.data)); }
    } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'دریافت جزئیات محصول ناموفق بود'); }
    finally { setDetailsLoading(false); }
  }
  useEffect(() => {
    if (!mode) return;
    const handler = (event:KeyboardEvent) => { if (event.key === 'Escape' && !saving && !uploading) close(); };
    document.addEventListener('keydown',handler);
    return () => document.removeEventListener('keydown',handler);
  },[mode,saving,uploading]);

  const discount = Number(form.discountPercent);
  const salePrice = form.compareAtPrice !== '' && form.discountPercent !== ''
    ? Math.floor((Number(form.compareAtPrice) * (1-discount/100))/1000)*1000 : null;

  async function upload(file:File) {
    setUploading(true); setFormError('');
    try {
      const data = new FormData(); data.append('file',file);
      const result = await request<{url:string}>({method:'post',url:'/api/admin/products/upload',data,errorTitle:'بارگذاری تصویر',successMessage:'تصویر با موفقیت بارگذاری شد'});
      if (result?.data?.url) update('images',[...form.images,{url:result.data.url,alt:form.name,isPrimary:form.images.length===0}]);
    } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'بارگذاری تصویر ناموفق بود'); }
    finally { setUploading(false); }
  }

  function payload(includeStatus:boolean) {
    return {
      name:form.name.trim(),productCode:form.productCode.trim(),slug:form.slug.trim(),
      category:form.categories[0] ?? '',categories:form.categories,brandId:form.brandId || null,
      price:salePrice ?? Number(form.price),compareAtPrice:form.compareAtPrice === '' ? null : Number(form.compareAtPrice),
      discountPercent:form.discountPercent === '' ? null : discount,
      stock:0,hasVariants:form.hasVariants,
      variants:form.hasVariants ? form.variants.map(({_id,...item}) => ({...item,stock:0})) : [],
      images:form.images,attributes:form.attributes.filter((item) => item.attributeId && item.values.length).map((item) => ({ attributeId: item.attributeId, values: item.values })),
      summary:form.summary,description:form.description,tags:form.tags.split(',').map((item) => item.trim()).filter(Boolean),
      seoTitle:form.seoTitle.trim(),metaDescription:form.metaDescription.trim(),
      metaKeywords:form.metaKeywords.split(',').map((item) => item.trim()).filter(Boolean),
      isFeatured:form.isFeatured,sortOrder:Number(form.sortOrder),...(includeStatus ? {isActive:form.isActive} : {}),
    };
  }
  async function submit(event:React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); setFormError('');
    if (!form.name.trim() || !form.productCode.trim() || !form.slug.trim() || form.categories.length===0) {
      setFormError('نام، کد، شناسه URL و حداقل یک دسته‌بندی الزامی است.'); showToast('warning', 'اطلاعات محصول ناقص است', 'نام، کد، شناسه URL و حداقل یک دسته‌بندی الزامی است.'); setStep(0); return;
    }
    if (form.discountPercent !== '' && (!Number.isFinite(discount) || discount<0 || discount>100 || !form.compareAtPrice)) {
      setFormError('برای تخفیف درصدی، قیمت قبل از تخفیف و درصدی بین صفر تا صد وارد کنید.'); showToast('warning', 'اطلاعات تخفیف معتبر نیست', 'قیمت قبل از تخفیف و درصدی بین صفر تا صد وارد کنید.'); setStep(1); return;
    }
    if (salePrice===null && (!Number.isFinite(Number(form.price)) || Number(form.price)<0)) {
      setFormError('قیمت فروش معتبر نیست.'); showToast('warning', 'قیمت محصول معتبر نیست'); setStep(1); return;
    }
    if (form.hasVariants && form.variants.length===0) { setFormError('برای محصول دارای تنوع حداقل یک تنوع اضافه کنید.'); showToast('warning', 'تنوع محصول ثبت نشده است', 'حداقل یک تنوع به محصول اضافه کنید.'); setStep(1); return; }
    setSaving(true);
    try {
      const creating = mode==='create';
      const result = await request<Product>({
        method:creating?'post':'patch',
        url:creating?'/api/admin/products':'/api/admin/products/'+selected?._id,
        data:payload(!creating),errorTitle:creating?'افزودن محصول':'ویرایش محصول',successMessage:creating?'محصول جدید ثبت شد':'تغییرات محصول ذخیره شد',
      });
      if (result?.data) {
        if (creating) {
          setSelected(result.data);
          setForm(toForm(result.data));
          setMode('edit');
          setStep(6);
          setFormError('');
          setReload((value) => value + 1);
          return;
        }
        if (editorOnly) {
          onProductSaved?.();
          return;
        }
        close();
        setReload((value) => value+1);
      }
    } catch (reason) { setFormError(reason instanceof Error ? reason.message : 'ذخیره محصول ناموفق بود'); }
    finally { setSaving(false); }
  }
  async function archive() {
    if (!selected) return;
    setSaving(true);
    try { await request({method:'delete',url:'/api/admin/products/'+selected._id,errorTitle:'غیرفعال‌سازی محصول',successMessage:'محصول غیرفعال شد'}); close(); setReload((value)=>value+1); }
    catch (reason) { setFormError(reason instanceof Error ? reason.message : 'غیرفعال‌سازی ناموفق بود'); }
    finally { setSaving(false); }
  }

  async function createAttributeInline() {
    const values=[...new Set(quickAttributeValues.split(',').map((item)=>item.trim()).filter(Boolean))];
    if (!quickAttributeName.trim() || !/^[a-zA-Z0-9-]{2,120}$/.test(quickAttributeSlug) || values.length===0) { setFormError('نام، شناسه انگلیسی و حداقل یک مقدار ویژگی را وارد کنید.'); return; }
    try {
      const result=await request<Attribute>({method:'post',url:'/api/admin/attributes',data:{name:quickAttributeName.trim(),slug:quickAttributeSlug.trim(),values,sortOrder:catalog.length+1},errorTitle:'ایجاد ویژگی',successMessage:'ویژگی جدید ثبت شد'});
      const createdAttribute = result?.data;
      if (!createdAttribute) {
        setFormError('ویژگی ایجاد شد اما اطلاعات آن از سرور دریافت نشد.');
        return;
      }
      setCatalog((current) => [...current, createdAttribute]);
      update('attributes', [...form.attributes, { attributeId: createdAttribute._id, values: [] }]);
      setQuickAttributeOpen(false);
      setQuickAttributeName('');
      setQuickAttributeSlug('');
      setQuickAttributeValues('');
      setFormError('');
    } catch(reason){setFormError(reason instanceof Error?reason.message:'ایجاد ویژگی ناموفق بود');}
  }

  const categoryOptions = categories.map((item) => {
    const parent = categories.find((candidate) => candidate._id===item.parent);
    return {...item,label:parent ? parent.name+' / '+item.name : item.name};
  });
  const filteredCategoryOptions = categoryOptions.filter((item) =>
    item.label.toLocaleLowerCase('fa').includes(categorySearch.trim().toLocaleLowerCase('fa')),
  );
  const selectedCategoryOptions = categoryOptions.filter((item) => form.categories.includes(item._id));

  const quickAttributeModal = quickAttributeOpen ? <div className="fixed inset-0 z-[120] flex items-center justify-center bg-black/55 p-4" onMouseDown={(e)=>{if(e.target===e.currentTarget)setQuickAttributeOpen(false);}}><div dir="rtl" className="w-full max-w-lg rounded-2xl bg-white p-5 text-[#202326] shadow-2xl dark:bg-[#20242c] dark:text-white"><div className="flex items-center justify-between"><h3 className="text-sm font-extrabold">تعریف ویژگی جدید</h3><button type="button" onClick={()=>setQuickAttributeOpen(false)} className="text-2xl text-[#9299a3]">×</button></div><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className={field}>نام ویژگی<input value={quickAttributeName} onChange={(e)=>setQuickAttributeName(e.target.value)} className={input} placeholder="نوع اتصال"/></label><label className={field}>شناسه انگلیسی<input value={quickAttributeSlug} onChange={(e)=>setQuickAttributeSlug(e.target.value)} className={input} dir="ltr" placeholder="connection-type"/></label><label className={field+ " sm:col-span-2"}>مقادیر جداشده با ویرگول<input value={quickAttributeValues} onChange={(e)=>setQuickAttributeValues(e.target.value)} className={input} placeholder="Bluetooth، USB، بی‌سیم"/></label></div><p className="mt-2 text-[9px] text-[#9299a3]">هر مقدار پس از ثبت به‌صورت مستقل ذخیره می‌شود.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={()=>setQuickAttributeOpen(false)} className={button+" border border-[#e3e5e8] dark:border-white/10"}>انصراف</button><button type="button" onClick={()=>void createAttributeInline()} className={button+" bg-[#ff5a1f] text-white"}>ثبت و انتخاب ویژگی</button></div></div></div> : null;

  const modal = mode ? <div className={editorOnly ? "w-full" : "fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-2 backdrop-blur-sm sm:p-5"} onMouseDown={(e)=>{if(!editorOnly&&e.target===e.currentTarget&&!saving&&!uploading)close();}}>
    <section ref={productModalRef} dir="rtl" className={editorOnly ? "relative flex min-h-[70vh] w-full flex-col overflow-hidden rounded-2xl border border-[#e6e2da] bg-[#fbfaf7] text-[#202326] dark:border-white/10 dark:bg-[#1b2025] dark:text-white" : "relative flex min-h-[min(88dvh,760px)] max-h-[96dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-[#e6e2da] bg-[#fbfaf7] text-[#202326] shadow-2xl dark:border-white/10 dark:bg-[#1b2025] dark:text-white"}>
      <header className="flex shrink-0 items-center justify-between border-b border-[#e9e6df] px-4 py-4 dark:border-white/10 sm:px-6"><div><p className="text-[10px] text-[#9299a3]">{mode==='create'?'محصول جدید':mode==='edit'?'ویرایش محصول':'جزئیات محصول'}</p><h2 className="mt-1 text-base font-extrabold">{mode==='create'?'افزودن محصول':selected?.name ?? 'محصول'}</h2></div><button type="button" onClick={close} className="h-10 w-10 rounded-full text-2xl text-[#9299a3] hover:bg-[#f0ede7] hover:text-rose-500 dark:hover:bg-white/10">×</button></header>
      {mode==='view' ? <div className="min-h-0 flex-1 overflow-y-auto p-5">
        {detailsLoading ? <div className="h-40 animate-pulse rounded-xl bg-[#eceae5] dark:bg-white/[0.05]" /> : selected && <div className="grid gap-5 md:grid-cols-[200px_1fr]"><div>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={selected.images?.[0]?.url ?? '/images/products/dfault-product-image.png'} alt={selected.name} className="aspect-square w-full rounded-xl border border-[#e7e4dd] bg-white object-contain dark:border-white/10 dark:bg-white/[0.04]"/><p className="mt-3 text-xs font-bold">{selected.name}</p><p className="mt-1 text-[10px] text-[#9299a3]">{selected.productCode}</p></div><div className="grid content-start gap-3 sm:grid-cols-2">{[['قیمت فروش',money(selected.price)],['قیمت قبل تخفیف',selected.compareAtPrice==null?'—':money(selected.compareAtPrice)],['دسته‌بندی‌ها',selected.categories?.map((item)=>typeof item==='string'?item:item.name).join('، ') ?? '—'],['برند',selected.brand ?? '—'],['موجودی',nf.format(stockOf(selected))],['وضعیت',selected.isActive?'فعال':'غیرفعال'],['عنوان سئو',selected.seoTitle ?? '—'],['توضیحات متا',selected.metaDescription ?? '—']].map(([label,value])=><div key={label} className="rounded-xl border border-[#e9e6df] bg-white p-3 dark:border-white/10 dark:bg-white/[0.025]"><p className="text-[9px] text-[#9299a3]">{label}</p><p className="mt-2 break-words text-xs font-semibold">{value}</p></div>)}<div className="rounded-xl border border-[#e9e6df] bg-white p-3 text-xs leading-7 dark:border-white/10 dark:bg-white/[0.025] sm:col-span-2">{selected.description || selected.summary || 'توضیحی ثبت نشده است.'}</div></div></div>}
      </div> : <>
        <ProductWizardNavigation steps={steps} activeStep={step} onStepChange={setStep} />
        <form id="product-wizard" onSubmit={submit} className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
          {detailsLoading ? <div className="h-40 animate-pulse rounded-xl bg-[#eceae5] dark:bg-white/[0.05]"/> : <>
            {step===0 && <section className="space-y-5"><div><h3 className="text-sm font-extrabold">اطلاعات پایه</h3><p className="mt-1 text-[10px] text-[#9299a3]">شناسه و دسته‌هایی که محصول در آن‌ها نمایش داده می‌شود.</p></div><div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3"><label className={field}>نام محصول <span className="text-rose-500">*</span><input required value={form.name} onChange={(e)=>update('name',e.target.value)} className={input}/></label><label className={field}>کد محصول <span className="text-rose-500">*</span><input required value={form.productCode} onChange={(e)=>update('productCode',e.target.value)} className={input} dir="ltr"/></label><label className={field}>شناسه URL <span className="text-rose-500">*</span><input required pattern="[a-zA-Z0-9-]+" value={form.slug} onChange={(e)=>update('slug',e.target.value)} className={input} dir="ltr"/></label><label className={field}>برند<select value={form.brandId} onChange={(e)=>update('brandId',e.target.value)} className={input}><option value="">بدون برند</option>{brands.map((item)=><option key={item._id} value={item._id} disabled={!item.isActive && item._id !== form.brandId}>{item.name}{item.isActive ? '' : ' (غیرفعال)'}</option>)}</select></label><label className={field}>ترتیب نمایش<input type="number" min="0" value={form.sortOrder} onChange={(e)=>update('sortOrder',e.target.value)} className={input}/></label></div><div>
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-bold">دسته‌بندی‌ها <span className="text-rose-500">*</span></p>
                <span className="text-[10px] text-[#9299a3]">{nf.format(form.categories.length)} انتخاب</span>
              </div>
              <div ref={categoryPickerRef} className="relative">
                <button type="button" aria-expanded={categoryPickerOpen} aria-haspopup="listbox" onClick={() => setCategoryPickerOpen((open) => !open)} className={input + ' flex h-auto min-h-11 items-center justify-between gap-3 py-2 text-right'}>
                  <span className="flex min-w-0 flex-wrap gap-1.5">
                    {selectedCategoryOptions.length ? selectedCategoryOptions.map((item) => <span key={item._id} className="max-w-full truncate rounded-md bg-[#fff0e9] px-2 py-1 text-[9px] font-semibold text-[#e94b12] dark:bg-[#ff5a1f]/10 dark:text-[#ff9b78]">{item.label}</span>) : <span className="text-[#9299a3]">انتخاب یک یا چند دسته‌بندی...</span>}
                  </span>
                  <AppIcon name="chevron" size={15} className="-rotate-90"/>
                </button>
                {categoryPickerOpen && categoryPickerPosition && createPortal(
                  <div ref={categoryDropdownRef} style={{ position: 'fixed', top: categoryPickerPosition.top, left: categoryPickerPosition.left, width: categoryPickerPosition.width, maxHeight: categoryPickerPosition.maxHeight }} className="z-[130] overflow-hidden rounded-xl border border-[#e7e9ed] bg-white shadow-xl dark:border-white/10 dark:bg-[#20242c]">
                    <div className="border-b border-[#edf0f3] p-3 dark:border-white/10">
                      <input autoFocus type="search" value={categorySearch} onChange={(event) => setCategorySearch(event.target.value)} placeholder="جستجوی نام دسته‌بندی..." className={input} aria-label="جستجوی دسته‌بندی‌ها"/>
                      <div className="mt-2 flex items-center justify-between text-[9px] text-[#9299a3]">
                        <span>{nf.format(filteredCategoryOptions.length)} دسته‌بندی</span>
                        {form.categories.length > 0 && <button type="button" onClick={() => update('categories', [])} className="font-semibold text-[#e94b12] dark:text-[#ff9b78]">پاک‌کردن انتخاب‌ها</button>}
                      </div>
                    </div>
                    <div role="listbox" aria-multiselectable="true" style={{ maxHeight: Math.max(48, categoryPickerPosition.maxHeight - 92) }} className="overflow-y-auto overscroll-contain p-2">
                      {filteredCategoryOptions.map((item) => <label key={item._id} className="flex cursor-pointer items-center gap-2 rounded-lg px-3 py-2.5 text-[10px] text-[#59616c] hover:bg-[#f7f5f0] dark:text-white/75 dark:hover:bg-white/[0.05]">
                        <input type="checkbox" checked={form.categories.includes(item._id)} disabled={!item.isActive && !form.categories.includes(item._id)} onChange={(event) => update('categories', event.target.checked ? [...form.categories, item._id] : form.categories.filter((id) => id !== item._id))} className="h-4 w-4 accent-[#ff5a1f]"/>
                        <span className="min-w-0 flex-1">{item.label}</span>
                        {!item.isActive && <span className="text-[9px] text-[#9299a3]">غیرفعال</span>}
                      </label>)}
                      {filteredCategoryOptions.length === 0 && <p className="px-3 py-8 text-center text-[10px] text-[#9299a3]">دسته‌بندی‌ای با این نام پیدا نشد.</p>}
                    </div>
                  </div>,
                  document.body,
                )}
              </div>
              <p className="mt-2 text-[9px] text-[#9299a3]">می‌توانید چند دسته را انتخاب کنید. انتخاب هر دسته مستقل است و زیرشاخه‌ها خودکار انتخاب نمی‌شوند.</p>
            </div></section>}
            {step===1 && <section className="space-y-5"><div><h3 className="text-sm font-extrabold">قیمت و تنوع</h3><p className="mt-1 text-[10px] text-[#9299a3]">قیمت تخفیف‌خورده در Backend محاسبه و به پایین‌ترین هزار تومان تبدیل می‌شود.</p></div><div className="grid gap-4 sm:grid-cols-3"><label className={field}>قیمت قبل تخفیف {form.discountPercent !== '' && <span className="text-rose-500">*</span>}<input type="number" min="0" required={form.discountPercent !== ''} value={form.compareAtPrice} onChange={(e)=>update('compareAtPrice',e.target.value)} className={input} dir="ltr"/></label><label className={field}>درصد تخفیف<input type="number" min="0" max="100" step="0.01" value={form.discountPercent} onChange={(e)=>update('discountPercent',e.target.value)} className={input} dir="ltr"/></label><label className={field}>قیمت فروش <span className="text-rose-500">*</span><input type="number" min="0" required={form.discountPercent === ''} value={salePrice ?? form.price} disabled={salePrice!==null} onChange={(e)=>update('price',e.target.value)} className={input} dir="ltr"/></label></div>{salePrice!==null&&<div className="rounded-xl border border-[#f5c2ad] bg-[#fff4ee] p-4 dark:border-[#ff5a1f]/20 dark:bg-[#ff5a1f]/[0.07]"><p className="text-[10px] text-[#a75a3b]">قیمت نهایی پس از حذف رقم‌های کمتر از هزار</p><p className="mt-1 text-xl font-black text-[#d94a17]">{money(salePrice)}</p></div>}<div className="flex flex-wrap gap-5"><label className="flex items-center gap-2 text-[10px]"><input type="checkbox" checked={form.hasVariants} onChange={(e)=>update('hasVariants',e.target.checked)} className="accent-[#ff5a1f]"/>محصول دارای تنوع</label><label className="flex items-center gap-2 text-[10px]"><input type="checkbox" checked={form.isFeatured} onChange={(e)=>update('isFeatured',e.target.checked)} className="accent-[#ff5a1f]"/>محصول ویژه</label>{mode==='edit'&&<label className="flex items-center gap-2 text-[10px]"><input type="checkbox" checked={form.isActive} onChange={(e)=>update('isActive',e.target.checked)} className="accent-[#ff5a1f]"/>فعال</label>}</div>{!form.hasVariants ? null : (
  <div className="space-y-3">
    <div className="flex flex-wrap items-center justify-between gap-2"><b className="text-xs">تنوع‌ها</b><button type="button" onClick={()=>update('variants',[...form.variants,{name:'',sku:'',price:salePrice ?? (Number(form.price) || 0),stock:0,isActive:true}])} className="text-[10px] font-bold text-[#ff5a1f]">+ افزودن تنوع</button></div>
    {form.variants.map((item,index)=><div key={item._id??index} className="grid gap-2 rounded-xl border border-[#e7e4dd] bg-white p-3 dark:border-white/10 dark:bg-white/[0.02] sm:grid-cols-3">
      <label className={field}>نام <span className="text-rose-500">*</span><input required value={item.name} onChange={(e)=>update('variants',form.variants.map((v,i)=>i===index?{...v,name:e.target.value}:v))} className={input}/></label>
      <label className={field}>SKU <span className="text-rose-500">*</span><input required value={item.sku} onChange={(e)=>update('variants',form.variants.map((v,i)=>i===index?{...v,sku:e.target.value}:v))} className={input}/></label>
      <label className={field}>قیمت <span className="text-rose-500">*</span><input required type="number" min="0" value={item.price} onChange={(e)=>update('variants',form.variants.map((v,i)=>i===index?{...v,price:Number(e.target.value)}:v))} className={input}/></label>
      <button type="button" onClick={()=>update('variants',form.variants.filter((_,i)=>i!==index))} className="text-right text-[10px] text-rose-500 sm:col-span-3">حذف تنوع</button>
    </div>)}
  </div>
)}</section>}
            {step===2 && <section className="space-y-5"><div><h3 className="text-sm font-extrabold">تصاویر محصول</h3><p className="mt-1 text-[10px] text-[#9299a3]">تصاویر در مسیر محلی public/uploads/products ذخیره می‌شوند.</p></div><label className="flex min-h-36 cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#d6d1c7] bg-white p-5 text-center dark:border-white/15 dark:bg-white/[0.02]"><AppIcon name="plus" size={22}/><b className="mt-2 text-xs">{uploading?'در حال بارگذاری...':'انتخاب تصویر'}</b><span className="mt-1 text-[9px] text-[#9299a3]">فرمت‌های مجاز: JPG، JPEG، PNG، WebP · حداکثر ۵ مگابایت</span><input type="file" accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp" disabled={uploading} className="sr-only" onChange={(e)=>{const file=e.target.files?.[0];if(file)void upload(file);e.currentTarget.value='';}}/></label><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{form.images.map((item,index)=><div key={item.url+index} className="overflow-hidden rounded-xl border border-[#e7e4dd] bg-white dark:border-white/10 dark:bg-white/[0.025]"><div className="relative aspect-[4/3] bg-[#f5f4f0] dark:bg-white/[0.04]">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={item.url} alt={item.alt??form.name} className="h-full w-full object-contain"/>{item.isPrimary&&<span className="absolute right-2 top-2 rounded bg-[#ff5a1f] px-2 py-1 text-[9px] text-white">اصلی</span>}</div><div className="space-y-2 p-3"><input value={item.alt??''} onChange={(e)=>update('images',form.images.map((v,i)=>i===index?{...v,alt:e.target.value}:v))} className={input} placeholder="متن جایگزین"/><div className="flex justify-between"><button type="button" onClick={()=>update('images',form.images.map((v,i)=>({...v,isPrimary:i===index})))} className="text-[9px] text-[#ff5a1f]">تصویر اصلی</button><button type="button" onClick={()=>update('images',form.images.filter((_,i)=>i!==index))} className="text-[9px] text-rose-500">حذف</button></div></div></div>)}</div>{form.images.length===0&&<p className="text-center text-[10px] text-[#9299a3]">هنوز تصویری انتخاب نشده است.</p>}</section>}
            {step===3 && <section className="space-y-5"><div><h3 className="text-sm font-extrabold">توضیحات و ویژگی‌ها</h3><p className="mt-1 text-[10px] text-[#9299a3]">مقادیر ویژگی‌ها از فهرست مرکزی انتخاب می‌شوند.</p></div><div className="grid gap-4 sm:grid-cols-2"><label className={field}>خلاصه محصول<textarea rows={3} maxLength={500} value={form.summary} onChange={(e)=>update('summary',e.target.value)} className={input+' h-auto py-3'}/></label><label className={field}>توضیحات کامل<textarea rows={3} maxLength={10000} value={form.description} onChange={(e)=>update('description',e.target.value)} className={input+' h-auto py-3'}/></label></div><label className={field}>برچسب‌ها<input value={form.tags} onChange={(e)=>update('tags',e.target.value)} className={input} placeholder="گیمینگ، بی‌سیم، بلوتوث"/></label><div className="space-y-3"><div className="flex flex-wrap justify-between gap-2"><b className="text-xs">ویژگی‌های محصول</b><div className="flex gap-3"><button type="button" onClick={()=>setQuickAttributeOpen(true)} className="text-[10px] font-bold text-[#68717d] dark:text-white/60">+ تعریف ویژگی جدید</button><button type="button" onClick={()=>update('attributes',[...form.attributes,{attributeId:'',values:[]}])} className="text-[10px] font-bold text-[#ff5a1f]">+ افزودن ویژگی</button></div></div>{form.attributes.map((item,index)=>{const attr=catalog.find((value)=>value._id===item.attributeId);return <div key={index} className="rounded-xl border border-[#e7e4dd] p-3 dark:border-white/10"><div className="flex gap-2"><select value={item.attributeId} onChange={(e)=>update('attributes',form.attributes.map((v,i)=>i===index?{attributeId:e.target.value,values:[]}:v))} className={input}><option value="">انتخاب ویژگی</option>{catalog.map((value)=><option key={value._id} value={value._id} disabled={!value.isActive && value._id !== item.attributeId}>{value.name}{value.isActive ? '' : ' (غیرفعال)'}</option>)}</select><button type="button" onClick={()=>update('attributes',form.attributes.filter((_,i)=>i!==index))} className="px-3 text-[10px] text-rose-500">حذف</button></div>{attr&&<div className="mt-3 flex flex-wrap gap-2">{attr.values.map((value)=><label key={value} className="flex items-center gap-1.5 rounded-lg bg-[#f5f5f4] px-2.5 py-2 text-[10px] dark:bg-white/[0.05]"><input type="checkbox" checked={item.values.includes(value)} onChange={(e)=>update('attributes',form.attributes.map((v,i)=>i===index?{...v,values:e.target.checked?[...v.values,value]:v.values.filter((current)=>current!==value)}:v))} className="accent-[#ff5a1f]"/>{value}</label>)}</div>}</div>;})}{catalog.length===0&&<p className="rounded-lg bg-amber-50 p-3 text-[10px] text-amber-700 dark:bg-amber-500/10 dark:text-amber-300">هنوز ویژگی‌ای تعریف نشده است؛ می‌توانید همین‌جا ویژگی جدید بسازید.</p>}</div></section>}
            {step===4 && <section className="space-y-5"><div><h3 className="text-sm font-extrabold">تنظیمات سئو</h3><p className="mt-1 text-[10px] text-[#9299a3]">اطلاعاتی برای عنوان و توضیحات نتیجه جست‌وجو.</p></div><label className={field}>عنوان سئو<input maxLength={180} value={form.seoTitle} onChange={(e)=>update('seoTitle',e.target.value)} className={input} placeholder={form.name}/><span className="text-[9px] font-normal text-[#9299a3]">{nf.format(form.seoTitle.length)} / ۱۸۰</span></label><label className={field}>توضیحات متا<textarea rows={4} maxLength={320} value={form.metaDescription} onChange={(e)=>update('metaDescription',e.target.value)} className={input+' h-auto py-3'} placeholder="توضیح کوتاه و دقیق محصول برای موتورهای جست‌وجو"/><span className="text-[9px] font-normal text-[#9299a3]">{nf.format(form.metaDescription.length)} / ۳۲۰</span></label><label className={field}>کلمات کلیدی<input value={form.metaKeywords} onChange={(e)=>update('metaKeywords',e.target.value)} className={input} placeholder="لپ‌تاپ ایسوس، TUF، گیمینگ"/></label><div className="rounded-xl border border-[#e7e4dd] bg-white p-4 dark:border-white/10 dark:bg-white/[0.025]"><p className="text-[9px] text-[#9299a3]">پیش‌نمایش نتیجه جست‌وجو</p><p className="mt-2 text-sm font-semibold text-[#1a5dab]">{form.seoTitle||form.name||'عنوان محصول'}</p><p className="mt-1 text-[10px] text-emerald-700" dir="ltr">your-store.com/products/{form.slug||'product-slug'}</p><p className="mt-1 text-[10px] leading-5 text-[#59616c]">{form.metaDescription||form.summary||'توضیحات محصول'}</p></div></section>}
            {step===5 && <section className="space-y-4"><h3 className="text-sm font-extrabold">بازبینی و انتشار</h3><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[['نام',form.name],['کد',form.productCode],['دسته‌ها',form.categories.map((id)=>categories.find((c)=>c._id===id)?.name??id).join('، ')],['برند',brands.find((b)=>b._id===form.brandId)?.name??'بدون برند'],['قیمت نهایی',salePrice===null?form.price:money(salePrice)],['درصد تخفیف',form.discountPercent?form.discountPercent+'٪':'ندارد'],['تصاویر',nf.format(form.images.length)],['ویژگی‌ها',nf.format(form.attributes.filter((a)=>a.attributeId&&a.values.length).length)],['وضعیت',form.isActive?'فعال':'غیرفعال']].map(([label,value])=><div key={label} className="rounded-xl border border-[#e7e4dd] bg-white p-3 dark:border-white/10 dark:bg-white/[0.025]"><p className="text-[9px] text-[#9299a3]">{label}</p><p className="mt-2 break-words text-xs font-bold">{value||'—'}</p></div>)}</div><label className="flex items-center gap-2 text-[10px]"><input type="checkbox" checked={form.isFeatured} onChange={(e)=>update('isFeatured',e.target.checked)} className="accent-[#ff5a1f]"/>محصول ویژه</label>{mode==='edit'&&<label className="flex items-center gap-2 text-[10px]"><input type="checkbox" checked={form.isActive} onChange={(e)=>update('isActive',e.target.checked)} className="accent-[#ff5a1f]"/>محصول فعال</label>}</section>}

          </>}
          {formError&&<p className="mt-5 rounded-lg border border-rose-200 bg-rose-50 p-3 text-[10px] text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10">{formError}</p>}
        </form>
        {step===6 && !detailsLoading && <div className="min-h-0 flex-1 overflow-y-auto p-4 sm:p-6"><section className="space-y-4"><div><h3 className="text-sm font-extrabold">موجودی انبارها</h3><p className="mt-1 text-[10px] text-[#9299a3]">موجودی فیزیکی، رزروشده و آزاد هر انبار را مدیریت کنید. برای محصول جدید، ابتدا محصول را ذخیره کنید.</p></div>{selected?._id ? <ProductInventoryManager productId={selected._id} hasVariants={selected.hasVariants} variants={(selected.variants ?? []).filter((variant) => Boolean(variant._id)).map((variant) => ({ _id: variant._id as string, name: variant.name, sku: variant.sku, isActive: variant.isActive }))} onInventoryChanged={() => { setReload((value) => value + 1); onInventoryChanged?.(); }} /> : <div className="rounded-xl border border-dashed border-[#d8d4cb] bg-white p-5 text-center text-[10px] leading-6 text-[#9299a3] dark:border-white/10 dark:bg-white/[0.02]">برای ثبت موجودی، ابتدا اطلاعات محصول را با دکمه «ثبت محصول» ذخیره کنید. پس از ذخیره، همین تب فعال می‌شود.</div>}</section></div>}
        <ProductWizardFooter activeStep={step} saving={saving} detailsLoading={detailsLoading} uploading={uploading} mode={mode} onPrevious={() => setStep((current) => Math.max(0, current - 1))} onCancel={close} onNext={() => { setFormError(''); setStep((current) => Math.min(6, current + 1)); }} />
      </>}
      {mode==='view'&&<footer className="flex shrink-0 items-center justify-between border-t border-[#e9e6df] px-4 py-3 dark:border-white/10"><div>{selected?.isActive&&<button type="button" onClick={()=>setArchiveConfirm(true)} className={button+' text-rose-600'}>غیرفعال‌سازی</button>}</div><div className="flex gap-2"><button type="button" onClick={close} className={button+' border border-[#e3e5e8] dark:border-white/10'}>بستن</button><button type="button" onClick={()=>{setMode('edit');setStep(0);}} className={button+' bg-[#ff5a1f] text-white'}><AppIcon name="edit" size={14}/>ویرایش</button></div></footer>}
      {archiveConfirm&&<div className="absolute inset-0 z-20 flex items-center justify-center bg-black/45 p-4"><div className="w-full max-w-sm rounded-2xl bg-white p-5 text-[#202326] shadow-2xl dark:bg-[#242a30] dark:text-white"><h3 className="text-sm font-bold">غیرفعال‌سازی محصول</h3><p className="mt-2 text-xs leading-6 text-[#747d87]">محصول حذف دائمی نمی‌شود و فقط از فهرست فعال خارج خواهد شد.</p><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={()=>setArchiveConfirm(false)} className={button+' border border-[#e3e5e8] dark:border-white/10'}>انصراف</button><button type="button" onClick={()=>void archive()} disabled={saving} className={button+' bg-rose-600 text-white'}>{saving?'در حال انجام...':'تأیید'}</button></div></div></div>}
    </section>
  </div> : null;

  if (editorOnly) {
    return <div dir="rtl" className="space-y-4">
      {error && <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-600 dark:border-rose-500/20 dark:bg-rose-500/10"><p>{error}</p><button type="button" onClick={close} className="mt-3 font-bold text-[#ff5a1f]">بازگشت به جزئیات محصول</button></div>}
      {detailsLoading && !mode && <div className="h-72 animate-pulse rounded-2xl bg-[#eceef1] dark:bg-white/[0.06]" />}
      {mounted && modal}
      {mounted && quickAttributeModal && createPortal(quickAttributeModal, document.body)}
    </div>;
  }

  return <div dir="rtl" className="space-y-6">
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"><div><div className="mb-2 flex items-center gap-2 text-[11px] text-[#9299a3]"><Link href="/admin" className="hover:text-[#ff5a1f]">داشبورد</Link><span>/</span><span className="text-[#ff5a1f]">محصولات</span></div><h1 className="text-2xl font-extrabold text-[#17191d] dark:text-white">مدیریت محصولات</h1><p className="mt-2 text-xs text-[#8d949e]">مدیریت اطلاعات، قیمت‌گذاری، تصاویر و سئوی محصولات</p></div><div className="flex gap-2 self-start"><button type="button" onClick={()=>setReload((v)=>v+1)} className={button+' border border-[#e7e9ed] bg-white text-[#626c79] dark:border-white/10 dark:bg-white/[0.04] dark:text-white/65'}><AppIcon name="activity" size={14}/>بروزرسانی</button><button type="button" onClick={openCreate} className={button+' bg-[#ff5a1f] text-white'}><AppIcon name="plus" size={14}/>افزودن محصول</button></div></header>
    {initialBrandId && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ff5a1f]/20 bg-[#fff7f2] px-4 py-3 text-xs dark:bg-[#ff5a1f]/[0.07]"><p className="text-[#8b4a31] dark:text-[#ffb394]">نمایش محصولات برند: <strong>{brands.find((brand) => brand._id === initialBrandId)?.name ?? initialBrandId}</strong></p><Link href="/admin/products" className="font-bold text-[#e94b12] hover:underline dark:text-[#ff8c63]">نمایش همه محصولات</Link></div>}
    {applied.category && <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#ff5a1f]/20 bg-[#fff7f2] px-4 py-3 text-xs dark:bg-[#ff5a1f]/[0.07]"><p className="text-[#8b4a31] dark:text-[#ffb394]">نمایش محصولات دسته‌بندی: <strong>{categories.find((category) => category._id === applied.category)?.name ?? applied.category}</strong></p><Link href="/admin/products" className="font-bold text-[#e94b12] hover:underline dark:text-[#ff8c63]">نمایش همه محصولات</Link></div>}
    <section className="overflow-hidden rounded-2xl border border-[#e9ebef] bg-white dark:border-white/10 dark:bg-[#20242c]">
      <div className="flex items-center justify-between border-b border-[#edf0f3] px-5 py-4 dark:border-white/10"><div><h2 className="text-sm font-bold text-[#252a31] dark:text-white">فهرست محصولات</h2><p className="mt-1 text-[10px] text-[#9299a3]">{loading?'در حال دریافت...':nf.format(pagination.total)+' محصول'}</p></div><span className="text-[10px] text-[#9299a3]">اطلاعات پایگاه داده</span></div>
      <div className="grid gap-3 border-b border-[#edf0f3] p-4 dark:border-white/10 sm:grid-cols-2 xl:grid-cols-[1.7fr_1fr_.8fr_.9fr_auto]"><input value={filters.search} onChange={(e)=>setFilters((v)=>({...v,search:e.target.value}))} onKeyDown={(e)=>{if(e.key==='Enter'){setPage(1);setApplied({...filters});}}} placeholder="نام یا کد محصول..." className={input}/><select value={filters.category} onChange={(e)=>setFilters((v)=>({...v,category:e.target.value}))} className={input}><option value="">همه دسته‌بندی‌ها</option>{categoryOptions.map((item)=><option key={item._id} value={item._id}>{item.label}</option>)}</select><select value={filters.status} onChange={(e)=>setFilters((v)=>({...v,status:e.target.value}))} className={input}><option value="all">همه وضعیت‌ها</option><option value="active">فعال</option><option value="inactive">غیرفعال</option></select><select value={filters.sort} onChange={(e)=>setFilters((v)=>({...v,sort:e.target.value}))} className={input}><option value="newest">جدیدترین</option><option value="oldest">قدیمی‌ترین</option><option value="price-asc">ارزان‌ترین</option><option value="price-desc">گران‌ترین</option><option value="name">نام</option></select><div className="flex gap-2"><button type="button" onClick={()=>{setPage(1);setApplied({...filters});}} className="h-11 flex-1 rounded-xl bg-[#17191d] px-4 text-[10px] font-bold text-white dark:bg-[#ff5a1f]">اعمال</button><button type="button" onClick={()=>{setFilters(initialFilters);setApplied(initialFilters);setPage(1);}} className="h-11 w-11 rounded-xl border border-[#e7e9ed] dark:border-white/10"><AppIcon name="close" size={14}/></button></div></div>
      {error&&<p className="m-4 rounded-lg bg-rose-50 p-3 text-xs text-rose-600 dark:bg-rose-500/10">{error}</p>}
      <div className="overflow-x-auto"><table className="w-full min-w-[950px] border-separate border-spacing-0 text-right"><thead><tr className="bg-[#f7f8fa] text-[10px] text-[#9299a3] dark:bg-white/[0.035]">{['محصول','کد','دسته‌بندی‌ها','قیمت','موجودی','وضعیت','عملیات'].map((label)=><th key={label} className="border-b border-[#edf0f3] px-4 py-3 dark:border-white/10">{label}</th>)}</tr></thead><tbody>
        {loading&&Array.from({length:5}).map((_,i)=><tr key={i}>{Array.from({length:7}).map((__,j)=><td key={j} className="border-b border-[#f0f1f3] px-4 py-4 dark:border-white/[0.06]"><div className="h-8 animate-pulse rounded-lg bg-[#eef0f3] dark:bg-white/[0.07]"/></td>)}</tr>)}
        {!loading&&!error&&products.map((product)=>{const cats=product.categories?.map((item)=>typeof item==='string'?categories.find((c)=>c._id===item)?.name??'—':item.name)??[];if(!cats.length)cats.push(typeof product.category==='string'?categories.find((c)=>c._id===product.category)?.name??'—':product.category.name);const image=product.images?.find((item)=>item.isPrimary)??product.images?.[0];return <tr key={product._id} className="text-[11px] hover:bg-[#fffaf7] dark:hover:bg-white/[0.025]"><td className="border-b border-[#f0f1f3] px-4 py-3 dark:border-white/[0.06]"><div className="flex items-center gap-3"><div className="h-11 w-11 overflow-hidden rounded-xl bg-[#f7f8fa]">{/* eslint-disable-next-line @next/next/no-img-element */}<img src={image?.url??'/images/products/dfault-product-image.png'} alt={product.name} className="h-full w-full object-cover"/></div><span className="max-w-56 truncate font-bold">{product.name}</span></div></td><td className="border-b border-[#f0f1f3] px-4 py-3 font-mono text-[10px] dark:border-white/[0.06]">{product.productCode}</td><td className="max-w-56 border-b border-[#f0f1f3] px-4 py-3 text-[10px] dark:border-white/[0.06]">{cats.join('، ')}</td><td className="border-b border-[#f0f1f3] px-4 py-3 font-semibold dark:border-white/[0.06]">{money(product.price)}{product.compareAtPrice!=null&&product.compareAtPrice>product.price&&<p className="mt-1 text-[9px] font-normal text-[#9299a3] line-through">{money(product.compareAtPrice)}</p>}</td><td className="border-b border-[#f0f1f3] px-4 py-3 dark:border-white/[0.06]">{nf.format(stockOf(product))}</td><td className="border-b border-[#f0f1f3] px-4 py-3 dark:border-white/[0.06]">{product.isActive?'فعال':'غیرفعال'}</td><td className="border-b border-[#f0f1f3] px-4 py-3 dark:border-white/[0.06]"><div className="flex gap-1"><button type="button" onClick={()=>void openProduct(product,'view')} className="rounded-lg border border-[#e7e9ed] px-2.5 py-2 text-[9px] dark:border-white/10">پیش‌نمایش</button><Link href={'/admin/products/'+product._id} className="rounded-lg border border-[#e7e9ed] px-2.5 py-2 text-[9px] dark:border-white/10">صفحه محصول</Link><button type="button" onClick={()=>void openProduct(product,'edit')} className="rounded-lg bg-[#fff0e9] px-2.5 py-2 text-[9px] font-semibold text-[#e94b12] dark:bg-[#ff5a1f]/10 dark:text-[#ff8c63]">ویرایش</button></div></td></tr>;})}
        {!loading&&!error&&products.length===0&&<tr><td colSpan={7} className="px-4 py-16 text-center text-xs text-[#9299a3]">محصولی پیدا نشد.</td></tr>}
      </tbody></table></div>
      <footer className="flex flex-col gap-3 border-t border-[#edf0f3] px-4 py-4 text-[10px] text-[#9299a3] dark:border-white/10 sm:flex-row sm:items-center sm:justify-between"><label className="flex items-center gap-2">تعداد در صفحه<select value={filters.limit} onChange={(e)=>{const limit=e.target.value;setFilters((v)=>({...v,limit}));setApplied((v)=>({...v,limit}));setPage(1);}} className="h-8 rounded-lg border border-[#e7e9ed] bg-white px-2 dark:border-white/10 dark:bg-[#1d222a]"><option value="12">۱۲</option><option value="24">۲۴</option><option value="50">۵۰</option></select><span>{nf.format(pagination.total)} محصول</span></label><div className="flex items-center gap-2"><button type="button" disabled={!pagination.hasPreviousPage||loading} onClick={()=>setPage((v)=>Math.max(1,v-1))} className="rounded-lg border border-[#e7e9ed] px-3 py-2 disabled:opacity-40 dark:border-white/10">قبلی</button><span>{nf.format(page)} از {nf.format(pagination.totalPages)}</span><button type="button" disabled={!pagination.hasNextPage||loading} onClick={()=>setPage((v)=>v+1)} className="rounded-lg border border-[#e7e9ed] px-3 py-2 disabled:opacity-40 dark:border-white/10">بعدی</button></div></footer>
    </section>
    {mounted&&modal&&!editorOnly&&createPortal(modal,document.body)}
    {mounted&&quickAttributeModal&&createPortal(quickAttributeModal,document.body)}
  </div>;
}
