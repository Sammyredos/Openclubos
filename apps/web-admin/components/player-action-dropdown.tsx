"use client";

import { useState, useRef } from "react";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { ChevronDown, AlertCircle } from "lucide-react";
import { toast } from "sonner";

export function PlayerActionDropdown({
  player,
  group,
  groupingsData,
  disabled,
  onMovePlayer,
  variant = "hamburger",
  capacity = 4,
}: {
  player: any;
  group?: any;
  groupingsData: any;
  disabled?: boolean;
  onMovePlayer: (playerId: string, groupId: string | null) => void;
  variant?: "hamburger" | "assign";
  capacity?: number;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);

  const hasGroups = (groupingsData?.groups?.length || 0) > 0;

  const handleDisabledClick = (e: React.MouseEvent) => {
    if (disabled) {
      e.stopPropagation();
      if (!hasGroups) {
        toast.info("Please ensure a flight has been created using Manually Tee Players or Auto Tee Players before players can be assigned.");
      } else {
        toast.info("Flight assignments are currently locked for this tournament day.");
      }
    }
  };

  return (
    <>
      <div
        className="relative inline-block"
        onClick={handleDisabledClick}
        title={
          disabled && !hasGroups
            ? "Ensure a flight has been created using Manually Tee Players or Auto Tee Players before players can be assigned."
            : undefined
        }
      >
        <button
          ref={anchorRef}
          disabled={disabled}
          onClick={(e) => {
            e.stopPropagation();
            if (disabled) return;
            setOpen((prev) => !prev);
          }}
          className={
            variant === "hamburger"
              ? "bg-emerald-50 text-openclub-800 border border-emerald-100 text-sm font-bold rounded-md cursor-pointer focus:ring-0 opacity-0 group-hover/player:opacity-100 transition-opacity disabled:opacity-50 disabled:cursor-not-allowed hover:bg-emerald-100 flex items-center justify-center w-[24px] h-[24px]"
              : "bg-[#E8F5ED] hover:bg-[#d5edd9] text-[#009A60] border border-[#E1EFE5] text-[14px] font-medium rounded-xl px-3.5 py-2 cursor-pointer focus:ring-0 transition-all disabled:opacity-50 disabled:cursor-not-allowed shadow-xs flex items-center gap-1.5"
          }
        >
          {variant === "hamburger" ? "☰" : (
            <>
              <span>Assign To...</span>
              <ChevronDown className="w-3.5 h-3.5 text-[#009A60]" />
            </>
          )}
        </button>
      </div>
      <FloatingMenu
        open={open}
        anchorEl={anchorRef.current}
        onClose={() => setOpen(false)}
        placement="bottom-end"
        className="w-64 bg-white rounded-2xl shadow-2xl border border-[#E1EFE5] overflow-hidden text-xs font-sans p-1.5"
      >
        <div className="px-3 py-2.5 bg-[#FAFCFB] border-b border-[#E1EFE5] rounded-t-xl mb-1 flex items-center justify-between gap-2">
          <p className="text-[13px] font-semibold text-[#0F172A] truncate">
            {player.user?.firstName} {player.user?.lastName}
          </p>
          <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-[#E8F5ED] text-[#009A60] border border-emerald-200/50 shrink-0 uppercase">
            {Number(player.user?.handicap ?? 0) === 0 ? "Scratch" : `HCP ${player.user?.handicap ?? 0}`}
          </span>
        </div>
        <div className="flex flex-col gap-0.5">
          {group && (
            <button
              onClick={() => {
                onMovePlayer(player.id, null);
                setOpen(false);
              }}
              className="text-left px-3 py-2 text-rose-600 hover:bg-rose-50 rounded-xl transition-colors font-medium text-[13px] cursor-pointer"
            >
              Remove Player from this Flight
            </button>
          )}

          {groupingsData?.groups?.length > 0 && (
            <>
              {group && <div className="h-px bg-[#E1EFE5]/70 my-1 mx-2 shrink-0" />}
              <div className="max-h-[180px] overflow-y-auto flex flex-col gap-0.5 pr-0.5 custom-scrollbar">
                {[...groupingsData.groups].reverse().map((g: any) => {
                  if (group && g.id === group.id) return null;
                  const isFull = g.registrations?.length >= capacity;

                  return (
                    <button
                      key={g.id}
                      onClick={() => {
                        onMovePlayer(player.id, g.id);
                        setOpen(false);
                      }}
                      className="text-left px-3 py-2 text-[#0F172A] hover:bg-[#F8FBF9] hover:text-[#009A60] rounded-xl transition-all flex items-center justify-between shrink-0 font-medium text-[13px] cursor-pointer"
                    >
                      <span className="truncate pr-2">{group ? `Move to ${g.name}` : `Assign to ${g.name}`}</span>
                      {isFull ? (
                        <span className="text-[10px] font-semibold bg-rose-50 text-rose-600 border border-rose-100 px-1.5 py-0.5 rounded-md uppercase tracking-wider shrink-0">
                          Full
                        </span>
                      ) : (
                        <span className="text-[10px] font-semibold bg-[#E8F5ED] text-[#009A60] border border-emerald-200/50 px-1.5 py-0.5 rounded-md whitespace-nowrap shrink-0">
                          {capacity - (g.registrations?.length || 0)} left ({Math.round(((g.registrations?.length || 0) / capacity) * 100)}%)
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </FloatingMenu>
    </>
  );
}
