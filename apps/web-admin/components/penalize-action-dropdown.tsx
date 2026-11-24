"use client";

import { useState, useRef } from "react";
import { FloatingMenu } from "@/components/ui/floating-menu";
import { MoreHorizontal, ShieldAlert, RotateCcw, Ban, CheckCircle2, UserCog, Flag } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function PenalizeActionDropdown({
  player,
  selectedTournament,
  openStrokeModal,
  openDisqualify,
  openEnablePlayer,
  openForfeitPlayer,
}: {
  player: any;
  selectedTournament: any;
  openStrokeModal: (player: any, action: "ADD_1" | "ADD_2" | "CLEAR") => void;
  openDisqualify: (player: any) => void;
  openEnablePlayer: (player: any) => void;
  openForfeitPlayer?: (player: any) => void;
}) {
  const [open, setOpen] = useState(false);
  const anchorRef = useRef<HTMLButtonElement>(null);
  
  const isDisqualified = player.status === "DISQUALIFIED" || player.status === "FORFEITED" || player.status === "WITHDRAWN";
  const disabledActions = selectedTournament.statusKey === "CANCELLED" || selectedTournament.statusKey === "COMPLETED";

  if (disabledActions) return null;

  return (
    <>
      <Button
        ref={anchorRef}
        size="sm"
        variant="outline"
        onClick={(e) => {
          e.stopPropagation();
          setOpen((prev) => !prev);
        }}
        title="Committee Actions"
        className={cn(
          "h-9 w-9 p-0 bg-white rounded-lg border-gray-200 text-gray-700 hover:bg-gray-50 flex items-center justify-center transition-colors",
          open && "bg-gray-50 ring-2 ring-gray-100"
        )}
      >
        <UserCog className="w-4 h-4" />
      </Button>
      
      <FloatingMenu
        open={open}
        anchorEl={anchorRef.current}
        onClose={() => setOpen(false)}
        placement="bottom-end"
      >
        <div className="w-52 py-1 bg-white rounded-2xl shadow-xl border border-[#E1EFE5] flex flex-col z-50">
          {!isDisqualified ? (
            <>
              <button
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[15px] font-normal text-[#0F172A] hover:bg-red-50 hover:text-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                disabled={(player.extraStrokes ?? 0) === 1}
                onClick={() => {
                  openStrokeModal(player, "ADD_1");
                  setOpen(false);
                }}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4" />
                  <span>+1 Stroke</span>
                </div>
              </button>
              <button
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[15px] font-normal text-[#0F172A] hover:bg-red-50 hover:text-red-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                disabled={(player.extraStrokes ?? 0) === 2}
                onClick={() => {
                  openStrokeModal(player, "ADD_2");
                  setOpen(false);
                }}
              >
                <div className="flex items-center gap-2.5">
                  <ShieldAlert className="w-4 h-4" />
                  <span>+2 Strokes</span>
                </div>
              </button>
              
              {(player.extraStrokes ?? 0) > 0 && (
                <button
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[15px] font-normal text-[#0F172A] hover:bg-gray-50 hover:text-gray-900 transition-colors cursor-pointer"
                  onClick={() => {
                    openStrokeModal(player, "CLEAR");
                    setOpen(false);
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <RotateCcw className="w-4 h-4 text-gray-500" />
                    <span>Clear Penalties</span>
                  </div>
                </button>
              )}
              
              <div className="h-px bg-[#E1EFE5] my-1 mx-2"></div>
              
              <button
                className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[15px] font-normal text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                onClick={() => {
                  openDisqualify(player);
                  setOpen(false);
                }}
              >
                <div className="flex items-center gap-2.5">
                  <Ban className="w-4 h-4" />
                  <span>Disqualify Player</span>
                </div>
              </button>

              {openForfeitPlayer && (
                <button
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[15px] font-normal text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                  onClick={() => {
                    openForfeitPlayer(player);
                    setOpen(false);
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <Flag className="w-4 h-4 text-rose-600" />
                    <span>Forfeit Player (WD)</span>
                  </div>
                </button>
              )}
            </>
          ) : (
            <button
              className="w-full px-3.5 py-2.5 flex items-center justify-between text-left text-[15px] font-normal text-[#009A60] hover:bg-[#E8F5ED] transition-colors cursor-pointer"
              onClick={() => {
                openEnablePlayer(player);
                setOpen(false);
              }}
            >
              <div className="flex items-center gap-2.5">
                <CheckCircle2 className="w-4 h-4" />
                <span>Restore Player</span>
              </div>
            </button>
          )}
        </div>
      </FloatingMenu>
    </>
  );
}
