import type { GameManager } from './Services';

export interface ExperienceEvaluationInput {
  customerName: string;
  recipeId: string;
  recipeName: string;
  channel: 'ShopCounter' | 'OnlineDelivery';
  matchedOrder: boolean;
  drinkQualityScore: number; // 0..100
  actualPrice: number;
  fairBasePrice: number;
  waitPatienceRatio: number; // 0..1 (1 = instant, 0 = timed out)
  shopCleanliness: number; // 0..100
  staffBehaviorScore: number; // 0..100
  seatingComfortScore: number; // 0..100
  servedBy: string;
  deliveryOnTime?: boolean;
}

export interface ReviewFactorScores {
  teaTaste: number; // 1..5
  recipeQuality: number; // 1..5
  priceFairness: number; // 1..5
  waitingTime: number; // 1..5
  cleanliness: number; // 1..5
  staffBehaviour: number; // 1..5
  seatingComfort: number; // 1..5
  orderAccuracy: number; // 1..5
}

export interface CustomerReviewRecord {
  id: string;
  day: number;
  timestamp: string;
  customerName: string;
  recipeName: string;
  channel: 'ShopCounter' | 'OnlineDelivery';
  overallStars: number; // 1.0..5.0 (1 decimal)
  factors: ReviewFactorScores;
  headline: string;
  comment: string;
  servedBy: string;
  reputationDelta: number;
}

export type LoyaltyTier = 'First-Timer' | 'Regular' | 'Loyal Patron' | 'Chai VIP';

export interface CustomerLoyaltyProfile {
  customerName: string;
  visits: number;
  avgRatingGiven: number;
  tier: LoyaltyTier;
  bonusTipRupees: number;
  favoriteDrink: string;
}

export interface NegativeFeedbackEvent {
  id: string;
  day: number;
  timestamp: string;
  category: 'Hygiene' | 'Pricing' | 'WaitTime' | 'WrongOrder' | 'LateDelivery';
  customerName: string;
  summary: string;
  reputationImpact: number;
  resolved: boolean;
  recoveryCost: number;
}

export interface PremiumCustomerTier {
  id: string;
  title: string;
  minReputation: number;
  minStarAverage: number;
  tipMultiplier: number;
  unlocked: boolean;
  description: string;
}

export interface ReputationAchievement {
  id: string;
  title: string;
  description: string;
  rewardCash: number;
  rewardXp: number;
  unlocked: boolean;
}

export interface DailyReviewDashboardSnapshot {
  overallReputation: number; // 0..100
  averageStars: number; // 1.0..5.0
  totalReviews: number;
  todayReviewsCount: number;
  positiveSharePct: number;
  trafficMultiplier: number; // 0.65..1.65
  factorAverages: ReviewFactorScores;
  recentReviews: readonly CustomerReviewRecord[];
  loyalCustomers: readonly CustomerLoyaltyProfile[];
  negativeEvents: readonly NegativeFeedbackEvent[];
  premiumCustomers: readonly PremiumCustomerTier[];
  achievements: readonly ReputationAchievement[];
}

export interface ReputationSaveData {
  reviews: CustomerReviewRecord[];
  loyalty: CustomerLoyaltyProfile[];
  negativeEvents: NegativeFeedbackEvent[];
  unlockedAchievementIds: string[];
}

function clampStars(raw: number): number {
  return Math.max(1, Math.min(5, Math.round(raw * 10) / 10));
}

function scoreToStars(score0To100: number): number {
  return clampStars(1 + (Math.max(0, Math.min(100, score0To100)) / 100) * 4);
}

function loyaltyTierFor(visits: number, avgStars: number): { tier: LoyaltyTier; tip: number } {
  if (visits >= 8 && avgStars >= 4.2) return { tier: 'Chai VIP', tip: 15 };
  if (visits >= 4 && avgStars >= 3.8) return { tier: 'Loyal Patron', tip: 9 };
  if (visits >= 2 && avgStars >= 3.4) return { tier: 'Regular', tip: 4 };
  return { tier: 'First-Timer', tip: 0 };
}

export class ReputationSystem {
  private readonly gm: GameManager;
  private reviews: CustomerReviewRecord[] = [];
  private readonly loyaltyMap = new Map<string, CustomerLoyaltyProfile>();
  private negativeEvents: NegativeFeedbackEvent[] = [];
  private readonly unlockedAchievements = new Set<string>();
  private seq = 1;

  constructor(gm: GameManager) {
    this.gm = gm;
  }

  public reset(): void {
    this.reviews = [];
    this.loyaltyMap.clear();
    this.negativeEvents = [];
    this.unlockedAchievements.clear();
    this.seq = 1;
  }

