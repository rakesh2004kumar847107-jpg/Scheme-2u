import React from 'react';
import {
  Briefcase,
  Megaphone,
  GraduationCap,
  Trophy,
  FileText,
  BookOpen,
  Landmark,
  Star,
  Monitor,
  LayoutGrid,
  Fingerprint,
  IdCard,
  HeartPulse,
  Wheat,
  HardHat,
  FileCheck2
} from 'lucide-react';

export interface PortalIconProps {
  className?: string;
}

const mergeClass = (base: string, extra?: string) => (extra ? `${extra} ${base}` : base);

/** Sarkari Job: Blue briefcase icon */
export const SarkariJobIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Briefcase
    className={mergeClass('text-blue-300', className)}
    fill="rgba(96, 165, 250, 0.28)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Latest Job: Red megaphone icon */
export const LatestJobIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Megaphone
    className={mergeClass('text-rose-400', className)}
    fill="rgba(251, 113, 133, 0.25)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Admit Card: Green graduation cap icon */
export const AdmitCardIcon: React.FC<PortalIconProps> = ({ className }) => (
  <GraduationCap
    className={mergeClass('text-emerald-300', className)}
    fill="rgba(52, 211, 153, 0.25)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Result: Purple trophy icon */
export const ResultIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Trophy
    className={mergeClass('text-purple-300', className)}
    fill="rgba(192, 132, 252, 0.28)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Yojana: Orange document icon */
export const YojanaIcon: React.FC<PortalIconProps> = ({ className }) => (
  <FileText
    className={mergeClass('text-orange-300', className)}
    fill="rgba(251, 146, 60, 0.26)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Education: Green open book icon */
export const EducationIcon: React.FC<PortalIconProps> = ({ className }) => (
  <BookOpen
    className={mergeClass('text-green-300', className)}
    fill="rgba(74, 222, 128, 0.24)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Bihar: Blue government building icon */
export const BiharIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Landmark
    className={mergeClass('text-sky-300', className)}
    fill="rgba(56, 189, 248, 0.25)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Scholarship: Red star icon */
export const ScholarshipIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Star
    className={mergeClass('text-red-400', className)}
    fill="rgba(248, 113, 113, 0.4)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** Online Seva: Cyan computer icon */
export const OnlineSevaIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Monitor
    className={mergeClass('text-cyan-300', className)}
    fill="rgba(34, 211, 238, 0.24)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** More: Purple four-square grid icon */
export const MoreIcon: React.FC<PortalIconProps> = ({ className }) => (
  <LayoutGrid
    className={mergeClass('text-purple-300', className)}
    fill="rgba(192, 132, 252, 0.28)"
    strokeWidth={2.2}
    aria-hidden="true"
  />
);

/** BPSC: Official-style government emblem icon (symmetric dome & pillar crest) */
export const BpscIcon: React.FC<PortalIconProps> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <circle cx="12" cy="12" r="9.5" stroke="#FBBF24" strokeWidth="1.8" fill="rgba(251, 191, 36, 0.16)" />
    <path d="M12 5.2L16.5 8.5H7.5L12 5.2Z" fill="#FDE68A" stroke="#FBBF24" strokeWidth="1.1" strokeLinejoin="round" />
    <path d="M9 9.8V14.5M12 9.8V14.5M15 9.8V14.5" stroke="#FDE68A" strokeWidth="1.6" strokeLinecap="round" />
    <path d="M7.5 15.8H16.5" stroke="#FBBF24" strokeWidth="1.7" strokeLinecap="round" />
    <path d="M9 17.8H15" stroke="#FDE68A" strokeWidth="1.4" strokeLinecap="round" />
  </svg>
);

/** Bihar Police: Professional police shield icon */
export const BiharPoliceIcon: React.FC<PortalIconProps> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={className}
    aria-hidden="true"
  >
    <path
      d="M12 2.5L4.5 5.8V11.8C4.5 16.5 7.7 20.1 12 21.5C16.3 20.1 19.5 16.5 19.5 11.8V5.8L12 2.5Z"
      fill="rgba(59, 130, 246, 0.35)"
      stroke="#93C5FD"
      strokeWidth="1.9"
      strokeLinejoin="round"
    />
    <path
      d="M12 7.2L13.3 10.1L16.4 10.4L14 12.5L14.7 15.5L12 13.9L9.3 15.5L10 12.5L7.6 10.4L10.7 10.1L12 7.2Z"
      fill="#FACC15"
      stroke="#FDE68A"
      strokeWidth="0.9"
      strokeLinejoin="round"
    />
  </svg>
);

/** Aadhaar: Fingerprint icon */
export const AadhaarIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Fingerprint
    className={mergeClass('text-rose-300', className)}
    strokeWidth={2.1}
    aria-hidden="true"
  />
);

/** Ration Card: Blue ID card icon */
export const RationCardIcon: React.FC<PortalIconProps> = ({ className }) => (
  <IdCard
    className={mergeClass('text-sky-200', className)}
    fill="rgba(125, 211, 252, 0.25)"
    strokeWidth={2.1}
    aria-hidden="true"
  />
);

/** Ayushman Bharat: Family / healthcare icon */
export const AyushmanBharatIcon: React.FC<PortalIconProps> = ({ className }) => (
  <HeartPulse
    className={mergeClass('text-emerald-300', className)}
    fill="rgba(248, 113, 113, 0.3)"
    strokeWidth={2.1}
    aria-hidden="true"
  />
);

/** PM Kisan: Farmer / agriculture icon */
export const PmKisanIcon: React.FC<PortalIconProps> = ({ className }) => (
  <Wheat
    className={mergeClass('text-lime-300', className)}
    strokeWidth={2.1}
    aria-hidden="true"
  />
);

/** E-Shram: Worker icon */
export const EShramIcon: React.FC<PortalIconProps> = ({ className }) => (
  <HardHat
    className={mergeClass('text-amber-300', className)}
    fill="rgba(251, 191, 36, 0.28)"
    strokeWidth={2.1}
    aria-hidden="true"
  />
);

/** RTPS: Blue government document icon */
export const RtpsIcon: React.FC<PortalIconProps> = ({ className }) => (
  <FileCheck2
    className={mergeClass('text-sky-200', className)}
    fill="rgba(147, 197, 253, 0.28)"
    strokeWidth={2.1}
    aria-hidden="true"
  />
);
