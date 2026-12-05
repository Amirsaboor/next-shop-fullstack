'use client';

type Props = {
  steps: string[];
  activeStep: number;
  onStepChange: (step: number) => void;
};

const nf = new Intl.NumberFormat('fa-IR');

export default function ProductWizardNavigation({ steps, activeStep, onStepChange }: Props) {
  return (
    <nav className="grid shrink-0 grid-cols-3 gap-1 border-b border-[#e9e6df] bg-white/70 px-3 py-3 dark:border-white/10 dark:bg-white/[0.025] sm:grid-cols-6 sm:px-5">
      {steps.map((label, index) => (
        <button
          key={label}
          type="button"
          onClick={() => onStepChange(index)}
          className={'rounded-lg px-1 py-2 text-[9px] font-bold sm:text-[10px] ' + (activeStep === index ? 'bg-[#202326] text-white dark:bg-[#ff5a1f]' : index < activeStep ? 'text-[#ff5a1f]' : 'text-[#9299a3] hover:bg-[#f2f0eb] dark:hover:bg-white/[0.05]')}
        >
          {nf.format(index + 1)} · {label}
        </button>
      ))}
    </nav>
  );
}
