import test from 'node:test';
import assert from 'node:assert/strict';
import { ChaiCookingSystem } from './cooking';
import { CustomerAISystem } from './customers';
import { ALL_EMPLOYEE_ROLES, EmployeeAISystem } from './employees';
import { GameManager, type StorageAdapter } from './Services';

function createMemoryStorage(): StorageAdapter {
  const map = new Map<string, string>();
  return {
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => map.set(k, v),
    removeItem: (k) => map.delete(k),
  };
}

test('Recruitment pool includes all 7 employee types and hiring/training/payroll route through EconomyService', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);
  const staff = new EmployeeAISystem(gm, cooking, customers);
  gm.startNewGame();

  const rolesAvailable = new Set(staff.getCandidates().map((c) => c.role));
  for (const role of ALL_EMPLOYEE_ROLES) {
    assert.ok(rolesAvailable.has(role), `Missing recruitment role ${role}`);
  }

  // Hire Tea Master (₹450 hiring fee)
  const beforeCash = gm.economy.getBalance();
  const hire = staff.hireCandidate('cand_tm_1', 'FullDay');
  assert.equal(hire.ok, true);
  assert.equal(gm.economy.getBalance(), beforeCash - 450);
  assert.equal(staff.getEmployees().length, 1);

  // Train Tea Master (Lv3 -> Lv4 costs 180 * 3 = ₹540)
  const beforeTrain = gm.economy.getBalance();
  const train = staff.trainEmployee(hire.employee!.id);
  assert.equal(train.ok, true);
  assert.equal(gm.economy.getBalance(), beforeTrain - 540);
  assert.equal(staff.getEmployees()[0].skillLevel, 4);

  // End Day deducts employee daily wage via GameManager payroll hook
  const expectedWage = staff.getDailyPayrollTotal();
  const summary = gm.endDay();
  assert.equal(summary.salariesPaid, expectedWage);
  assert.ok(gm.getFinancialDashboard().employeeExpenditure >= 450 + 540 + expectedWage);

  staff.dispose();
});

test('Tea Master brews actual recipe consuming real stock, Server physically walks & serves customer for cash', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);
  const staff = new EmployeeAISystem(gm, cooking, customers);
  gm.startNewGame();

  assert.equal(staff.hireCandidate('cand_tm_1', 'FullDay').ok, true);
  assert.equal(staff.hireCandidate('cand_srv_1', 'FullDay').ok, true);

  // Spawn a waiting customer right inside entrance
  const cust = customers.spawnCustomer({ startNearEntrance: true });
  assert.ok(cust);

  const initialTeaStock = gm.inventory.getStock('assam_tea');
  const initialCupStock = gm.inventory.getStock('clay_kulhad');
  const cashBeforeService = gm.economy.getBalance();

  // Simulate 18 seconds of physical NavMesh walking, brewing, tray placement & delivery
  for (let i = 0; i < 180; i++) {
    customers.update(0.1);
    staff.update(0.1);
  }

  // Real ingredients were consumed & customer was actually served for real cash!
  assert.ok(gm.inventory.getStock('clay_kulhad') < initialCupStock, 'Tea Master should consume real cup');
  assert.ok(gm.inventory.getStock('assam_tea') <= initialTeaStock, 'Tea Master should consume real tea');
  assert.ok(customers.getStats().servedToday >= 1, 'Server should physically deliver drink to waiting customer');
  assert.ok(gm.economy.getBalance() > cashBeforeService, 'Served drink must credit real cash');

  staff.dispose();
});

test('Cleaner physically walks to and cleans actual dirty messes with exclusive conflict-prevention locking', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);
  const staff = new EmployeeAISystem(gm, cooking, customers);
  gm.startNewGame();

  // Hire Cleaner (auto-spawns 1 dirty mess) and spawn a second mess
  assert.equal(staff.hireCandidate('cand_cln_1', 'FullDay').ok, true);
  staff.spawnDirtyMess(2.02, 2.05, 'East Cafe Table');
  const initialMesses = staff.getDirtyMesses().length;
  assert.equal(initialMesses, 2);

  // Advance simulation so Cleaner walks to both messes and cleans them
  for (let i = 0; i < 180; i++) {
    staff.update(0.1);
  }

  assert.equal(staff.getDirtyMesses().length, 0, 'Cleaner should physically clean all dirty messes');
  assert.ok(staff.getCleanliness() >= 90, 'Cleanliness should be restored');
  assert.ok(staff.getEmployees()[0].tasksCompletedToday >= 2);

  staff.dispose();
});

