"use client";

import React, { useRef, useState } from "react";
import { Upload, FileCheck2, Loader2, AlertCircle, X, FileText, ImageIcon } from "lucide-react";

interface FileUploadDropzoneProps {
  kind: "image" | "pattern";
  folder: string;
  accept: string;
  allowedExtensions: string[];
  maxSizeMb: number;
  title: string;
  subtitle: string;
  currentUrl?: string | null;
  onUploaded: (result: { url: string; pathname: string; size: number; fileName: string }) => void;
  onClear?: () => void;
  compact?: boolean;
  optionalLabel?: string;
}

export function FileUploadDropzone({
  kind,
  folder,
  accept,
  allowedExtensions,
  maxSizeMb,
  title,
  subtitle,
  currentUrl,
  onUploaded,
  onClear,
  compact = false,
  optionalLabel,
}: FileUploadDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [uploadedName, setUploadedName] = useState<string | null>(null);

  const validateAndUpload = async (file: File) => {
    setError(null);
    const ext = "." + (file.name.split(".").pop() || "").toLowerCase();
    if (!allowedExtensions.includes(ext)) {
      setError(`فرمت فایل مجاز نیست. فرمت‌های مجاز: ${allowedExtensions.join(" ، ")}`);
      return;
    }

    const maxBytes = maxSizeMb * 1024 * 1024;
    if (file.size > maxBytes) {
      setError(`حجم فایل بیش از ${maxSizeMb} مگابایت است.`);
      return;
    }

    setIsUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("kind", kind);
      formData.append("folder", folder);

      const res = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success || !json.url) {
        throw new Error(json.error || "خطا در بارگذاری فایل. لطفاً دوباره تلاش کنید.");
      }

      setUploadedName(file.name);
      onUploaded({
        url: json.url,
        pathname: json.pathname || "",
        size: json.size || file.size,
        fileName: file.name,
      });
    } catch (err: any) {
      setError(err?.message || "بارگذاری با خطا مواجه شد.");
    } finally {
      setIsUploading(false);
      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      void validateAndUpload(file);
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      void validateAndUpload(file);
    }
  };

  const displayName =
    uploadedName ||
    (currentUrl ? currentUrl.split("/").pop()?.replace(/^\d+-/, "") : null);

  return (
    <div className="space-y-2">
      <div
        onClick={() => !isUploading && inputRef.current?.click()}
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={(e) => {
          e.preventDefault();
          setIsDragging(false);
        }}
        onDrop={handleDrop}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if ((e.key === "Enter" || e.key === " ") && !isUploading) {
            e.preventDefault();
            inputRef.current?.click();
          }
        }}
        className={`relative rounded-2xl border-2 border-dashed transition-all cursor-pointer select-none ${
          compact ? "p-4" : "p-6"
        } ${
          isDragging
            ? "border-teal-500 bg-teal-50/70 dark:bg-teal-950/30"
            : currentUrl
            ? "border-emerald-300 dark:border-emerald-800 bg-emerald-50/40 dark:bg-emerald-950/15 hover:border-emerald-400"
            : "border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900/40 hover:border-teal-400 hover:bg-teal-50/30 dark:hover:bg-teal-950/15"
        }`}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          onChange={handleFileChange}
          className="hidden"
          disabled={isUploading}
        />

        <div className="flex items-center gap-3.5">
          <div
            className={`w-11 h-11 rounded-xl flex items-center justify-center shrink-0 ${
              currentUrl
                ? "bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300"
                : "bg-teal-50 text-teal-600 dark:bg-teal-950/60 dark:text-teal-300"
            }`}
          >
            {isUploading ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : currentUrl ? (
              <FileCheck2 className="w-5 h-5" />
            ) : kind === "image" ? (
              <ImageIcon className="w-5 h-5" />
            ) : (
              <FileText className="w-5 h-5" />
            )}
          </div>

          <div className="flex-1 min-w-0 text-right">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-sm font-bold text-slate-900 dark:text-white">
                {title}
              </span>
              {optionalLabel && (
                <span className="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-500 dark:text-slate-400 font-medium">
                  {optionalLabel}
                </span>
              )}
            </div>

            {isUploading ? (
              <p className="text-xs text-teal-600 dark:text-teal-400 font-medium mt-1">
                در حال آپلود فایل روی سرور...
              </p>
            ) : currentUrl ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-300 font-medium mt-1 truncate">
                بارگذاری شد: {displayName || "فایل آماده"} (برای جایگزینی کلیک کنید یا فایل بکشید)
              </p>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                {subtitle}
              </p>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {currentUrl && onClear && !isUploading && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setUploadedName(null);
                  setError(null);
                  onClear();
                }}
                className="p-1.5 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-rose-600 hover:border-rose-300 transition-colors"
                title="حذف فایل"
              >
                <X className="w-4 h-4" />
              </button>
            )}
            <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 shadow-sm">
              <Upload className="w-3.5 h-3.5 text-teal-600" />
              <span>{currentUrl ? "تغییر" : "انتخاب فایل"}</span>
            </span>
          </div>
        </div>
      </div>

      {error && (
        <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
}
