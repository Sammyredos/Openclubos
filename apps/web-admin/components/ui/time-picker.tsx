"use client"

import React from "react"
import { Clock, Check } from "lucide-react"
import { cn } from "@/lib/utils"
import { FloatingMenu } from "./floating-menu"

type TimePickerProps = {
  value?: string
  onValueChange: (value: string) => void
  placeholder?: string
  className?: string
  buttonClassName?: string
  disabled?: boolean
}

const TIME_OPTIONS = Array.from({ length: 24 * 4 }).map((_, i) => {
  const h = Math.floor(i / 4)
  const m = (i % 4) * 15
  const hStr = h.toString().padStart(2, "0")
  const mStr = m.toString().padStart(2, "0")
  const ampm = h >= 12 ? "PM" : "AM"
  const h12 = h % 12 || 12
  return { value: `${hStr}:${mStr}`, label: `${h12}:${mStr.padStart(2, "0")} ${ampm}` }
})

export function TimePicker({
  value,
  onValueChange,
  placeholder = "Select time...",
  className,
  buttonClassName,
  disabled,
}: TimePickerProps) {
  const ref = React.useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(false)
  const [anchorEl, setAnchorEl] = React.useState<HTMLElement | null>(null)

  React.useEffect(() => {
    if (ref.current) setAnchorEl(ref.current)
  }, [])

  const normalizedValue = React.useMemo(() => {
    if (!value) return '';
    const trimmed = value.trim();
    // If format is HH:mm:ss, take HH:mm
    if (/^\d{1,2}:\d{2}:\d{2}/.test(trimmed)) {
      const parts = trimmed.split(':');
      return `${parts[0].padStart(2, '0')}:${parts[1]}`;
    }
    // If format is H:mm, pad to HH:mm
    if (/^\d{1}:\d{2}$/.test(trimmed)) {
      return `0${trimmed}`;
    }
    return trimmed;
  }, [value]);

  const selected = TIME_OPTIONS.find((o) => o.value === normalizedValue || o.label.toLowerCase() === value?.toLowerCase()) || null

  return (
    <div ref={ref} className={cn("relative", className)}>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen((v) => !v)}
        className={cn(
          "flex h-12 w-full items-center justify-between gap-3 rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] hover:bg-[#F1F5F9] hover:border-[#E8ECEA] px-4 text-left text-[15px] font-normal text-[#334155] transition-all focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
          buttonClassName
        )}
      >
        <span className={cn(!value ? "text-[#94A3B8]" : undefined, "truncate")}>
          {selected ? selected.label : placeholder}
        </span>
        <Clock className="h-4 w-4 text-[#94A3B8]" />
      </button>

      <FloatingMenu
        open={open}
        anchorEl={anchorEl}
        onClose={() => setOpen(false)}
        placement="bottom-end"
        align="start"
        className="w-full sm:w-[280px]"
      >
        <div className="w-full overflow-hidden rounded-2xl border border-[#E1EFE5] bg-white shadow-xl">
          <div className="max-h-[280px] overflow-auto py-1 custom-scrollbar">
            {TIME_OPTIONS.map((opt) => {
              const isSelected = value === opt.value
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    onValueChange(opt.value)
                    setOpen(false)
                  }}
                  className={cn(
                    "flex w-full items-center justify-between px-4 py-2.5 text-[15px] transition-colors hover:bg-[#F8FBF9] cursor-pointer",
                    isSelected ? "text-[#009A60] font-medium bg-[#E8F5ED]" : "text-[#0F172A] font-normal"
                  )}
                >
                  {opt.label}
                  {isSelected && <Check className="w-4 h-4 text-[#009A60]" />}
                </button>
              )
            })}
          </div>
        </div>
      </FloatingMenu>
    </div>
  )
}
