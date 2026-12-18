"use client";

import React, { useState, useMemo } from "react";
import Link from "next/link";
import { MarketplacePattern } from "@/types/marketplace";
import { PatternCard } from "@/components/marketplace/pattern-card";
import { ShoppingBag, Sparkles, Printer, Gift } from "lucide-react";

interface FeaturedPatternsTabsProps {
  patterns: MarketplacePattern[];
}

type HomeTab = "ALL" | "OUTER_DRESS" | "TROUSER_SKIRT" | "PRINT_READY" | "FREE";

const TABS: { id: HomeTab; label: string; icon?: React.ComponentType<{ className?: string }> }[] = [
  { id: "ALL", label: "همه الگوهای برگزیده", icon: Sparkles },
  { id: "OUTER_DRESS", label: "مانتو و پیراهن" },
  { id: "TROUSER_SKIRT", label: "شلوار، شومیز و دامن" },
  { id: "PRINT_READY", label: "ارسال چاپی A0", icon: Printer },
  { id: "FREE", label: "رایگان برای تست", icon: Gift },
];

export function FeaturedPatternsTabs({ patterns }: FeaturedPatternsTabsProps) {
  const [activeTab, setActiveTab] = useState<HomeTab>("ALL");

  const filtered = useMemo(() => {
    switch (activeTab) {
      case "OUTER_DRESS":
        return patterns.filter((p) => p.category === "OUTERWEAR" || p.category === "DRESSES");
      case "TROUSER_SKIRT":
        return patterns.filter(
          (p) =>
            p.category === "TROUSERS" ||
            p.category === "SKIRTS" ||
            p.category === "TOPS_BLOUSES"
        );
      case "PRINT_READY":
        return patterns.filter((p) => p.printEnabled !== false);
      case "FREE":
        return patterns.filter((p) => p.price === 0);
      default:
        return patterns;
    }
  }, [patterns, activeTab]);

  const displayed = filtered.slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-2">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-extrabold border transition-all ${
                active
                  ? "bg-primary text-primary-foreground border-primary shadow-sm"
                  : "bg-card text-foreground/80 hover:bg-muted border-border"
              }`}
            >
              {Icon && <Icon className="h-3.5 w-3.5" />}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {displayed.length === 0 ? (
        <div className="rounded-2xl border border-dashed bg-card p-10 text-center space-y-3">
          <ShoppingBag className="h-10 w-10 text-muted-foreground/40 mx-auto" />
          <p className="text-sm font-bold text-foreground">
            الگویی در این فیلتر یافت نشد
          </p>
          <Link
            href="/marketplace"
            className="inline-flex items-center gap-1.5 text-xs font-extrabold text-primary hover:underline"
          >
            مشاهده همه الگوهای بازار ←
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {displayed.map((pattern) => (
            <PatternCard key={pattern.id} pattern={pattern} />
          ))}
        </div>
      )}
    </div>
  );
}
