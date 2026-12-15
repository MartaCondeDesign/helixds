import * as React from 'react';
import {
  IconInfoCircleFilled,
  IconCircleCheckFilled,
  IconAlertTriangleFilled,
  IconAlertHexagonFilled,
  IconX,
} from '@tabler/icons-react';
import { cn } from '../../lib/utils';
import { Icon } from '../Icon';
import type { HelixIconComponent } from '../Icon';
import { Button } from '../Button';
import { IconButton } from '../IconButton';
import type { AlertProps, AlertVariant } from './Alert.types';

// Fixed per variant, Toast's Filled shapes one-for-one (the Alert contract): every danger alert looks the same.
const ICON_BY_VARIANT: Record<AlertVariant, HelixIconComponent> = {
  neutral: IconInfoCircleFilled,
  info: IconInfoCircleFilled,
  success: IconCircleCheckFilled,
  warning: IconAlertTriangleFilled,
  danger: IconAlertHexagonFilled,
};

// Only a problem interrupts a screen reader (role=alert); the rest are announced politely (role=status).
const ROLE_BY_VARIANT: Record<AlertVariant, 'alert' | 'status'> = {
  neutral: 'status',
  info: 'status',
  success: 'status',
  warning: 'alert',
  danger: 'alert',
};

const Alert = React.forwardRef<HTMLDivElement, AlertProps>(
  (
    {
      variant = 'info',
      label,
      description,
      dismissible = false,
      onDismiss,
      primaryActionLabel,
      onPrimaryAction,
      className,
    },
    ref,
  ) => {
    return (
      <div
        ref={ref}
        data-helix-part="alert"
        data-variant={variant}
        role={ROLE_BY_VARIANT[variant]}
        className={cn(className)}
      >
        <span data-helix-part="alert-icon">
          {/* 24 — the same size as Toast's icon (both alias semantic.size.s). On a tint, the icon takes its
              variant's text-* tone (root CLAUDE.md rule 10's exception), via --helix-alert-icon-*. */}
          <Icon icon={ICON_BY_VARIANT[variant]} size={24} color={`var(--helix-alert-icon-${variant})`} />
        </span>
        <span data-helix-part="alert-content">
          <span data-helix-part="alert-label">{label}</span>
          {description && <span data-helix-part="alert-description">{description}</span>}
          {primaryActionLabel && (
            <span data-helix-part="alert-action">
              <Button variant="secondary" size="s" onClick={() => onPrimaryAction?.()}>
                {primaryActionLabel}
              </Button>
            </span>
          )}
        </span>
        {/* Wrapped, not passed data-helix-part directly — IconButton sets its own data-helix-part after
            spreading props (same as Toast's and Modal's close button). */}
        {dismissible && (
          <span data-helix-part="alert-close">
            <IconButton icon={IconX} label="Dismiss" size="s" variant="ghost" onClick={() => onDismiss?.()} />
          </span>
        )}
      </div>
    );
  },
);

Alert.displayName = 'Alert';

export { Alert };
