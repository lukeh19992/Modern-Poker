import { useEffect, useRef, type ReactNode } from 'react';
import { unlockAudio, sfx } from '../audio/sfx';
import { xpForLevel } from '../config/balance';
import { useGame } from '../state/store';
import { Glyph, Icon } from './icons';
import { fmt } from './text';

type Tone = 'yellow' | 'blue' | 'green' | 'red' | 'purple' | 'gray' | 'orange';

export function Btn({
  tone = 'blue',
  children,
  onClick,
  disabled,
  big,
  small,
  className = '',
  title,
  ariaLabel,
  silent,
}: {
  tone?: Tone;
  children: ReactNode;
  onClick?: () => void;
  disabled?: boolean;
  big?: boolean;
  small?: boolean;
  className?: string;
  title?: string;
  ariaLabel?: string;
  silent?: boolean;
}) {
  return (
    <button
      type="button"
      className={`btn btn-${tone} ${big ? 'btn-big' : ''} ${small ? 'btn-small' : ''} ${className}`}
      disabled={disabled}
      title={title}
      aria-label={ariaLabel}
      onClick={() => {
        unlockAudio();
        if (!silent) sfx.click();
        onClick?.();
      }}
    >
      {children}
    </button>
  );
}

export function IconBtn({ glyph, label, onClick, active }: { glyph: string; label: string; onClick: () => void; active?: boolean }) {
  return (
    <button
      type="button"
      className={`icon-btn ${active ? 'active' : ''}`}
      aria-label={label}
      title={label}
      onClick={() => {
        unlockAudio();
        sfx.click();
        onClick();
      }}
    >
      <Glyph name={glyph} />
    </button>
  );
}

export function Currency({ kind, value }: { kind: 'coin' | 'gem'; value: number }) {
  return (
    <div className={`pill currency currency-${kind}`} aria-label={`${fmt(value)} ${kind === 'coin' ? 'coins' : 'gems'}`}>
      <Icon name={kind} size={26} />
      <span>{fmt(value)}</span>
    </div>
  );
}

export function LevelBadge() {
  const save = useGame((s) => s.save);
  const need = xpForLevel(save.level);
  const pct = Math.min(100, (save.xp / need) * 100);
  return (
    <div className="level" aria-label={`Level ${save.level}, ${save.xp} of ${need} XP`}>
      <div className="level-shield">
        <span>{save.level}</span>
      </div>
      <div className="level-info">
        <div className="level-name">{save.name}</div>
        <div className="xp-bar">
          <div className="xp-fill" style={{ width: `${pct}%` }} />
          <span className="xp-text">
            {fmt(save.xp)} / {fmt(need)} XP
          </span>
        </div>
      </div>
    </div>
  );
}

export function Modal({
  title,
  children,
  onClose,
  wide,
  className = '',
}: {
  title?: ReactNode;
  children: ReactNode;
  onClose?: () => void;
  wide?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    ref.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && onClose) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      prev?.focus?.();
    };
  }, [onClose]);
  return (
    <div className="modal-backdrop" onClick={(e) => e.target === e.currentTarget && onClose?.()}>
      <div className={`modal panel ${wide ? 'modal-wide' : ''} ${className}`} role="dialog" aria-modal="true" tabIndex={-1} ref={ref}>
        {(title || onClose) && (
          <div className="modal-head">
            {title && <h2>{title}</h2>}
            {onClose && <IconBtn glyph="close" label="Close" onClick={onClose} />}
          </div>
        )}
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function Toast() {
  const toast = useGame((s) => s.toast);
  if (!toast) return null;
  return (
    <div className="toast" role="status" aria-live="polite" key={toast.id}>
      {toast.text}
    </div>
  );
}

export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { value: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="segmented" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          role="radio"
          aria-checked={o.value === value}
          className={o.value === value ? 'on' : ''}
          onClick={() => {
            unlockAudio();
            sfx.click();
            onChange(o.value);
          }}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      className={`toggle ${on ? 'on' : ''}`}
      onClick={() => {
        unlockAudio();
        sfx.click();
        onChange(!on);
      }}
    >
      <span className="toggle-label">{label}</span>
      <span className="toggle-track">
        <span className="toggle-knob" />
      </span>
    </button>
  );
}
