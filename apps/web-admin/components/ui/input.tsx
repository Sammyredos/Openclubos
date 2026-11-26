import * as React from "react"
import { cn } from "@/lib/utils"
import { Building2, ChevronDown, Search } from "lucide-react"
import { FloatingMenu } from "./floating-menu"

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    return (
      <input
        type={type}
        className={cn(
          "flex h-11 w-full rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] px-[15px] py-2 text-[15px] font-normal transition-all file:border-0 file:bg-transparent file:text-[15px] file:font-normal file:text-foreground placeholder:text-[#94A3B8] text-[#334155] focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50",
          className
        )}
        ref={ref}
        {...props}
      />
    )
  }
)
Input.displayName = "Input"

type SearchableSelectOption = {
  value: string
  label: string
  disabled?: boolean
  image?: string
  icon?: React.ElementType
  playerName?: string
  handicap?: string | number
  category?: string
  gender?: string
  age?: string | number
  sublabel?: string
  badge?: React.ReactNode
}

type SearchableSelectProps = {
  value: string
  onValueChange: (value: string) => void
  options: SearchableSelectOption[]
  placeholder?: string
  placeholderClassName?: string
  disabled?: boolean
  className?: string
  triggerClassName?: string
  searchPlaceholder?: string
  emptyMessage?: string
  trigger?: React.ReactNode
  searchable?: boolean
  menuClassName?: string
}

function parseOptionMetadata(o: SearchableSelectOption) {
  if (o.playerName || o.gender || o.category || o.handicap !== undefined || o.age) {
    return {
      playerName: o.playerName || o.label,
      gender: o.gender,
      category: o.category,
      handicap: o.handicap,
      age: o.age,
      sublabel: o.sublabel,
      image: o.image,
      isPlayer: true,
    }
  }

  // Automatic parse only if label is formatted as "Name (HCP X | Category Y | GENDER)"
  const match = o.label.match(/^(.*?)\s*\((.*?)\)$/)
  if (match) {
    const playerName = match[1].trim()
    const parts = match[2].split("|").map((s) => s.trim())
    let handicap: string | undefined
    let category: string | undefined
    let gender: string | undefined
    let age: string | undefined

    parts.forEach((p) => {
      const upper = p.toUpperCase()
      if (upper.startsWith("HCP")) {
        handicap = p.replace(/^HCP\s*/i, "").trim()
      } else if (upper.startsWith("CAT") || upper.startsWith("CATEGORY")) {
        category = p
      } else if (upper === "MALE" || upper === "FEMALE" || upper === "MIXED") {
        gender = upper
      } else if (upper.includes("YR") || upper.includes("YEAR")) {
        age = p
      }
    })

    if (handicap !== undefined || category || gender) {
      return {
        playerName,
        gender,
        category,
        handicap,
        age,
        sublabel: o.sublabel,
        image: o.image,
        isPlayer: true,
      }
    }
  }

  return {
    playerName: o.label,
    sublabel: o.sublabel,
    image: o.image,
    isPlayer: false,
  }
}

