import React from 'react';
import type { CityWorldSystem, DistrictId } from '../core/cityWorld';
import type { ConstructionSystem } from '../core/construction';
import type { ChaiCookingSystem } from '../core/cooking';
import type { EmployeeAISystem } from '../core/employees';
import { SPECIALTY_CYCLE_LIST, type PhysicalInteractionSystem } from '../core/interaction';
import type { OnlineDeliverySystem } from '../core/onlineDelivery';
import type { ReputationSystem } from '../core/reputation';
import type { GameManager } from '../core/Services';
import type { SupplyChainSystem } from '../core/supplyChain';
import type { StationId } from '../core/types';
import { CityMapModal } from './CityMapModal';
import { ConstructionModal } from './ConstructionModal';
import { EmployeeModal } from './EmployeeModal';
import { FinanceDashboardModal } from './FinanceDashboardModal';
import { OnlineOrdersModal } from './OnlineOrdersModal';
import { ReviewsModal } from './ReviewsModal';
import { SupplyStoreModal } from './SupplyStoreModal';

interface StationModalProps {
  stationId: StationId;
  gameManager: GameManager;
  cookingSystem: ChaiCookingSystem;
  interactionSystem: PhysicalInteractionSystem;
  supplyChain: SupplyChainSystem;
  employeeSystem: EmployeeAISystem;
  constructionSystem: ConstructionSystem;
  reputationSystem: ReputationSystem;
  onlineDeliverySystem: OnlineDeliverySystem;
  cityWorldSystem: CityWorldSystem;
  initialStaffDistrictId?: DistrictId;
  version: number; // ticks when core state updates
  onClose: () => void;
  onEnter3DBuildMode: () => void;
  onTravelToDistrict?: (districtId: DistrictId) => void;
  onOpenBranchStaff?: (districtId: DistrictId) => void;
  onActionFeedback: (kind: 'coin' | 'tap' | 'bell') => void;
  onRefresh: () => void;
  onSaveAll?: () => void;
}

