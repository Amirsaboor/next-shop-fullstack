'use client';

import AppIcon from '@/components/ui/AppIcon';

type Props = {
  activeStep: number;
  saving: boolean;
  detailsLoading: boolean;
  uploading: boolean;
  mode: 'create' | 'edit' | 'view' | null;
  onPrevious: () => void;
  onCancel: () => void;
  onNext: () => void;
};

const button = 'inline-flex h-10 items-center justify-center gap-2 rounded-xl px-4 text-[11px] font-bold transition disabled:opacity-40';

export default function ProductWizardFooter({
  activeStep,
  saving,
  detailsLoading,
  uploading,
  mode,
  onPrevious,
  onCancel,
  onNext,
}: Props) {
  return (
    <footer className="flex shrink-0 items-center justify-between gap-2 border-t border-[#e9e6df] bg-white/80 px-4 py-3 dark:border-white/10 dark:bg-[#1b2025] sm:px-6">
      <button type="button" disabled={activeStep === 0 || saving || uploading} onClick={onPrevious} className={button + ' border border-[#e3e5e8] text-[#66707c] dark:border-white/10'}>
        مرحله قبل
      </button>
      <div className="flex gap-2">
        <button type="button" onClick={onCancel} disabled={saving || uploading} className={button + ' text-[#9299a3]'}>انصراف</button>
        {activeStep < 5 ? (
          <button type="button" onClick={onNext} disabled={detailsLoading || uploading} className={button + ' bg-[#202326] text-white dark:bg-[#ff5a1f]'}>
            مرحله بعد <AppIcon name="chevron" size={13}/>
          </button>
        ) : (
          <button type="submit" form="product-wizard" disabled={saving || detailsLoading || uploading} className={button + ' bg-[#ff5a1f] text-white'}>
            {saving ? 'در حال ذخیره...' : mode === 'create' ? 'ثبت محصول' : 'ذخیره تغییرات'}
          </button>
        )}
      </div>
    </footer>
  );
}
