import React, { createContext, useContext, useState, useCallback, ReactNode } from 'react';
import {
  TestimonialToast,
  TestimonialToastContainer
} from '../components/ui/TestimonialToast';
import type { TestimonialData } from '../components/ui/TestimonialToast';

interface TestimonialToastContextType {
  showTestimonial: (testimonial: Omit<TestimonialData, 'id'>) => void;
  removeTestimonial: (id: string) => void;
  clearAll: () => void;
  testimonials: TestimonialData[];
}

const TestimonialToastContext = createContext<TestimonialToastContextType | undefined>(undefined);

interface TestimonialToastProviderProps {
  children: ReactNode;
  maxTestimonials?: number;
  defaultDuration?: number;
  position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right';
}

export const TestimonialToastProvider: React.FC<TestimonialToastProviderProps> = ({
  children,
  maxTestimonials = 3,
  defaultDuration = 8000,
  position = 'bottom-left',
}) => {
  const [testimonials, setTestimonials] = useState<TestimonialData[]>([]);
  const [queue, setQueue] = useState<TestimonialData[]>([]);

  const showTestimonial = useCallback((testimonial: Omit<TestimonialData, 'id'>) => {
    const id = `testimonial-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
    const newTestimonial: TestimonialData = {
      ...testimonial,
      id,
      duration: testimonial.duration ?? defaultDuration,
    };

    // If there's already a testimonial showing, add to queue
    if (testimonials.length > 0) {
      setQueue(prev => [...prev, newTestimonial]);
    } else {
      setTestimonials([newTestimonial]);
    }
  }, [defaultDuration, testimonials.length]);

  const removeTestimonial = useCallback((id: string) => {
    setTestimonials(prev => prev.filter(t => t.id !== id));

    // After a short delay, show next testimonial from queue
    setTimeout(() => {
      setQueue(prev => {
        if (prev.length > 0) {
          const [next, ...rest] = prev;
          setTestimonials([next]);
          return rest;
        }
        return prev;
      });
    }, 500); // Short delay between testimonials
  }, []);

  const clearAll = useCallback(() => {
    setTestimonials([]);
    setQueue([]);
  }, []);

  return (
    <TestimonialToastContext.Provider
      value={{
        showTestimonial,
        removeTestimonial,
        clearAll,
        testimonials,
      }}
    >
      {children}
      <TestimonialToastContainer position={position}>
        {testimonials.map((testimonial) => (
          <TestimonialToast
            key={testimonial.id}
            testimonial={testimonial}
            onRemove={removeTestimonial}
            position={position}
          />
        ))}
      </TestimonialToastContainer>
    </TestimonialToastContext.Provider>
  );
};

export const useTestimonialToast = (): TestimonialToastContextType => {
  const context = useContext(TestimonialToastContext);
  if (!context) {
    throw new Error('useTestimonialToast must be used within a TestimonialToastProvider');
  }
  return context;
};
