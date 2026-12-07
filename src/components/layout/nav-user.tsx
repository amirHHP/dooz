"use client";

import React, { useState, useRef, useEffect } from "react";
import Link from "next/link";
import { useSession, signOut } from "next-auth/react";
import {
  LogIn,
  LogOut,
  Palette,
  Briefcase,
  ChevronDown,
  Coins,
  BookOpen,
  Ruler,
  ShieldCheck,
} from "lucide-react";

export function NavUser() {
  const { data: session, status } = useSession();
  const [isOpen, setIsOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  if (status === "loading") {
    return (
      <div className="h-9 w-24 rounded-xl bg-muted/60 animate-pulse hidden sm:block" />
    );
  }

  if (!session?.user) {
    return (
      <Link
        href="/login"
        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-primary/30 hover:border-primary bg-primary/5 text-primary font-bold text-xs transition-all shadow-sm hover:bg-primary/10 whitespace-nowrap"
      >
        <LogIn className="h-3.5 w-3.5" />
        <span>ورود / ثبت‌نام</span>
      </Link>
    );
  }

  const user = session.user;
  const role = user.role || "USER";
  const initial = user.name?.slice(0, 1) || "د";

  const roleLabel =
    role === "CREATOR"
      ? "طراح الگو"
      : role === "ADMIN"
      ? "مدیر"
      : "خریدار / خیاط";

  const roleBadgeColor =
    role === "CREATOR"
      ? "bg-teal-50 dark:bg-teal-950/60 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800"
      : role === "ADMIN"
      ? "bg-purple-50 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border-purple-200 dark:border-purple-800"
      : "bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 border-blue-200 dark:border-blue-800";

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className="flex items-center gap-2 p-1.5 sm:px-2.5 sm:py-1.5 rounded-xl border border-border bg-background hover:bg-muted transition-colors"
      >
        <div className="w-7 h-7 rounded-lg bg-gradient-to-tr from-primary to-purple-500 text-white font-black text-xs flex items-center justify-center shadow-sm">
          {initial}
        </div>
        <div className="hidden sm:flex flex-col text-right">
          <span className="text-xs font-bold text-foreground leading-tight max-w-[110px] truncate">
            {user.name || "کاربر دوز"}
          </span>
          <span
            className={`text-[10px] px-1.5 rounded-full border self-start font-medium ${roleBadgeColor}`}
          >
            {roleLabel}
          </span>
        </div>
        <ChevronDown className="h-3.5 w-3.5 text-muted-foreground hidden sm:block" />
      </button>

      {isOpen && (
        <div className="absolute left-0 mt-2 w-64 rounded-2xl bg-card border shadow-xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Header */}
          <div className="px-4 py-2.5 border-b">
            <p className="text-xs font-black text-foreground truncate">
              {user.name || "کاربر دوز"}
            </p>
            <p className="text-[11px] text-muted-foreground truncate mt-0.5 font-mono" dir="ltr">
              {user.email}
            </p>
          </div>

          {/* Buyer & Library Links */}
          <div className="py-1.5">
            <Link
              href="/library"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-foreground hover:bg-muted transition-colors"
            >
              <BookOpen className="h-4 w-4 text-primary" />
              <span>کتابخانه و سفارش‌های من</span>
            </Link>

            <Link
              href="/creator"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-semibold text-foreground hover:bg-muted transition-colors"
            >
              <Palette className="h-4 w-4 text-teal-600" />
              <span>پنل فروش طراحان</span>
            </Link>

            {(role === "CREATOR" || role === "ADMIN") && (
              <Link
                href="/creator/earnings"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
              >
                <Coins className="h-4 w-4 text-amber-500" />
                <span>کیف پول و تسویه حساب</span>
              </Link>
            )}

            {role === "ADMIN" && (
              <Link
                href="/admin"
                onClick={() => setIsOpen(false)}
                className="flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-purple-600 dark:text-purple-400 hover:bg-purple-50 dark:hover:bg-purple-950/30 transition-colors"
              >
                <ShieldCheck className="h-4 w-4" />
                <span>پنل مدیریت (ادمین)</span>
              </Link>
            )}
          </div>

          {/* Studio & Tailoring Tools */}
          <div className="py-1.5 border-t">
            <Link
              href="/clients"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              <Briefcase className="h-4 w-4 text-primary" />
              <span>پرونده مشتریان</span>
            </Link>

            <Link
              href="/studio"
              onClick={() => setIsOpen(false)}
              className="flex items-center gap-2.5 px-4 py-2 text-xs font-medium text-foreground hover:bg-muted transition-colors"
            >
              <Ruler className="h-4 w-4 text-primary" />
              <span>استودیو آنلاین الگو</span>
            </Link>
          </div>

          {/* Sign Out */}
          <div className="pt-1 border-t">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                signOut({ callbackUrl: "/" });
              }}
              className="w-full flex items-center gap-2.5 px-4 py-2 text-xs font-bold text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors text-right"
            >
              <LogOut className="h-4 w-4" />
              <span>خروج از حساب</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
