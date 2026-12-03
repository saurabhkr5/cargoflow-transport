import React from 'react';

export type FeatureIconName =
  | 'booking-billing'
  | 'warehouse'
  | 'customer-management'
  | 'dispatch'
  | 'bill-reconciliation'
  | 'outstanding-balance'
  | 'cashier-collections'
  | 'reports-analytics';

interface FeatureIconProps {
  name: FeatureIconName;
  theme: 'dark' | 'light';
  className?: string;
}

export default function FeatureIcon({ name, theme, className = '' }: FeatureIconProps) {
  const src = `/assets/icons/${name}-${theme}.png`;

  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      className={`cf-lp-feature-icon ${className}`.trim()}
      loading="lazy"
      decoding="async"
    />
  );
}