  /**
   * Derives an authentic 8-factor review directly from an actual completed or missed order.
   * Never randomly assigned — every star and sentence reflects real gameplay metrics.
   */
  public recordExperience(input: ExperienceEvaluationInput): CustomerReviewRecord {
    const clock = this.gm.time.getSnapshot();

    const teaTaste = scoreToStars(input.drinkQualityScore);
    const recipeQuality = input.matchedOrder
      ? scoreToStars(Math.min(100, input.drinkQualityScore + 6))
      : clampStars(1.5);

    // Price fairness compares actual charged price vs recipe base price
    const priceRatio = input.fairBasePrice > 0 ? input.actualPrice / input.fairBasePrice : 1;
    let priceFairness = 4.6;
    if (priceRatio <= 1.0) priceFairness = 5.0;
    else if (priceRatio <= 1.18) priceFairness = 4.4;
    else if (priceRatio <= 1.35) priceFairness = 3.5;
    else if (priceRatio <= 1.55) priceFairness = 2.4;
    else priceFairness = 1.4;

    const waitingTime =
      input.channel === 'OnlineDelivery' && input.deliveryOnTime === false
        ? 1.6
        : scoreToStars(Math.round(input.waitPatienceRatio * 100));

    const cleanliness = scoreToStars(input.shopCleanliness);
    const staffBehaviour = scoreToStars(input.staffBehaviorScore);
    const seatingComfort = scoreToStars(input.seatingComfortScore);
    const orderAccuracy = input.matchedOrder ? 5.0 : 1.2;

    const factors: ReviewFactorScores = {
      teaTaste,
      recipeQuality,
      priceFairness,
      waitingTime,
      cleanliness,
      staffBehaviour,
      seatingComfort,
      orderAccuracy,
    };

    const weighted =
      teaTaste * 0.22 +
      recipeQuality * 0.14 +
      priceFairness * 0.12 +
      waitingTime * 0.14 +
      cleanliness * 0.12 +
      staffBehaviour * 0.08 +
      seatingComfort * 0.06 +
      orderAccuracy * 0.12;

    const overallStars = clampStars(weighted);
    const { headline, comment } = this.composeReviewText(input, factors, overallStars);

    let reputationDelta = 0;
    if (overallStars >= 4.5) reputationDelta = 3;
    else if (overallStars >= 3.8) reputationDelta = 1;
    else if (overallStars <= 2.3) reputationDelta = -4;
    else if (overallStars <= 3.1) reputationDelta = -2;

    if (reputationDelta !== 0) {
      this.gm.progression.adjustReputation(reputationDelta);
    }

    const review: CustomerReviewRecord = {
      id: `rev_${this.seq++}`,
      day: clock.day,
      timestamp: clock.formattedTime,
      customerName: input.customerName,
      recipeName: input.recipeName,
      channel: input.channel,
      overallStars,
      factors,
      headline,
      comment,
      servedBy: input.servedBy,
      reputationDelta,
    };

    this.reviews.unshift(review);
    if (this.reviews.length > 120) this.reviews.pop();

    // Update customer loyalty
    const prev = this.loyaltyMap.get(input.customerName);
    const visits = (prev?.visits ?? 0) + 1;
    const avgRatingGiven = prev
      ? Math.round(((prev.avgRatingGiven * prev.visits + overallStars) / visits) * 10) / 10
      : overallStars;
    const { tier, tip } = loyaltyTierFor(visits, avgRatingGiven);
    this.loyaltyMap.set(input.customerName, {
      customerName: input.customerName,
      visits,
      avgRatingGiven,
      tier,
      bonusTipRupees: tip,
      favoriteDrink: input.recipeName,
    });

    // Trigger structured Negative Feedback Event when concrete failure occurs
    this.maybeEmitNegativeEvent(input, factors, clock.day, clock.formattedTime);

    // Check Reputation Achievements
    this.evaluateAchievements(clock.day, clock.formattedTime);

    return review;
  }

  public recordMissedCustomer(
    customerName: string,
    recipeName: string,
    shopCleanliness: number,
  ): CustomerReviewRecord {
    return this.recordExperience({
      customerName,
      recipeId: 'missed',
      recipeName,
      channel: 'ShopCounter',
      matchedOrder: false,
      drinkQualityScore: 10,
      actualPrice: 20,
      fairBasePrice: 20,
      waitPatienceRatio: 0,
      shopCleanliness,
      staffBehaviorScore: 45,
      seatingComfortScore: 50,
      servedBy: 'Unattended',
    });
  }

