"use client";

import { LABEL_COLOR_NAMES, LABEL_COLORS } from "@/lib/organize";
import type { LabelColor } from "@/lib/recipes";

interface ColorPickerProps {
  name: string; // ラジオボタンのまとまりの名前。画面の中で重ならないものにする
  value: LabelColor;
  disabled?: boolean;
  onChange: (color: LabelColor) => void;
}

// ラベルの色を6色から1つ選ぶ欄（R-12）。整理の画面（S-05）と、その場で作る欄（S-08）で使う
// ブラウザに元からあるラジオボタンを使う。矢印キーでも選べ、読み上げにも「6つのうち1つ」と伝わる
export function ColorPicker({ name, value, disabled = false, onChange }: ColorPickerProps) {
  return (
    <fieldset className="color-picker" disabled={disabled}>
      <legend className="color-picker__legend">色</legend>
      <div className="color-picker__options">
        {LABEL_COLORS.map((color) => (
          <label key={color} className={`color-picker__option chip chip--${color}`}>
            <input
              type="radio"
              name={name}
              value={color}
              checked={value === color}
              onChange={() => onChange(color)}
            />
            {LABEL_COLOR_NAMES[color]}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
