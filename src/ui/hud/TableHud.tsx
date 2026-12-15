import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { BALANCE, type PowerUpId, type UltimateId } from '../../config/balance';
import { CHARACTER_INFO, PET_INFO, POWER_INFO, ULT_INFO } from '../../engine/content';
import { evaluateHand } from '../../engine/evaluator';
import { legalActions, potTotal } from '../../engine/game';
import { powerOptions } from '../../engine/powers';
import type { Legal, MatchState, Player, PowerOption } from '../../engine/types';
import { ordinal } from '../../meta/progression';
import { bindLabel } from '../../scene/labels';
import { viewport } from '../../scene/viewport';
import { useGame } from '../../state/store';
import { CardView } from '../CardView';
import { Btn, IconBtn, Modal } from '../common';
import { Glyph, Icon } from '../icons';
import { RulesContent } from '../screens/Rules';
import { HUMAN, fmt, shortChips } from '../text';

const infoOf = (id: PowerUpId | UltimateId) =>
  (POWER_INFO as Record<string, { name: string; blurb: string; color: string }>)[id] ?? ULT_INFO[id as UltimateId];

function energyText(e: number): string {
  return Number.isInteger(e) ? String(e) : e.toFixed(1);
}

/** Track an element's height into the shared viewport values (for camera framing). */
function useMeasure(key: 'topPx' | 'dockPx') {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const r = el.getBoundingClientRect();
      viewport[key] = key === 'topPx' ? r.bottom : window.innerHeight - r.top;
      if (key === 'dockPx') document.documentElement.style.setProperty('--dock', `${Math.round(viewport.dockPx)}px`);
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
      viewport[key] = 0;
    };
  }, [key]);
  return ref;
}

// ---------------------------------------------------------------------------

function GameTopBar({ m, onLog, onHelp }: { m: MatchState; onLog: () => void; onHelp: () => void }) {
  const ref = useMeasure('topPx');
  const askLeave = useGame((s) => s.askLeave);
  const sound = useGame((s) => s.save.settings.sound);
  const updateSave = useGame((s) => s.updateSave);
  const per = BALANCE.table.handsPerLevel[m.options.speed];
  const lastLevel = m.level >= BALANCE.table.blindLevels.length - 1;
  const nextAt = (m.level + 1) * per + 1;
  const left = nextAt - m.handNo;
  return (
    <div className="topbar game-top" ref={ref}>
      <IconBtn glyph="close" label="Leave match" onClick={() => askLeave(true)} />
      <div className="pill hand-info">
        <b>Hand {m.handNo}</b>
        <span>
          Blinds {shortChips(m.sb)}/{shortChips(m.bb)}
        </span>
        {!lastLevel && <span className="muted">up in {left}</span>}
      </div>
      <div className="spacer" />
      <IconBtn glyph="log" label="Hand history" onClick={onLog} />
      <IconBtn glyph="help" label="Rules and power-ups" onClick={onHelp} />
      <IconBtn
        glyph={sound ? 'soundOn' : 'soundOff'}
        label={sound ? 'Mute sound' : 'Turn sound on'}
        onClick={() => updateSave((s) => ({ ...s, settings: { ...s.settings, sound: !s.settings.sound } }))}
      />
    </div>
  );
}

function EnergyPips({ value }: { value: number }) {
  const max = BALANCE.energy.max;
  return (
    <div className="pips" aria-label={`Energy ${energyText(value)} of ${max}`}>
      {Array.from({ length: max }, (_, i) => {
        const fill = Math.max(0, Math.min(1, value - i));
        return <span key={i} className="pip" style={{ ['--f' as string]: fill }} />;
      })}
    </div>
  );
}

