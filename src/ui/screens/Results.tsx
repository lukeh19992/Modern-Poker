import { useEffect, useState } from 'react';
import { xpForLevel } from '../../config/balance';
import { CHARACTER_INFO, PET_INFO, POWER_INFO, ULT_INFO } from '../../engine/content';
import { CATEGORY_NAMES } from '../../engine/evaluator';
import { ordinal } from '../../meta/progression';
import { useGame } from '../../state/store';
import { Btn, Modal } from '../common';
import { Icon } from '../icons';
import { PetPortrait, Portrait } from '../portraits';
import { fmt } from '../text';

const CHEST_NAMES = { wooden: 'Wooden Chest', silver: 'Silver Chest', gold: 'Gold Chest', magic: 'Magic Chest' } as const;
const CHEST_COLORS = { wooden: '#b07a45', silver: '#c7d2e0', gold: '#f5b700', magic: '#d946ef' } as const;

function unlockName(code: string): string {
  const [kind, id] = code.split(':');
  if (kind === 'power') return `${POWER_INFO[id as keyof typeof POWER_INFO]?.name ?? id} power-up`;
  return `${ULT_INFO[id as keyof typeof ULT_INFO]?.name ?? id} ultimate`;
}

function bestHandName(score: number): string {
  const cat = score >> 20;
  return cat === 8 && ((score >> 16) & 15) === 14 ? 'Royal Flush' : CATEGORY_NAMES[cat];
}

export function Results() {
  const reward = useGame((s) => s.reward);
  const save = useGame((s) => s.save);
  const opened = useGame((s) => s.rewardChestOpened);
  const openChest = useGame((s) => s.openRewardChest);
  const startMatch = useGame((s) => s.startMatch);
  const go = useGame((s) => s.go);
  const [fill, setFill] = useState(0);
  useEffect(() => {
    const t = setTimeout(() => setFill(1), 250);
    return () => clearTimeout(t);
  }, []);
  if (!reward) return null;
  const { summary } = reward;
  const win = summary.place === 1 && !summary.forfeited;
  const title = summary.forfeited ? 'Match left' : win ? 'Victory!' : `${ordinal(summary.place)} place`;
  const need = xpForLevel(save.level);
  const startPct = reward.levelUps.length ? 0 : (reward.xpBefore / need) * 100;
  const endPct = (save.xp / need) * 100;
  const pct = startPct + (endPct - startPct) * fill;

  return (
    <div className="results-backdrop">
      <div className={`results panel ${win ? 'win' : ''}`} role="dialog" aria-modal="true" aria-label="Match results">
        <div className="results-head">
          <Icon name={win ? 'trophy' : summary.forfeited ? 'skull' : 'chips'} size={64} className="results-icon" />
          <h2 className="results-title">{title}</h2>
          <p className="results-sub">
            {summary.forfeited
              ? 'You keep the XP from the hands you played.'
              : `Out of ${summary.tableSize} players · ${summary.handsPlayed} ${summary.handsPlayed === 1 ? 'hand' : 'hands'}`}
          </p>
        </div>

        <div className="results-stats">
          <div>
            <b>{summary.potsWon}</b>
            <span>{summary.potsWon === 1 ? 'pot won' : 'pots won'}</span>
          </div>
          <div>
            <b>{fmt(summary.biggestPot)}</b>
            <span>biggest pot</span>
          </div>
          <div>
            <b>{summary.bestHand >= 0 ? bestHandName(summary.bestHand) : '—'}</b>
            <span>best hand</span>
          </div>
        </div>

        <div className="results-xp">
          <div className="xp-row">
            <span className="level-shield small">
              <span>{save.level}</span>
            </span>
            <div className="xp-bar big">
              <div className="xp-fill" style={{ width: `${Math.min(100, pct)}%` }} />
              <span className="xp-text">+{fmt(reward.xp)} XP</span>
            </div>
          </div>
          <ul className="xp-breakdown">
            {reward.xpBreakdown.map((x) => (
              <li key={x.label}>
                <span>{x.label}</span>
                <b>+{x.amount}</b>
              </li>
            ))}
          </ul>
          {reward.levelUps.map((l) => (
            <div key={l.level} className="level-up">
              <b>Level {l.level}!</b> +{l.coins} coins, +{l.gems} gems
              {l.unlocks.length > 0 && <> · Unlocked: {l.unlocks.map(unlockName).join(', ')}</>}
            </div>
          ))}
        </div>

        <div className="results-loot">
          {reward.coins > 0 && (
            <div className="loot">
              <Icon name="coin" size={40} />
              <b>+{fmt(reward.coins)}</b>
            </div>
          )}
          {reward.chest && (
            <button
              type="button"
              className={`loot chest-btn ${opened ? 'opened' : 'ready'}`}
              style={{ ['--c' as string]: CHEST_COLORS[reward.chest] }}
              disabled={opened}
              onClick={openChest}
            >
              <Icon name="chest" size={56} />
              <span>{opened ? 'Opened' : `Open ${CHEST_NAMES[reward.chest]}`}</span>
            </button>
          )}
        </div>

        <div className="results-actions">
          <Btn tone="blue" onClick={() => go('home')}>
            Home
          </Btn>
          <Btn tone="yellow" big onClick={startMatch}>
            Play again
          </Btn>
        </div>
      </div>
    </div>
  );
}

export function ChestModal() {
  const chest = useGame((s) => s.chest);
  const close = useGame((s) => s.closeChest);
  const updateSave = useGame((s) => s.updateSave);
  const [stage, setStage] = useState<'shake' | 'open'>('shake');
  useEffect(() => {
    if (!chest) return;
    setStage('shake');
    const t = setTimeout(() => setStage('open'), 900);
    return () => clearTimeout(t);
  }, [chest]);
  if (!chest) return null;
  const item = chest.item;
  return (
    <Modal title={CHEST_NAMES[chest.chest]} onClose={stage === 'open' ? close : undefined} className="chest-modal">
      <div className={`chest-stage ${stage}`} style={{ ['--c' as string]: CHEST_COLORS[chest.chest] }}>
        <Icon name="chest" size={120} className="chest-big" />
        <div className="chest-burst" />
      </div>
      {stage === 'open' && (
        <div className="chest-items">
          <div className="chest-item" style={{ animationDelay: '0ms' }}>
            <Icon name="coin" size={44} />
            <b>+{fmt(chest.coins + chest.duplicateCoins)}</b>
            <span>coins</span>
          </div>
          {chest.gems > 0 && (
            <div className="chest-item" style={{ animationDelay: '250ms' }}>
              <Icon name="gem" size={44} />
              <b>+{chest.gems}</b>
              <span>gems</span>
            </div>
          )}
          {item && (
            <div className="chest-item new-item" style={{ animationDelay: '500ms' }}>
              {item.kind === 'character' ? <Portrait kind={item.id} size={72} /> : <PetPortrait kind={item.id} size={64} />}
              <b>{item.kind === 'character' ? CHARACTER_INFO[item.id].name : PET_INFO[item.id].name}</b>
              <span>New {item.kind}!</span>
              <Btn
                small
                tone="blue"
                onClick={() => {
                  updateSave((s) => ({
                    ...s,
                    loadout: item.kind === 'character' ? { ...s.loadout, character: item.id } : { ...s.loadout, pet: item.id },
                  }));
                  close();
                }}
              >
                Equip
              </Btn>
            </div>
          )}
        </div>
      )}
      {stage === 'open' && (
        <div className="sheet-actions">
          <Btn tone="yellow" onClick={close}>
            Collect
          </Btn>
        </div>
      )}
    </Modal>
  );
}