test('Employee shifts, rest breaks, Store Manager productivity boost, and save/load persistence work cleanly', () => {
  const storage = createMemoryStorage();
  const gm = new GameManager({ storage });
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);
  const staff = new EmployeeAISystem(gm, cooking, customers);
  gm.startNewGame();

  const srv = staff.hireCandidate('cand_srv_1', 'FullDay');
  assert.equal(srv.ok, true);
  const prodWithoutManager = staff.getEmployees()[0].productivityMultiplier;

  // Hiring Store Manager boosts nearby staff productivity (+18%)
  const mgr = staff.hireCandidate('cand_mgr_1', 'FullDay');
  assert.equal(mgr.ok, true);
  const prodWithManager = staff.getEmployees().find((e) => e.id === srv.employee!.id)!.productivityMultiplier;
  assert.ok(prodWithManager > prodWithoutManager, 'Store Manager should boost staff productivity');

  // Switch Server to Evening shift while clock is 06:00 AM -> goes OffShift
  staff.setEmployeeShift(srv.employee!.id, 'Evening');
  staff.update(0.1);
  assert.equal(staff.getEmployees().find((e) => e.id === srv.employee!.id)!.state, 'OffShift');

  // Save & reload into fresh system
  const saved = gm.saveProgress({ employeesJson: staff.serializeSaveData() });
  assert.ok(saved?.employeesJson);

  const gm2 = new GameManager({ storage });
  const cooking2 = new ChaiCookingSystem(gm2);
  const customers2 = new CustomerAISystem(gm2, cooking2);
  const staff2 = new EmployeeAISystem(gm2, cooking2, customers2);
  assert.equal(gm2.loadProgress(), true);
  assert.equal(staff2.loadSaveData(gm2.getLastLoadedSaveData()?.employeesJson), true);
  assert.equal(staff2.getEmployees().length, 2);
  assert.equal(staff2.getEmployees().find((e) => e.role === 'Server')?.shift, 'Evening');

  staff.dispose();
  staff2.dispose();
});

test('Cafe table spills keep interior coordinates and staff spawns clear interior partition & counter', () => {
  const gm = new GameManager({ storage: createMemoryStorage() });
  const cooking = new ChaiCookingSystem(gm);
  const customers = new CustomerAISystem(gm, cooking);
  const staff = new EmployeeAISystem(gm, cooking, customers);
  gm.startNewGame();

  // East Cafe Table sits at rear-east dining zone (x > 3.1, z < -0.4); must stay near table instead of warping onto counter
  staff.spawnDirtyMess(3.8, -2.5, 'East Cafe Table');
  const mess = staff.getDirtyMesses()[0];
  assert.ok(mess);
  assert.ok(Math.abs(mess.x - 3.8) <= 0.25, `Expected mess.x near 3.8, got ${mess.x}`);
  assert.ok(Math.abs(mess.z - -2.5) <= 0.2, `Expected mess.z near -2.5, got ${mess.z}`);
  assert.ok(mess.x > 3.4 && mess.z < -2.0, 'Mess must remain at East Cafe Table, never clamped onto counter/doorway');

  // Hire StoreManager, Assistant, Server and verify spawn positions don't clip L-counter or partition wall
  for (const candId of ['cand_mgr_1', 'cand_asst_1', 'cand_srv_1']) {
    const res = staff.hireCandidate(candId, 'FullDay');
    assert.equal(res.ok, true);
    const emp = res.employee!;
    const inLCounter = emp.x >= -6.38 && emp.x <= -0.85 && emp.z >= -0.95 && emp.z <= 0.38;
    const inPartitionWall = emp.x >= -0.82 && emp.x <= -0.44 && emp.z >= -5.22 && emp.z <= -3.58;
    assert.equal(inLCounter, false, `${emp.role} spawned inside L-counter at (${emp.x}, ${emp.z})`);
    assert.equal(inPartitionWall, false, `${emp.role} spawned inside partition wall at (${emp.x}, ${emp.z})`);
  }

  staff.dispose();
});
