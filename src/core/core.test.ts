import test from 'node:test';
import assert from 'node:assert/strict';
import { EventBus } from './EventBus';
import { formatClock12h, GameTimeManager, getDayPhase } from './GameTimeManager';
import { DEFAULT_SHOP_CONFIG } from './ScriptableData';
import { GameManager, type StorageAdapter } from './Services';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

test('EventBus subscribes, publishes, and unsubscribes cleanly without leaks', () => {
  const bus = new EventBus<{ ping: { count: number } }>();
  let received = 0;
  const unsub = bus.subscribe('ping', (p) => {
    received += p.count;
  });

  bus.publish('ping', { count: 3 });
  assert.equal(received, 3);
  assert.equal(bus.listenerCount('ping'), 1);

  unsub();
  bus.publish('ping', { count: 5 });
  assert.equal(received, 3);
  assert.equal(bus.listenerCount('ping'), 0);
});

test('GameTimeManager formats 12h time, computes day phases, and stops at closing hour', () => {
  assert.equal(formatClock12h(6 * 60), '06:00 AM');
  assert.equal(formatClock12h(12 * 60 + 30), '12:30 PM');
  assert.equal(formatClock12h(22 * 60), '10:00 PM');
  assert.equal(getDayPhase(7), 'Morning');
  assert.equal(getDayPhase(14), 'Afternoon');
  assert.equal(getDayPhase(18), 'Evening');
  assert.equal(getDayPhase(21), 'Night');

  const tm = new GameTimeManager(DEFAULT_SHOP_CONFIG);
  assert.equal(tm.getSnapshot().formattedTime, '06:00 AM');
  tm.setTimeScale(15);
  // Advance 0.2s * 15 / 1.5s = 2 game minutes
  const step = tm.advance(0.2);
  assert.equal(step.minuteChanged, true);
  assert.equal(step.reachedClosingTime, false);
  assert.equal(tm.getSnapshot().minute, 2);

  // Skip to closing time (16 hours = 960 mins)
  const closed = tm.skipMinutes(960);
  assert.equal(closed, true);
  assert.equal(tm.getSnapshot().formattedTime, '10:00 PM');
  assert.equal(tm.getSnapshot().isShopOpen, false);

  // After-Hours Free Roam lets time roll seamlessly past 10:00 PM and across midnight
  tm.setAfterHoursMode(true);
  assert.equal(tm.isAfterHoursMode(), true);
  const rolled = tm.skipMinutes(150); // 10:00 PM + 2.5h = 12:30 AM next morning
  assert.equal(rolled, false);
  assert.equal(tm.getSnapshot().formattedTime, '12:30 AM');
  assert.equal(tm.getSnapshot().day, 2);
});

test('GameManager enforces MainMenu -> Playing -> Paused -> GameOver state transitions', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const transitions: string[] = [];
  gm.events.subscribe('gameStateChanged', ({ previous, current }) => {
    transitions.push(`${previous}->${current}`);
  });

  assert.equal(gm.getState(), 'MainMenu');
  gm.resumeOrStart();
  assert.equal(gm.getState(), 'Playing');
  gm.pauseGame();
  assert.equal(gm.getState(), 'Paused');
  gm.resumeGame();
  assert.equal(gm.getState(), 'Playing');

  const summary = gm.endDay();
  assert.equal(gm.getState(), 'GameOver');
  assert.equal(summary.outcome, 'DayComplete');
  assert.equal(summary.rentPaid, DEFAULT_SHOP_CONFIG.dailyRent);

  gm.startNextDay();
  assert.equal(gm.getState(), 'Playing');
  assert.equal(gm.time.getSnapshot().day, 2);
  assert.equal(gm.time.getSnapshot().formattedTime, '06:00 AM');

  assert.deepEqual(transitions, [
    'MainMenu->Playing',
    'Playing->Paused',
    'Paused->Playing',
    'Playing->GameOver',
    'GameOver->Playing',
  ]);
});

test('InventoryService, EconomyService, and ProgressionService coordinate atomically on restock & save/load', () => {
  const storage = createMemoryStorage();
  const gm = new GameManager({ storage });
  gm.resumeOrStart();

  const initialCash = gm.economy.getBalance();
  const initialTea = gm.inventory.getStock('assam_tea');

  const restock = gm.purchaseIngredientPack('assam_tea');
  assert.equal(restock.ok, true);
  assert.equal(gm.inventory.getStock('assam_tea'), initialTea + 10);
  assert.equal(gm.economy.getBalance(), initialCash - 80);
  assert.equal(gm.progression.getSnapshot().xp, 12);

  // Save and restore into a brand new GameManager instance
  const saved = gm.saveProgress();
  assert.ok(saved !== null);

  const gm2 = new GameManager({ storage });
  assert.equal(gm2.loadProgress(), true);
  assert.equal(gm2.economy.getBalance(), initialCash - 80);
  assert.equal(gm2.inventory.getStock('assam_tea'), initialTea + 10);
  assert.equal(gm2.progression.getSnapshot().xp, 12);
});

test('Economy triggers Bankrupt GameOver outcome if cash cannot cover daily rent', () => {
  const gm = new GameManager({
    config: { ...DEFAULT_SHOP_CONFIG, startingCash: 100, dailyRent: 350 },
    storage: createMemoryStorage(),
  });
  gm.resumeOrStart();
  const summary = gm.endDay();
  assert.equal(summary.outcome, 'Bankrupt');
  assert.equal(summary.rentPaid, 100);
  assert.equal(summary.closingCash, 0);
  assert.equal(gm.getState(), 'GameOver');
});
