"use client";

import React, { useState } from "react";
import { getTwoInitials } from "../_lib/helpers";
import { resolveMediaUrl } from "@/components/ui/smart-image";
import type { GroupPlayer } from "../_lib/types";

export function GroupPlayerAvatarItem({ player }: { player: GroupPlayer }) {
  const initials = getTwoInitials(player.name);
  const [imgFailed, setImgFailed] = useState(false);

  return (
    <div
      title={player.name}
      className="w-[28px] h-[28px] rounded-full border-[1.5px] border-white/80 bg-[#0f3d2e] text-white flex items-center justify-center text-[10px] font-bold tracking-tight shrink-0 select-none uppercase shadow-xs overflow-hidden"
    >
      {player.avatar && !imgFailed ? (
        <img
          src={resolveMediaUrl(player.avatar)}
          alt={player.name}
          loading="lazy"
          decoding="async"
          className="w-full h-full object-cover"
          onError={() => setImgFailed(true)}
        />
      ) : (
        initials
      )}
    </div>
  );
}
