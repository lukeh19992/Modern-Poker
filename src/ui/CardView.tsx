import { SUIT_COLOR } from '../art/paths';
import { cardLabel, RANK_LABEL, rankOf, suitNameOf } from '../engine/cards';
import { Icon } from './icons';

export function CardView({
  card,
  size = 'md',
  glow,
  dim,
  className = '',
}: {
  card: number | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  glow?: 'gold' | 'peek' | null;
  dim?: boolean;
  className?: string;
}) {
  if (card === null) {
    return (
      <div className={`card card-${size} card-back ${className}`} aria-label="Face-down card">
        <Icon name="coin" className="card-back-coin" />
      </div>
    );
  }
  const suit = suitNameOf(card);
  const rank = RANK_LABEL[rankOf(card)];
  return (
    <div
      className={`card card-${size} ${glow ? `glow-${glow}` : ''} ${dim ? 'dim' : ''} ${className}`}
      style={{ ['--suit' as string]: SUIT_COLOR[suit] }}
      aria-label={cardLabel(card)}
      role="img"
    >
      <span className="card-rank">{rank}</span>
      <Icon name={suit} className="card-pip" />
      <Icon name={suit} className="card-big" />
      <span className="card-rank card-rank-flip">{rank}</span>
    </div>
  );
}
