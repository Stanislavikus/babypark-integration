<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Oracle;

use BabyPark\PersonalOffers\Core\DrupalParity\BidGuard;
use BabyPark\PersonalOffers\Core\DrupalParity\LegacyAutoCategoryPolicy;
use BabyPark\PersonalOffers\Core\DrupalParity\UnifiedAutoDiscountPolicy;

/**
 * Executes portable-core logic for migration-archive JSON scenarios.
 */
final class MigrationScenarioRunner
{
    /**
     * @param array<string, mixed> $scenario
     * @return array<string, mixed>
     */
    public function run(array $scenario): array
    {
        $symbol = (string) ($scenario['source']['symbol'] ?? '');
        $inputs = $scenario['inputs'] ?? [];
        if (!is_array($inputs)) {
            throw new \InvalidArgumentException('scenario inputs must be object');
        }

        return match ($symbol) {
            'bp_personal_offers_auto_category_policy' => (new LegacyAutoCategoryPolicy())->evaluate($inputs),
            'bp_personal_offers_auto_discount_policy' => (new UnifiedAutoDiscountPolicy())->evaluate($inputs),
            'bp_personal_offers_bid_guard_parse_percent_bps' => (new BidGuard())->parsePercentBps($inputs),
            'bp_personal_offers_bid_guard_price_kop' => (new BidGuard())->priceKop($inputs),
            'bp_personal_offers_bid_guard_floor_for_bps' => (new BidGuard())->floorForBps($inputs),
            'bp_personal_offers_bid_guard_item_price_allows' => (new BidGuard())->itemPriceAllows($inputs),
            'bp_personal_offers_bid_guard_floor_resolve_with' => (new BidGuard())->floorResolveWith($inputs),
            default => throw new \InvalidArgumentException('Unknown oracle symbol: ' . $symbol),
        };
    }
}