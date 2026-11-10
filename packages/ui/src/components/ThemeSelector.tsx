import { MonitorSmartphone, Moon, Sun, type LucideIcon } from "lucide-react";
import { useId } from "react";
import { useThemePreference, type ThemePreference } from "../theme.js";

const options: { value: ThemePreference; label: string; icon: LucideIcon }[] = [
  { value: "dark", label: "Escuro", icon: Moon },
  { value: "light", label: "Claro", icon: Sun },
  { value: "system", label: "Automático", icon: MonitorSmartphone },
];

/** Grupo de rádios nativo: setas trocam a opção, Tab sai do grupo. Vale só para este aparelho. */
export function ThemeSelector() {
  const [preference, setPreference] = useThemePreference();
  const name = useId();

  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="mb-2 p-0 font-semibold">Tema</legend>
      <div className="grid w-full max-w-md grid-cols-3 gap-1 rounded-md border border-rule-strong p-1">
        {options.map((option) => (
          <label
            key={option.value}
            className="transition-calm flex min-h-14 cursor-pointer flex-col items-center justify-center gap-1 rounded-sm px-2 text-center text-ink-2 md:min-h-11 md:flex-row md:gap-2 hover:text-ink has-checked:bg-sheet-2 has-checked:font-semibold has-checked:text-ink has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-focus"
          >
            <input
              type="radio"
              name={name}
              value={option.value}
              checked={preference === option.value}
              onChange={() => setPreference(option.value)}
              className="sr-only"
            />
            <option.icon aria-hidden size={18} strokeWidth={1.75} />
            {option.label}
          </label>
        ))}
      </div>
      <p className="mt-2 mb-0 text-note text-ink-3">
        “Automático” (padrão) acompanha o modo claro ou escuro do aparelho; se o aparelho não informar, fica escuro das 18h às 6h. A escolha vale só neste aparelho.
      </p>
    </fieldset>
  );
}
