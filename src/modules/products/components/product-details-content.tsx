import type { ReactNode } from 'react';

export type ProductDetailsData = {
  _id: string;
  name: string;
  productCode: string;
  slug: string;
  description?: string;
  summary?: string;
  categories?: ({ _id: string; name: string; slug: string } | string)[];
  category?: { _id: string; name: string } | string;
  brand?: string;
  brandId?: { name: string } | null;
  attributes?: { attribute: { name: string; slug?: string } | string; value?: string; values?: string[] }[];
  images?: { url: string; alt?: string; isPrimary?: boolean }[];
  price: number;
  compareAtPrice?: number | null;
  discountPercent?: number | null;
  stock: number;
  hasVariants: boolean;
  variants?: { _id: string; name: string; sku: string; price: number; stock: number; isActive: boolean }[];
  tags?: string[];
  seoTitle?: string;
  metaDescription?: string;
  metaKeywords?: string[];
  isActive: boolean;
  isFeatured: boolean;
  createdAt?: string;
  updatedAt?: string;
};

const nf = new Intl.NumberFormat('fa-IR');
const money = (value: number) => nf.format(value) + ' تومان';
const panel = 'rounded-2xl border border-[#e9ebef] bg-white p-5 dark:border-white/10 dark:bg-[#20242c]';
const label = 'text-[10px] text-[#9299a3]';
const value = 'mt-2 break-words text-xs font-semibold leading-6 text-[#303740] dark:text-white';

function Info({ title, children }: { title: string; children: ReactNode }) {
  return <div className="min-w-0"><p className={label}>{title}</p><div className={value}>{children || '—'}</div></div>;
}

function ProductImagePriceCard({ product }: { product: ProductDetailsData }) {
  const images = product.images?.length ? product.images : [{ url: '/images/products/dfault-product-image.png', alt: product.name }];
  return (
    <div className={panel}>
      <div className="grid grid-cols-2 gap-2">
        {images.slice(0, 4).map((image, index) => (
          <div key={image.url + index} className={(index === 0 ? 'col-span-2' : '') + ' overflow-hidden rounded-xl bg-[#f5f5f3] dark:bg-white/[0.04]'}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={image.url} alt={image.alt || product.name} className={(index === 0 ? 'aspect-[4/3]' : 'aspect-square') + ' w-full object-contain'} />
          </div>
        ))}
      </div>
      <div className="mt-5 flex items-start justify-between gap-3">
        <div><h2 className="text-lg font-extrabold text-[#202326] dark:text-white">{product.name}</h2><p className="mt-1 font-mono text-[10px] text-[#9299a3]" dir="ltr">{product.productCode}</p></div>
        <span className={'rounded-full px-3 py-1.5 text-[10px] font-bold ' + (product.isActive ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-rose-500/10 dark:text-rose-300')}>{product.isActive ? 'فعال' : 'غیرفعال'}</span>
      </div>
      <div className="mt-5 border-t border-[#edf0f3] pt-4 dark:border-white/10"><p className={label}>قیمت فروش</p><p className="mt-1 text-2xl font-black text-[#ff5a1f]">{money(product.price)}</p>{product.compareAtPrice != null && product.compareAtPrice > product.price && <p className="mt-1 text-xs text-[#9299a3] line-through">{money(product.compareAtPrice)}</p>}</div>
    </div>
  );
}

function ProductBaseInformation({ product }: { product: ProductDetailsData }) {
  const categories = product.categories?.length
    ? product.categories.map((item) => typeof item === 'string' ? item : item.name)
    : [typeof product.category === 'string' ? product.category : product.category?.name].filter(Boolean) as string[];
  return <section className={panel}><h2 className="mb-5 text-sm font-extrabold">اطلاعات پایه</h2><div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"><Info title="شناسه URL">{product.slug}</Info><Info title="برند">{product.brandId?.name || product.brand}</Info><Info title="دسته‌بندی‌ها">{categories.join('، ')}</Info><Info title="موجودی قابل فروش در همه انبارها">{nf.format(product.stock)}</Info><Info title="محصول ویژه">{product.isFeatured ? 'بله' : 'خیر'}</Info><Info title="تعداد تصاویر">{nf.format(product.images?.length ?? 0)}</Info></div></section>;
}

function ProductDescription({ product }: { product: ProductDetailsData }) {
  return <section className={panel}><h2 className="mb-5 text-sm font-extrabold">توضیحات</h2><div className="space-y-4"><Info title="خلاصه محصول">{product.summary}</Info><div><p className={label}>توضیحات کامل</p><p className="mt-2 whitespace-pre-wrap text-xs leading-8 text-[#4c5560] dark:text-white/70">{product.description || 'توضیحی ثبت نشده است.'}</p></div></div></section>;
}

function ProductAttributes({ product }: { product: ProductDetailsData }) {
  const attributes = product.attributes ?? [];
  return <section className={panel}><h2 className="mb-5 text-sm font-extrabold">ویژگی‌های قابل فیلتر</h2>{attributes.length ? <div className="divide-y divide-[#edf0f3] dark:divide-white/10">{attributes.map((item, index) => <div key={index} className="grid gap-2 py-3 sm:grid-cols-[180px_1fr]"><p className="text-[11px] font-bold text-[#68717d] dark:text-white/60">{typeof item.attribute === 'string' ? item.attribute : item.attribute.name}</p><div className="flex flex-wrap gap-2">{(item.values ?? (item.value ? [item.value] : [])).map((itemValue) => <span key={itemValue} className="rounded-lg bg-[#f3f4f5] px-3 py-1.5 text-[10px] dark:bg-white/[0.06]">{itemValue}</span>)}</div></div>)}</div> : <p className="text-xs text-[#9299a3]">ویژگی‌ای برای این محصول ثبت نشده است.</p>}</section>;
}

function ProductVariants({ product }: { product: ProductDetailsData }) {
  if (!product.hasVariants) return null;
  return <section className={panel}><h2 className="mb-5 text-sm font-extrabold">تنوع‌های محصول</h2><div className="space-y-2">{product.variants?.map((variant, index) => <div key={index} className="grid gap-2 rounded-xl bg-[#f7f8f9] p-3 text-[10px] dark:bg-white/[0.04] sm:grid-cols-4"><Info title="نام">{variant.name}</Info><Info title="SKU">{variant.sku}</Info><Info title="قیمت">{money(variant.price)}</Info><Info title="موجودی">{nf.format(variant.stock)}</Info></div>)}</div></section>;
}

function ProductSeoInformation({ product }: { product: ProductDetailsData }) {
  return <section className={panel}><h2 className="mb-5 text-sm font-extrabold">اطلاعات سئو</h2><div className="grid gap-4"><Info title="عنوان سئو">{product.seoTitle}</Info><Info title="توضیحات متا">{product.metaDescription}</Info><Info title="کلمات کلیدی">{product.metaKeywords?.join('، ')}</Info></div></section>;
}

export default function ProductDetailsContent({ product }: { product: ProductDetailsData }) {
  return (
    <section className="grid gap-5 lg:grid-cols-[minmax(260px,360px)_1fr]">
      <ProductImagePriceCard product={product} />
      <div className="space-y-5">
        <ProductBaseInformation product={product} />
        <ProductDescription product={product} />
        <ProductAttributes product={product} />
        <ProductVariants product={product} />
        <ProductSeoInformation product={product} />
      </div>
    </section>
  );
}
