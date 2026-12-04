<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Policy;

use BabyPark\PersonalOffers\Core\DrupalParity\LegacyAutoCategoryPolicy;
use BabyPark\PersonalOffers\Core\DrupalParity\UnifiedAutoDiscountPolicy;
use PHPUnit\Framework\TestCase;

/**
 * Independent regressions from PR #184 parity QA (LegacyAutoCategoryPolicy AMEND).
 */
final class LegacyAutoCategoryPolicyAmendTest extends TestCase
{
    private function baseRules(): array
    {
        return [
            'denied_skus' => [],
            'sku_policy' => [],
            'product_policy' => [],
            'denied_tids' => [],
            'category_caps' => [],
            'allowed_tids' => [],
            'sku_caps' => [],
            'max_percent' => 12,
        ];
    }

    public function testSkuCapAppliesWithoutCategoryTids(): void
    {
        $policy = new LegacyAutoCategoryPolicy();
        $result = $policy->evaluate([
            'category_tids' => [],
            'product_nid' => 55,
            'sku' => 'SKU-A',
            'rules_defaults' => $this->baseRules(),
            'rules_overrides' => ['sku_caps' => ['SKU-A' => 8]],
        ]);

        self::assertTrue($result['allowed']);
        self::assertSame(8, $result['max_percent']);
        self::assertSame('category_policy_allowed', $result['reason']);
        self::assertSame([], $result['matched_tids']);
    }

    public function testInheritedParentCategoryCapViaTaxonomyGraph(): void
    {
        $policy = new LegacyAutoCategoryPolicy();
        $result = $policy->evaluate([
            'category_tids' => [501],
            'product_nid' => 55,
            'sku' => 'sku-a',
            'synthetic_taxonomy' => [
                ['tid' => 500, 'parents' => []],
                ['tid' => 501, 'parents' => [500]],
            ],
            'rules_defaults' => $this->baseRules(),
            'rules_overrides' => ['category_caps' => [500 => 15]],
        ]);

        self::assertTrue($result['allowed']);
        self::assertSame(15, $result['max_percent']);
        self::assertSame([500], $result['matched_tids']);
    }

    public function testClosestCapPerAssignedTermNotMinimumOfAllAncestors(): void
    {
        $policy = new LegacyAutoCategoryPolicy();
        $result = $policy->evaluate([
            'category_tids' => [101],
            'product_nid' => 55,
            'sku' => 'sku-a',
            'rules_defaults' => $this->baseRules(),
            'rules_overrides' => ['category_caps' => [101 => 30, 100 => 10]],
        ]);

        self::assertTrue($result['allowed']);
        self::assertSame(30, $result['max_percent']);
        self::assertSame([101], $result['matched_tids']);
    }

    public function testAllowedTidsCombinedWithSkuCapIsStrictest(): void
    {
        $policy = new LegacyAutoCategoryPolicy();
        $result = $policy->evaluate([
            'category_tids' => [101],
            'product_nid' => 55,
            'sku' => 'SKU-A',
            'rules_defaults' => $this->baseRules(),
            'rules_overrides' => [
                'allowed_tids' => [100],
                'sku_caps' => ['SKU-A' => 8],
                'max_percent' => 12,
            ],
        ]);

        self::assertTrue($result['allowed']);
        self::assertSame(8, $result['max_percent']);
        self::assertSame([], $result['matched_tids']);
    }

    public function testAutoDiscountAllowStillFailsClosedWithoutCategory(): void
    {
        $discount = new UnifiedAutoDiscountPolicy();
        $result = $discount->evaluate([
            'category_tids' => [],
            'product_nid' => 55,
            'sku' => 'SKU-A',
            'synthetic_taxonomy' => [],
            'admin_config' => [
                'global' => ['base_percent' => 5, 'extra_percent' => 2],
                'categories' => [],
            ],
            'rules_defaults' => $this->baseRules(),
            'rules_overrides' => ['sku_policy' => ['SKU-A' => 'allow']],
        ]);

        self::assertFalse($result['allowed']);
        self::assertSame('category_not_allowed', $result['reason']);
    }
}