function SearchableSelect({
  value,
  onValueChange,
  options,
  placeholder = "Select...",
  placeholderClassName,
  disabled,
  className,
  triggerClassName,
  searchPlaceholder = "Search...",
  emptyMessage = "No results found",
  trigger,
  searchable = true,
  menuClassName,
}: SearchableSelectProps) {
  const ref = React.useRef<HTMLDivElement | null>(null)
  const [open, setOpen] = React.useState(false)
  const [query, setQuery] = React.useState("")
  const [openUpwards, setOpenUpwards] = React.useState(false)

  React.useEffect(() => {
    function onMouseDown(e: MouseEvent) {
      if (!ref.current) return
      if (e.target instanceof Node && !ref.current.contains(e.target)) {
        // Handled by FloatingMenu outside click
      }
    }
    window.addEventListener("mousedown", onMouseDown)
    return () => window.removeEventListener("mousedown", onMouseDown)
  }, [])

  const selected = options.find((o) => o.value?.toLowerCase() === value?.toLowerCase()) || null
  const filtered = query.trim()
    ? options.filter((o) => o.label.toLowerCase().includes(query.trim().toLowerCase()) || (o.playerName && o.playerName.toLowerCase().includes(query.trim().toLowerCase())))
    : options
  const hasRichOptions = React.useMemo(
    () => options.some((o) => parseOptionMetadata(o).isPlayer),
    [options]
  )

  return (
    <div ref={ref} className={cn("relative font-sans", className)}>
      {trigger ? (
        <div onClick={() => !disabled && setOpen((v) => !v)} className={cn("w-full", disabled && "opacity-50 cursor-not-allowed pointer-events-none")}>
          {trigger}
        </div>
      ) : (
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            "flex h-11 w-full items-center justify-between gap-3 rounded-xl border border-[#E8ECEA] shadow-xs bg-[#F5F7F6] hover:bg-[#F1F5F9] hover:border-[#E8ECEA] px-4 text-left text-[15px] font-normal text-[#334155] transition-all focus:outline-none focus:ring-[3px] focus:ring-[#12A862]/25 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer",
            triggerClassName
          )}
        >
          <div className="flex items-center gap-2.5 flex-1 overflow-hidden pr-2">
            {selected?.image ? (
              <div className="w-6 h-6 rounded-full overflow-hidden border border-[#E1EFE5] bg-gray-50 shadow-2xs shrink-0">
                <img src={selected.image} className="w-full h-full object-cover" alt="" />
              </div>
            ) : selected?.icon ? (
              <div className="w-6 h-6 rounded-full bg-[#E8F5ED] flex items-center justify-center shrink-0 border border-[#E1EFE5]">
                <selected.icon className="w-3.5 h-3.5 text-[#009A60]" />
              </div>
            ) : null}
            <span
              className={cn(
                selected
                  ? "text-[#334155] font-normal"
                  : placeholderClassName
                    ? placeholderClassName
                    : triggerClassName?.includes("text-[#009A60]")
                      ? "text-[#009A60] font-normal"
                      : "text-[#94A3B8] font-normal",
                "truncate text-left"
              )}
            >
              {selected ? (selected.playerName || selected.label) : placeholder}
            </span>
          </div>
          <ChevronDown
            className={cn(
              "w-4 h-4 shrink-0 transition-transform duration-200 stroke-[2]",
              open && "rotate-180",
              triggerClassName?.includes("text-[#009A60]") ? "text-[#009A60]" : "text-[#94A3B8]"
            )}
          />
        </button>
      )}

      {open && (
        <FloatingMenu
          open={open}
          onClose={() => setOpen(false)}
          anchorEl={ref.current}
          placement={openUpwards ? "top-end" : "bottom-end"}
          align="start"
          className={cn(
            "z-[9999] overflow-hidden rounded-2xl border border-[#E1EFE5] bg-white shadow-2xl p-1.5 font-sans",
            hasRichOptions && "min-w-[320px]",
            menuClassName
          )}
          style={{ width: hasRichOptions ? Math.max(ref.current?.offsetWidth || 0, 340) : ref.current?.offsetWidth }}
        >
          {searchable && (
            <div className="p-1.5 border-b border-[#E1EFE5] mb-1">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setOpen(false)
                  }}
                  placeholder={searchPlaceholder}
                  className="h-9 w-full pl-8 pr-3 rounded-xl border border-[#E8ECEA] bg-[#F5F7F6] text-[14px] font-normal text-[#334155] placeholder:text-[#94A3B8] placeholder:font-normal focus:bg-white focus:border-[#12A862] focus:ring-[3px] focus:ring-[#12A862]/25 outline-none transition-all"
                />
              </div>
            </div>
          )}
          <div className="max-h-64 overflow-auto py-1 custom-scrollbar space-y-0.5">
            {filtered.length === 0 ? (
              <div className="px-3 py-4 text-[14px] font-normal text-[#94A3B8] text-center">{emptyMessage}</div>
            ) : (
              filtered.map((o) => {
                const meta = parseOptionMetadata(o)
                const isSelected = o.value === value

                return (
                  <button
                    key={o.value}
                    type="button"
                    disabled={o.disabled}
                    onClick={() => {
                      onValueChange(o.value)
                      setOpen(false)
                      setQuery("")
                    }}
                    className={cn(
                      "flex w-full items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl text-left transition-all cursor-pointer group/item",
                      o.disabled ? "cursor-not-allowed opacity-50" : "hover:bg-[#F8FBF9] hover:border-[#009A60]/30",
                      isSelected ? "bg-[#E8F5ED] text-[#009A60]" : "text-[#0F172A]"
                    )}
                  >
                    <div className="flex items-start gap-2.5 flex-1 min-w-0">
                      {meta.image ? (
                        <div className="w-8 h-8 rounded-full overflow-hidden border border-[#E1EFE5] bg-gray-50 shadow-2xs shrink-0 mt-0.5">
                          <img src={meta.image} className="w-full h-full object-cover" alt="" />
                        </div>
                      ) : o.icon ? (
                        <div className="w-8 h-8 rounded-lg bg-[#E8F5ED] flex items-center justify-center shrink-0 border border-[#E1EFE5] mt-0.5">
                          <o.icon className="w-3.5 h-3.5 text-[#009A60]" />
                        </div>
                      ) : null}
                      <div className="min-w-0 flex-1">
                        <p
                          className={cn(
                            "text-[14px] leading-snug break-words transition-colors",
                            isSelected ? "font-medium text-[#009A60]" : "font-medium text-[#0F172A] group-hover/item:text-[#009A60]"
                          )}
                          title={meta.playerName}
                        >
                          {meta.playerName}
                        </p>
                        {meta.sublabel && (
                          <p className="text-[12px] font-normal text-[#94A3B8] truncate">{meta.sublabel}</p>
                        )}
                        {/* Attribute Badges stacked below full name */}
                        {(meta.gender || meta.category || meta.handicap !== undefined || meta.age) && (
                          <div className="flex items-center gap-1 flex-wrap mt-1">
                            {meta.gender && (
                              <span
                                className={cn(
                                  "text-[10px] font-semibold px-1.5 py-0.5 rounded-md uppercase border whitespace-nowrap",
                                  meta.gender.toUpperCase() === "MALE"
                                    ? "bg-blue-50 text-blue-700 border-blue-100"
                                    : "bg-pink-50 text-pink-700 border-pink-100"
                                )}
                              >
                                {meta.gender.toUpperCase()}
                              </span>
                            )}
                            {meta.category && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md uppercase bg-purple-50 text-purple-700 border border-purple-100 whitespace-nowrap">
                                {meta.category.replace("Category ", "Cat ")}
                              </span>
                            )}
                            {meta.age && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md uppercase bg-orange-50 text-orange-700 border border-orange-100 whitespace-nowrap">
                                {meta.age}
                              </span>
                            )}
                            {meta.handicap !== undefined && (
                              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md uppercase bg-[#E8F5ED] text-[#009A60] border border-emerald-200/60 whitespace-nowrap">
                                {Number(meta.handicap) === 0 ? "Scratch" : `HCP ${meta.handicap}`}
                              </span>
                            )}
                          </div>
                        )}
                      </div>
                    </div>

                    {!(meta.gender || meta.category || meta.handicap !== undefined || meta.age) && o.badge ? (
                      <div className="shrink-0">{o.badge}</div>
                    ) : null}

                    {isSelected && (
                      <svg
                        width="16"
                        height="16"
                        viewBox="0 0 24 24"
                        fill="none"
                        xmlns="http://www.w3.org/2000/svg"
                        className="text-[#009A60] shrink-0 ml-1"
                      >
                        <path
                          d="M20 6L9 17L4 12"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    )}
                  </button>
                )
              })
            )}
          </div>
        </FloatingMenu>
      )}
    </div>
  )
}

export { Input, SearchableSelect }

