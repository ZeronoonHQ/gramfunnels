'use client';

import Link from "next/link";
import { colors } from "../styles/colors";

export default function Header() {
  return (
    <header 
      className="border-b sticky top-0 backdrop-blur-md z-50"
      style={{ 
        borderColor: colors.borderGray,
        backgroundColor: `${colors.backgroundDark}CC`
      }}
    >
      <div className="max-w-6xl mx-auto px-6 py-4">
        <div className="flex items-center justify-between">
          <Link 
            href="/"
            className="text-2xl font-bold hover:opacity-80 transition-opacity"
            style={{ color: colors.primaryText }}
          >
            GramFunnels
            <span className="ml-2 text-sm font-normal" style={{ color: colors.mutedText }}>
              Blog
            </span>
          </Link>
          
          <nav className="hidden md:flex items-center space-x-8">
            <Link 
              href=""
              className="hover:opacity-80 transition-opacity"
              style={{ color: colors.secondaryText }}
            >
              All Posts
            </Link>
            <Link 
              href="/"
              className="hover:opacity-80 transition-opacity"
              style={{ color: colors.secondaryText }}
            >
              Back to Blog
            </Link>
          </nav>
          
          <div className="flex items-center space-x-4">
            <Link
              href="https://gramfunnels.com"
              className="px-3 py-2 md:px-4 md:py-2 rounded-lg font-medium text-sm md:text-base transition-all duration-150 hover:transform hover:scale-105"
              style={{ 
                backgroundColor: colors.deepBlue,
                color: colors.primaryText
              }}
              onMouseEnter={(e) => {
                e.currentTarget.style.backgroundColor = colors.deepBlueHover;
              }}
              onMouseLeave={(e) => {
                e.currentTarget.style.backgroundColor = colors.deepBlue;
              }}
            >
              <span className="hidden sm:inline">Try GramFunnels</span>
              <span className="sm:hidden">Try GF</span>
            </Link>
          </div>
        </div>
      </div>
    </header>
  );
}