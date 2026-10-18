"use client";

import React, { useState } from "react";
import { getTwoInitials } from "../_lib/helpers";
import type { GroupPlayer } from "../_lib/types";

export function GroupPlayerAvatarItem({ player }: { player: GroupPlayer }) {
  const initials = getTwoInitials(player.name);
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      title={player.name}
      className="w-[28px] h-[28px] rounded-full border-[1.5px] border-[#052417] bg-[#0E3D27] text-[#10B981] flex items-center justify-center text-[10px] font-bold tracking-tight shrink-0 select-none uppercase shadow-xs ring-1 ring-[#10B981]/25 overflow-hidden"
    >
      {player.avatar && !imgFailed ? (
        <img
          src={player.avatar}
          alt={player.name}
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        initials
      )}
    </div>
  );
}