  private composeReviewText(
    input: ExperienceEvaluationInput,
    f: ReviewFactorScores,
    overall: number,
  ): { headline: string; comment: string } {
    const channelLabel = input.channel === 'OnlineDelivery' ? 'KovaiBite delivery' : 'shop visit';
    if (!input.matchedOrder && input.waitPatienceRatio <= 0.02) {
      return {
        headline: 'Walked out after waiting too long',
        comment: `Waited at the counter for ${input.recipeName} but nobody served in time. Needs faster counter service or an extra Tea Master.`,
      };
    }
    if (!input.matchedOrder) {
      return {
        headline: 'Wrong drink served',
        comment: `Ordered ${input.recipeName} during my ${channelLabel}, received a different drink instead. Accuracy needs attention.`,
      };
    }

    const parts: string[] = [];
    if (f.teaTaste >= 4.4) parts.push(`Rich, aromatic ${input.recipeName} brewed to perfection.`);
    else if (f.teaTaste <= 2.6) parts.push(`${input.recipeName} tasted flat or overcooked.`);

    if (f.priceFairness <= 2.5) parts.push(`₹${input.actualPrice} feels overpriced compared to Kovai market rates.`);
    else if (f.priceFairness >= 4.7) parts.push(`Great value at ₹${input.actualPrice}.`);

    if (f.cleanliness <= 2.8) parts.push(`Spilled cups on the floor hurt shop hygiene.`);
    else if (f.cleanliness >= 4.4 && input.channel === 'ShopCounter') parts.push(`Spotlessly clean brass counter & floor.`);

    if (f.waitingTime <= 2.5) {
      parts.push(
        input.channel === 'OnlineDelivery'
          ? 'Delivery arrived late and lukewarm.'
          : 'Had to wait quite long in queue.',
      );
    } else if (f.waitingTime >= 4.4) {
      parts.push(
        input.channel === 'OnlineDelivery'
          ? 'Super quick hot KovaiBite drop-off!'
          : `Prompt, courteous service by ${input.servedBy}.`,
      );
    }

    if (f.seatingComfort >= 4.3 && input.channel === 'ShopCounter') {
      parts.push('Comfortable teak seating and warm lighting.');
    }

    const headline =
      overall >= 4.5
        ? `Outstanding ${input.recipeName} in Kovai Nagar!`
        : overall >= 3.8
          ? `Solid ${input.recipeName} ${channelLabel}`
          : overall >= 2.8
            ? `Mixed experience with ${input.recipeName}`
            : `Disappointing ${channelLabel}`;

    return {
      headline,
      comment: parts.slice(0, 3).join(' ') || `Standard ${input.recipeName} served by ${input.servedBy}.`,
    };
  }

  private maybeEmitNegativeEvent(
    input: ExperienceEvaluationInput,
    f: ReviewFactorScores,
    day: number,
    timestamp: string,
  ): void {
    let category: NegativeFeedbackEvent['category'] | null = null;
    let summary = '';
    let recoveryCost = 120;

    if (!input.matchedOrder && input.waitPatienceRatio > 0.05) {
      category = 'WrongOrder';
      summary = `${input.customerName} posted a complaint after receiving the wrong order instead of ${input.recipeName}.`;
      recoveryCost = 80;
    } else if (input.channel === 'OnlineDelivery' && input.deliveryOnTime === false) {
      category = 'LateDelivery';
      summary = `${input.customerName}'s KovaiBite parcel arrived past the timer. Refund voucher recommended.`;
      recoveryCost = 90;
    } else if (f.cleanliness <= 2.5) {
      category = 'Hygiene';
      summary = `${input.customerName} flagged dirty tables & spilled cups (${input.shopCleanliness}% cleanliness).`;
      recoveryCost = 110;
    } else if (f.priceFairness <= 2.2) {
      category = 'Pricing';
      summary = `${input.customerName} called out ₹${input.actualPrice} pricing on ${input.recipeName} in local Kovai reviews.`;
      recoveryCost = 70;
    } else if (f.waitingTime <= 2.0) {
      category = 'WaitTime';
      summary = `${input.customerName} left frustrated over long wait times for ${input.recipeName}.`;
      recoveryCost = 75;
    }

    if (!category) return;

    this.negativeEvents.unshift({
      id: `neg_${this.seq++}`,
      day,
      timestamp,
      category,
      customerName: input.customerName,
      summary,
      reputationImpact: -3,
      resolved: false,
      recoveryCost,
    });
    if (this.negativeEvents.length > 20) this.negativeEvents.pop();
  }

