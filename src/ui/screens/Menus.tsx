import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { unlockAudio } from '../../audio/sfx';
import { BALANCE, type CharacterId, type PetId, type PowerUpId, type UltimateId } from '../../config/balance';
import { CHARACTER_IDS, CHARACTER_INFO, PET_IDS, PET_INFO, POWER_INFO, ULT_INFO } from '../../engine/content';
import { CATEGORY_NAMES } from '../../engine/evaluator';
import { POWER_UP_IDS, ULTIMATE_IDS } from '../../engine/powers';
import { canBuyChest, chestOdds, owns, priceOf, type ShopItem } from '../../meta/progression';
import { viewport } from '../../scene/viewport';
import { useGame, type Screen } from '../../state/store';
import { Btn, Currency, IconBtn, LevelBadge, Modal, Segmented, Toggle } from '../common';
import { Glyph, Icon } from '../icons';
import { PetPortrait, Portrait } from '../portraits';
import { fmt } from '../text';
import { RulesContent } from './Rules';

// ---------------------------------------------------------------------------
// Home
// ---------------------------------------------------------------------------

function Home() {
  const save = useGame((s) => s.save);
  const updateSave = useGame((s) => s.updateSave);
  const startMatch = useGame((s) => s.startMatch);
  const setTable = (patch: Partial<typeof save.table>) => updateSave((s) => ({ ...s, table: { ...s.table, ...patch } }));
  const st = save.stats;
  return (
    <div className="home">
      <h1 className="logo" aria-label="Modern Poker">
        <span>Modern</span>
        <span>Poker</span>
      </h1>
      <div className="home-bottom">
        <div className="table-setup panel">
          <div className="setup-row">
            <span className="setup-label">Players</span>
            <Segmented
              label="Players at the table"
              value={save.table.size}
              options={[2, 3, 4, 5, 6].map((n) => ({ value: n, label: String(n) }))}
              onChange={(size) => setTable({ size })}
            />
          </div>
          <div className="setup-row">
            <span className="setup-label">Blinds</span>
            <Segmented
              label="Blind speed"
              value={save.table.speed}
              options={[
                { value: 'normal', label: 'Normal' },
                { value: 'turbo', label: 'Turbo' },
              ]}
              onChange={(speed) => setTable({ speed })}
            />
          </div>
          <div className="setup-row">
            <span className="setup-label">Bots</span>
            <Segmented
              label="Bot difficulty"
              value={save.table.bots}
              options={[
                { value: 'easy', label: 'Easy' },
                { value: 'normal', label: 'Normal' },
                { value: 'hard', label: 'Hard' },
              ]}
              onChange={(bots) => setTable({ bots })}
            />
          </div>
        </div>
        <Btn
          tone="yellow"
          big
          className="battle-btn"
          onClick={() => {
            unlockAudio();
            startMatch();
          }}
        >
          Battle!
        </Btn>
        {st.matches > 0 && (
          <p className="home-record">
            {st.wins} {st.wins === 1 ? 'win' : 'wins'} in {st.matches} {st.matches === 1 ? 'match' : 'matches'}
            {st.biggestPot > 0 && <> · biggest pot {fmt(st.biggestPot)}</>}
            {st.bestHand >= 0 && <> · best hand {CATEGORY_NAMES[st.bestHand >> 20]}</>}
          </p>
        )}
      </div>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Loadout
// ---------------------------------------------------------------------------

function Loadout() {
  const save = useGame((s) => s.save);
  const updateSave = useGame((s) => s.updateSave);
  const go = useGame((s) => s.go);
  const showToast = useGame((s) => s.showToast);
  const [slot, setSlot] = useState(0);
  const lo = save.loadout;

  useEffect(() => {
    if (save.flags.newUnlocks.length) updateSave((s) => ({ ...s, flags: { ...s.flags, newUnlocks: [] } }));
    // Only clear once, when the screen opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setLo = (patch: Partial<typeof lo>) => updateSave((s) => ({ ...s, loadout: { ...s.loadout, ...patch } }));

  const pickPower = (id: PowerUpId) => {
    const lvl = BALANCE.unlockLevels.powerUps[id];
    if (lvl > save.level) {
      showToast(`${POWER_INFO[id].name} unlocks at level ${lvl}`);
      return;
    }
    const next = lo.powerUps.slice();
    const at = next.indexOf(id);
    if (at >= 0) {
      setSlot(at);
      return;
    }
    next[slot] = id;
    setLo({ powerUps: next });
    setSlot((slot + 1) % BALANCE.loadoutSize);
  };

  return (
    <div className="screen-panel panel loadout">
      <h2>Loadout</h2>

      <section>
        <h3>Character</h3>
        <div className="tile-grid">
          {CHARACTER_IDS.map((id: CharacterId) => {
            const have = save.owned.characters.includes(id);
            const on = lo.character === id;
            return (
              <button
                key={id}
                type="button"
                className={`tile ${on ? 'on' : ''} ${have ? '' : 'locked'}`}
                aria-pressed={on}
                onClick={() => (have ? setLo({ character: id }) : go('shop'))}
              >
                <Portrait kind={id} size={58} />
                <span className="tile-name">{CHARACTER_INFO[id].name}</span>
                {!have && (
                  <span className="tile-price">
                    <Icon name="coin" size={14} /> {fmt(BALANCE.shop.characters[id])}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <p className="hint">Characters are cosmetic: they never change the cards.</p>
      </section>

      <section>
        <h3>Pet</h3>
        <div className="tile-grid">
          {PET_IDS.map((id: PetId) => {
            const have = save.owned.pets.includes(id);
            const on = lo.pet === id;
            return (
              <button
                key={id}
                type="button"
                className={`tile ${on ? 'on' : ''} ${have ? '' : 'locked'}`}
                aria-pressed={on}
                onClick={() => (have ? setLo({ pet: on ? null : id }) : go('shop'))}
              >
                <PetPortrait kind={id} size={52} />
                <span className="tile-name">{PET_INFO[id].name}</span>
                <span className="tile-desc">{PET_INFO[id].blurb}</span>
                {!have && (
                  <span className="tile-price">
                    <Icon name="coin" size={14} /> {fmt(BALANCE.shop.pets[id])}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h3>Power-ups</h3>
        <div className="slots" role="radiogroup" aria-label="Loadout slots">
          {lo.powerUps.map((id, i) => (
            <button
              key={i}
              type="button"
              role="radio"
              aria-checked={slot === i}
              className={`slot ${slot === i ? 'on' : ''}`}
              style={{ ['--c' as string]: POWER_INFO[id].color }}
              onClick={() => setSlot(i)}
            >
              <Icon name={id} size={36} />
              <span>{POWER_INFO[id].name}</span>
            </button>
          ))}
        </div>
        <p className="hint">Pick a slot, then tap a power-up to put it there.</p>
        <div className="tile-grid">
          {POWER_UP_IDS.map((id: PowerUpId) => {
            const lvl = BALANCE.unlockLevels.powerUps[id];
            const locked = lvl > save.level;
            const on = lo.powerUps.includes(id);
            return (
              <button
                key={id}
                type="button"
                className={`tile power-tile ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}
                style={{ ['--c' as string]: POWER_INFO[id].color }}
                onClick={() => pickPower(id)}
              >
                <Icon name={locked ? 'lock' : id} size={36} />
                <span className="tile-name">{POWER_INFO[id].name}</span>
                <span className="tile-desc">{POWER_INFO[id].blurb}</span>
                <span className="tile-price">{locked ? `Level ${lvl}` : `${BALANCE.powerUps[id].cost} energy`}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section>
        <h3>Ultimate</h3>
        <div className="tile-grid">
          {ULTIMATE_IDS.map((id: UltimateId) => {
            const lvl = BALANCE.unlockLevels.ultimates[id];
            const locked = lvl > save.level;
            const on = lo.ultimate === id;
            return (
              <button
                key={id}
                type="button"
                className={`tile power-tile ${on ? 'on' : ''} ${locked ? 'locked' : ''}`}
                style={{ ['--c' as string]: ULT_INFO[id].color }}
                onClick={() => (locked ? showToast(`${ULT_INFO[id].name} unlocks at level ${lvl}`) : setLo({ ultimate: id }))}
              >
                <Icon name={locked ? 'lock' : id} size={36} />
                <span className="tile-name">{ULT_INFO[id].name}</span>
                <span className="tile-desc">{ULT_INFO[id].blurb}</span>
                <span className="tile-price">{locked ? `Level ${lvl}` : `Every ${BALANCE.ultimates[id].cooldownHands} hands`}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shop
// ---------------------------------------------------------------------------

function ShopTile({ item }: { item: ShopItem }) {
  const save = useGame((s) => s.save);
  const buy = useGame((s) => s.buy);
  const updateSave = useGame((s) => s.updateSave);
  const have = owns(save, item);
  const price = priceOf(item);
  const info = item.kind === 'character' ? CHARACTER_INFO[item.id] : PET_INFO[item.id];
  const equipped = item.kind === 'character' ? save.loadout.character === item.id : save.loadout.pet === item.id;
  return (
    <div className={`tile shop-tile ${have ? 'owned' : ''}`}>
      {item.kind === 'character' ? <Portrait kind={item.id} size={64} /> : <PetPortrait kind={item.id} size={56} />}
      <span className="tile-name">{info.name}</span>
      <span className="tile-desc">{info.blurb}</span>
      {have ? (
        equipped ? (
          <span className="owned-tag">Equipped</span>
        ) : (
          <Btn
            small
            tone="blue"
            onClick={() =>
              updateSave((s) => ({
                ...s,
                loadout: item.kind === 'character' ? { ...s.loadout, character: item.id } : { ...s.loadout, pet: item.id },
              }))
            }
          >
            Equip
          </Btn>
        )
      ) : (
        <Btn small tone="green" disabled={save.coins < price} onClick={() => buy(item)}>
          <Icon name="coin" size={16} /> {fmt(price)}
        </Btn>
      )}
    </div>
  );
}

function Shop() {
  const save = useGame((s) => s.save);
  const buyChest = useGame((s) => s.buyChest);
  const [odds, setOdds] = useState<'silver' | 'gold' | 'magic' | null>(null);
  const chests: { id: 'silver' | 'gold' | 'magic'; name: string; color: string }[] = [
    { id: 'silver', name: 'Silver Chest', color: '#c7d2e0' },
    { id: 'gold', name: 'Gold Chest', color: '#f5b700' },
    { id: 'magic', name: 'Magic Chest', color: '#d946ef' },
  ];
  return (
    <div className="screen-panel panel shop">
      <h2>Shop</h2>
      <section>
        <h3>Chests</h3>
        <div className="tile-grid chests">
          {chests.map((c) => {
            const price = BALANCE.shop.chests[c.id];
            return (
              <div key={c.id} className="tile chest-tile" style={{ ['--c' as string]: c.color }}>
                <Icon name="chest" size={64} className="chest-icon" />
                <span className="tile-name">{c.name}</span>
                <button type="button" className="link" onClick={() => setOdds(c.id)}>
                  What’s inside?
                </button>
                <Btn small tone={price.gems ? 'purple' : 'green'} disabled={!canBuyChest(save, c.id)} onClick={() => buyChest(c.id)}>
                  <Icon name={price.gems ? 'gem' : 'coin'} size={16} /> {price.gems || price.coins}
                </Btn>
              </div>
            );
          })}
        </div>
      </section>
      <section>
        <h3>Characters</h3>
        <div className="tile-grid">
          {CHARACTER_IDS.map((id) => (
            <ShopTile key={id} item={{ kind: 'character', id }} />
          ))}
        </div>
      </section>
      <section>
        <h3>Pets</h3>
        <div className="tile-grid">
          {PET_IDS.map((id) => (
            <ShopTile key={id} item={{ kind: 'pet', id }} />
          ))}
        </div>
      </section>
      <p className="fine-print">Coins and gems are earned by playing. Nothing here costs real money, and chips have no cash value.</p>
      {odds && (
        <Modal title={`${chests.find((c) => c.id === odds)!.name} odds`} onClose={() => setOdds(null)}>
          <ul className="bullets">
            {chestOdds(odds).map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </Modal>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

function Settings() {
  const save = useGame((s) => s.save);
  const cloud = useGame((s) => s.cloud);
  const updateSave = useGame((s) => s.updateSave);
  const setTutorial = useGame((s) => s.setTutorial);
  const resetProgress = useGame((s) => s.resetProgress);
  const confirmReset = useGame((s) => s.confirmReset);
  const [name, setName] = useState(save.name);
  const set = (patch: Partial<typeof save.settings>) => updateSave((s) => ({ ...s, settings: { ...s.settings, ...patch } }));
  const cloudText: Record<string, string> = {
    on: 'Progress is saved to your account and follows you to other devices.',
    connecting: 'Connecting to your saved progress…',
    error: 'Progress is saved in this browser only right now.',
    off: 'Progress is saved in this browser.',
  };
  return (
    <div className="screen-panel panel settings">
      <h2>Settings</h2>
      <label className="field">
        <span>Your name</span>
        <input
          type="text"
          value={name}
          maxLength={16}
          onChange={(e) => setName(e.target.value)}
          onBlur={() => updateSave((s) => ({ ...s, name: name.trim() || 'You' }))}
          onKeyDown={(e) => e.key === 'Enter' && (e.target as HTMLInputElement).blur()}
        />
      </label>
      <Toggle label="Sound effects" on={save.settings.sound} onChange={(sound) => set({ sound })} />
      <Toggle label="Fast game speed" on={save.settings.fast} onChange={(fast) => set({ fast })} />
      <Toggle label="Reduce motion (no camera shake)" on={save.settings.reduceMotion} onChange={(reduceMotion) => set({ reduceMotion })} />
      <div className="settings-row">
        <Btn tone="blue" onClick={() => setTutorial(true)}>
          Show the tutorial
        </Btn>
      </div>
      <p className="cloud-line">
        <Glyph name="cloud" size={18} /> {cloudText[cloud]}
      </p>
      <div className="settings-row">
        <Btn tone="red" onClick={() => resetProgress(false)}>
          Reset progress
        </Btn>
      </div>
      <p className="fine-print">
        Modern Poker v1.0 · Play-money poker for fun. Keyboard: F fold, C check or call, R raise, 1–3 power-ups, 4 ultimate.
      </p>
      {confirmReset && (
        <Modal title="Reset all progress?" onClose={() => useGame.setState({ confirmReset: false })}>
          <p>Your level, coins, gems, characters and pets go back to the start. This can’t be undone.</p>
          <div className="sheet-actions">
            <Btn tone="blue" onClick={() => useGame.setState({ confirmReset: false })}>
              Keep my progress
            </Btn>
            <Btn tone="red" onClick={() => resetProgress(true)}>
              Reset
            </Btn>
          </div>
        </Modal>
      )}
    </div>
  );
}

function RulesScreen() {
  return (
    <div className="screen-panel panel">
      <h2>How to play</h2>
      <RulesContent />
    </div>
  );
}

// ---------------------------------------------------------------------------
// Shell: top bar, content and bottom navigation
// ---------------------------------------------------------------------------

const NAV: { screen: Screen; label: string; glyph: string }[] = [
  { screen: 'shop', label: 'Shop', glyph: 'shop' },
  { screen: 'loadout', label: 'Loadout', glyph: 'deck' },
  { screen: 'home', label: 'Battle', glyph: 'swords' },
  { screen: 'rules', label: 'Rules', glyph: 'book' },
];

export function MenuShell() {
  const screen = useGame((s) => s.screen);
  const go = useGame((s) => s.go);
  const save = useGame((s) => s.save);
  const topRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);

  // Tell the camera which part of the screen is free, so the hero stays visible.
  useLayoutEffect(() => {
    const update = () => {
      const H = window.innerHeight;
      const W = window.innerWidth;
      viewport.topPx = topRef.current?.getBoundingClientRect().bottom ?? 0;
      const navTop = navRef.current?.getBoundingClientRect().top ?? H;
      const homeBottom = document.querySelector('.home-bottom');
      const panel = document.querySelector('.screen-panel');
      viewport.sidePx = 0;
      viewport.menuDockPx = H - navTop;
      document.documentElement.style.setProperty('--dock', `${Math.round(H - navTop)}px`);
      if (screen === 'home' && homeBottom) {
        viewport.menuDockPx = H - homeBottom.getBoundingClientRect().top;
        const logo = document.querySelector('.logo');
        if (logo) viewport.topPx = Math.max(viewport.topPx, logo.getBoundingClientRect().bottom - 10);
      } else if (panel) {
        const r = panel.getBoundingClientRect();
        if (r.left > W * 0.3) viewport.sidePx = W - r.left + 12;
        else viewport.menuDockPx = H - Math.max(r.top, H * 0.4);
      }
    };
    update();
    const ro = new ResizeObserver(update);
    for (const el of [topRef.current, navRef.current, document.querySelector('.home-bottom'), document.querySelector('.screen-panel'), document.querySelector('.logo')]) {
      if (el) ro.observe(el);
    }
    window.addEventListener('resize', update);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', update);
      viewport.sidePx = 0;
    };
  }, [screen]);

  return (
    <div className={`menu screen-${screen}`}>
      <div className="topbar menu-top" ref={topRef}>
        <LevelBadge />
        <div className="spacer" />
        <Currency kind="coin" value={save.coins} />
        <Currency kind="gem" value={save.gems} />
        <IconBtn glyph="gear" label="Settings" onClick={() => go(screen === 'settings' ? 'home' : 'settings')} active={screen === 'settings'} />
      </div>
      <main className="menu-main">
        {screen === 'home' && <Home />}
        {screen === 'loadout' && <Loadout />}
        {screen === 'shop' && <Shop />}
        {screen === 'rules' && <RulesScreen />}
        {screen === 'settings' && <Settings />}
      </main>
      <nav className="bottom-nav" ref={navRef} aria-label="Main">
        {NAV.map((n) => (
          <button
            key={n.screen}
            type="button"
            className={`nav-btn ${screen === n.screen ? 'on' : ''} ${n.screen === 'home' ? 'nav-battle' : ''}`}
            aria-current={screen === n.screen ? 'page' : undefined}
            onClick={() => {
              unlockAudio();
              go(n.screen);
            }}
          >
            <Glyph name={n.glyph} size={26} />
            <span>{n.label}</span>
            {n.screen === 'loadout' && save.flags.newUnlocks.length > 0 && <span className="badge-new">New</span>}
          </button>
        ))}
      </nav>
    </div>
  );
}

