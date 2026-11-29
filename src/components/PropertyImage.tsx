import { useState } from 'react';
import { Building2 } from 'lucide-react';
import type { PropertyImageKey } from '../types';
import { PROPERTY_IMAGE_ASSETS } from '../validation/schemas';

interface PropertyImageProps {
  imageKey: PropertyImageKey;
  title: string;
  className?: string;
}

export function PropertyImage({ imageKey, title, className = '' }: PropertyImageProps) {
  const [failed, setFailed] = useState(false);
  const asset = PROPERTY_IMAGE_ASSETS[imageKey] ?? PROPERTY_IMAGE_ASSETS.manor;

  if (failed) {
    return (
      <div
        className={`bg-gradient-to-br from-[#171C25] via-[#12161D] to-[#0B0D10] flex flex-col items-center justify-center p-6 text-center ${className}`}
      >
        <Building2 className="w-8 h-8 text-[#C9A24D]/70 mb-2" />
        <p className="font-display text-lg text-[#E6E8EC]">{title}</p>
        <p className="text-xs text-[#8D96A6] mt-1">{asset.label}</p>
      </div>
    );
  }

  return (
    <img
      src={asset.src}
      alt={`${title} — ${asset.label}`}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}