  public resolveNegativeEvent(eventId: string): { ok: boolean; message: string } {
    const ev = this.negativeEvents.find((e) => e.id === eventId);
    if (!ev) return { ok: false, message: 'Event not found.' };
    if (ev.resolved) return { ok: false, message: 'Already resolved.' };
    if (!this.gm.economy.canAfford(ev.recoveryCost)) {
      return { ok: false, message: `Need ₹${ev.recoveryCost} to issue complimentary recovery voucher.` };
    }
    const clock = this.gm.time.getSnapshot();
    this.gm.economy.debit(
      ev.recoveryCost,
      `Customer Recovery Voucher (${ev.customerName})`,
      clock.day,
      clock.formattedTime,
      'Other',
    );
    ev.resolved = true;
    this.gm.progression.adjustReputation(3);
    return { ok: true, message: `Sent apology chai voucher to ${ev.customerName} (+3 Reputation).` };
  }

  private evaluateAchievements(day: number, timestamp: string): void {
    const avg = this.getAverageStars();
    const rep = this.gm.progression.getSnapshot().reputation;
    const loyalCount = Array.from(this.loyaltyMap.values()).filter((l) => l.tier !== 'First-Timer').length;
    const fiveStars = this.reviews.filter((r) => r.overallStars >= 4.6).length;

    const checks: { id: string; title: string; ok: boolean; cash: number; xp: number }[] = [
      { id: 'ach_first_rave', title: 'First Rave Review (4.6★+)', ok: fiveStars >= 1, cash: 150, xp: 40 },
      { id: 'ach_five_raves', title: 'Kovai Crowd Favorite (5 Rave Reviews)', ok: fiveStars >= 5, cash: 400, xp: 90 },
      { id: 'ach_loyal_regulars', title: 'Regulars Club (3 Repeat Guests)', ok: loyalCount >= 3, cash: 350, xp: 80 },
      { id: 'ach_rep_80', title: 'Coimbatore Icon (80+ Reputation)', ok: rep >= 80, cash: 600, xp: 140 },
      { id: 'ach_gold_standard', title: '4.5★ Tea House Excellence', ok: this.reviews.length >= 6 && avg >= 4.5, cash: 750, xp: 180 },
    ];

    for (const c of checks) {
      if (c.ok && !this.unlockedAchievements.has(c.id)) {
        this.unlockedAchievements.add(c.id);
        this.gm.economy.credit(c.cash, `Reputation Award: ${c.title}`, day, timestamp, 'Other');
        this.gm.progression.addXp(c.xp, c.title);
      }
    }
  }

  public getAverageStars(): number {
    if (this.reviews.length === 0) return 4.2;
    const sum = this.reviews.reduce((acc, r) => acc + r.overallStars, 0);
    return Math.round((sum / this.reviews.length) * 10) / 10;
  }

  public getCustomerLoyaltyTip(customerName: string): number {
    return this.loyaltyMap.get(customerName)?.bonusTipRupees ?? 0;
  }

  public getTrafficMultiplier(): number {
    const rep = this.gm.progression.getSnapshot().reputation;
    const avg = this.getAverageStars();
    // 0.65x at low reputation up to 1.65x at elite 95+ reputation & 4.8+ stars
    const repFactor = 0.65 + (rep / 100) * 0.72;
    const starBonus = Math.max(-0.15, (avg - 3.5) * 0.18);
    return Math.round(Math.max(0.65, Math.min(1.65, repFactor + starBonus)) * 100) / 100;
  }

  public getPremiumCustomerTiers(): PremiumCustomerTier[] {
    const rep = this.gm.progression.getSnapshot().reputation;
    const avg = this.getAverageStars();
    return [
      {
        id: 'prem_it_exec',
        title: 'Tidel Park IT Executives',
        minReputation: 65,
        minStarAverage: 4.0,
        tipMultiplier: 1.35,
        unlocked: rep >= 65 && avg >= 4.0,
        description: 'Orders Filter Coffee, Green Tea & Masala Chai with generous tips.',
      },
      {
        id: 'prem_silk_merchant',
        title: 'Kovai Silk & Textile Merchants',
        minReputation: 78,
        minStarAverage: 4.3,
        tipMultiplier: 1.65,
        unlocked: rep >= 78 && avg >= 4.3,
        description: 'Prefers Saffron Chai, Badam Milk & Elaichi Chai; rewards ambience.',
      },
      {
        id: 'prem_food_critic',
        title: 'Kongu Culinary Food Critics',
        minReputation: 88,
        minStarAverage: 4.5,
        tipMultiplier: 2.1,
        unlocked: rep >= 88 && avg >= 4.5,
        description: '2x reputation boost on 4.5★+ brew; unlocks viral Kovai Nagar buzz.',
      },
    ];
  }

