import React from 'react'
import { Link } from 'react-router-dom'
import { ArrowUpRight } from 'lucide-react'
import { Card, CardContent, CardHeader } from './primitives'

export interface RelatedLinkItem {
  label: string
  sublabel?: string
  to: string
  badge?: string
}

export const RelatedPanel: React.FC<{
  title?: string
  sections: Array<{
    heading: string
    items: RelatedLinkItem[]
  }>
}> = ({ title = 'Related', sections }) => {
  return (
    <Card className="sticky top-20">
      <CardHeader className="py-3.5">
        <h3 className="text-sm font-semibold uppercase tracking-wider text-[#5A6D66]">{title}</h3>
      </CardHeader>
      <CardContent className="space-y-5 py-4">
        {sections.map((section) => (
          <div key={section.heading}>
            <div className="text-xs font-semibold text-[#6F817B] uppercase tracking-wide mb-2">
              {section.heading}
            </div>
            {section.items.length === 0 ? (
              <p className="text-xs text-[#8A9993]">—</p>
            ) : (
              <ul className="space-y-1.5">
                {section.items.map((item, idx) => (
                  <li key={`${item.to}-${idx}`}>
                    <Link
                      to={item.to}
                      className="group flex items-center justify-between gap-2 p-2 -mx-2 rounded-xl hover:bg-[#FBF8F1] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-[#073B33] group-hover:text-[#0E8A62] truncate">
                          {item.label}
                        </div>
                        {item.sublabel && (
                          <div className="text-xs text-[#6B7E77] truncate">{item.sublabel}</div>
                        )}
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {item.badge && (
                          <span className="text-xs px-2 py-0.5 rounded-full bg-[#F1ECE1] text-[#073B33] font-medium">
                            {item.badge}
                          </span>
                        )}
                        <ArrowUpRight className="w-4 h-4 text-[#93A39D] group-hover:text-[#0E8A62]" />
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  )
}
