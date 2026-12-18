'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { ReviewData, FIT_FEEDBACK_LABELS_FA, FitFeedbackEnum } from '@/types/marketplace';
import { toPersianDigits, formatJalaliDate } from '@/lib/format';
import { Star, CheckCircle, MessageSquare, AlertCircle, LogIn } from 'lucide-react';

export interface ReviewsSectionProps {
  patternId: string;
  patternSlug?: string;
  reviews?: ReviewData[];
  hasPurchased?: boolean;
}

export function ReviewsSection({
  patternId,
  patternSlug,
  reviews = [],
  hasPurchased = false,
}: ReviewsSectionProps) {
  const [userRating, setUserRating] = useState<number>(5);
  const [userFit, setUserFit] = useState<FitFeedbackEnum>('TRUE_TO_SIZE');
  const [userTitle, setUserTitle] = useState('');
  const [userComment, setUserComment] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [authRequired, setAuthRequired] = useState(false);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [localReviews, setLocalReviews] = useState<ReviewData[]>(reviews);

  // Compute stats (honest empty state when 0 reviews)
  const totalReviews = localReviews.length;
  const avgRating =
    totalReviews > 0
      ? localReviews.reduce((sum, r) => sum + r.rating, 0) / totalReviews
      : 0;

  const trueToSizeCount = localReviews.filter((r) => r.fitFeedback === 'TRUE_TO_SIZE').length;
  const runsSmallCount = localReviews.filter((r) => r.fitFeedback === 'RUNS_SMALL').length;
  const runsLargeCount = localReviews.filter((r) => r.fitFeedback === 'RUNS_LARGE').length;

  const trueToSizePercent =
    totalReviews > 0 ? Math.round((trueToSizeCount / totalReviews) * 100) : 0;
  const runsSmallPercent =
    totalReviews > 0 ? Math.round((runsSmallCount / totalReviews) * 100) : 0;
  const runsLargePercent =
    totalReviews > 0 ? Math.round((runsLargeCount / totalReviews) * 100) : 0;

  const loginCallback = `/marketplace/${patternSlug || patternId}`;

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);
    setAuthRequired(false);

    if (!userComment || userComment.trim().length === 0) {
      setFormError('متن نظر نمی‌تواند خالی باشد');
      return;
    }

    if (userRating < 1 || userRating > 5) {
      setFormError('امتیاز باید عددی بین ۱ تا ۵ باشد');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await fetch(`/api/marketplace/${encodeURIComponent(patternId)}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          rating: userRating,
          fitFeedback: userFit,
          title: userTitle.trim() || null,
          comment: userComment.trim(),
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (res.status === 401) {
        setAuthRequired(true);
        setFormError(data.error || 'برای ثبت نظر ابتدا باید وارد حساب کاربری خود شوید.');
        return;
      }

      if (!res.ok || !data.review) {
        setFormError(data.error || 'ثبت نظر با خطا مواجه شد. لطفاً مجدداً تلاش کنید.');
        return;
      }

      const savedReview: ReviewData = data.review;
      setLocalReviews((prev) => {
        const filtered = prev.filter(
          (r) => r.id !== savedReview.id && r.userId !== savedReview.userId
        );
        return [savedReview, ...filtered];
      });
      setUserComment('');
      setUserTitle('');
      setFormSuccess('نظر شما با موفقیت ثبت شد.');
    } catch {
      setFormError('خطا در برقراری ارتباط با سرور. لطفاً دوباره تلاش کنید.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="rounded-2xl border bg-card p-6 shadow-sm space-y-6">
      <div className="flex items-center justify-between border-b pb-4">
        <div className="flex items-center gap-2.5">
          <MessageSquare className="h-5 w-5 text-primary" />
          <h3 className="text-lg font-bold text-foreground">نظرات و بازخورد خریداران الگو</h3>
        </div>
        <span className="text-xs bg-muted px-2.5 py-1 rounded-lg text-muted-foreground font-mono">
          {toPersianDigits(localReviews.length)} نظر ثبت شده
        </span>
      </div>

      {/* Ratings and Fit Summary Card */}
      {totalReviews > 0 ? (
        <div className="rounded-2xl bg-muted/30 border p-5 grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
          {/* Left: Star Rating */}
          <div className="flex items-center gap-4">
            <div className="text-center px-4 border-l">
              <span className="text-3xl font-black text-primary font-mono block">
                {toPersianDigits(avgRating.toFixed(1))}
              </span>
              <span className="text-[11px] text-muted-foreground">از ۵ ستاره</span>
            </div>
            <div className="space-y-1">
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((s) => (
                  <Star
                    key={s}
                    className={`h-4 w-4 ${
                      s <= Math.round(avgRating)
                        ? 'fill-amber-400 text-amber-400'
                        : 'text-muted-foreground/40'
                    }`}
                  />
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                بر اساس {toPersianDigits(localReviews.length)} بررسی خیاطان و دوزندگان
              </p>
            </div>
          </div>

          {/* Right: True to Size Meter */}
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-foreground">شاخص تطابق با سایز واقعی (True to Size):</span>
              <span className="text-emerald-600 font-mono">{toPersianDigits(trueToSizePercent)}٪</span>
            </div>
            <div className="w-full h-2 rounded-full bg-muted overflow-hidden">
              <div
                className="h-full bg-emerald-500 rounded-full"
                style={{ width: `${trueToSizePercent}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-muted-foreground pt-0.5">
              <span>جذب ({toPersianDigits(runsSmallPercent)}٪)</span>
              <span className="font-bold text-foreground">
                مطابق سایز استاندارد ({toPersianDigits(trueToSizePercent)}٪)
              </span>
              <span>آزاد ({toPersianDigits(runsLargePercent)}٪)</span>
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-2xl bg-muted/30 border p-4 text-xs text-muted-foreground text-center">
          هنوز بازخوردی برای این الگو ثبت نشده است. اگر این الگو را دوخته‌اید، اولین بررسی را ثبت کنید.
        </div>
      )}

      {/* Review Submission Form */}
      <form onSubmit={handleSubmitReview} className="rounded-xl border bg-background p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-foreground">ثبت نظر و تجربه دوخت شما</h4>
          {!hasPurchased && (
            <span className="text-[11px] text-muted-foreground">
              نشان «خریدار تایید شده» فقط برای خریداران این الگو درج می‌شود.
            </span>
          )}
        </div>

        {formError && (
          <div className="rounded-xl border border-rose-200 dark:border-rose-900/50 bg-rose-50 dark:bg-rose-950/30 p-3 flex flex-wrap items-center justify-between gap-2 text-xs text-rose-700 dark:text-rose-300 font-medium">
            <span className="flex items-center gap-1.5">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>{formError}</span>
            </span>
            {authRequired && (
              <Link
                href={`/login?callbackUrl=${encodeURIComponent(loginCallback)}`}
                className="inline-flex items-center gap-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white px-3 py-1 text-[11px] font-bold transition-colors"
              >
                <LogIn className="h-3 w-3" />
                <span>ورود به حساب</span>
              </Link>
            )}
          </div>
        )}

        {formSuccess && (
          <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50 dark:bg-emerald-950/30 p-3 flex items-center gap-2 text-xs text-emerald-700 dark:text-emerald-300 font-bold">
            <CheckCircle className="h-4 w-4 shrink-0" />
            <span>{formSuccess}</span>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-4">
          {/* Star selector */}
          <div className="flex items-center gap-1">
            <span className="text-xs text-muted-foreground ml-1">امتیاز شما:</span>
            {[1, 2, 3, 4, 5].map((s) => (
              <button
                type="button"
                key={s}
                onClick={() => setUserRating(s)}
                className="p-0.5 hover:scale-110 transition-transform"
              >
                <Star
                  className={`h-4 w-4 ${
                    s <= userRating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/40'
                  }`}
                />
              </button>
            ))}
          </div>

          {/* Fit Feedback Selector */}
          <div className="flex items-center gap-1.5 text-xs">
            <span className="text-muted-foreground">تنخور:</span>
            <select
              value={userFit}
              onChange={(e) => setUserFit(e.target.value as FitFeedbackEnum)}
              className="rounded-lg border bg-card px-2 py-1 text-xs font-bold text-foreground focus:ring-1 focus:ring-primary"
            >
              <option value="RUNS_SMALL">کوچک‌تر از اندازه (جذب)</option>
              <option value="TRUE_TO_SIZE">کاملاً اندازه و استاندارد</option>
              <option value="RUNS_LARGE">بزرگ‌تر از اندازه (آزاد)</option>
            </select>
          </div>
        </div>

        <input
          type="text"
          value={userTitle}
          onChange={(e) => setUserTitle(e.target.value)}
          placeholder="عنوان نظر (مثال: تنخور عالی و بی نقص)"
          className="w-full rounded-lg border bg-card px-3 py-2 text-xs text-foreground focus:ring-1 focus:ring-primary"
        />

        <textarea
          rows={3}
          value={userComment}
          onChange={(e) => setUserComment(e.target.value)}
          placeholder="نکات دوخت، دقت پنس‌ها، سازگاری متراژ پارچه و پیشنهاد شما به دیگران..."
          className="w-full rounded-lg border bg-card p-2.5 text-xs text-foreground focus:ring-1 focus:ring-primary leading-relaxed"
        />

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={isSubmitting}
            className="px-4 py-2 rounded-xl bg-primary text-primary-foreground text-xs font-bold hover:bg-primary/90 transition-colors shadow-sm disabled:opacity-50"
          >
            {isSubmitting ? 'در حال ثبت...' : 'ارسال نظر'}
          </button>
        </div>
      </form>

      {/* Reviews List */}
      <div className="space-y-4 pt-2">
        {localReviews.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-6">
            هنوز نظری ثبت نشده است. اولین نفری باشید که تجربه دوخت این الگو را به اشتراک می‌گذارد!
          </p>
        ) : (
          localReviews.map((rev) => (
            <div key={rev.id} className="rounded-xl border p-4 space-y-2 bg-background">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-bold text-foreground">
                    {rev.user?.name || 'کاربر دوز'}
                  </span>
                  {rev.isVerifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/40 px-2 py-0.5 rounded-md">
                      <CheckCircle className="h-3 w-3" />
                      <span>خریدار تایید شده</span>
                    </span>
                  )}
                  <span className="text-[10px] bg-muted px-2 py-0.5 rounded-md text-muted-foreground font-medium">
                    {FIT_FEEDBACK_LABELS_FA[rev.fitFeedback as FitFeedbackEnum] || rev.fitFeedback}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {rev.createdAt && (
                    <span className="text-[10px] text-muted-foreground">
                      {formatJalaliDate(rev.createdAt)}
                    </span>
                  )}
                  <div className="flex items-center gap-0.5">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star
                        key={s}
                        className={`h-3 w-3 ${
                          s <= rev.rating ? 'fill-amber-400 text-amber-400' : 'text-muted-foreground/30'
                        }`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              {rev.title && (
                <h5 className="text-xs font-bold text-foreground">{rev.title}</h5>
              )}

              <p className="text-xs text-muted-foreground leading-relaxed">{rev.comment}</p>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
