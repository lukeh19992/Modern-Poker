import { useState } from 'react';
import { BALANCE, type PowerUpId, type UltimateId } from '../../config/balance';
import { parseCards } from '../../engine/cards';
import { PET_IDS, PET_INFO, POWER_INFO, ULT_INFO } from '../../engine/content';
import { POWER_UP_IDS, ULTIMATE_IDS } from '../../engine/powers';
import { useGame } from '../../state/store';
import { CardView } from '../CardView';
import { Btn, Modal } from '../common';
import { Icon } from '../icons';

const RANKINGS: [string, string, string][] = [
  ['Royal Flush', 'A, K, Q, J, 10 of one element', 'Af Kf Qf Jf Tf'],
  ['Straight Flush', 'Five in a row, one element', '5w 6w 7w 8w 9w'],
  ['Four of a Kind', 'Four of the same rank', '9f 9w 9e 9a Ke'],
  ['Full House', 'Three of a kind plus a pair', 'Qf Qw Qe 4a 4f'],
  ['Flush', 'Any five of one element', '2e 7e 9e Je Ke'],
  ['Straight', 'Five ranks in a row', '6f 7w 8e 9a Tf'],
  ['Three of a Kind', 'Three of the same rank', '7f 7w 7e Ka 2f'],
  ['Two Pair', 'Two different pairs', 'Jf Jw 4e 4a Af'],
  ['Pair', 'Two of the same rank', 'Tf Tw 8e 5a 2f'],
  ['High Card', 'Nothing else: highest card plays', 'Af Jw 8e 5a 3f'],
];

function streetText(streets: string[]): string {
  if (streets.length === 4) return 'any street';
  return streets.map((s) => (s === 'preflop' ? 'before the flop' : s)).join(', ') + ' only';
}

export function HandRankings({ compact }: { compact?: boolean }) {
  return (
    <ol className={`rankings ${compact ? 'compact' : ''}`}>
      {RANKINGS.map(([name, desc, cards]) => (
        <li key={name}>
          <div className="rk-text">
            <b>{name}</b>
            {!compact && <span>{desc}</span>}
          </div>
          <div className="rk-cards">
            {parseCards(cards).map((c) => (
              <CardView key={c} card={c} size="xs" />
            ))}
          </div>
        </li>
      ))}
    </ol>
  );
}

