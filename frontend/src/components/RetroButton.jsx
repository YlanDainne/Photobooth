import React from 'react';

const RetroButton = ({
  children,
  onClick,
  color = 'bg-retroBlue',
  disabled = false,
  className = '',
  size = 'md',
  type = 'button',
  ...props
}) => {
  const baseClasses = "font-mono uppercase font-black tracking-wider select-none transition-all duration-75 border-black text-black text-center";
  
  const sizeClasses = size === 'sm'
    ? 'px-3 py-1.5 text-xs md:text-sm border-2 shadow-retroSm active:translate-x-[2px] active:translate-y-[2px] active:shadow-none'
    : 'px-6 py-3 text-sm md:text-lg border-4 shadow-retro active:translate-x-[4px] active:translate-y-[4px] active:shadow-none';

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={disabled}
      className={`
        ${baseClasses}
        ${color}
        ${sizeClasses}
        ${disabled ? 'opacity-60 cursor-not-allowed translate-x-0 translate-y-0 shadow-none' : 'cursor-pointer'}
        ${className}
      `}
      {...props}
    >
      {children}
    </button>
  );
};

export default RetroButton;
