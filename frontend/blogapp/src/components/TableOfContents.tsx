'use client';

import { useEffect, useState, useRef } from 'react';
import { colors } from '../styles/colors';

interface TocItem {
  id: string;
  text: string;
  level: number;
}

interface TableOfContentsProps {
  content: string;
}

export default function TableOfContents({ content }: TableOfContentsProps) {
  const [toc, setToc] = useState<TocItem[]>([]);
  const [readingProgress, setReadingProgress] = useState<number>(0);
  const [isVisible, setIsVisible] = useState<boolean>(false);
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const headings = content.match(/<h2[^>]*>.*?<\/h2>/g) || [];
    const allTocItems: TocItem[] = headings.map((heading, index) => {
      const text = heading.replace(/<h2[^>]*>/, '').replace(/<\/h2>/, '');
      const id = `heading-${index}`;
      return { id, text, level: 2 };
    });
    
    // Filter to show only key sections (limit to ~5-6 main topics)
    const excludeTerms = ['conclusion', 'introduction', 'common mistakes', 'future', 'measuring'];
    const importantSections = allTocItems.filter((item, index) => {
      const lowerText = item.text.toLowerCase();
      const isExcluded = excludeTerms.some(term => lowerText.includes(term));
      // Keep first few important sections and skip common footer sections
      return !isExcluded && index < 7;
    }).slice(0, 5);
    
    setToc(importantSections);

    if (importantSections.length > 0) {
      setIsVisible(true);
      
      // Populate the static TOC nav
      const tocNav = document.getElementById('toc-nav');
      if (tocNav) {
        tocNav.innerHTML = importantSections.map(item => 
          `<button 
            data-heading-id="${item.id}"
            class="toc-link block w-full text-left text-xs py-1 px-2 rounded transition-all duration-200 hover:opacity-80 font-normal"
            style="padding-left: ${(item.level - 1) * 12 + 8}px; color: #9CA3AF;"
          >
            ${item.text}
          </button>`
        ).join('');
        
        // Add click handlers
        const tocLinks = tocNav.querySelectorAll('.toc-link');
        tocLinks.forEach(link => {
          link.addEventListener('click', (e) => {
            const headingId = (e.target as HTMLElement).getAttribute('data-heading-id');
            if (headingId) {
              scrollToHeading(headingId);
            }
          });
        });
      }
    }
  }, [content]);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = Math.min((scrollTop / docHeight) * 100, 100);
      setReadingProgress(progress);
    };

    const observeHeadings = () => {
      const headingElements = document.querySelectorAll('h1, h2, h3, h4, h5, h6');
      
      if (observerRef.current) {
        observerRef.current.disconnect();
      }

      observerRef.current = new IntersectionObserver(
        (entries) => {
          entries.forEach((entry) => {
            if (entry.isIntersecting) {
              const id = entry.target.id;
              
              // Update static TOC active states
              const tocNav = document.getElementById('toc-nav');
              if (tocNav) {
                const links = tocNav.querySelectorAll('.toc-link');
                links.forEach(link => {
                  const linkId = (link as HTMLElement).getAttribute('data-heading-id');
                  if (linkId === id) {
                    (link as HTMLElement).style.color = colors.deepBlue;
                    (link as HTMLElement).style.backgroundColor = `${colors.deepBlue}10`;
                    (link as HTMLElement).style.fontWeight = '500';
                  } else {
                    (link as HTMLElement).style.color = colors.secondaryText;
                    (link as HTMLElement).style.backgroundColor = 'transparent';
                    (link as HTMLElement).style.fontWeight = '400';
                  }
                });
              }
            }
          });
        },
        { rootMargin: '-20% 0% -80% 0%' }
      );

      headingElements.forEach((el) => {
        if (observerRef.current) {
          observerRef.current.observe(el);
        }
      });
    };

    window.addEventListener('scroll', handleScroll);
    
    const timer = setTimeout(observeHeadings, 100);

    return () => {
      window.removeEventListener('scroll', handleScroll);
      if (observerRef.current) {
        observerRef.current.disconnect();
      }
      clearTimeout(timer);
    };
  }, [toc]);

  const scrollToHeading = (id: string) => {
    const element = document.getElementById(id);
    if (element) {
      const offsetTop = element.offsetTop - 100;
      window.scrollTo({ top: offsetTop, behavior: 'smooth' });
    }
  };

  if (!isVisible || toc.length === 0) return null;

  return (
    <>
      {/* Reading Progress Bar */}
      <div 
        className="fixed top-0 left-0 right-0 h-1 z-50 transition-all duration-300"
        style={{ 
          marginTop: '64px', // Height of header
          width: `${readingProgress}%`,
          backgroundColor: colors.deepBlue,
          boxShadow: `0 2px 10px ${colors.deepBlue}40`
        }}
      />
    </>
  );
}
