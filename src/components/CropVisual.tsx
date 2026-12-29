import React, { useState } from 'react';
import { Sprout } from 'lucide-react';
import { getCropImage } from '../constants/images';

interface CropVisualProps {
  cropIdOrName: string;
  alt: string;
  className?: string;
}

export const CropVisual: React.FC<CropVisualProps> = ({ cropIdOrName, alt, className = 'w-full h-48 object-cover' }) => {
  const [failed, setFailed] = useState(false);
  const imgSrc = getCropImage(cropIdOrName);
  const isGroundnut = cropIdOrName.toLowerCase().includes('groundnut') || cropIdOrName.includes('వేరుశనగ');

  if (imgSrc && !failed) {
    return (
      <img
        src={imgSrc}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={className}
      />
    );
  }

  // Bespoke editorial botanical illustration for Groundnut (and fallback for any failed image)
  return (
    <div
      className={`${className} relative flex flex-col items-center justify-center overflow-hidden bg-gradient-to-br from-[#173F2A] via-[#214D34] to-[#4D8B55] text-[#F6F5E9]`}
      role="img"
      aria-label={alt}
    >
      {isGroundnut ? (
        <svg viewBox="0 0 240 160" className="w-40 h-28 opacity-95" fill="none" xmlns="http://www.w3.org/2000/svg">
          {/* Soil horizon line */}
          <path d="M18 96C68 90 172 90 222 96" stroke="#A9BE9D" strokeWidth="1.5" strokeLinecap="round" strokeDasharray="4 4" />
          {/* Stems & leaves above ground */}
          <path d="M120 94V52" stroke="#F6F5E9" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M120 76L88 54" stroke="#F6F5E9" strokeWidth="2" strokeLinecap="round" />
          <path d="M120 76L152 54" stroke="#F6F5E9" strokeWidth="2" strokeLinecap="round" />
          <ellipse cx="78" cy="48" rx="16" ry="9" transform="rotate(-24 78 48)" fill="#A9BE9D" fillOpacity="0.85" />
          <ellipse cx="98" cy="40" rx="14" ry="8" transform="rotate(18 98 40)" fill="#F6F5E9" fillOpacity="0.9" />
          <ellipse cx="142" cy="40" rx="14" ry="8" transform="rotate(-18 142 40)" fill="#F6F5E9" fillOpacity="0.9" />
          <ellipse cx="162" cy="48" rx="16" ry="9" transform="rotate(24 162 48)" fill="#A9BE9D" fillOpacity="0.85" />
          <ellipse cx="120" cy="36" rx="11" ry="16" fill="#A9BE9D" fillOpacity="0.92" />
          {/* Pegs descending into soil */}
          <path d="M98 92C96 105 90 112 88 120" stroke="#D9C79E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M120 92C120 105 122 114 122 122" stroke="#D9C79E" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M142 92C146 104 150 111 153 119" stroke="#D9C79E" strokeWidth="1.8" strokeLinecap="round" />
          {/* Groundnut pods */}
          <g transform="translate(82 124) rotate(-15)">
            <rect x="-15" y="-7" width="30" height="14" rx="7" fill="#E6D5B2" stroke="#102D20" strokeWidth="1.2" />
            <path d="M0 -7V7" stroke="#A8936C" strokeWidth="1.2" />
          </g>
          <g transform="translate(122 128) rotate(8)">
            <rect x="-17" y="-8" width="34" height="16" rx="8" fill="#E6D5B2" stroke="#102D20" strokeWidth="1.2" />
            <path d="M0 -8V8" stroke="#A8936C" strokeWidth="1.2" />
          </g>
          <g transform="translate(158 123) rotate(18)">
            <rect x="-14" y="-6.5" width="28" height="13" rx="6.5" fill="#E6D5B2" stroke="#102D20" strokeWidth="1.2" />
            <path d="M0 -6.5V6.5" stroke="#A8936C" strokeWidth="1.2" />
          </g>
        </svg>
      ) : (
        <Sprout className="w-10 h-10 text-[#A9BE9D] mb-2" />
      )}
      <span className="text-xs tracking-wide text-[#E4ECE0] font-medium mt-1">
        {isGroundnut ? 'Arachis hypogaea · Groundnut' : alt}
      </span>
    </div>
  );
};
