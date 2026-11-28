'use client';

import React from 'react';
import { Star, LayoutGrid, List, RotateCcw } from 'lucide-react';
import { BookFilter } from '@/types/kanji';

interface FilterBarProps {
  activeTab: BookFilter;
  onTabChange: (tab: BookFilter) => void;
  viewMode: 'grid' | 'compact';
  onViewModeChange: (mode: 'grid' | 'compact') => void;
  hasActiveFilters: boolean;
  onResetFilters: () => void;
}

export const FilterBar: React.FC<FilterBarProps> = ({
  activeTab,
  onTabChange,
  viewMode,
  onViewModeChange,
  hasActiveFilters,
  onResetFilters,
}) => {
  const tabs: {
    id: BookFilter;
    label: string;
    icon?: React.ReactNode;
  }[] = [
    { id: 'all', label: 'Tất cả' },
    { id: 'lessons', label: 'Kanji theo bài' },
    { id: 'vocabulary', label: 'Từ vựng theo bài' },
    { id: 'custom', label: 'Tự thêm' },
    {
      id: 'bookmarked',
      label: 'Đã lưu',
      icon: (
        <Star
          className={`w-3.5 h-3.5 ${
            activeTab === 'bookmarked' ? 'fill-amber-400 text-amber-500' : 'text-amber-500'
          }`}
        />
      ),
    },
  ];

  return (
    <div className="bg-[#fffdf9]/95 backdrop-blur-sm border-b border-[#e7decd] sticky top-16 z-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          {/* Segmented Source Tabs */}
          <div className="flex items-center gap-2 sm:gap-4 overflow-x-auto no-scrollbar max-w-full">
            {tabs.map((tab) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-current={isActive ? "page" : undefined}
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-1.5 py-2 text-sm border-b-2 whitespace-nowrap transition-colors ${
                    isActive
                      ? 'border-[#973d2e] text-[#973d2e] font-semibold'
                      : 'border-transparent text-[#655941] hover:text-[#973d2e] font-medium'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search reset and view mode */}
          <div className="flex items-center gap-2 ml-auto">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={onResetFilters}
                className="inline-flex items-center gap-1 px-2 py-1.5 text-xs font-medium text-slate-500 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                title="Xóa bộ lọc đang chọn"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden md:inline">Đặt lại</span>
              </button>
            )}

            {/* View Mode Toggle */}
            <div className="flex items-center bg-slate-100/90 p-0.5 rounded-lg border border-slate-200/60">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'grid'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                title="Chế độ lưới"
                aria-label="Chế độ lưới"
              >
                <LayoutGrid className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('compact')}
                className={`p-1.5 rounded-md transition-all ${
                  viewMode === 'compact'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-400 hover:text-slate-700'
                }`}
                title="Chế độ danh sách"
                aria-label="Chế độ danh sách"
              >
                <List className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
