import React from 'react';

const PADDING_CLASSES = {
  none: '',
  sm: 'p-4',
  md: 'p-5',
  lg: 'p-6',
};

export function CardHeader({ title, subtitle, action, className = '', children }) {
  return (
    <div
      className={[
        'px-5 py-4 border-b border-[#27272A] flex items-center justify-between gap-4',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children ? (
        children
      ) : (
        <>
          <div className="min-w-0">
            {title && (
              <h3 className="text-sm font-semibold text-zinc-100 truncate">{title}</h3>
            )}
            {subtitle && (
              <p className="text-xs text-zinc-400 mt-0.5 truncate">{subtitle}</p>
            )}
          </div>
          {action && <div className="shrink-0 flex items-center gap-2">{action}</div>}
        </>
      )}
    </div>
  );
}

export function CardBody({ padding = 'md', className = '', children }) {
  const padKey = padding === false ? 'none' : padding === true ? 'md' : padding;
  return (
    <div
      className={[PADDING_CLASSES[padKey] ?? PADDING_CLASSES.md, className]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export function CardFooter({ className = '', children }) {
  return (
    <div
      className={[
        'px-5 py-3.5 border-t border-[#27272A] bg-zinc-950/40 rounded-b-xl flex items-center justify-between gap-3',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
    >
      {children}
    </div>
  );
}

export function Card({
  title,
  subtitle,
  action,
  footer,
  padding = 'md',
  hoverable = false,
  className = '',
  bodyClassName = '',
  children,
  ...rest
}) {
  const hasHeader = Boolean(title || subtitle || action);

  return (
    <div
      className={[
        'bg-[#111114] border border-[#27272A] rounded-xl',
        hoverable ? 'hover:border-zinc-700 transition-colors duration-150' : '',
        className,
      ]
        .filter(Boolean)
        .join(' ')}
      {...rest}
    >
      {hasHeader && <CardHeader title={title} subtitle={subtitle} action={action} />}
      <CardBody padding={padding} className={bodyClassName}>
        {children}
      </CardBody>
      {footer && <CardFooter>{footer}</CardFooter>}
    </div>
  );
}

Card.Header = CardHeader;
Card.Body = CardBody;
Card.Footer = CardFooter;

export default Card;
