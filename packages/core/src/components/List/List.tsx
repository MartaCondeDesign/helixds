import * as React from 'react';
import { cn } from '../../lib/utils';
import { Avatar } from '../Avatar';
import { Icon } from '../Icon';
import type { ListOption, ListProps } from './List.types';

const ListItem = ({ label, description, icon, avatar, labelEnd, actions }: ListOption) => (
  <li data-helix-part="list-item">
    {avatar ? (
      <span data-helix-part="list-item-avatar" aria-hidden="true">
        <Avatar label={avatar.label ?? label} size="m" {...(avatar.src ? { src: avatar.src } : {})} />
      </span>
    ) : icon ? (
      <span data-helix-part="list-item-icon">
        <Icon icon={icon} size={16} />
      </span>
    ) : null}
    <span data-helix-part="list-item-content">
      <span data-helix-part="list-item-label">{label}</span>
      {description && <span data-helix-part="list-item-description">{description}</span>}
    </span>
    {labelEnd && <span data-helix-part="list-item-label-end">{labelEnd}</span>}
    {actions && <span data-helix-part="list-item-actions">{actions}</span>}
  </li>
);
ListItem.displayName = 'ListItem';

const List = ({ options, label, className }: ListProps) => (
  <ul data-helix-part="list-root" aria-label={label} className={cn(className)}>
    {options.map(option => (
      <ListItem key={option.value} {...option} />
    ))}
  </ul>
);
List.displayName = 'List';

export { List };
