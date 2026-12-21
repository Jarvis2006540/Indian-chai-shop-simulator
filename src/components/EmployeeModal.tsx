import React, { useState } from 'react';
import type { CityWorldSystem, DistrictId } from '../core/cityWorld';
import {
  ALL_EMPLOYEE_ROLES,
  EMPLOYEE_ROLES,
  type EmployeeAISystem,
  type EmployeeRole,
  type EmployeeShift,
} from '../core/employees';
import type { GameManager } from '../core/Services';

interface EmployeeModalProps {
  gameManager: GameManager;
  employeeSystem: EmployeeAISystem;
  cityWorld?: CityWorldSystem;
  initialDistrictId?: DistrictId;
  version: number;
  onClose: () => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
}

type StaffTab = 'roster' | 'recruit' | 'queue';

export const EmployeeModal: React.FC<EmployeeModalProps> = ({
  gameManager,
  employeeSystem,
  cityWorld,
  initialDistrictId,
  version: _version,
  onClose,
  onActionFeedback,
  onRefresh,
}) => {
  const [tab, setTab] = useState<StaffTab>('roster');
  const [roleFilter, setRoleFilter] = useState<EmployeeRole | 'All'>('All');
  const [selectedBranch, setSelectedBranch] = useState<DistrictId>(
    initialDistrictId ?? cityWorld?.getActiveDistrict().id ?? 'central_market',
  );
  const [banner, setBanner] = useState<{ text: string; tone: 'ok' | 'warn' } | null>(null);

  const unlockedDistricts = cityWorld
    ? cityWorld.getDistricts().filter((d) => cityWorld.isDistrictUnlocked(d.id))
    : [];
  const allEmployees = employeeSystem.getEmployees();
  const branchEmployees = employeeSystem.getEmployees(selectedBranch);
  const employees = selectedBranch === 'central_market' && unlockedDistricts.length <= 1 ? allEmployees : branchEmployees;
  const branchStats = cityWorld?.getBranchStats(selectedBranch);
  const branchFinance = employeeSystem.getBranchFinancialSummary(
    selectedBranch,
    branchStats?.revenueEarnedHere ?? 0,
  );
  const selectedDistrictMeta = unlockedDistricts.find((d) => d.id === selectedBranch);
  const branchMaxStaff = selectedBranch === 'central_market' ? 7 : 4;
  const candidates = employeeSystem.getCandidates();
  const readyTray = employeeSystem.getReadyTrayDrinks();
  const dirtyMesses = employeeSystem.getDirtyMesses();
  const deliveries = employeeSystem.getExternalDeliveries();
  const cleanliness = employeeSystem.getCleanliness();
  const payroll = employeeSystem.getDailyPayrollTotal();
  const cash = gameManager.economy.getBalance();

  const filteredCandidates =
    roleFilter === 'All' ? candidates : candidates.filter((c) => c.role === roleFilter);

  const flash = (text: string, tone: 'ok' | 'warn') => setBanner({ text, tone });

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-3 sm:p-5"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.78)' }}
      role="dialog"
      aria-modal="true"
      aria-label="Employee Hiring and Staff Management"
      data-testid="employee-modal"
    >
      <div
        className="w-full max-w-5xl max-h-[88vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/80 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#f8ecd9]">
              Employee Hiring & 3D Staff Operations
            </h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">
              {selectedDistrictMeta ? `${selectedDistrictMeta.name} Staff: ` : 'Active Staff: '}
              <strong className="text-[#f5cb78] font-mono-num">
                {employees.length}/{branchMaxStaff}
              </strong>{' '}
              ({allEmployees.length} total) · Branch Sales:{' '}
              <strong className="text-[#f5cb78] font-mono-num">₹{branchFinance.grossRevenue.toLocaleString('en-IN')}</strong> · Employee Coolie:{' '}
              <strong className="text-[#f29e74] font-mono-num">-₹{branchFinance.employeeCoolie}/day</strong> · Net Profit:{' '}
              <strong className={branchFinance.netAfterCoolie >= 0 ? 'text-[#84d6c1] font-mono-num' : 'text-[#f29e74] font-mono-num'}>
                ₹{branchFinance.netAfterCoolie.toLocaleString('en-IN')}
              </strong>{' '}
              · Cash: <strong className="text-[#f5cb78] font-mono-num">₹{cash.toLocaleString('en-IN')}</strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Employee Management"
            className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Unlocked Chai Shop Branch Selector */}
        {unlockedDistricts.length > 0 && (
          <div className="flex flex-wrap items-center gap-1.5 px-5 py-2 border-b border-white/10 bg-[#1a110b]">
            <span className="text-[11px] font-semibold text-[#b89f7d] mr-1">Chai Shop Branch:</span>
            {unlockedDistricts.map((d) => {
              const cnt = employeeSystem.getEmployees(d.id).length;
              const cap = d.id === 'central_market' ? 7 : 4;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => {
                    setSelectedBranch(d.id);
                    setBanner(null);
                  }}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer whitespace-nowrap ${
                    selectedBranch === d.id
                      ? 'bg-[#1e3d37] text-[#e1f5f0] border border-[#5ba395]/60'
                      : 'bg-[#221710] text-[#cbb394] border border-white/10 hover:text-white'
                  }`}
                >
                  {d.orderIndex + 1}. {d.name} ({cnt}/{cap})
                </button>
              );
            })}
            <span className="ml-auto text-[11px] text-[#9ec4ba]">
              Total Daily Coolie: ₹{payroll}/day · Cleanliness {cleanliness}%
            </span>
          </div>
        )}

        {/* Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 px-5 py-2.5 border-b border-white/10 bg-[#150e0a]">
          {(
            [
              ['roster', `Active Staff (${employees.length})`],
              ['recruit', `Recruit Candidates (${candidates.length})`],
              ['queue', `Live 3D Task Board (${dirtyMesses.length + readyTray.length + deliveries.length})`],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => {
                setTab(id);
                setBanner(null);
              }}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                tab === id
                  ? 'bg-[#d49235] text-[#170f09]'
                  : 'text-[#d8c3a5] hover:bg-[#261a12] hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {banner && (
          <div
            className={`px-5 py-2 text-xs font-medium border-b ${
              banner.tone === 'ok'
                ? 'bg-[#162d28] text-[#b4f0e1] border-[#5ba395]/30'
                : 'bg-[#361912] text-[#ffd4c7] border-[#e05a3a]/40'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Body */}
        <div className="p-5 overflow-y-auto chai-scroll space-y-4">
          {tab === 'roster' && (
            <>
              {employees.length === 0 ? (
                <div className="p-6 rounded-lg border border-white/10 bg-[#211710] text-center space-y-3">
                  <div className="text-sm font-semibold text-[#f8ecd9]">
                    No Staff Hired Yet — You&apos;re Running the Kadai Solo
                  </div>
                  <p className="text-xs text-[#bda689] max-w-md mx-auto leading-relaxed">
                    Recruit a Tea Master to brew real orders from your inventory, a Server or Cashier to serve guests, a Cleaner to sweep dirty cups, or a Delivery Rider for Coimbatore takeaway orders.
                  </p>
                  <button
                    type="button"
                    onClick={() => setTab('recruit')}
                    className="px-4 py-2 rounded-lg bg-[#d49235] hover:bg-[#e3a347] text-[#170f09] text-xs font-semibold cursor-pointer"
                  >
                    Open Recruitment Board
                  </button>
                </div>
              ) : (
                <div className="space-y-3" data-testid="active-staff-list">
                  {employees.map((emp) => {
                    const meta = EMPLOYEE_ROLES[emp.role];
                    const trainCost = 180 * emp.skillLevel;
                    const canTrain = emp.skillLevel < 5 && gameManager.economy.canAfford(trainCost);
                    return (
                      <div
                        key={emp.id}
                        className="p-4 rounded-lg border border-white/10 bg-[#211710] space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div
                              className="w-10 h-10 rounded-lg border border-white/20 flex items-center justify-center text-xs font-bold text-[#f8ecd9] shrink-0"
                              style={{ backgroundColor: emp.apronColor }}
                            >
                              {meta.shortLabel.slice(0, 2).toUpperCase()}
                            </div>
                            <div>
                              <div className="text-sm font-semibold text-[#f8ecd9]">
                                {emp.name}{' '}
                                <span
                                  className="ml-1.5 text-[11px] font-mono-num px-1.5 py-0.5 rounded bg-[#140e0a]"
                                  style={{ color: meta.badgeColor }}
                                >
                                  {emp.roleLabel} · Skill Lv.{emp.skillLevel}/5
                                </span>
                              </div>
                              <div className="text-xs text-[#9ec4ba] mt-0.5">
                                Live 3D Task: <span className="text-[#f8ecd9]">{emp.currentTaskLabel}</span>
                              </div>
                            </div>
                          </div>

                          <div className="text-right text-xs font-mono-num">
                            <div className="text-[#f5cb78] font-semibold">₹{emp.dailyWage}/day</div>
                            <div className="text-[#b49c7f]">
                              Rating {emp.performanceRating}/100 · {emp.productivityMultiplier.toFixed(2)}x speed
                            </div>
                          </div>
                        </div>

                        {/* Fatigue & Experience Bars */}
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px]">
                          <div>
                            <div className="flex justify-between text-[#cbb394] mb-1">
                              <span>Fatigue ({emp.state === 'Resting' ? 'Recovering' : emp.onShift ? 'On Shift' : 'Off Shift'})</span>
                              <span className="font-mono-num">{emp.fatigue}%</span>
                            </div>
                            <div className="w-full h-1.5 rounded bg-[#120c08] overflow-hidden">
                              <div
                                className="h-full"
                                style={{
                                  width: `${emp.fatigue}%`,
                                  backgroundColor: emp.fatigue > 75 ? '#e05a3a' : emp.fatigue > 45 ? '#e3a84a' : '#59b89c',
                                }}
                              />
                            </div>
                          </div>

                          <div>
                            <div className="flex justify-between text-[#cbb394] mb-1">
                              <span>Experience ({emp.tasksCompletedToday} jobs today)</span>
                              <span className="font-mono-num">
                                {emp.skillLevel >= 5 ? 'MAX' : `${emp.xp}/${emp.nextSkillXp} XP`}
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded bg-[#120c08] overflow-hidden">
                              <div
                                className="h-full bg-[#5ba395]"
                                style={{
                                  width: `${emp.skillLevel >= 5 ? 100 : Math.min(100, Math.round((emp.xp / Math.max(1, emp.nextSkillXp)) * 100))}%`,
                                }}
                              />
                            </div>
                          </div>
                        </div>

                        {/* Controls: Shift, Training, Rest Break, Terminate */}
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[11px] text-[#a79075] mr-1">Shift:</span>
                            {(['Morning', 'Evening', 'FullDay'] as EmployeeShift[]).map((sh) => (
                              <button
                                key={sh}
                                type="button"
                                onClick={() => {
                                  employeeSystem.setEmployeeShift(emp.id, sh);
                                  onActionFeedback('tap');
                                  onRefresh();
                                }}
                                className={`px-2 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                                  emp.shift === sh
                                    ? 'bg-[#d49235] text-[#170f09]'
                                    : 'bg-[#17100c] text-[#cbb394] border border-white/10 hover:text-white'
                                }`}
                              >
                                {sh === 'FullDay' ? 'Full Day' : sh}
                              </button>
                            ))}
                            {unlockedDistricts.length > 1 && (
                              <select
                                aria-label={`Assign branch for ${emp.name}`}
                                value={emp.assignedDistrictId}
                                onChange={(e) => {
                                  const res = employeeSystem.setEmployeeBranch(
                                    emp.id,
                                    e.target.value as DistrictId,
                                  );
                                  flash(res.message, res.ok ? 'ok' : 'warn');
                                  onActionFeedback('tap');
                                  onRefresh();
                                }}
                                className="ml-1 px-2 py-1 rounded bg-[#150e0a] border border-white/15 text-[11px] text-[#e8d6be]"
                              >
                                {unlockedDistricts.map((d) => (
                                  <option key={d.id} value={d.id}>
                                    {d.name}
                                  </option>
                                ))}
                              </select>
                            )}
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              disabled={!canTrain}
                              onClick={() => {
                                const res = employeeSystem.trainEmployee(emp.id);
                                if (res.ok) onActionFeedback('bell');
                                flash(res.message, res.ok ? 'ok' : 'warn');
                                onRefresh();
                              }}
                              className="px-2.5 py-1 rounded bg-[#1e3d37] hover:bg-[#28524a] disabled:opacity-40 disabled:cursor-not-allowed border border-[#5ba395]/40 text-[#e1f5f0] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {emp.skillLevel >= 5 ? 'Max Skill' : `Train Lv.${emp.skillLevel + 1} (₹${trainCost})`}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const nextMode = emp.taskMode === 'RestBreak' ? 'Auto' : 'RestBreak';
                                employeeSystem.setEmployeeTaskMode(emp.id, nextMode);
                                onActionFeedback('tap');
                                flash(
                                  nextMode === 'RestBreak'
                                    ? `${emp.name} sent to Veranda Bench for rest.`
                                    : `${emp.name} resumed active duty.`,
                                  'ok',
                                );
                                onRefresh();
                              }}
                              className="px-2.5 py-1 rounded bg-[#2b2017] hover:bg-[#3a2a1e] border border-[#d4963a]/35 text-[#f5d28c] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              {emp.taskMode === 'RestBreak' ? 'Resume Duty' : 'Send to Rest'}
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const res = employeeSystem.fireEmployee(emp.id);
                                onActionFeedback('tap');
                                flash(res.message, res.ok ? 'ok' : 'warn');
                                onRefresh();
                              }}
                              className="px-2.5 py-1 rounded bg-[#4a1e15] hover:bg-[#662a1d] text-[#ffd9ce] text-xs font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Terminate
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}

          {tab === 'recruit' && (
            <div className="space-y-3">
              {/* Role Filter Strip covering all 7 types */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRoleFilter('All')}
                  className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                    roleFilter === 'All'
                      ? 'bg-[#d49235] text-[#170f09]'
                      : 'bg-[#221811] text-[#cbb394] border border-white/10'
                  }`}
                >
                  All 7 Roles
                </button>
                {ALL_EMPLOYEE_ROLES.map((r) => (
                  <button
                    key={r}
                    type="button"
                    onClick={() => setRoleFilter(r)}
                    className={`px-2.5 py-1 rounded text-[11px] font-semibold cursor-pointer ${
                      roleFilter === r
                        ? 'bg-[#1e3d37] text-[#e1f5f0] border border-[#5ba395]/50'
                        : 'bg-[#221811] text-[#cbb394] border border-white/10'
                    }`}
                  >
                    {EMPLOYEE_ROLES[r].label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3" data-testid="recruit-candidates-grid">
                {filteredCandidates.map((cand) => {
                  const meta = EMPLOYEE_ROLES[cand.role];
                  const affordable = gameManager.economy.canAfford(cand.hiringFee);
                  return (
                    <div
                      key={cand.candidateId}
                      className="p-4 rounded-lg border border-white/10 bg-[#211710] flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2">
                          <div className="text-sm font-semibold text-[#f8ecd9]">{cand.name}</div>
                          <span
                            className="text-[11px] font-mono-num px-2 py-0.5 rounded bg-[#150e0a]"
                            style={{ color: meta.badgeColor }}
                          >
                            {meta.label} · Lv.{cand.skillLevel}
                          </span>
                        </div>
                        <p className="text-xs text-[#cbb394] leading-relaxed">{cand.trait}</p>
                        <p className="text-[11px] text-[#9ec4ba]">{meta.description}</p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-2 border-t border-white/10">
                        <div className="text-xs font-mono-num text-[#f5cb78]">
                          Hire ₹{cand.hiringFee} · Wage ₹{cand.dailyWage}/day
                        </div>
                        <button
                          type="button"
                          disabled={!affordable}
                          data-testid={`hire-${cand.role}`}
                          onClick={() => {
                            const res = employeeSystem.hireCandidate(
                              cand.candidateId,
                              'FullDay',
                              selectedBranch,
                            );
                            if (res.ok) onActionFeedback('bell');
                            flash(res.message, res.ok ? 'ok' : 'warn');
                            onRefresh();
                          }}
                          className="px-3.5 py-1.5 rounded-md bg-[#d49235] hover:bg-[#e3a347] disabled:opacity-40 disabled:cursor-not-allowed text-[#170f09] text-xs font-semibold cursor-pointer whitespace-nowrap"
                        >
                          Hire at {selectedDistrictMeta?.name ?? 'Shop'}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'queue' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {/* Ready Tray Cups */}
              <div className="p-4 rounded-lg border border-white/10 bg-[#211710] space-y-2.5">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Counter Ready Tray ({readyTray.length})
                </h3>
                {readyTray.length === 0 ? (
                  <p className="text-xs text-[#a79075]">
                    No staff-brewed cups waiting on the Ready Tray right now.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {readyTray.map((item) => (
                      <div key={item.trayId} className="p-2.5 rounded bg-[#16100c] border border-white/10 text-xs">
                        <div className="font-semibold text-[#f8ecd9]">
                          {item.drink.displayName} ({item.drink.grade})
                        </div>
                        <div className="text-[11px] text-[#9ec4ba]">
                          Brewed by {item.brewedBy} · {item.claimedByEmployeeId ? 'Claimed for delivery' : 'Ready for Server'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Actual 3D Dirty Messes */}
              <div className="p-4 rounded-lg border border-white/10 bg-[#211710] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-semibold text-[#f5cb78]">
                    Dirty Cups & Spills ({dirtyMesses.length})
                  </h3>
                  <span className="text-[11px] font-mono-num text-[#84d6c1]">{cleanliness}% Clean</span>
                </div>
                {dirtyMesses.length === 0 ? (
                  <p className="text-xs text-[#84d6c1]">All tables, counter & veranda bench are spotless!</p>
                ) : (
                  <div className="space-y-2">
                    {dirtyMesses.map((m) => (
                      <div key={m.messId} className="p-2.5 rounded bg-[#16100c] border border-white/10 text-xs">
                        <div className="font-semibold text-[#f8ecd9]">{m.label}</div>
                        <div className="text-[11px] text-[#cbb394]">
                          {m.claimedByEmployeeId ? 'Cleaner en route (locked)' : 'Waiting for Cleaner'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* External Coimbatore Takeaway Deliveries */}
              <div className="p-4 rounded-lg border border-white/10 bg-[#211710] space-y-2.5">
                <h3 className="text-xs font-semibold text-[#f5cb78]">
                  Coimbatore Delivery Orders ({deliveries.length})
                </h3>
                {deliveries.length === 0 ? (
                  <p className="text-xs text-[#a79075]">
                    Hire a Delivery Rider to unlock local Coimbatore office parcel tea orders.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {deliveries.map((d) => (
                      <div key={d.deliveryId} className="p-2.5 rounded bg-[#16100c] border border-white/10 text-xs">
                        <div className="font-semibold text-[#f8ecd9]">{d.destinationName}</div>
                        <div className="text-[11px] text-[#9ec4ba]">
                          {d.recipeName} (+₹{d.payoutBonus} delivery tip) ·{' '}
                          {d.claimedByEmployeeId ? 'Rider dispatched' : 'Awaiting Rider'}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
