'use client';

import Link from "next/link";
import { colors } from "../styles/colors";
import { useState } from "react";

interface BackLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string;
}

export default function BackLink({ href, children, className = "" }: BackLinkProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Link 
      href={href}
      className={`${className} inline-flex items-center font-medium transition-all duration-150 hover:translate-x-[-4px]`}
      style={{ color: isHovered ? colors.deepBlueHover : colors.deepBlue }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {children}
    </Link>
  );
}