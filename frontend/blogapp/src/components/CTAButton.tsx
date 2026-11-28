'use client';

import Link from "next/link";
import { colors } from "../styles/colors";

interface CTAButtonProps {
  href: string;
  children: React.ReactNode;
  className?: string;
}

export default function CTAButton({ href, children, className = "" }: CTAButtonProps) {
  return (
    <Link
      href={href}
      className={`inline-flex items-center px-8 py-4 rounded-xl font-bold text-lg transition-all duration-200 hover:transform hover:-translate-y-1 hover:shadow-2xl group ${className}`}
      style={{
        backgroundColor: colors.deepBlue,
        color: colors.primaryText,
        boxShadow: `0 4px 20px ${colors.deepBlue}40`
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.backgroundColor = colors.deepBlueHover;
        e.currentTarget.style.boxShadow = `0 8px 32px ${colors.deepBlue}60`;
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.backgroundColor = colors.deepBlue;
        e.currentTarget.style.boxShadow = `0 4px 20px ${colors.deepBlue}40`;
      }}
    >
      <span className="group-hover:translate-x-1 transition-transform duration-150">
        {children}
      </span>
    </Link>
  );
}