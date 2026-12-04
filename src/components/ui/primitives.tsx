import React from 'react'
import { cn } from '@/lib/utils'

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'danger' | 'gold'
  size?: 'sm' | 'md' | 'lg'
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = 'primary', size = 'md', type = 'button', ...props }, ref) => {
    const variants: Record<NonNullable<ButtonProps['variant']>, string> = {
      primary: 'bg-[#0E8A62] text-white hover:bg-[#0B7150] active:bg-[#085A3F] shadow-sm',
      secondary: 'bg-[#073B33] text-white hover:bg-[#0B4F44] shadow-sm',
      outline: 'border border-[#D8CFC0] bg-white text-[#0E241E] hover:bg-[#F5EFE3]',
      ghost: 'text-[#0E241E] hover:bg-[#F1ECE1]',
      danger: 'bg-[#EF6B4F] text-white hover:bg-[#D95539] shadow-sm',
      gold: 'bg-[#E9A93A] text-[#073B33] font-semibold hover:bg-[#D8982A] shadow-sm',
    }
    const sizes: Record<NonNullable<ButtonProps['size']>, string> = {
      sm: 'min-h-[38px] px-3 py-1.5 text-sm rounded-xl',
      md: 'min-h-[44px] px-4 py-2 text-sm font-medium rounded-xl',
      lg: 'min-h-[48px] px-5 py-2.5 text-base font-medium rounded-xl',
    }
    return (
      <button
        ref={ref}
        type={type}
        className={cn(
          'inline-flex items-center justify-center gap-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0E8A62] disabled:opacity-50 disabled:pointer-events-none',
          variants[variant],
          sizes[size],
          className
        )}
        {...props}
      />
    )
  }
)
Button.displayName = 'Button'

export const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div
    className={cn('bg-white rounded-2xl border border-[#E7E0D3] shadow-card', className)}
    {...props}
  />
)

export const CardHeader: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={cn('px-5 py-4 border-b border-[#F0EAE0] flex items-center justify-between gap-3', className)} {...props} />
)

export const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className, ...props }) => (
  <div className={cn('p-5', className)} {...props} />
)

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  tone?: 'green' | 'gold' | 'coral' | 'violet' | 'sky' | 'dark' | 'neutral'
}

export const Badge: React.FC<BadgeProps> = ({ className, tone = 'neutral', ...props }) => {
  const tones = {
    green: 'bg-[#0E8A62]/12 text-[#0A6A4B] border-[#0E8A62]/25',
    gold: 'bg-[#E9A93A]/20 text-[#7A5109] border-[#E9A93A]/40',
    coral: 'bg-[#EF6B4F]/15 text-[#B43B22] border-[#EF6B4F]/30',
    violet: 'bg-[#6D5BD0]/15 text-[#4B39A8] border-[#6D5BD0]/30',
    sky: 'bg-[#2F80ED]/15 text-[#1857AE] border-[#2F80ED]/30',
    dark: 'bg-[#073B33] text-white border-[#073B33]',
    neutral: 'bg-[#F1ECE1] text-[#455650] border-[#E2D9C9]',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap',
        tones[tone],
        className
      )}
      {...props}
    />
  )
}

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  ({ className, ...props }, ref) => (
    <input
      ref={ref}
      className={cn(
        'w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFC0] bg-white text-[#0E241E] placeholder:text-[#84948E] text-base focus:outline-none focus:ring-2 focus:ring-[#0E8A62]/30 focus:border-[#0E8A62] disabled:bg-[#F5F2EB]',
        className
      )}
      {...props}
    />
  )
)
Input.displayName = 'Input'

export const Select = React.forwardRef<HTMLSelectElement, React.SelectHTMLAttributes<HTMLSelectElement>>(
  ({ className, ...props }, ref) => (
    <select
      ref={ref}
      className={cn(
        'w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-[#D8CFC0] bg-white text-[#0E241E] text-base focus:outline-none focus:ring-2 focus:ring-[#0E8A62]/30 focus:border-[#0E8A62]',
        className
      )}
      {...props}
    />
  )
)
Select.displayName = 'Select'

export const Textarea = React.forwardRef<HTMLTextAreaElement, React.TextareaHTMLAttributes<HTMLTextAreaElement>>(
  ({ className, ...props }, ref) => (
    <textarea
      ref={ref}
      className={cn(
        'w-full min-h-[96px] px-3.5 py-2.5 rounded-xl border border-[#D8CFC0] bg-white text-[#0E241E] placeholder:text-[#84948E] text-base focus:outline-none focus:ring-2 focus:ring-[#0E8A62]/30 focus:border-[#0E8A62]',
        className
      )}
      {...props}
    />
  )
)
Textarea.displayName = 'Textarea'

export const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement>> = ({ className, ...props }) => (
  <label className={cn('block text-sm font-medium text-[#2A4039] mb-1.5', className)} {...props} />
)

export const EmptyState: React.FC<{
  icon?: React.ReactNode
  title: string
  description?: string
  action?: React.ReactNode
}> = ({ icon, title, description, action }) => (
  <div className="flex flex-col items-center justify-center text-center py-12 px-4">
    {icon && (
      <div className="w-12 h-12 rounded-2xl bg-[#0E8A62]/10 text-[#0E8A62] flex items-center justify-center mb-3">
        {icon}
      </div>
    )}
    <h3 className="text-base font-semibold text-[#073B33]">{title}</h3>
    {description && <p className="text-sm text-[#5A6D66] mt-1 max-w-md">{description}</p>}
    {action && <div className="mt-4">{action}</div>}
  </div>
)

export const Skeleton: React.FC<{ className?: string }> = ({ className }) => (
  <div className={cn('animate-pulse rounded-xl bg-[#EAE3D5]', className)} />
)