function statusOf(m: MatchState, p: Player, thinking: number): { text: string; tone: string } | null {
  if (p.out) return { text: `Out · ${ordinal(p.place)}`, tone: 'out' };
  const r = m.result;
  if (r && r.won[p.seat]) return { text: `Wins ${shortChips(r.won[p.seat])}`, tone: 'win' };
  if (r && r.hands[p.seat]) return { text: r.hands[p.seat].short, tone: 'hand' };
  if (thinking === p.seat) return { text: 'Thinking…', tone: 'think' };
  if (p.folded) return { text: 'Folded', tone: 'fold' };
  if (p.allIn) return { text: 'All-in', tone: 'allin' };
  if (!p.lastAct) return null;
  const a = p.lastAct;
  const map: Record<string, string> = {
    check: 'Check',
    call: 'Call',
    bet: `Bet ${shortChips(a.amount)}`,
    raise: `Raise ${shortChips(a.amount)}`,
    allin: 'All-in',
    fold: 'Folded',
  };
  return { text: map[a.kind], tone: a.kind };
}

function Plates({ m, onInfo }: { m: MatchState; onInfo: (seat: number) => void }) {
  const thinking = useGame((s) => s.thinking);
  return (
    <>
      {m.players
        .filter((p) => p.seat !== HUMAN)
        .map((p) => {
          const st = statusOf(m, p, thinking);
          const acting = (thinking === p.seat || m.toAct === p.seat) && m.phase === 'betting';
          return (
            <button
              key={p.seat}
              type="button"
              ref={bindLabel(`plate-${p.seat}`)}
              data-align="bottom"
              className={`plate anchored ${acting ? 'acting' : ''} ${p.folded || p.out ? 'faded' : ''}`}
              style={{ ['--c' as string]: CHARACTER_INFO[p.character].color }}
              onClick={() => onInfo(p.seat)}
              aria-label={`${p.name}: ${fmt(p.stack)} chips, ${energyText(p.energy)} energy${p.shield ? ', shield up' : ''}. Show loadout.`}
            >
              <div className="plate-top">
                <span className="plate-name">{p.name}</span>
                {m.dealer === p.seat && !p.out && <span className="dealer-chip">D</span>}
                {p.shield && <Icon name="shield" size={16} className="plate-shield" />}
              </div>
              {!p.out && (
                <>
                  <div className="plate-stack">
                    <Icon name="chips" size={14} /> {shortChips(p.stack)}
                  </div>
                  <EnergyPips value={p.energy} />
                </>
              )}
              {st && <div className={`plate-status st-${st.tone}`}>{st.text}</div>}
            </button>
          );
        })}
    </>
  );
}

function TableLabels({ m }: { m: MatchState }) {
  const total = m.phase === 'handDone' || m.phase === 'matchOver' ? m.result?.potTotal ?? 0 : potTotal(m);
  const showPot = total > 0 && m.phase !== 'matchOver';
  return (
    <>
      {m.players.map((p) =>
        p.bet > 0 && !p.out ? (
          <div key={p.seat} ref={bindLabel(`bet-${p.seat}`)} className="bet-label anchored">
            {shortChips(p.bet)}
          </div>
        ) : null,
      )}
      {showPot && (
        <div ref={bindLabel('pot')} className="pot-label anchored">
          <Icon name="chips" size={16} /> Pot {fmt(total)}
        </div>
      )}
    </>
  );
}

function Banners() {
  const banners = useGame((s) => s.banners);
  return (
    <div className="banners" aria-live="polite">
      {banners.map((b) => (
        <div key={b.id} className={`banner banner-${b.kind}`} style={{ ['--c' as string]: b.color ?? '#ffd447' }}>
          {b.icon && <Icon name={b.icon} size={40} className="banner-icon" />}
          <div>
            <div className="banner-title">{b.title}</div>
            {b.text && <div className="banner-text">{b.text}</div>}
          </div>
        </div>
      ))}
    </div>
  );
}

// ---------------------------------------------------------------------------
// The dock: your cards, energy, power-ups and betting buttons.
// ---------------------------------------------------------------------------

function niceRound(x: number, step: number): number {
  return Math.round(x / step) * step;
}

