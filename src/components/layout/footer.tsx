import Link from "next/link";
import { Scissors, Heart } from "lucide-react";
import { formatJalaliDate } from "@/lib/format";

export function Footer() {
  const currentYear = formatJalaliDate(new Date(), { year: "numeric" });

  return (
    <footer className="border-t bg-muted/30">
      <div className="container mx-auto px-4 py-12 sm:px-6">
        <div className="grid grid-cols-1 gap-8 md:grid-cols-4">
          {/* Col 1: About */}
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <Scissors className="h-4 w-4" />
              </div>
              <span className="text-lg font-bold">دوز (Dooz)</span>
            </div>
            <p className="text-sm text-muted-foreground leading-relaxed">
              فروشگاه تخصصی الگوهای آماده و دقیق خیاطی (دانلود فایل دیجیتال ۱:۱ و ارسال نسخه چاپی کاغذی A0) همراه با استودیو آنلاین الگوسازی به متدهای مولر، متریک و گرلاوین.
            </p>
          </div>

          {/* Col 2: Marketplace & Buyer */}
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">خرید الگو و امکانات خیاطان</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/marketplace" className="hover:text-primary transition-colors">
                  بازار الگوها (فایل و چاپی)
                </Link>
              </li>
              <li>
                <Link href="/marketplace?isFree=true" className="hover:text-primary transition-colors">
                  الگوهای رایگان برای تست
                </Link>
              </li>
              <li>
                <Link href="/library" className="hover:text-primary transition-colors">
                  کتابخانه و پیگیری سفارش‌های من
                </Link>
              </li>
              <li>
                <Link href="/ai-analyzer" className="hover:text-primary transition-colors">
                  پیدا کردن الگو از روی عکس لباس
                </Link>
              </li>
              <li>
                <Link href="/studio" className="hover:text-primary transition-colors">
                  استودیو آنلاین الگوسازی ۱:۱
                </Link>
              </li>
              <li>
                <Link href="/clients" className="hover:text-primary transition-colors">
                  پرونده اندازه‌گیری مشتریان (CRM)
                </Link>
              </li>
            </ul>
          </div>

          {/* Col 3: Creators & Print-on-Demand */}
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">لندینگ طراحان و فروش الگو</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>
                <Link href="/creators" className="hover:text-primary transition-colors">
                  راهنمای فروش الگو (لندینگ طراحان)
                </Link>
              </li>
              <li>
                <Link href="/creator" className="hover:text-primary transition-colors">
                  پنل مدیریت و فروش طراحان
                </Link>
              </li>
              <li>
                <Link href="/creator/new" className="hover:text-primary transition-colors">
                  انتشار الگوی جدید (دیجیتال + چاپی)
                </Link>
              </li>
              <li>
                <Link href="/creator/earnings" className="hover:text-primary transition-colors">
                  داشبورد درآمد و تسویه شبا
                </Link>
              </li>
              <li>سهم ۸۰٪ طراح از فروش فایل دیجیتال</li>
              <li>۱۵٪ حق‌التالیف از چاپ و ارسال پلاتر A0</li>
            </ul>
          </div>

          {/* Col 4: Standards & Integrity */}
          <div>
            <h3 className="text-sm font-bold text-foreground mb-3">استانداردها و تضمین‌ها</h3>
            <ul className="space-y-2 text-sm text-muted-foreground">
              <li>چاپ کاغذی پلاتر A0 و ارسال با پست پیشتاز</li>
              <li>فایل خانگی A4 با مربع کالیبراسیون ۵×۵ سانتی‌متر</li>
              <li>پشتیبانی از متدهای مولر، متریک و گرلاوین</li>
              <li>محاسبه هوشمند متراژ پارچه (طاقه ۱۱۰ و ۱۵۰ cm)</li>
            </ul>
          </div>
        </div>

        <div className="mt-8 pt-6 border-t flex flex-col sm:flex-row items-center justify-between text-xs text-muted-foreground gap-4">
          <p>© {currentYear} دوز. تمامی حقوق محفوظ است.</p>
          <p className="flex items-center gap-1">
            ساخته‌شده با <Heart className="h-3 w-3 text-red-500 fill-red-500" /> برای خیاطان، مزون‌داران و طراحان ایران
          </p>
        </div>
      </div>
    </footer>
  );
}
