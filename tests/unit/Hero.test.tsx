import { describe, expect, it, vi } from 'vitest';

const heroController = vi.hoisted(() => {
  const noop = vi.fn();
  return {
    backgroundImage: '',
    backgroundPositionStyle: 'center',
    confirmDeleteBackground: noop,
    cursorStyle: 'default',
    fileInputRef: { current: null },
    goNext: noop,
    goPrev: noop,
    goToSlide: noop,
    handleCancel: noop,
    handleDeleteAllClick: noop,
    handleDeleteClick: noop,
    handleFileChange: noop,
    handleMenuClick: noop,
    handleMouseDown: noop,
    handleMouseEnter: noop,
    handleMouseLeave: noop,
    handleMouseMove: noop,
    handleMouseUp: noop,
    handleSave: noop,
    handleTouchEnd: noop,
    handleTouchStart: noop,
    handleUploadClick: noop,
    heroRef: { current: null },
    images: [],
    activeSlide: 0,
    imagesCount: 0,
    hasMultipleImages: false,
    isEditing: false,
    isPaused: false,
    isSaving: false,
    maxImagesReached: false,
    menuRef: { current: null },
    setShowDeleteDialog: noop,
    setSnackbar: noop,
    showDeleteDialog: false,
    snackbar: {},
  };
});

vi.mock('@/features/products/hooks/useHeroController', () => ({
  useHeroController: () => heroController,
}));
vi.mock('next/image', () => ({ default: 'img' }));
vi.mock('@/shared/components/ui/buttons', () => ({
  Button: 'button',
  IconButton: 'button',
}));
vi.mock('@/shared/components/ui/feedback/AlertSnackbar', () => ({
  AlertSnackbar: () => null,
}));
vi.mock('@/shared/components/ui/surfaces/Dialog', () => ({
  Dialog: () => null,
}));

import Hero from '@/app/(main)/home/Hero';
import { render, screen } from '@testing-library/react';

const business = {
  name: 'Catalog Store',
  logoUrl: '/logo.png',
  whatsappNumber: '51999999999',
  socialLinks: { instagram: 'https://instagram.com/catalogstore' },
} as never;

describe('Hero storefront branding', () => {
  it('omits business branding and social links in the catalog carousel', () => {
    render(<Hero business={business} templateId="catalog" />);

    expect(screen.queryByText('Catalog Store')).not.toBeInTheDocument();
    expect(screen.queryByRole('img', { name: 'Catalog Store' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'WhatsApp' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Instagram' })).not.toBeInTheDocument();
  });

  it('keeps business branding and social links in other storefront themes', () => {
    render(<Hero business={business} templateId="balanced" />);

    expect(screen.getByText('Catalog Store')).toBeInTheDocument();
    expect(screen.getByRole('img', { name: 'Catalog Store' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Instagram' })).toBeInTheDocument();
  });
});
