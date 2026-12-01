"use client";

import React, { useState } from "react";
import { Image as ImageIcon, Layers, Sparkles, Check, Trash2 } from "lucide-react";
import { PatternWizardFormData } from "@/components/creator/wizard-types";
import {
  CATEGORY_OPTIONS,
  COVER_SAMPLE_PRESETS,
  DIFFICULTY_OPTIONS,
  DRAFTING_METHOD_OPTIONS,
  FIT_TYPE_OPTIONS,
  TECHNICAL_FLAT_PRESETS,
  wrapUploadedFlatImageAsSvg,
} from "@/components/creator/creator-constants";
import { FileUploadDropzone } from "@/components/creator/file-upload-dropzone";
import { TECHNICAL_FLATS_BY_SLUG } from "@/types/marketplace";

interface WizardStep1Props {
  data: PatternWizardFormData;
  onChange: (fields: Partial<PatternWizardFormData>) => void;
  errors?: Record<string, string>;
}

export function WizardStep1({ data, onChange, errors }: WizardStep1Props) {
  const [flatSourceTab, setFlatSourceTab] = useState<"PRESET" | "UPLOAD">(
    data.uploadedFlatFrontUrl || data.uploadedFlatBackUrl ? "UPLOAD" : "PRESET"
  );
  const [flatPreviewSide, setFlatPreviewSide] = useState<"FRONT" | "BACK">("FRONT");

  const handleCategorySelect = (catId: string) => {
    const matchedCategory = CATEGORY_OPTIONS.find((c) => c.id === catId);
    const updates: Partial<PatternWizardFormData> = { category: catId };

    if (matchedCategory) {
      // Gently align default cover & flat preset if designer hasn't uploaded custom assets yet
      const isDefaultCover = COVER_SAMPLE_PRESETS.some((p) => p.image === data.coverImage);
      if (isDefaultCover) {
        updates.coverImage = `/images/patterns/${matchedCategory.defaultSlug}.svg`;
      }
      if (!data.uploadedFlatFrontUrl && !data.uploadedFlatBackUrl && data.technicalFlatPresetSlug) {
        const flat = TECHNICAL_FLATS_BY_SLUG[matchedCategory.defaultSlug];
        if (flat) {
          updates.technicalFlatPresetSlug = matchedCategory.defaultSlug;
          updates.technicalFlatFront = flat.front;
          updates.technicalFlatBack = flat.back;
        }
      }
      if (data.attachmentType === "BLUEPRINT_PDF") {
        updates.baseBlock = matchedCategory.defaultBlock;
        updates.parametricConfig = {
          ...data.parametricConfig,
          baseBlock: matchedCategory.defaultBlock,
        };
      }
    }

    onChange(updates);
  };

  const handleSelectFlatPreset = (slug: string) => {
    const preset = TECHNICAL_FLAT_PRESETS.find((p) => p.slug === slug);
    if (!preset) return;
    onChange({
      technicalFlatPresetSlug: slug,
      technicalFlatFront: preset.front,
      technicalFlatBack: preset.back,
      uploadedFlatFrontUrl: null,
      uploadedFlatBackUrl: null,
    });
  };

  const handleUploadedFlat = (side: "FRONT" | "BACK", url: string) => {
    const wrapped = wrapUploadedFlatImageAsSvg(
      url,
      side === "FRONT" ? "اسکچ فنی نمای جلو" : "اسکچ فنی نمای پشت"
    );
    if (side === "FRONT") {
      onChange({
        technicalFlatPresetSlug: null,
        uploadedFlatFrontUrl: url,
        technicalFlatFront: wrapped,
      });
    } else {
      onChange({
        technicalFlatPresetSlug: null,
        uploadedFlatBackUrl: url,
        technicalFlatBack: wrapped,
      });
    }
  };

  const handleRemoveGalleryImage = (index: number) => {
    onChange({
      galleryImages: data.galleryImages.filter((_, i) => i !== index),
    });
  };

  return (
    <div className="space-y-8 text-right" dir="rtl">
      <div>
        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white">
          مرحله ۱: اطلاعات و نمای مدل
        </h2>
        <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-1">
          مدل لباس را معرفی کنید، عکس کاور یا نمونه لباس را بگذارید و اسکچ جلو و پشت را انتخاب یا آپلود کنید.
        </p>
      </div>

      {/* Persian Title */}
      <div className="space-y-2">
        <label htmlFor="pattern-title" className="block text-sm font-bold text-slate-800 dark:text-slate-200">
          عنوان فارسی الگو <span className="text-rose-500">*</span>
        </label>
        <input
          id="pattern-title"
          type="text"
          value={data.title}
          onChange={(e) => onChange({ title: e.target.value })}
          placeholder="مثال: مانتو کتی یقه انگلیسی با برش عصایی"
          maxLength={150}
          className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-sm"
        />
        <div className="flex justify-between items-center text-xs">
          {errors?.title ? (
            <span className="text-rose-600 dark:text-rose-400 font-bold">{errors.title}</span>
          ) : (
            <span className="text-slate-400">عنوانی بنویسید که خیاطان با آن مدل شما را پیدا کنند.</span>
          )}
          <span className="text-slate-400">{data.title.length} / ۱۵۰</span>
        </div>
      </div>

      {/* Category Selector Cards */}
      <div className="space-y-2.5">
        <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
          دسته‌بندی لباس <span className="text-rose-500">*</span>
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {CATEGORY_OPTIONS.map((cat) => {
            const isSelected = data.category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => handleCategorySelect(cat.id)}
                className={`text-right p-3.5 rounded-2xl border transition-all ${
                  isSelected
                    ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/35 text-teal-950 dark:text-teal-100 ring-2 ring-teal-500/20"
                    : "border-slate-200 dark:border-slate-800 hover:border-slate-300 dark:hover:border-slate-700 text-slate-700 dark:text-slate-300"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm">{cat.label}</span>
                  {isSelected && (
                    <span className="w-5 h-5 rounded-full bg-teal-600 text-white flex items-center justify-center shrink-0">
                      <Check className="w-3 h-3" />
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                  {cat.desc}
                </p>
              </button>
            );
          })}
        </div>
      </div>

      {/* Description */}
      <div className="space-y-2">
        <label htmlFor="pattern-desc" className="block text-sm font-bold text-slate-800 dark:text-slate-200">
          توضیحات مدل و نکات دوخت
        </label>
        <textarea
          id="pattern-desc"
          rows={3}
          value={data.description}
          onChange={(e) => onChange({ description: e.target.value })}
          placeholder="ویژگی‌های یقه و آستین، نوع ایستایی، کاربرد روزمره یا مجلسی و نکات مهم هنگام برش و دوخت..."
          className="w-full px-4 py-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-teal-500 transition-all text-sm resize-y"
        />
      </div>

      {/* Drafting Method, Fit & Difficulty */}
      <div className="grid grid-cols-1 gap-6 p-5 rounded-2xl bg-slate-50/70 dark:bg-slate-950/40 border border-slate-200/80 dark:border-slate-800">
        {/* Drafting Method */}
        <div className="space-y-2.5">
          <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
            متد رسم الگو
          </label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {DRAFTING_METHOD_OPTIONS.map((m) => {
              const isSelected = data.draftingMethod === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() =>
                    onChange({
                      draftingMethod: m.id,
                      parametricConfig: { ...data.parametricConfig, method: m.id },
                    })
                  }
                  className={`text-right p-3.5 rounded-xl border bg-white dark:bg-slate-900 transition-all ${
                    isSelected
                      ? "border-teal-500 ring-2 ring-teal-500/20"
                      : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-xs sm:text-sm text-slate-900 dark:text-white">
                      {m.name}
                    </span>
                    <span className="text-[10px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-semibold">
                      {m.badge}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1.5 leading-relaxed">
                    {m.desc}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Fit & Difficulty */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              نوع تن‌خور (آزادی الگو)
            </label>
            <div className="grid grid-cols-3 gap-2">
              {FIT_TYPE_OPTIONS.map((fit) => {
                const isSelected = data.fitType === fit.id;
                return (
                  <button
                    key={fit.id}
                    type="button"
                    onClick={() => onChange({ fitType: fit.id })}
                    className={`p-2.5 rounded-xl border text-right transition-all ${
                      isSelected
                        ? "border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-100 font-bold"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="text-xs font-bold">{fit.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {fit.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="block text-xs font-bold text-slate-700 dark:text-slate-300">
              سطح مهارت دوخت
            </label>
            <div className="grid grid-cols-3 gap-2">
              {DIFFICULTY_OPTIONS.map((diff) => {
                const isSelected = data.difficulty === diff.id;
                return (
                  <button
                    key={diff.id}
                    type="button"
                    onClick={() => onChange({ difficulty: diff.id })}
                    className={`p-2.5 rounded-xl border text-right transition-all ${
                      isSelected
                        ? "border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-900 dark:text-teal-100 font-bold"
                        : "border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-300"
                    }`}
                  >
                    <div className="text-xs font-bold">{diff.label}</div>
                    <div className="text-[10px] text-slate-500 dark:text-slate-400 mt-0.5">
                      {diff.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Cover Image Uploader + Quick Presets */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <div>
            <label className="block text-sm font-bold text-slate-800 dark:text-slate-200">
              تصویر اصلی مدل (عکس نمونه‌دوخت یا کاور) <span className="text-rose-500">*</span>
            </label>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              تصویر لباس دوخته‌شده، مانکن یا طرح کاور را آپلود کنید یا یکی از کاورهای آماده دوز را انتخاب کنید.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-[1fr,140px] gap-4 items-stretch">
          <div className="space-y-3">
            <FileUploadDropzone
              kind="image"
              folder="pattern-covers"
              accept=".jpg,.jpeg,.png,.webp,.svg,image/*"
              allowedExtensions={[".jpg", ".jpeg", ".png", ".webp", ".svg"]}
              maxSizeMb={10}
              title="بارگذاری تصویر کاور مدل"
              subtitle="فایل JPG، PNG، WebP یا SVG را اینجا بکشید یا کلیک کنید (حداکثر ۱۰ مگابایت)"
              currentUrl={data.coverImage}
              onUploaded={({ url }) => onChange({ coverImage: url })}
            />

            {/* Quick Sample Cover Presets */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                <Sparkles className="w-3 h-3 text-teal-600" />
                <span>یا انتخاب سریع از کاورهای آماده دوز:</span>
              </span>
              <div className="flex flex-wrap gap-1.5">
                {COVER_SAMPLE_PRESETS.map((preset) => (
                  <button
                    key={preset.slug}
                    type="button"
                    onClick={() => onChange({ coverImage: preset.image })}
                    className={`text-[11px] px-2.5 py-1 rounded-lg border transition-colors ${
                      data.coverImage === preset.image
                        ? "border-teal-500 bg-teal-50 dark:bg-teal-950/40 text-teal-800 dark:text-teal-200 font-bold"
                        : "border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800"
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
            {errors?.coverImage && (
              <p className="text-xs text-rose-600 font-bold">{errors.coverImage}</p>
            )}
          </div>

          {/* Live Cover Thumbnail */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-800 overflow-hidden flex flex-col items-center justify-center min-h-[140px]">
            {data.coverImage ? (
              <img
                src={data.coverImage}
                alt="پیش‌نمایش کاور"
                className="w-full h-full object-cover max-h-[180px]"
              />
            ) : (
              <div className="text-center p-3 text-slate-400 text-xs flex flex-col items-center gap-1">
                <ImageIcon className="w-6 h-6" />
                <span>بدون تصویر</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Optional Gallery Uploader */}
      <div className="space-y-3">
        <FileUploadDropzone
          kind="image"
          folder="pattern-gallery"
          accept=".jpg,.jpeg,.png,.webp,.svg,image/*"
          allowedExtensions={[".jpg", ".jpeg", ".png", ".webp", ".svg"]}
          maxSizeMb={10}
          compact
          title="تصاویر تکمیلی و زوایای بیشتر (گالری)"
          optionalLabel="اختیاری"
          subtitle="نمای پشت، جزئیات یقه، مچ یا تن‌خور از زوایای دیگر را اضافه کنید"
          onUploaded={({ url }) =>
            onChange({ galleryImages: [...data.galleryImages, url] })
          }
        />

        {data.galleryImages.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-1">
            {data.galleryImages.map((img, idx) => (
              <div
                key={`${img}-${idx}`}
                className="relative group w-20 h-20 rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100"
              >
                <img src={img} alt={`گالری ${idx + 1}`} className="w-full h-full object-cover" />
                <button
                  type="button"
                  onClick={() => handleRemoveGalleryImage(idx)}
                  className="absolute top-1 left-1 w-6 h-6 rounded-full bg-rose-600 text-white flex items-center justify-center shadow opacity-90 hover:opacity-100"
                  title="حذف تصویر"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Technical Flat Picker / Uploader (No raw XML!) */}
      <div className="space-y-4 p-5 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-950/30">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-teal-600" />
              <span>انتخاب یا آپلود اسکچ فنی (نمای جلو و پشت)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              اسکچ خطی جلو و پشت به خریداران کمک می‌کند جای درزها، ساسون‌ها و جیب‌ها را دقیق ببینند.
            </p>
          </div>

          <div className="flex rounded-xl bg-slate-200/70 dark:bg-slate-800 p-1 text-xs font-bold shrink-0">
            <button
              type="button"
              onClick={() => setFlatSourceTab("PRESET")}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                flatSourceTab === "PRESET"
                  ? "bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              انتخاب اسکچ آماده
            </button>
            <button
              type="button"
              onClick={() => setFlatSourceTab("UPLOAD")}
              className={`px-3 py-1.5 rounded-lg transition-all ${
                flatSourceTab === "UPLOAD"
                  ? "bg-white dark:bg-slate-900 text-teal-600 dark:text-teal-400 shadow-sm"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            >
              آپلود تصویر اسکچ
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-[1fr,260px] gap-5 items-start">
          <div>
            {flatSourceTab === "PRESET" ? (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {TECHNICAL_FLAT_PRESETS.map((preset) => {
                  const isSelected = data.technicalFlatPresetSlug === preset.slug;
                  return (
                    <button
                      key={preset.slug}
                      type="button"
                      onClick={() => handleSelectFlatPreset(preset.slug)}
                      className={`p-2.5 rounded-xl border bg-white dark:bg-slate-900 text-center transition-all ${
                        isSelected
                          ? "border-teal-500 ring-2 ring-teal-500/20"
                          : "border-slate-200 dark:border-slate-800 hover:border-slate-300"
                      }`}
                    >
                      <div
                        className="w-full aspect-[4/5] rounded-lg bg-slate-50 dark:bg-slate-950 overflow-hidden mb-1.5 [&>svg]:w-full [&>svg]:h-full"
                        dangerouslySetInnerHTML={{ __html: preset.front }}
                      />
                      <span className="block text-[11px] font-bold text-slate-700 dark:text-slate-200 truncate">
                        {preset.label}
                      </span>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="space-y-3">
                <FileUploadDropzone
                  kind="image"
                  folder="technical-flats"
                  accept=".jpg,.jpeg,.png,.webp,.svg,image/*"
                  allowedExtensions={[".jpg", ".jpeg", ".png", ".webp", ".svg"]}
                  maxSizeMb={10}
                  compact
                  title="آپلود اسکچ فنی نمای جلو (Front)"
                  subtitle="تصویر خطی یا عکس طرح نمای جلوی لباس (PNG، JPG یا SVG)"
                  currentUrl={data.uploadedFlatFrontUrl}
                  onUploaded={({ url }) => handleUploadedFlat("FRONT", url)}
                  onClear={() => {
                    const fallbackSlug =
                      CATEGORY_OPTIONS.find((c) => c.id === data.category)?.defaultSlug ||
                      "classic-tailored-blazer-coat";
                    const fallbackFlat = TECHNICAL_FLATS_BY_SLUG[fallbackSlug];
                    onChange({
                      uploadedFlatFrontUrl: null,
                      technicalFlatPresetSlug: !data.uploadedFlatBackUrl ? fallbackSlug : null,
                      technicalFlatFront: fallbackFlat?.front || data.technicalFlatFront,
                    });
                  }}
                />
                <FileUploadDropzone
                  kind="image"
                  folder="technical-flats"
                  accept=".jpg,.jpeg,.png,.webp,.svg,image/*"
                  allowedExtensions={[".jpg", ".jpeg", ".png", ".webp", ".svg"]}
                  maxSizeMb={10}
                  compact
                  title="آپلود اسکچ فنی نمای پشت (Back)"
                  subtitle="تصویر خطی یا عکس طرح نمای پشت لباس (PNG، JPG یا SVG)"
                  currentUrl={data.uploadedFlatBackUrl}
                  onUploaded={({ url }) => handleUploadedFlat("BACK", url)}
                  onClear={() => {
                    const fallbackSlug =
                      CATEGORY_OPTIONS.find((c) => c.id === data.category)?.defaultSlug ||
                      "classic-tailored-blazer-coat";
                    const fallbackFlat = TECHNICAL_FLATS_BY_SLUG[fallbackSlug];
                    onChange({
                      uploadedFlatBackUrl: null,
                      technicalFlatPresetSlug: !data.uploadedFlatFrontUrl ? fallbackSlug : null,
                      technicalFlatBack: fallbackFlat?.back || data.technicalFlatBack,
                    });
                  }}
                />
              </div>
            )}
          </div>

          {/* Live Front/Back Preview Card */}
          <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-700 dark:text-slate-300">پیش‌نمایش اسکچ</span>
              <div className="flex rounded-lg bg-slate-100 dark:bg-slate-800 p-0.5 text-[11px] font-bold">
                <button
                  type="button"
                  onClick={() => setFlatPreviewSide("FRONT")}
                  className={`px-2 py-1 rounded-md ${
                    flatPreviewSide === "FRONT"
                      ? "bg-white dark:bg-slate-900 text-teal-600 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  جلو
                </button>
                <button
                  type="button"
                  onClick={() => setFlatPreviewSide("BACK")}
                  className={`px-2 py-1 rounded-md ${
                    flatPreviewSide === "BACK"
                      ? "bg-white dark:bg-slate-900 text-teal-600 shadow-sm"
                      : "text-slate-500"
                  }`}
                >
                  پشت
                </button>
              </div>
            </div>
            <div
              className="aspect-[4/5] w-full rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-100 dark:border-slate-800 flex items-center justify-center overflow-hidden p-2 [&>svg]:w-full [&>svg]:h-full"
              dangerouslySetInnerHTML={{
                __html:
                  flatPreviewSide === "FRONT"
                    ? data.technicalFlatFront
                    : data.technicalFlatBack,
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
