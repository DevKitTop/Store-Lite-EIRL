'use client';

import { Moon, Sun } from 'lucide-react';
import { createContext, useContext, type KeyboardEvent } from 'react';
import styles from './ThemeToggle.module.css';

export interface StorefrontThemeToggleContextValue {
  currentScheme: 'light' | 'dark';
  onToggle: () => void;
}

export const StorefrontThemeToggleContext = createContext<StorefrontThemeToggleContextValue | null>(
  null,
);

export function useStorefrontThemeToggle() {
  const context = useContext(StorefrontThemeToggleContext);
  if (!context) {
    throw new Error('useStorefrontThemeToggle must be used within StorefrontThemeToggleContext');
  }
  return context;
}

interface ThemeToggleProps {
  currentScheme: 'light' | 'dark';
  onToggle: () => void;
}

export function ThemeToggle({ currentScheme, onToggle }: ThemeToggleProps) {
  const isLight = currentScheme === 'light';

  const handleKeyDown = (e: KeyboardEvent<HTMLButtonElement>) => {
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      onToggle();
    }
  };

  return (
    <button
      className={styles.toggle}
      onClick={onToggle}
      onKeyDown={handleKeyDown}
      aria-label={isLight ? 'Cambiar a modo oscuro' : 'Cambiar a modo claro'}
    >
      {isLight ? <Sun /> : <Moon />}
    </button>
  );
}