function RaisePanel({ m, legal, onClose }: { m: MatchState; legal: Legal; onClose: () => void }) {
  const humanAct = useGame((s) => s.humanAct);
  const pot = potTotal(m);
  const step = Math.max(1, m.sb);
  const clamp = (v: number) => Math.min(legal.maxTo, Math.max(legal.minTo, v));
  const presets = useMemo(() => {
    const list = [
      { label: 'Min', to: legal.minTo },
      { label: '½ Pot', to: clamp(niceRound(m.currentBet + (pot + legal.callAmount) * 0.5, step)) },
      { label: '¾ Pot', to: clamp(niceRound(m.currentBet + (pot + legal.callAmount) * 0.75, step)) },
      { label: 'Pot', to: clamp(niceRound(m.currentBet + pot + legal.callAmount, step)) },
      { label: 'All-in', to: legal.maxTo },
    ];
    return list.filter((p, i) => i === 0 || p.to !== list[i - 1].to || p.label === 'All-in');
  }, [m.currentBet, pot, legal.minTo, legal.maxTo, legal.callAmount]);
  const [amount, setAmount] = useState(presets[1]?.to ?? legal.minTo);
  const allIn = amount >= legal.maxTo;
  const verb = legal.isOpen ? 'Bet' : 'Raise to';
  const confirm = () => {
    humanAct(allIn ? { kind: 'allin' } : { kind: 'raise', to: amount });
    onClose();
  };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        confirm();
      } else if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });
  const bump = (d: number) => setAmount((a) => clamp(a + d * step * (m.bb >= 100 ? 2 : 1)));
  return (
    <div className="raise-panel panel" role="dialog" aria-label="Choose your raise">
      <div className="raise-head">
        <span>{allIn ? 'All-in' : verb}</span>
        <IconBtn glyph="close" label="Cancel raise" onClick={onClose} />
      </div>
      <div className="raise-amount">
        <button type="button" className="step" onClick={() => bump(-1)} aria-label="Less">
          <Glyph name="minus" />
        </button>
        <output>{fmt(amount)}</output>
        <button type="button" className="step" onClick={() => bump(1)} aria-label="More">
          <Glyph name="plus" />
        </button>
      </div>
      <input
        type="range"
        min={legal.minTo}
        max={legal.maxTo}
        step={1}
        value={amount}
        aria-label="Raise amount"
        onChange={(e) => {
          const v = Number(e.target.value);
          setAmount(v >= legal.maxTo ? legal.maxTo : clamp(v <= legal.minTo ? legal.minTo : niceRound(v, step)));
        }}
      />
      <div className="presets">
        {presets.map((p) => (
          <button key={p.label} type="button" className={amount === p.to ? 'on' : ''} onClick={() => setAmount(p.to)}>
            {p.label}
          </button>
        ))}
      </div>
      <Btn tone={allIn ? 'orange' : 'yellow'} big onClick={confirm}>
        {allIn ? `All-in ${fmt(amount)}` : `${verb} ${fmt(amount)}`}
      </Btn>
    </div>
  );
}

function PowerCard({ o, hotkey, onOpen }: { o: PowerOption; hotkey: number; onOpen: () => void }) {
  const info = infoOf(o.id);
  return (
    <button
      type="button"
      className={`power-card ${o.usable ? 'ready' : 'off'}`}
      style={{ ['--c' as string]: info.color }}
      onClick={onOpen}
      aria-label={`${info.name}, costs ${o.cost} energy. ${o.usable ? 'Ready to use' : o.reason}`}
    >
      <Icon name={o.id} size={34} />
      <span className="power-name">{info.name}</span>
      <span className="power-cost">
        <Icon name="energy" size={13} />
        {o.cost}
      </span>
      <kbd>{hotkey}</kbd>
    </button>
  );
}

