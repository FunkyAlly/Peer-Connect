'use client';

import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn, getDeviconClassName } from "@/lib/utils";
import { X } from "lucide-react";

interface Props {
  name: string;
  selected?: boolean;     
  remove?: boolean;       
  compact?: boolean;      
  onClick?: () => void;   
  onRemove?: (e: React.MouseEvent) => void; 
}

const TagCard = ({
  name,
  selected,
  remove,
  compact,
  onClick,
  onRemove,
}: Props) => {
  const iconClass = getDeviconClassName(name);

  return (
    <div
      onClick={onClick}
      className={cn(
        "cursor-pointer transition-all duration-200 select-none",
        compact ? "inline-block" : "flex"
      )}
    >
      <link rel="stylesheet" href="https://cdn.jsdelivr.net/gh/devicons/devicon@latest/devicon.min.css" />
      <Badge
        variant="outline"
        className={cn(
          "flex items-center gap-2 px-3 py-2 text-sm tracking-wide border-2 transition-all",
          // Selected State (Active)
          selected 
            ? "border-primary bg-primary/10 text-primary hover:bg-primary/15" 
            : "border-muted hover:border-primary/50 hover:bg-muted/50 text-muted-foreground",
          // Compact mode adjustments
          compact && "px-2 py-1 text-xs"
        )}
      >
        {/* DevIcon */}
        <i className={cn(iconClass, "text-lg")} />
        
        <span className="font-medium">{name}</span>

        {/* Remove Button */}
        {remove && (
          <div 
            role="button"
            onClick={(e) => {
              e.stopPropagation(); // Prevent triggering the parent onClick
              onRemove?.(e);
            }}
            className="ml-1 hover:bg-destructive/10 hover:text-destructive rounded-full p-0.5 transition-colors"
          >
            <X className="h-3 w-3" />
          </div>
        )}
      </Badge>
    </div>
  );
};

export default TagCard;