export const StationModal: React.FC<StationModalProps> = ({
  stationId,
  gameManager,
  cookingSystem,
  interactionSystem,
  supplyChain,
  employeeSystem,
  constructionSystem,
  reputationSystem,
  onlineDeliverySystem,
  cityWorldSystem,
  initialStaffDistrictId,
  version,
  onClose,
  onEnter3DBuildMode,
  onTravelToDistrict,
  onOpenBranchStaff,
  onActionFeedback,
  onRefresh,
  onSaveAll,
}) => {
  if (stationId === 'pantry') {
    return (
      <SupplyStoreModal
        gameManager={gameManager}
        supplyChain={supplyChain}
        version={version}
        onClose={onClose}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
      />
    );
  }
  if (stationId === 'ledger') {
    return (
      <FinanceDashboardModal
        gameManager={gameManager}
        version={version}
        onClose={onClose}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
        onSaveAll={onSaveAll}
      />
    );
  }
  if (stationId === 'staff') {
    return (
      <EmployeeModal
        gameManager={gameManager}
        employeeSystem={employeeSystem}
        cityWorld={cityWorldSystem}
        initialDistrictId={initialStaffDistrictId}
        version={version}
        onClose={onClose}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
      />
    );
  }
  if (stationId === 'build') {
    return (
      <ConstructionModal
        gameManager={gameManager}
        construction={constructionSystem}
        version={version}
        onClose={onClose}
        onEnter3DBuildMode={onEnter3DBuildMode}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
      />
    );
  }
  if (stationId === 'reviews') {
    return (
      <ReviewsModal
        reputation={reputationSystem}
        version={version}
        onClose={onClose}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
      />
    );
  }
  if (stationId === 'delivery') {
    return (
      <OnlineOrdersModal
        gameManager={gameManager}
        onlineDelivery={onlineDeliverySystem}
        construction={constructionSystem}
        version={version}
        onClose={onClose}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
      />
    );
  }
  if (stationId === 'city') {
    return (
      <CityMapModal
        gameManager={gameManager}
        cityWorld={cityWorldSystem}
        construction={constructionSystem}
        employeeSystem={employeeSystem}
        version={version}
        onClose={onClose}
        onTravelToDistrict={onTravelToDistrict}
        onOpenBranchStaff={onOpenBranchStaff}
        onActionFeedback={onActionFeedback}
        onRefresh={onRefresh}
      />
    );
  }

  const clock = gameManager.time.getSnapshot();
  const ingredients = gameManager.inventory.getIngredientDefinitions();

  const titles: Record<'samovar' | 'clock' | 'menu', { name: string; iface: string }> = {
    samovar: { name: 'Brass Samovar Station', iface: 'EquipmentData · Shop Station Upgrades' },
    clock: { name: 'Shop Shift Clock', iface: 'GameTimeManager · Day/Night & Closing' },
    menu: { name: 'Kovai Chai Menu Board', iface: 'RecipeData ScriptableObjects · 13 Data-Driven Recipes' },
  };

  const meta = titles[stationId];

  return (
    <div
      className="fixed inset-0 z-30 flex items-center justify-center p-4"
      style={{ backgroundColor: 'rgba(10, 7, 5, 0.72)' }}
      role="dialog"
      aria-modal="true"
      aria-label={meta.name}
    >
      <div
        className="w-full max-w-2xl max-h-[84vh] flex flex-col rounded-xl border border-[#d4963a]/45 shadow-2xl shadow-black/75 overflow-hidden"
        style={{ backgroundColor: '#1a120d' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#d4963a]/25">
          <div>
            <h2 className="font-display text-xl font-bold text-[#f8ecd9]">{meta.name}</h2>
            <p className="text-xs text-[#c7ae8e] mt-0.5">{meta.iface}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close station panel"
            className="px-3 py-1.5 rounded-lg bg-[#291d15] hover:bg-[#38271c] border border-[#d4963a]/30 text-xs font-medium text-[#f2e2cb] cursor-pointer whitespace-nowrap"
          >
            Close
          </button>
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto chai-scroll space-y-5">

          {stationId === 'samovar' && (
            <>
              <p className="text-xs text-[#d6be9e] leading-relaxed">
                Phase 1 establishes the core data definitions and upgradeable equipment interfaces without coupling cooking mechanics yet. Upgrade shop stations below to test cross-service Economy + Progression events.
              </p>
              <div className="space-y-3">
                {gameManager.equipment.map((eq) => {
                  const upgradeCost = Math.round(eq.upgradeCost * eq.tier);
                  const isMax = eq.tier >= 3;
                  const canBuy = !isMax && gameManager.economy.canAfford(upgradeCost);
                  return (
                    <div
                      key={eq.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-lg border border-white/10"
                      style={{ backgroundColor: '#231811' }}
                    >
                      <div className="space-y-1">
                        <div className="text-sm font-semibold text-[#f8ecd9]">
                          {eq.displayName} · <span className="text-[#f5cb78] font-mono-num">Tier {eq.tier}/3</span>
                        </div>
                        <div className="text-xs text-[#bda689]">{eq.description}</div>
                        <div className="text-[11px] text-[#9ec4ba]">
                          {eq.capacityLabel} · Efficiency {eq.efficiencyMultiplier.toFixed(2)}x
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={!canBuy}
                        onClick={() => {
                          const res = gameManager.upgradeEquipment(eq.id);
                          if (res.ok) onActionFeedback('bell');
                          onRefresh();
                        }}
                        className="px-4 py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed bg-[#d49235] hover:bg-[#e3a347] text-[#170f09]"
                      >
                        {isMax ? 'Max Tier' : `Upgrade (₹${upgradeCost})`}
                      </button>
                    </div>
                  );
                })}
              </div>
            </>
          )}

          {stationId === 'clock' && (
            <>
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Current Time</div>
                  <div className="text-lg font-bold text-[#f8ecd9] font-mono-num mt-0.5">
                    {clock.formattedTime}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Shift Day & Phase</div>
                  <div className="text-lg font-bold text-[#f5cb78] mt-0.5">
                    Day {clock.day} · {clock.dayPhase}
                  </div>
                </div>
                <div className="p-3.5 rounded-lg border border-white/10" style={{ backgroundColor: '#231811' }}>
                  <div className="text-[11px] text-[#baa283]">Shop Hours</div>
                  <div className="text-sm font-semibold text-[#95d6c6] font-mono-num mt-1">
                    06:00 AM – 10:00 PM
                  </div>
                </div>
              </div>

              <div>
                <div className="text-xs font-semibold text-[#d6bc98] mb-2">Time Scale (GameTimeManager)</div>
                <div className="flex items-center gap-2">
                  {[1, 5, 15].map((scale) => (
                    <button
                      key={scale}
                      type="button"
                      onClick={() => {
                        gameManager.time.setTimeScale(scale);
                        onActionFeedback('tap');
                        onRefresh();
                      }}
                      className={`px-4 py-2 rounded-lg text-xs font-mono-num font-semibold cursor-pointer transition-colors ${
                        clock.timeScale === scale
                          ? 'bg-[#d49235] text-[#170f09]'
                          : 'bg-[#261a12] text-[#e8d6be] border border-white/10 hover:bg-[#332419]'
                      }`}
                    >
                      {scale}x Speed
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    const closed = gameManager.time.skipMinutes(120);
                    onActionFeedback('tap');
                    if (closed) {
                      gameManager.completeShopShiftForNight();
                      onClose();
                    }
                    onRefresh();
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#281d15] hover:bg-[#36271d] border border-[#d4963a]/35 text-[#f5e6cf] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Advance +2 Hours (Preview Lighting)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onActionFeedback('bell');
                    gameManager.completeShopShiftForNight();
                    onClose();
                    onRefresh();
                  }}
                  className="px-4 py-2.5 rounded-lg bg-[#7c3522] hover:bg-[#96412a] text-[#fff1e6] text-xs font-semibold cursor-pointer whitespace-nowrap"
                >
                  Finish Shop Shift (Go Home to Sleep)
                </button>
              </div>
            </>
          )}

          {stationId === 'menu' && (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#d6be9e] pb-2 border-b border-white/10">
                <span>
                  Unlocked:{' '}
                  <strong className="text-[#84d6c1] font-mono-num">
                    {cookingSystem.getUnlockedRecipes().length} / {gameManager.recipes.length}
                  </strong>{' '}
                  Data-Driven Recipes
                </span>
                <span>
                  Served Today:{' '}
                  <strong className="text-[#f5cb78] font-mono-num">
                    {cookingSystem.getDrinksServedCount()} cups
                  </strong>
                </span>
              </div>

              <div className="space-y-3" data-testid="recipe-book-list">
                {gameManager.recipes.map((recipe) => {
                  const unlocked = cookingSystem.isRecipeUnlocked(recipe.id);
                  const canMake = recipe.ingredients.every((req) =>
                    gameManager.inventory.hasStock(req.ingredientId, req.amount),
                  );
                  const unlockCost = recipe.unlockCost ?? recipe.unlockRank * 120;
                  const specialtyReq = recipe.ingredients.find((req) =>
                    SPECIALTY_CYCLE_LIST.some((s) => s.ingredientId === req.ingredientId),
                  );

                  return (
                    <div
                      key={recipe.id}
                      className="p-4 rounded-lg border border-white/10 space-y-2"
                      style={{ backgroundColor: '#231811' }}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="w-3 h-3 rounded-full shrink-0 border border-white/25"
                            style={{ backgroundColor: recipe.liquidColorHex ?? '#b97b45' }}
                            aria-hidden="true"
                          />
                          <div className="text-sm font-semibold text-[#f8ecd9] truncate">
                            {recipe.displayName}
                          </div>
                        </div>
                        <div className="text-xs font-mono-num text-[#f5cb78] shrink-0">
                          ₹{gameManager.economy.getRecipePrice(recipe.id, recipe.basePrice)} · {recipe.idealBoilSeconds ?? recipe.prepSeconds}s @ {recipe.idealTempC ?? 95}°C
                        </div>
                      </div>

                      <div className="text-xs text-[#bda689]">{recipe.notes}</div>

                      <div className="flex flex-wrap gap-1.5 pt-0.5">
                        {recipe.ingredients.map((req) => {
                          const shortNames: Record<string, string> = {
                            water: 'Water',
                            fresh_milk: 'Milk',
                            assam_tea: 'Assam Tea',
                            cane_sugar: 'Sugar',
                            ginger_root: 'Ginger',
                            cardamom_pods: 'Cardamom',
                            chai_masala: 'Masala',
                            sukku_malli: 'Sukku Malli',
                            lemon_juice: 'Lemon',
                            green_tea: 'Green Tea',
                            saffron_strands: 'Saffron',
                            filter_coffee: 'Coffee',
                            badam_mix: 'Badam Mix',
                            horlicks_malt: 'MaltVibe',
                          };
                          const def = ingredients.find((d) => d.id === req.ingredientId);
                          const has = gameManager.inventory.hasStock(req.ingredientId, req.amount);
                          return (
                            <span
                              key={req.ingredientId}
                              className={`px-2 py-0.5 rounded text-[11px] font-mono-num border ${
                                has
                                  ? 'border-white/15 text-[#e6d5bc] bg-[#1a120d]'
                                  : 'border-[#e05a3a]/45 text-[#ffad99] bg-[#2c1510]'
                              }`}
                            >
                              {req.amount} {shortNames[req.ingredientId] ?? def?.displayName ?? req.ingredientId}
                            </span>
                          );
                        })}
                        <span className="px-2 py-0.5 rounded text-[11px] border border-[#5ba395]/30 text-[#9fd7ca] bg-[#162723]">
                          Direct Brew
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-white/10 text-[11px]">
                        <div className="flex items-center gap-3">
                          <span className={unlocked ? 'text-[#84d6c1]' : 'text-[#e09c72]'}>
                            {unlocked ? `Unlocked (Rank ${recipe.unlockRank})` : `Locked · Rank ${recipe.unlockRank}`}
                          </span>
                          <span className={canMake ? 'text-[#d9c3a5]' : 'text-[#f28a74]'}>
                            {canMake ? 'In Stock' : 'Restock in Pantry'}
                          </span>
                        </div>

                        <div className="flex items-center gap-2">
                          {unlocked && specialtyReq && (
                            <button
                              type="button"
                              onClick={() => {
                                interactionSystem.setSpecialtyIngredient(specialtyReq.ingredientId);
                                onActionFeedback('tap');
                                gameManager.events.publish('notification', {
                                  message: `Loaded Specialty Tin on counter for ${recipe.displayName}`,
                                  tone: 'info',
                                });
                                onRefresh();
                              }}
                              className="px-2.5 py-1 rounded bg-[#1e3d37] hover:bg-[#28524a] border border-[#5ba395]/40 text-[#e1f5f0] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Load Specialty Tin
                            </button>
                          )}

                          {!unlocked && (
                            <button
                              type="button"
                              disabled={!gameManager.economy.canAfford(unlockCost)}
                              onClick={() => {
                                const res = cookingSystem.unlockRecipeWithCash(recipe.id);
                                if (res.ok) onActionFeedback('bell');
                                gameManager.events.publish('notification', {
                                  message: res.message,
                                  tone: res.tone,
                                });
                                onRefresh();
                              }}
                              className="px-3 py-1 rounded bg-[#d49235] hover:bg-[#e3a347] disabled:opacity-40 disabled:cursor-not-allowed text-[#170f09] font-semibold cursor-pointer whitespace-nowrap"
                            >
                              Unlock (₹{unlockCost})
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
