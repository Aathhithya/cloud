import React from 'react';
import { Inbox } from 'lucide-react';
import Button from './Button';

export function EmptyState({
  icon: Icon,
  title = 'No data available',
  description,
  action,
  actionLabel,
  onAction,
  className = '',
}) {
  const renderIcon = () => {
    if (!Icon) {
      return <Inbox className="h-6 w-6 text-zinc-400" aria-hidden="true" />;
    }
    if (React.isValidElement(Icon)) {
      return Icon;
    }
    const IconComponent = Icon;
    return <IconComponent className="h-6 w-6 text-zinc-400" aria-hidden="true" />;
  };

  return (
    <div
      className={[
        'flex flex-col items-center justify-center text-center py-12 px-6',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      <div className="h-12 w-12 rounded-xl bg-zinc-900 border border-[#27272A] flex items-center justify-center mb-4">
        {renderIcon()}
      </div>
      <h3 className="text-sm font-semibold text-zinc-100">{title}</h3>
      {description && (
        <p className="text-sm text-zinc-400 max-w-sm mt-1.5 leading-relaxed">
          {description}
        </p>
      )}
      {action ? (
        <div className="mt-5">{action}</div>
      ) : actionLabel && onAction ? (
        <div className="mt-5">
          <Button variant="primary" size="sm" onClick={onAction}>
            {actionLabel}
          </Button>
        </div>
      ) : null}
    </div>
  );
}

export default EmptyState;