  public getDashboardSnapshot(): DailyReviewDashboardSnapshot {
    const day = this.gm.time.getSnapshot().day;
    const todayReviews = this.reviews.filter((r) => r.day === day);
    const positiveCount = this.reviews.filter((r) => r.overallStars >= 3.8).length;

    const avgFactor = (key: keyof ReviewFactorScores): number => {
      if (this.reviews.length === 0) return 4.2;
      const sum = this.reviews.reduce((acc, r) => acc + r.factors[key], 0);
      return Math.round((sum / this.reviews.length) * 10) / 10;
    };

    const achievements: ReputationAchievement[] = [
      {
        id: 'ach_first_rave',
        title: 'First Rave Review',
        description: 'Earn your first 4.6★+ verified customer review.',
        rewardCash: 150,
        rewardXp: 40,
        unlocked: this.unlockedAchievements.has('ach_first_rave'),
      },
      {
        id: 'ach_five_raves',
        title: 'Kovai Crowd Favorite',
        description: 'Collect 5 rave reviews (4.6★+) from real served orders.',
        rewardCash: 400,
        rewardXp: 90,
        unlocked: this.unlockedAchievements.has('ach_five_raves'),
      },
      {
        id: 'ach_loyal_regulars',
        title: 'Regulars Club',
        description: 'Build 3 repeat loyal customers.',
        rewardCash: 350,
        rewardXp: 80,
        unlocked: this.unlockedAchievements.has('ach_loyal_regulars'),
      },
      {
        id: 'ach_rep_80',
        title: 'Coimbatore Icon',
        description: 'Reach 80+ overall shop reputation.',
        rewardCash: 600,
        rewardXp: 140,
        unlocked: this.unlockedAchievements.has('ach_rep_80'),
      },
      {
        id: 'ach_gold_standard',
        title: '4.5★ Tea House Excellence',
        description: 'Maintain 4.5★+ average across at least 6 reviews.',
        rewardCash: 750,
        rewardXp: 180,
        unlocked: this.unlockedAchievements.has('ach_gold_standard'),
      },
    ];

    return {
      overallReputation: this.gm.progression.getSnapshot().reputation,
      averageStars: this.getAverageStars(),
      totalReviews: this.reviews.length,
      todayReviewsCount: todayReviews.length,
      positiveSharePct:
        this.reviews.length > 0 ? Math.round((positiveCount / this.reviews.length) * 100) : 100,
      trafficMultiplier: this.getTrafficMultiplier(),
      factorAverages: {
        teaTaste: avgFactor('teaTaste'),
        recipeQuality: avgFactor('recipeQuality'),
        priceFairness: avgFactor('priceFairness'),
        waitingTime: avgFactor('waitingTime'),
        cleanliness: avgFactor('cleanliness'),
        staffBehaviour: avgFactor('staffBehaviour'),
        seatingComfort: avgFactor('seatingComfort'),
        orderAccuracy: avgFactor('orderAccuracy'),
      },
      recentReviews: this.reviews.slice(0, 30),
      loyalCustomers: Array.from(this.loyaltyMap.values()).sort((a, b) => b.visits - a.visits),
      negativeEvents: this.negativeEvents,
      premiumCustomers: this.getPremiumCustomerTiers(),
      achievements,
    };
  }

  public serializeSaveData(): string {
    const payload: ReputationSaveData = {
      reviews: this.reviews.slice(0, 80),
      loyalty: Array.from(this.loyaltyMap.values()),
      negativeEvents: this.negativeEvents.slice(0, 20),
      unlockedAchievementIds: Array.from(this.unlockedAchievements),
    };
    return JSON.stringify(payload);
  }

  public loadSaveData(json?: string): void {
    if (!json) return;
    try {
      const parsed = JSON.parse(json) as Partial<ReputationSaveData>;
      if (Array.isArray(parsed.reviews)) this.reviews = parsed.reviews;
      if (Array.isArray(parsed.loyalty)) {
        this.loyaltyMap.clear();
        for (const l of parsed.loyalty) this.loyaltyMap.set(l.customerName, l);
      }
      if (Array.isArray(parsed.negativeEvents)) this.negativeEvents = parsed.negativeEvents;
      if (Array.isArray(parsed.unlockedAchievementIds)) {
        this.unlockedAchievements.clear();
        for (const id of parsed.unlockedAchievementIds) this.unlockedAchievements.add(id);
      }
      this.seq = this.reviews.length + this.negativeEvents.length + 1;
    } catch {
      // Ignore malformed payload
    }
  }
}
