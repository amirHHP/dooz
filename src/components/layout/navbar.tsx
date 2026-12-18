"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Scissors,
  Ruler,
  ShoppingBag,
  Sparkles,
  Palette,
  BookOpen,
  Users,
  Menu,
  X,
} from "lucide-react";
import { NavUser } from "@/components/layout/nav-user";
import { useCart } from "@/lib/cart";
import { toPersianDigits } from "@/lib/format";

const NAV_ITEMS = [
  {
    href: "/marketplace",
    label: "بازار الگوها",
    icon: ShoppingBag,
    highlight: false,
  },
  {
    href: "/ai-analyzer",
    label: "تبدیل عکس به الگو",
    icon: Sparkles,
    highlight: true,
  },
  {
    href: "/studio",
    label: "استودیو آنلاین",
    icon: Ruler,
    highlight: false,
  },
  {
    href: "/library",
    label: "خریدهای من",
    icon: BookOpen,
    highlight: false,
  },
  {
    href: "/creators",
    label: "فروش الگو (طراحان)",
    icon: Palette,
    highlight: false,
  },
];

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { itemCount, setDrawerOpen } = useCart();

  // Close drawer on route change
  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  // Close drawer on Escape
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setMobileOpen(false);
    }
    if (mobileOpen) {
      document.addEventListener("keydown", onKeyDown);
      return () => document.removeEventListener("keydown", onKeyDown);
    }
  }, [mobileOpen]);

  const isActive = (href: string) => {
    if (href === "/") return pathname === "/";
    return pathname === href || pathname?.startsWith(`${href}/`);
  };

  return (
    <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <div className="container mx-auto flex h-16 items-center justify-between gap-3 px-4 sm:px-6">
        {/* Right: Mobile Toggle + Brand + Desktop Nav */}
        <div className="flex items-center gap-3 lg:gap-6 min-w-0">
          {/* Mobile Hamburger Button */}
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? "بستن منو" : "باز کردن منو"}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex h-10 w-10 items-center justify-center rounded-xl border bg-background text-foreground hover:bg-muted transition-colors shrink-0"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          {/* Brand / Logo */}
          <Link href="/" className="flex items-center gap-2.5 group shrink-0">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:scale-105">
              <Scissors className="h-5 w-5 transform -rotate-45" />
            </div>
            <div className="flex flex-col">
              <span className="text-xl font-black tracking-tight text-foreground leading-none">
                دوز
              </span>
              <span className="text-[10px] text-muted-foreground mt-0.5 font-medium hidden sm:block">
                بازار الگوی خیاطی ۱:۱
              </span>
            </div>
          </Link>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 text-xs lg:text-sm font-medium">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-1.5 px-2.5 lg:px-3 py-2 rounded-xl transition-colors whitespace-nowrap ${
                    active
                      ? "bg-primary/10 text-primary font-bold"
                      : "text-foreground/80 hover:text-foreground hover:bg-muted"
                  }`}
                >
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      item.highlight
                        ? "text-amber-500"
                        : active
                        ? "text-primary"
                        : "text-primary/80"
                    }`}
                  />
                  <span>{item.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Left: Cart Drawer Button + User Menu + Buyer Quick CTA */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="سبد خرید الگوها"
            className="relative inline-flex items-center justify-center gap-1.5 rounded-xl border bg-background hover:bg-muted px-3 py-2 text-xs font-bold text-foreground transition-colors"
          >
            <ShoppingBag className="h-4 w-4 text-primary" />
            <span className="hidden lg:inline">سبد خرید</span>
            {itemCount > 0 && (
              <span className="inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-primary text-primary-foreground text-[11px] font-mono font-black">
                {toPersianDigits(itemCount)}
              </span>
            )}
          </button>

          <NavUser />

          <Link
            href="/marketplace"
            className="hidden sm:inline-flex items-center justify-center gap-1.5 rounded-xl bg-primary px-3.5 py-2 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors whitespace-nowrap"
          >
            <ShoppingBag className="h-4 w-4" />
            <span>خرید الگو</span>
          </Link>
        </div>
      </div>

      {/* Mobile Drawer Menu */}
      {mobileOpen && (
        <div className="md:hidden border-t bg-background/98 backdrop-blur-md shadow-xl animate-in fade-in slide-in-from-top-2 duration-150">
          <nav className="container mx-auto px-4 py-4 space-y-1.5">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = isActive(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className={`flex items-center justify-between px-3.5 py-3 rounded-xl text-sm font-bold transition-colors ${
                    active
                      ? "bg-primary/10 text-primary border border-primary/20"
                      : "text-foreground/85 hover:bg-muted"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon
                      className={`h-4 w-4 ${
                        item.highlight ? "text-amber-500" : "text-primary"
                      }`}
                    />
                    <span>{item.label}</span>
                  </span>
                </Link>
              );
            })}

            {/* Secondary quick access in mobile drawer */}
            <div className="pt-2 mt-2 border-t space-y-1.5">
              <Link
                href="/clients"
                onClick={() => setMobileOpen(false)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition-colors ${
                  isActive("/clients")
                    ? "bg-primary/10 text-primary"
                    : "text-muted-foreground hover:text-foreground hover:bg-muted"
                }`}
              >
                <Users className="h-4 w-4 text-primary" />
                <span>پرونده مشتریان خیاطی (CRM)</span>
              </Link>

              <Link
                href="/marketplace"
                onClick={() => setMobileOpen(false)}
                className="flex items-center justify-center gap-2 w-full rounded-xl bg-primary px-4 py-3 text-xs font-bold text-primary-foreground shadow-sm hover:bg-primary/90 transition-colors"
              >
                <ShoppingBag className="h-4 w-4" />
                <span>مرور و خرید الگوها</span>
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