function UltButton({ o, onOpen }: { o: PowerOption; onOpen: () => void }) {
  const info = infoOf(o.id);
  const total = BALANCE.ultimates[o.id as UltimateId].cooldownHands;
  const pct = o.cooldownLeft > 0 ? 1 - o.cooldownLeft / Math.max(total, o.cooldownLeft) : 1;
  return (
    <button
      type="button"
      className={`ult ${o.usable ? 'ready' : 'off'} ${o.cooldownLeft === 0 ? 'charged' : ''}`}
      style={{ ['--c' as string]: info.color, ['--p' as string]: pct }}
      onClick={onOpen}
      aria-label={`Ultimate ${info.name}. ${o.usable ? 'Ready to use' : o.reason}`}
    >
      <span className="ult-ring" />
      <Icon name={o.id} size={34} />
      <span className="ult-label">{o.cooldownLeft > 0 ? o.cooldownLeft : 'ULT'}</span>
      <kbd>4</kbd>
    </button>
  );
}

function PowerSheet({ m, id, onClose }: { m: MatchState; id: PowerUpId | UltimateId; onClose: () => void }) {
  const humanPower = useGame((s) => s.humanPower);
  const o = powerOptions(m, HUMAN).find((x) => x.id === id);
  const me = m.players[HUMAN];
  const [target, setTarget] = useState<number | null>(null);
  const [card, setCard] = useState<number | null>(null);
  if (!o) return null;
  const info = infoOf(id);
  const ready = o.usable && (!o.needsTarget || target !== null) && (!o.needsCard || card !== null);
  const randomTarget = id === 'swapHands' || id === 'mulliganCurse';
  const use = () => {
    humanPower({ id, target: target ?? undefined, cardIndex: card ?? undefined });
    onClose();
  };
  return (
    <Modal
      onClose={onClose}
      className="power-sheet"
      title={
        <span className="sheet-title" style={{ ['--c' as string]: info.color }}>
          <Icon name={id} size={36} /> {info.name}
        </span>
      }
    >
      <p className="sheet-blurb">{info.blurb}</p>
      <p className="sheet-meta">
        {o.ult ? (
          <>Ultimate · usable once every {BALANCE.ultimates[id as UltimateId].cooldownHands} hands</>
        ) : (
          <>
            Costs <b>{o.cost}</b> energy · you have <b>{energyText(me.energy)}</b> · one power-up per street
          </>
        )}
      </p>
      {(id === 'fire' || id === 'earthquake') && <p className="sheet-note">Everyone who already acted this street gets to act again.</p>}
      {randomTarget && o.usable && (
        <p className="sheet-note">Hits one of: {o.targets.map((t) => m.players[t].name).join(', ')}. All-in players are safe.</p>
      )}
      {!o.usable && <p className="sheet-reason">{o.reason}</p>}
      {o.usable && o.needsTarget && (
        <div className="choice-list" role="radiogroup" aria-label="Pick a target">
          {o.targets.map((seat) => {
            const t = m.players[seat];
            return (
              <button key={seat} type="button" role="radio" aria-checked={target === seat} className={target === seat ? 'on' : ''} onClick={() => setTarget(seat)}>
                <span className="choice-name">{t.name}</span>
                <span className="choice-meta">
                  {t.shield ? 'Shield up: will block it' : t.allIn ? 'All-in' : `${shortChips(t.stack)} chips`}
                </span>
              </button>
            );
          })}
        </div>
      )}
      {o.usable && o.needsCard && (
        <div className="card-pick" role="radiogroup" aria-label="Pick the card to swap">
          {me.hole.map((c, i) => (
            <button key={c} type="button" role="radio" aria-checked={card === i} className={card === i ? 'on' : ''} onClick={() => setCard(i)}>
              <CardView card={c} size="md" />
            </button>
          ))}
        </div>
      )}
      <div className="sheet-actions">
        <Btn tone="gray" onClick={onClose}>
          {o.usable ? 'Cancel' : 'Close'}
        </Btn>
        {o.usable && (
          <Btn tone="purple" disabled={!ready} onClick={use}>
            Use {info.name}
          </Btn>
        )}
      </div>
    </Modal>
  );
}

