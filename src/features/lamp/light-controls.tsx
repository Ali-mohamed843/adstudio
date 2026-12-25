import { LAMP_COLORS, type Light } from "@/config/lamp";
import { cn } from "@/lib/cn";

type Props = { light: Light; onChange: (light: Light) => void; className?: string };

/** The colour and strength of the light. */
export function LightControls({ light, onChange, className }: Props) {
  return (
    <div className={cn("flex flex-col gap-3", className)}>
      <div role="group" aria-label="Light colour" className="flex justify-center gap-2">
        {LAMP_COLORS.map(({ name, hex }, color) => (
          <button
            key={name}
            type="button"
            aria-label={name}
            aria-pressed={light.color === color}
            onClick={() => onChange({ ...light, color })}
            className="group grid size-14 place-items-center rounded-full"
          >
            <span
              className="size-10.5 rounded-full ring-[2.5px] ring-current transition-shadow group-aria-pressed:ring-7"
              style={{ backgroundColor: hex }}
            />
          </button>
        ))}
      </div>
      <label className="flex items-center gap-3.5 font-semibold">
        Brightness
        <input
          type="range"
          min={35}
          max={100}
          value={Math.round(light.power * 100)}
          onChange={(event) => onChange({ ...light, power: event.target.valueAsNumber / 100 })}
          className="h-11 min-w-0 flex-1 touch-none accent-current"
        />
      </label>
    </div>
  );
}
