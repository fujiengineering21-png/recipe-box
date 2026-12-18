import type { RecipeFormErrors } from "@/lib/recipeFormErrors";
import type { FormValues } from "@/lib/recipeFormValues";
import { RECIPE_LIMITS } from "@/lib/recipeInput";
import { FieldError } from "./FieldError";

interface CookedFieldsProps {
  idPrefix: string;
  today: string; // 日本時間の今日（2026-12-18 の形）。これより先の日は選べない
  lastCookedOn: string;
  cookedCount: string;
  errors: RecipeFormErrors["fields"];
  onChange: (changes: Partial<FormValues>) => void;
}

// 作った記録を手で直す欄。編集のときだけ出す（画面設計.md 3.4 の9・R-33）
// 「作った」を押し間違えて、取り消しの5秒を過ぎたときに、ここで直す（F-31）
export function CookedFields({ idPrefix, today, lastCookedOn, cookedCount, errors, onChange }: CookedFieldsProps) {
  const dateId = `${idPrefix}-last-cooked-on`;
  const countId = `${idPrefix}-cooked-count`;

  return (
    <fieldset className="field-group">
      <legend className="field__label">作った記録</legend>
      <div className="field-group__row">
        <div className="field">
          <label htmlFor={dateId}>最後に作った日</label>
          <input
            type="date"
            id={dateId}
            value={lastCookedOn}
            max={today}
            aria-invalid={Boolean(errors.last_cooked_on)}
            aria-describedby={errors.last_cooked_on ? `${dateId}-error` : undefined}
            onChange={(event) => onChange({ lastCookedOn: event.target.value })}
          />
          <FieldError id={`${dateId}-error`} messages={errors.last_cooked_on} />
        </div>
        <div className="field field--short">
          <label htmlFor={countId}>作った回数</label>
          <input
            type="number"
            id={countId}
            value={cookedCount}
            min={0}
            max={RECIPE_LIMITS.cookedCountMax}
            step={1}
            inputMode="numeric"
            aria-invalid={Boolean(errors.cooked_count)}
            aria-describedby={errors.cooked_count ? `${countId}-error` : undefined}
            onChange={(event) => onChange({ cookedCount: event.target.value })}
          />
          <FieldError id={`${countId}-error`} messages={errors.cooked_count} />
        </div>
      </div>
      <p className="muted form-hint">回数を0にすると、最後に作った日も空になります</p>
    </fieldset>
  );
}
