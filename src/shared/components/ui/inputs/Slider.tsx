'use client';

import React from 'react';

interface SliderProps extends React.HTMLAttributes<HTMLElement> {
  value?: number | string;
  min?: number | string;
  max?: number | string;
  step?: number | string;
  labeled?: boolean;
  ticks?: boolean;
  range?: boolean;
  valueStart?: number | string; // For range
  valueEnd?: number | string; // For range
  valueLabelStart?: string;
  valueLabelEnd?: string;
  disabled?: boolean;
}

export const Slider = ({
  valueStart,
  valueEnd,
  valueLabelStart,
  valueLabelEnd,
  className,
  ...props
}: SliderProps) => {
  return (
    <md-slider
      value-start={valueStart}
      value-end={valueEnd}
      value-label-start={valueLabelStart}
      value-label-end={valueLabelEnd}
      className={className}
      {...props}
    />
  );
};
