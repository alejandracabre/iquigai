export function StageChips({
  stages,
  value,
  onChange,
  label = (stage) => stage,
}: {
  stages: readonly string[];
  value: string;
  onChange: (stage: string) => void;
  label?: (stage: string) => string;
}) {
  return (
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Stage">
      {stages.map((stage) => (
        <button
          key={stage}
          type="button"
          aria-pressed={value === stage}
          className={`cursor-pointer rounded-full px-2.5 py-1 text-xs ${value === stage ? "bg-accent text-on-accent" : "border border-line"}`}
          onClick={() => onChange(stage)}
        >
          {label(stage)}
        </button>
      ))}
    </div>
  );
}
