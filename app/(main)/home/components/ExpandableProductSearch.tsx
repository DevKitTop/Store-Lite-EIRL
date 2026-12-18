'use client';

import { Icon } from '@/shared/components/ui/data-display/Icon';
import { useRef, useState, type FocusEvent } from 'react';
import styles from './ExpandableProductSearch.module.css';

interface ExpandableProductSearchProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onSearchActivate: () => void;
  inputTestId?: string;
}

export function ExpandableProductSearch({
  searchQuery,
  onSearchChange,
  onSearchActivate,
  inputTestId,
}: ExpandableProductSearchProps) {
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleSearchClick = () => {
    onSearchActivate();
    if (!isSearchExpanded) {
      setIsSearchExpanded(true);
      setTimeout(() => inputRef.current?.focus(), 100);
    }
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!searchQuery && !event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsSearchExpanded(false);
    }
  };

  const isExpanded = isSearchExpanded || Boolean(searchQuery);

  return (
    <div
      className={`${styles.searchInputWrapper} ${isExpanded ? styles.searchInputWrapperExpanded : ''}`}
      onBlur={handleBlur}
      tabIndex={-1}
    >
      <button
        type="button"
        className={styles.searchIconBtn}
        onClick={handleSearchClick}
        aria-label="Buscar productos"
        aria-expanded={isExpanded}
      >
        <Icon size={21} aria-hidden="true">
          search
        </Icon>
        {!isExpanded && <span>Buscar</span>}
      </button>
      <input
        ref={inputRef}
        type="search"
        className={styles.searchInput}
        placeholder="Buscar productos..."
        value={searchQuery}
        onChange={(event) => {
          onSearchChange(event.target.value);
          onSearchActivate();
        }}
        aria-label="Buscar productos"
        data-testid={inputTestId}
      />
    </div>
  );
}
