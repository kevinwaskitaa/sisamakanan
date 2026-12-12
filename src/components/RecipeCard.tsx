import React, { useState } from 'react';
import { Check, Copy, MessageCircle, Share2 } from 'lucide-react';
import type { Recipe } from '../types';
import { buildWhatsAppUrl, formatRecipeText } from '../utils/image';

interface RecipeCardProps {
  recipe: Recipe;
  index: number;
  isModified?: boolean;
  onAskGemini: (recipe: Recipe) => void;
}

export const RecipeCard: React.FC<RecipeCardProps> = ({
  recipe,
  index,
  isModified = false,
  onAskGemini,
}) => {
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [copied, setCopied] = useState(false);

  const toggleIngredient = (idx: number) => {
    setCheckedIngredients((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(formatRecipeText(recipe));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback silent ignore if clipboard blocked
    }
  };

  const waUrl = buildWhatsAppUrl(recipe);
  const numberLabel = String(index + 1).padStart(2, '0');

  return (
    <article className="bg-white border border-[#E6DDD0] rounded-2xl p-5 sm:p-6 flex flex-col justify-between shadow-[0_2px_10px_rgba(30,27,22,0.03)]">
      <div>
        {/* Editorial Kicker + Title */}
        <div className="mb-3">
          <div className="flex items-center justify-between gap-2 text-xs text-[#73695C] mb-1.5">
            <span className="font-semibold text-[#EA580C]">Resep {numberLabel}</span>
            {isModified && (
              <span className="text-[#1F6E4A] font-medium">Sudah disesuaikan Gemini</span>
            )}
          </div>
          <h3 className="font-display text-xl sm:text-[22px] font-bold text-[#1E1B16] leading-snug text-balance">
            {recipe.name}
          </h3>
          {recipe.shortNote && (
            <p className="mt-1.5 text-sm text-[#635B50] leading-relaxed">
              {recipe.shortNote}
            </p>
          )}
        </div>

        {/* Clean Unboxed Metadata Row (Zero-Pill) */}
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm tabular-nums text-[#4A433A] pb-4 border-b border-[#EFE8DC]">
          <span className="font-semibold text-[#1E1B16]">{recipe.cookTime}</span>
          <span aria-hidden="true" className="text-[#C4B8A5]">·</span>
          <span className="font-semibold text-[#1F6E4A]">{recipe.estimatedCost}</span>
          <span aria-hidden="true" className="text-[#C4B8A5]">·</span>
          <span className="text-[#635B50]">{recipe.servings}</span>
        </div>

        {/* Bahan yang Dipakai */}
        <div className="mt-4">
          <h4 className="text-xs font-bold tracking-wide text-[#635B50] mb-2.5">
            Bahan yang dipakai
          </h4>
          <ul className="space-y-1.5">
            {recipe.ingredients.map((item, idx) => {
              const checked = !!checkedIngredients[idx];
              return (
                <li key={`${recipe.id}-ing-${idx}`}>
                  <button
                    type="button"
                    onClick={() => toggleIngredient(idx)}
                    aria-pressed={checked}
                    className="w-full text-left flex items-start gap-2.5 py-1 group cursor-pointer"
                  >
                    <span
                      className={`mt-0.5 w-4 h-4 rounded border flex items-center justify-center shrink-0 transition-colors ${
                        checked
                          ? 'bg-[#1F6E4A] border-[#1F6E4A] text-white'
                          : 'border-[#CFC3B0] bg-white group-hover:border-[#1F6E4A]'
                      }`}
                    >
                      {checked && <Check className="w-3 h-3 stroke-[3]" />}
                    </span>
                    <span
                      className={`text-sm leading-snug transition-colors ${
                        checked ? 'line-through text-[#9A9082]' : 'text-[#2B261F]'
                      }`}
                    >
                      {item}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </div>

        {/* 5 Langkah Masak Singkat */}
        <div className="mt-5 pt-4 border-t border-[#EFE8DC]">
          <h4 className="text-xs font-bold tracking-wide text-[#635B50] mb-3">
            5 langkah masak singkat
          </h4>
          <ol className="space-y-2.5">
            {recipe.steps.map((step, idx) => (
              <li
                key={`${recipe.id}-step-${idx}`}
                className="flex items-start gap-3 text-sm leading-relaxed text-[#2B261F]"
              >
                <span className="w-6 h-6 rounded-full bg-[#F5EFE6] text-[#C2410C] font-bold text-xs tabular-nums flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <span>{step}</span>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Tombol Aksi di Bawah Setiap Resep */}
      <div className="mt-6 pt-4 border-t border-[#EFE8DC] space-y-2.5">
        <button
          type="button"
          onClick={() => onAskGemini(recipe)}
          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#FFF4EB] hover:bg-[#FFE6D3] border border-[#F8C8A6] text-[#B84308] text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap cursor-pointer"
        >
          <MessageCircle className="w-4 h-4 shrink-0" />
          <span>Tanya Gemini</span>
        </button>

        <div className="flex items-center gap-2">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#1F6E4A] hover:bg-[#17573A] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
          >
            <Share2 className="w-4 h-4 shrink-0" />
            <span>Bagikan ke WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={handleCopy}
            aria-label="Salin teks resep"
            title="Salin teks resep"
            className="min-h-[44px] min-w-[44px] px-3 py-2.5 rounded-xl bg-[#F3ECE0] hover:bg-[#E8DEC9] text-[#3F3931] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            {copied ? (
              <>
                <Check className="w-4 h-4 text-[#1F6E4A]" />
                <span className="hidden sm:inline text-[#1F6E4A]">Tersalin</span>
              </>
            ) : (
              <Copy className="w-4 h-4" />
            )}
          </button>
        </div>
      </div>
    </article>
  );
};
