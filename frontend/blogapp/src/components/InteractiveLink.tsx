'use client';

import Link from "next/link";
import { colors } from "../styles/colors";
import { useState } from "react";

interface InteractiveLinkProps {
  href: string;
  children: React.ReactNode;
  className?: string;
}

export default function InteractiveLink({ href, children, className = "" }: InteractiveLinkProps) {
  const [isHovered, setIsHovered] = useState(false);

  return (
    <Link
      href={href}
      className={`${className} inline-flex items-center font-semibold transition-all duration-150 hover:translate-x-1`}
      style={{ color: isHovered ? colors.deepBlueHover : colors.deepBlue }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {children}
    </Link>
  );
}