export function PowerList() {
  return (
    <ul className="info-list">
      {POWER_UP_IDS.map((id: PowerUpId) => (
        <li key={id} style={{ ['--c' as string]: POWER_INFO[id].color }}>
          <Icon name={id} size={36} />
          <div>
            <b>
              {POWER_INFO[id].name}
              <span className="cost">
                <Icon name="energy" size={12} /> {BALANCE.powerUps[id].cost}
              </span>
            </b>
            <span>{POWER_INFO[id].blurb}</span>
            <small>
              Usable {streetText(BALANCE.powerUps[id].streets)} · unlocks at level {BALANCE.unlockLevels.powerUps[id]}
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function UltList() {
  return (
    <ul className="info-list">
      {ULTIMATE_IDS.map((id: UltimateId) => (
        <li key={id} style={{ ['--c' as string]: ULT_INFO[id].color }}>
          <Icon name={id} size={36} />
          <div>
            <b>{ULT_INFO[id].name}</b>
            <span>{ULT_INFO[id].blurb}</span>
            <small>
              Once every {BALANCE.ultimates[id].cooldownHands} hands · {streetText(BALANCE.ultimates[id].streets)} · unlocks at level{' '}
              {BALANCE.unlockLevels.ultimates[id]}
            </small>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function RulesContent() {
  return (
    <div className="rules">
      <section>
        <h3>A hand of Hold’em</h3>
        <ol className="steps">
          <li>Everyone gets two private cards. Two players post the blinds to start the pot.</li>
          <li>Bet, call, raise, check or fold as the shared cards come out: the flop (3), the turn (1) and the river (1).</li>
          <li>Make the best five-card hand from your two cards plus the five on the table.</li>
          <li>Win the pot at showdown with the best hand, or earlier when everyone else folds.</li>
          <li>Fire, Water, Earth and Wind are just the four suits. Blinds rise every few hands, and the last player with chips wins the match.</li>
        </ol>
      </section>
      <section>
        <h3>Hand rankings, best first</h3>
        <HandRankings />
      </section>
      <section>
        <h3>Energy and power-ups</h3>
        <ul className="bullets">
          <li>
            Your energy bar fills by {BALANCE.energy.perHand} every hand, up to {BALANCE.energy.max}.
          </li>
          <li>Use a power-up on your own turn, before you bet. One power-up per street.</li>
          <li>Nothing can be played once the last river bet is in.</li>
          <li>Everyone sees who used what. Loadouts and energy are public: tap any player to see theirs and play around it.</li>
          <li>Players who are all-in can be peeked at, but their cards can’t be swapped or replaced.</li>
        </ul>
        <PowerList />
      </section>
      <section>
        <h3>Ultimates</h3>
        <p>The strongest effects. Equip one, then wait out its cooldown between uses.</p>
        <UltList />
      </section>
      <section>
        <h3>Pets</h3>
        <ul className="info-list">
          {PET_IDS.map((id) => (
            <li key={id} style={{ ['--c' as string]: PET_INFO[id].color }}>
              <div>
                <b>{PET_INFO[id].name}</b>
                <span>{PET_INFO[id].blurb}</span>
              </div>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3>Rewards</h3>
        <p>
          Every match pays XP for hands played and pots won, plus coins and a chest based on where you finish. Levels unlock new power-ups and
          ultimates. Characters are cosmetic. Chips are play money with no cash value.
        </p>
      </section>
    </div>
  );
}

const SLIDES = [
  {
    title: 'Welcome to Modern Poker',
    body: (
      <>
        <div className="slide-art" aria-hidden="true">
          {parseCards('Af Kw').map((c) => (
            <CardView key={c} card={c} size="md" />
          ))}
          <span className="slide-plus">+</span>
          {(['tide', 'gust', 'shield'] as const).map((id) => (
            <span key={id} className="slide-power" style={{ ['--c' as string]: POWER_INFO[id].color }}>
              <Icon name={id} size={34} />
            </span>
          ))}
        </div>
        <p>It’s Texas Hold’em: two cards for you, five shared on the table, best five-card hand wins.</p>
        <p>The twist: an energy bar, power-ups and ultimates that shake up each match. Poker skill still decides who wins.</p>
      </>
    ),
  },
  { title: 'Which hands win', body: <HandRankings compact /> },
  {
    title: 'Energy and power-ups',
    body: (
      <>
        <p>
          You gain {BALANCE.energy.perHand} energy each hand. On your turn, before betting, spend it on a power-up: peek with Tide, swap a card with
          Gust, block with Shield, and more as you level up.
        </p>
        <p>One power-up per street. Everyone sees what you used, and everyone’s loadout is public, so watch your opponents’ energy.</p>
      </>
    ),
  },
  {
    title: 'Win, level up, unlock',
    body: (
      <>
        <p>Outlast the table as the blinds rise. Better finishes pay more XP, more coins and better chests.</p>
        <p>Spend coins in the shop on new characters and pets, and set your loadout before each match.</p>
      </>
    ),
  },
];

export function TutorialModal() {
  const open = useGame((s) => s.tutorialOpen);
  const setTutorial = useGame((s) => s.setTutorial);
  const [i, setI] = useState(0);
  if (!open) return null;
  const s = SLIDES[i];
  const close = () => {
    setTutorial(false);
    setI(0);
  };
  return (
    <Modal title={s.title} onClose={close} className="tutorial">
      <div className="slide">{s.body}</div>
      <div className="dots" aria-hidden="true">
        {SLIDES.map((_, k) => (
          <span key={k} className={k === i ? 'on' : ''} />
        ))}
      </div>
      <div className="sheet-actions">
        {i > 0 ? (
          <Btn tone="gray" onClick={() => setI(i - 1)}>
            Back
          </Btn>
        ) : (
          <Btn tone="gray" onClick={close}>
            Skip
          </Btn>
        )}
        {i < SLIDES.length - 1 ? (
          <Btn tone="blue" onClick={() => setI(i + 1)}>
            Next
          </Btn>
        ) : (
          <Btn tone="yellow" onClick={close}>
            Let’s play
          </Btn>
        )}
      </div>
    </Modal>
  );
}
