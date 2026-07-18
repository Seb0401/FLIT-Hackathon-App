export function WizardFooter({
  onBack,
  onNext,
  backDisabled,
  nextDisabled,
  nextLabel,
}: {
  onBack: () => void;
  onNext: () => void;
  backDisabled: boolean;
  nextDisabled: boolean;
  nextLabel: string;
}) {
  return (
    <footer className="sticky bottom-0 z-20 flex gap-2.5 border-t border-[var(--line-soft)] bg-[rgba(7,16,11,.94)] p-3 pb-[calc(12px+env(safe-area-inset-bottom))] backdrop-blur-xl">
      <button
        onClick={onBack}
        disabled={backDisabled}
        className="aa-btn-secondary min-h-[50px] flex-[0.34] disabled:opacity-30"
      >
        Atrás
      </button>
      <button
        onClick={onNext}
        disabled={nextDisabled}
        className="aa-btn-primary min-h-[50px] flex-1 disabled:opacity-40"
      >
        {nextLabel}
      </button>
    </footer>
  );
}