function Dock({ m }: { m: MatchState }) {
  const ref = useMeasure('dockPx');
  const me = m.players[HUMAN];
  const humanAct = useGame((s) => s.humanAct);
  const thinking = useGame((s) => s.thinking);
  const skipping = useGame((s) => s.skipping);
  const skipHand = useGame((s) => s.skipHand);
  const myTurn = m.phase === 'betting' && m.toAct === HUMAN;
  const legal = legalActions(m, HUMAN);
  const options = powerOptions(m, HUMAN);
  const powers = options.filter((o) => !o.ult);
  const ult = options.find((o) => o.ult);
  const [raiseOpen, setRaiseOpen] = useState(false);
  const [sheet, setSheet] = useState<PowerUpId | UltimateId | null>(null);

  useEffect(() => {
    if (!myTurn) setRaiseOpen(false);
  }, [myTurn]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return;
      if (document.querySelector('.modal-backdrop')) return;
      const k = e.key.toLowerCase();
      if (k >= '1' && k <= '3' && powers[Number(k) - 1]) setSheet(powers[Number(k) - 1].id);
      else if ((k === '4' || k === 'u') && ult) setSheet(ult.id);
      if (!myTurn || raiseOpen) return;
      if (k === 'f' && legal.canFold) humanAct({ kind: 'fold' });
      else if (k === 'c' || k === 'k') humanAct(legal.canCheck ? { kind: 'check' } : { kind: 'call' });
      else if ((k === 'r' || k === 'b') && legal.canRaise) setRaiseOpen(true);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const hand = me.hole.length ? evaluateHand([...me.hole, ...m.board]) : null;
  const winningCards = new Set<number>();
  if (m.result && !m.result.uncontested && m.result.won[HUMAN] && m.result.hands[HUMAN]) {
    for (const c of m.result.hands[HUMAN].best) winningCards.add(c);
  }

  let waiting = '';
  if (me.out) waiting = 'You’re out of chips';
  else if (m.phase === 'handDone' || m.phase === 'matchOver') waiting = m.result?.won[HUMAN] ? 'Nice hand!' : 'Next hand coming up…';
  else if (me.folded) waiting = 'You folded this hand';
  else if (me.allIn) waiting = 'You’re all-in. Good luck!';
  else if (m.phase === 'betting' && thinking >= 0) waiting = `${m.players[thinking].name} is thinking…`;
  else if (m.phase !== 'betting') waiting = 'Dealing…';

  const callAll = legal.canCall && legal.callAmount >= me.stack;
  const boardWin = new Set<number>();
  if (m.result && !m.result.uncontested) {
    const first = m.result.pots[0]?.winners[0];
    if (first !== undefined) for (const c of m.result.hands[first]?.best ?? []) boardWin.add(c);
  }
  const potShown = m.phase === 'handDone' || m.phase === 'matchOver' ? m.result?.potTotal ?? 0 : potTotal(m);

  return (
    <div className={`dock ${myTurn ? 'my-turn' : ''}`} ref={ref}>
      {/* Phones: the shared cards and pot, large enough to read. */}
      <div className="board-strip" aria-label="Cards on the table">
        <div className="bs-cards">
          {[0, 1, 2, 3, 4].map((i) =>
            m.board[i] !== undefined ? (
              <CardView key={m.board[i]} card={m.board[i]} size="sm" glow={boardWin.has(m.board[i]) ? 'gold' : null} />
            ) : (
              <div key={`slot${i}`} className="card card-sm card-slot" aria-hidden="true" />
            ),
          )}
        </div>
        <div className="bs-pot">
          <Icon name="chips" size={16} /> {fmt(potShown)}
        </div>
      </div>
      <div className="dock-hand">
        <div className="dock-cards">
          {me.hole.length ? (
            me.hole.map((c) => <CardView key={c} card={c} size="lg" glow={winningCards.has(c) ? 'gold' : null} dim={me.folded} />)
          ) : (
            <>
              <CardView card={null} size="lg" />
              <CardView card={null} size="lg" />
            </>
          )}
        </div>
        <div className="dock-meta">
          <div className="hand-name">{hand && !me.out ? hand.name : '—'}</div>
          <div className="my-stack">
            <Icon name="chips" size={18} />
            <b>{fmt(me.stack)}</b>
            {me.shield && <Icon name="shield" size={18} className="my-shield" />}
          </div>
        </div>
      </div>

      <div className="dock-powers">
        <div className="energy">
          <Icon name="energy" size={26} className="energy-drop" />
          <div className="energy-bar" aria-label={`Energy ${energyText(me.energy)} of ${BALANCE.energy.max}`}>
            {Array.from({ length: BALANCE.energy.max }, (_, i) => (
              <span key={i} className="seg" style={{ ['--f' as string]: Math.max(0, Math.min(1, me.energy - i)) }} />
            ))}
          </div>
          <span className="energy-num">{energyText(me.energy)}</span>
        </div>
        <div className="power-row">
          {powers.map((o, i) => (
            <PowerCard key={o.id} o={o} hotkey={i + 1} onOpen={() => setSheet(o.id)} />
          ))}
          {ult && <UltButton o={ult} onOpen={() => setSheet(ult.id)} />}
        </div>
      </div>

      <div className="dock-actions">
        {myTurn ? (
          <div className="actions">
            <Btn tone="red" disabled={!legal.canFold} onClick={() => humanAct({ kind: 'fold' })} title="Fold (F)">
              Fold
            </Btn>
            {legal.canCheck ? (
              <Btn tone="blue" onClick={() => humanAct({ kind: 'check' })} title="Check (C)">
                Check
              </Btn>
            ) : (
              <Btn tone={callAll ? 'orange' : 'green'} onClick={() => humanAct({ kind: 'call' })} title="Call (C)">
                {callAll ? 'All-in' : 'Call'} <small>{fmt(legal.callAmount)}</small>
              </Btn>
            )}
            <Btn tone="yellow" disabled={!legal.canRaise} onClick={() => setRaiseOpen(true)} title="Bet or raise (R)">
              {legal.isOpen ? 'Bet' : 'Raise'}
            </Btn>
          </div>
        ) : (
          <div className="waiting">
            {waiting}
            {me.folded && !me.out && m.phase !== 'handDone' && skipping !== m.handNo && (
              <Btn small tone="blue" className="skip-btn" onClick={skipHand}>
                Skip ahead
              </Btn>
            )}
          </div>
        )}
        {raiseOpen && myTurn && <RaisePanel m={m} legal={legal} onClose={() => setRaiseOpen(false)} />}
      </div>
      {sheet && <PowerSheet m={m} id={sheet} onClose={() => setSheet(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function PlayerInfo({ m, seat, onClose }: { m: MatchState; seat: number; onClose: () => void }) {
  const p = m.players[seat];
  const me = m.players[HUMAN];
  const known = me.knows[seat] ?? [];
  const cooldown = Math.max(0, p.ultReadyHand - m.handNo);
  return (
    <Modal title={p.name} onClose={onClose} className="player-info">
      <p className="pi-sub">
        {CHARACTER_INFO[p.character].name}
        {p.pet ? ` with ${PET_INFO[p.pet].name}` : ''} · {p.out ? `out in ${ordinal(p.place)}` : `${fmt(p.stack)} chips`}
      </p>
      {!p.out && (
        <div className="pi-row">
          <span>Energy</span>
          <EnergyPips value={p.energy} />
          <b>{energyText(p.energy)}</b>
          {p.shield && (
            <span className="tag tag-shield">
              <Icon name="shield" size={16} /> Shield up
            </span>
          )}
        </div>
      )}
      <h3>Power-ups</h3>
      <ul className="pi-list">
        {p.powerUps.map((id) => (
          <li key={id} style={{ ['--c' as string]: POWER_INFO[id].color }}>
            <Icon name={id} size={30} />
            <div>
              <b>
                {POWER_INFO[id].name} <span className="cost">{BALANCE.powerUps[id].cost} energy</span>
              </b>
              <span>{POWER_INFO[id].blurb}</span>
            </div>
          </li>
        ))}
      </ul>
      {p.ultimate && (
        <>
          <h3>Ultimate</h3>
          <ul className="pi-list">
            <li style={{ ['--c' as string]: ULT_INFO[p.ultimate].color }}>
              <Icon name={p.ultimate} size={30} />
              <div>
                <b>
                  {ULT_INFO[p.ultimate].name} <span className="cost">{cooldown > 0 ? `ready in ${cooldown}` : 'ready'}</span>
                </b>
                <span>{ULT_INFO[p.ultimate].blurb}</span>
              </div>
            </li>
          </ul>
        </>
      )}
      {p.pet && (
        <>
          <h3>Pet</h3>
          <p className="pi-pet">
            <b>{PET_INFO[p.pet].name}:</b> {PET_INFO[p.pet].blurb}
            {p.pet === 'bulldog' && <> ({p.bulldogBlocks > 0 ? 'block ready' : 'block used'})</>}
          </p>
        </>
      )}
      {known.length > 0 && !p.folded && (
        <>
          <h3>Cards you’ve seen</h3>
          <div className="pi-cards">
            {known.map((c) => (
              <CardView key={c} card={c} size="sm" glow="peek" />
            ))}
          </div>
        </>
      )}
    </Modal>
  );
}

function LogPanel({ onClose }: { onClose: () => void }) {
  const log = useGame((s) => s.log);
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    end.current?.scrollIntoView({ block: 'end' });
  }, [log.length]);
  return (
    <aside className="log-panel panel" aria-label="Hand history">
      <div className="log-head">
        <h2>Hand history</h2>
        <IconBtn glyph="close" label="Close history" onClick={onClose} />
      </div>
      <div className="log-lines">
        {log.map((l) => (
          <div key={l.id} className={`log-line ${l.tone ? `log-${l.tone}` : ''}`}>
            {l.text}
          </div>
        ))}
        <div ref={end} />
      </div>
    </aside>
  );
}

function LeaveConfirm() {
  const open = useGame((s) => s.confirmLeave);
  const askLeave = useGame((s) => s.askLeave);
  const leave = useGame((s) => s.leaveMatch);
  const live = useGame((s) => s.matchLive);
  if (!open) return null;
  return (
    <Modal title="Leave this match?" onClose={() => askLeave(false)}>
      <p>{live ? 'You’ll forfeit the placement reward and chest, but you keep the XP from hands you played.' : 'Head back to the menu.'}</p>
      <div className="sheet-actions">
        <Btn tone="blue" onClick={() => askLeave(false)}>
          Keep playing
        </Btn>
        <Btn tone="red" onClick={leave}>
          Leave
        </Btn>
      </div>
    </Modal>
  );
}

export function TableHud() {
  const m = useGame((s) => s.match);
  const live = useGame((s) => s.matchLive);
  const screen = useGame((s) => s.screen);
  const [info, setInfo] = useState<number | null>(null);
  const [logOpen, setLogOpen] = useState(false);
  const [rulesOpen, setRulesOpen] = useState(false);
  if (!m) return null;
  return (
    <div className={`hud ${screen === 'results' ? 'hud-dim' : ''}`}>
      {screen === 'game' && <GameTopBar m={m} onLog={() => setLogOpen((v) => !v)} onHelp={() => setRulesOpen(true)} />}
      <Plates m={m} onInfo={setInfo} />
      <TableLabels m={m} />
      {screen === 'game' && <Banners />}
      {live && screen === 'game' && <Dock m={m} />}
      {logOpen && <LogPanel onClose={() => setLogOpen(false)} />}
      {info !== null && <PlayerInfo m={m} seat={info} onClose={() => setInfo(null)} />}
      {rulesOpen && (
        <Modal title="How to play" wide onClose={() => setRulesOpen(false)}>
          <RulesContent />
        </Modal>
      )}
      <LeaveConfirm />
    </div>
  );
}
