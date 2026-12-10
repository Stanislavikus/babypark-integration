<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Policy;

use BabyPark\PersonalOffers\Core\Model\CategoryLimit;
use BabyPark\PersonalOffers\Core\Model\ExceptionMode;
use BabyPark\PersonalOffers\Core\Model\GlobalLimits;
use BabyPark\PersonalOffers\Core\Model\ProductFacts;
use BabyPark\PersonalOffers\Core\Policy\PolicyEngine;
use BabyPark\PersonalOffers\Core\Policy\PolicyEvaluationPath;
use BabyPark\PersonalOffers\Core\Policy\ReasonCode;
use PHPUnit\Framework\TestCase;

/**
 * §3.1 allow vs fail-closed category limit behavior (AUTO_DISCOUNT production path).
 */
final class AllowBehaviorTest extends TestCase
{
    private function product(int $categoryId = 10): ProductFacts
    {
        return new ProductFacts(
            sku: 'SKU-1',
            productId: 100,
            categoryIds: [$categoryId],
            brandId: null,
            currentPriceKopiyky: 100_000,
            sellPriceKopiyky: 100_000,
            isPromotional: false,
            stockEligible: true,
        );
    }

    public function testCategoryForbiddenSkuAllowStillDenied(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5),
            [10 => new CategoryLimit(10, hardDeny: true)],
            skuException: ExceptionMode::ALLOW,
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $result = $engine->evaluate($this->product());
        self::assertFalse($result->allowed);
        self::assertSame(ReasonCode::CATEGORY_DENIED, $result->reasonCode);
    }

    public function testCategoryForbiddenProductAllowStillDenied(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5),
            [10 => new CategoryLimit(10, hardDeny: true)],
            productException: ExceptionMode::ALLOW,
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $result = $engine->evaluate($this->product());
        self::assertFalse($result->allowed);
        self::assertSame(ReasonCode::CATEGORY_DENIED, $result->reasonCode);
    }

    public function testMissingCategoryLimitSkuAllowFailsClosed(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5),
            [],
            skuException: ExceptionMode::ALLOW,
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $result = $engine->evaluate($this->product());
        self::assertFalse($result->allowed);
        self::assertSame(ReasonCode::CATEGORY_NOT_ALLOWED, $result->reasonCode);
    }

    public function testMissingCategoryLimitProductAllowFailsClosed(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5),
            [],
            productException: ExceptionMode::ALLOW,
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $result = $engine->evaluate($this->product());
        self::assertFalse($result->allowed);
        self::assertSame(ReasonCode::CATEGORY_NOT_ALLOWED, $result->reasonCode);
    }

    public function testCategoryAllowedSkuDenyRejected(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5),
            [10 => new CategoryLimit(10, limitPercent: 20)],
            skuException: ExceptionMode::DENY,
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $result = $engine->evaluate($this->product());
        self::assertFalse($result->allowed);
        self::assertSame(ReasonCode::SKU_DENIED, $result->reasonCode);
    }

    public function testSkuCapWithoutCategoryLimitFailsClosedBeforeCap(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5, skuCapKopiyky: 5_000),
            [],
            skuException: ExceptionMode::ALLOW,
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $result = $engine->evaluate($this->product());
        self::assertFalse($result->allowed);
        self::assertSame(ReasonCode::CATEGORY_NOT_ALLOWED, $result->reasonCode);
    }

    public function testMultipleCategoriesUsesStrictestLimit(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(30, 0),
            [
                10 => new CategoryLimit(10, limitPercent: 15),
                20 => new CategoryLimit(20, limitPercent: 8),
            ],
            path: PolicyEvaluationPath::AUTO_DISCOUNT,
        );
        $product = new ProductFacts(
            sku: 'SKU-2',
            productId: 101,
            categoryIds: [10, 20],
            brandId: null,
            currentPriceKopiyky: 50_000,
            sellPriceKopiyky: 50_000,
            isPromotional: false,
            stockEligible: true,
        );
        $result = $engine->evaluate($product);
        self::assertTrue($result->allowed);
        self::assertSame(8, $result->constraints['category_limit_percent']);
        self::assertSame(20, $result->constraints['strictest_category_id']);
    }

    public function testAutoCategoryPathDocumentsAllowWithoutCategoryLimit(): void
    {
        $engine = new PolicyEngine(
            new GlobalLimits(10, 5),
            [],
            skuException: ExceptionMode::ALLOW,
            path: PolicyEvaluationPath::AUTO_CATEGORY,
        );
        $result = $engine->evaluate($this->product());
        self::assertTrue($result->allowed);
        self::assertSame(ReasonCode::ELIGIBLE, $result->reasonCode);
    }
}