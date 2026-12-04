import React, { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { Search, Home, User, Receipt, FileText, Users, Newspaper, X } from 'lucide-react'
import { useGlobalSearch } from '@/lib/queries'
import type { GlobalSearchResult } from '@/types/domain'

const TYPE_ICONS: Record<GlobalSearchResult['entity_type'], React.ReactNode> = {
  household: <Home className="w-4 h-4 text-[#0E8A62]" />,
  member: <User className="w-4 h-4 text-[#2F80ED]" />,
  payment: <Receipt className="w-4 h-4 text-[#E9A93A]" />,
  transaction: <FileText className="w-4 h-4 text-[#6D5BD0]" />,
  person: <Users className="w-4 h-4 text-[#073B33]" />,
  post: <Newspaper className="w-4 h-4 text-[#EF6B4F]" />,
  area: <Home className="w-4 h-4 text-[#0E8A62]" />,
}

const TYPE_LABELS: Record<GlobalSearchResult['entity_type'], string> = {
  household: 'Households',
  member: 'Members',
  payment: 'Receipts',
  transaction: 'Vouchers',
  person: 'People Directory',
  post: 'Posts',
  area: 'Areas',
}

export const GlobalSearch: React.FC = () => {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [activeIdx, setActiveIdx] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setOpen((v) => !v)
      } else if (e.key === 'Escape') {
        setOpen(false)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 20)
    } else {
      setQuery('')
      setActiveIdx(0)
    }
  }, [open])

  const { data: results = [] } = useGlobalSearch(query)

  const grouped = useMemo(() => {
    const map = new Map<GlobalSearchResult['entity_type'], GlobalSearchResult[]>()
    results.forEach((r) => {
      const list = map.get(r.entity_type) ?? []
      list.push(r)
      map.set(r.entity_type, list)
    })
    return Array.from(map.entries())
  }, [results])

  const handleSelect = (item: GlobalSearchResult) => {
    setOpen(false)
    navigate(item.url)
  }

  const onInputKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActiveIdx((i) => Math.min(i + 1, Math.max(0, results.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActiveIdx((i) => Math.max(0, i - 1))
    } else if (e.key === 'Enter' && results[activeIdx]) {
      e.preventDefault()
      handleSelect(results[activeIdx])
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="flex items-center gap-2.5 w-full max-w-md min-h-[42px] px-3.5 rounded-xl bg-[#FBF8F1] border border-[#E2D9C9] text-sm text-[#60736C] hover:border-[#0E8A62] transition-colors text-left"
      >
        <Search className="w-4 h-4 shrink-0 text-[#0E8A62]" />
        <span className="truncate flex-1">{t('common.globalSearchPlaceholder')}</span>
        <kbd className="hidden sm:inline-flex items-center px-1.5 py-0.5 text-[11px] font-mono bg-white border border-[#DCD3C2] rounded-md text-[#5A6D66]">
          ⌘K
        </kbd>
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 bg-[#073B33]/40 backdrop-blur-[2px] flex items-start justify-center p-4 pt-16 sm:pt-24"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-xl bg-white rounded-2xl border border-[#E2D9C9] shadow-2xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-[#EFE9DD]">
              <Search className="w-5 h-5 text-[#0E8A62] shrink-0" />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setActiveIdx(0)
                }}
                onKeyDown={onInputKeyDown}
                placeholder={t('common.globalSearchPlaceholder')}
                className="flex-1 text-base bg-transparent focus:outline-none text-[#0E241E] placeholder:text-[#869690]"
              />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#F1ECE1] text-[#5A6D66]"
                aria-label="Close search"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="max-h-[60vh] overflow-y-auto p-2">
              {query.trim().length < 2 ? (
                <div className="py-8 px-4 text-center text-sm text-[#6B7E77]">
                  Try searching <span className="font-mono font-semibold text-[#073B33]">PMC-127</span>,{' '}
                  <span className="font-semibold text-[#073B33]">തോട്ടത്തിൽ</span>,{' '}
                  <span className="font-semibold text-[#073B33]">9847020001</span>, or{' '}
                  <span className="font-semibold text-[#073B33]">PMC/2026-27/1141</span>
                </div>
              ) : results.length === 0 ? (
                <div className="py-8 px-4 text-center text-sm text-[#6B7E77]">
                  {t('common.noResults')}
                </div>
              ) : (
                grouped.map(([type, items]) => (
                  <div key={type} className="mb-3 last:mb-0">
                    <div className="px-3 py-1.5 text-xs font-semibold uppercase tracking-wider text-[#6E8079]">
                      {TYPE_LABELS[type]}
                    </div>
                    {items.map((item) => {
                      const flatIndex = results.indexOf(item)
                      const isActive = flatIndex === activeIdx
                      return (
                        <button
                          key={`${item.entity_type}-${item.entity_id}`}
                          type="button"
                          onClick={() => handleSelect(item)}
                          onMouseEnter={() => setActiveIdx(flatIndex)}
                          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-left transition-colors ${
                            isActive ? 'bg-[#0E8A62]/10 text-[#073B33]' : 'hover:bg-[#FBF8F1]'
                          }`}
                        >
                          <div className="shrink-0">{TYPE_ICONS[item.entity_type]}</div>
                          <div className="min-w-0 flex-1">
                            <div className="text-sm font-medium text-[#073B33] truncate">{item.title}</div>
                            <div className="text-xs text-[#60736C] truncate">{item.subtitle}</div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
