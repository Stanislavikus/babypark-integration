<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Policy;

use BabyPark\PersonalOffers\Core\Model\CategoryLimit;
use BabyPark\PersonalOffers\Core\Model\ExceptionMode;
use BabyPark\PersonalOffers\Core\Model\GlobalLimits;
use BabyPark\PersonalOffers\Core\Model\ProductFacts;
use BabyPark\PersonalOffers\Core\Money\UahMoney;

/**
 * V16 eligibility and cap evaluation. Default path mirrors bp_personal_offers_auto_discount_policy() fail-closed semantics.
 */
final class PolicyEngine
{
    /**
     * @param array<int, CategoryLimit> $categoryLimits keyed by category id
     */
    public function __construct(
        private readonly GlobalLimits $global,
        private readonly array $categoryLimits = [],
        private readonly ExceptionMode $skuException = ExceptionMode::INHERIT,
        private readonly ExceptionMode $productException = ExceptionMode::INHERIT,
        private readonly bool $brandDenied = false,
        private readonly bool $promoBargainDenied = true,
        private readonly bool $managerOnly = false,
        private readonly bool $repeatVisitBlocked = false,
        private readonly PolicyEvaluationPath $path = PolicyEvaluationPath::AUTO_DISCOUNT,
    ) {
    }

    public function evaluate(ProductFacts $product): PolicyResult
    {
        if ($this->brandDenied) {
            return PolicyResult::deny(ReasonCode::BRAND_DENIED, ['brand_id' => $product->brandId]);
        }

        if ($this->promoBargainDenied && $product->isPromotional) {
            return PolicyResult::deny(ReasonCode::PROMO_RESTRICTED);
        }

        if (!$product->stockEligible) {
            return PolicyResult::deny(ReasonCode::STOCK_RESTRICTED);
        }

        if ($product->sellPriceKopiyky > 0 && $product->currentPriceKopiyky < $product->sellPriceKopiyky) {
            return PolicyResult::deny(ReasonCode::SELL_PRICE_VIOLATION, [
                'current_kop' => $product->currentPriceKopiyky,
                'sell_kop' => $product->sellPriceKopiyky,
            ]);
        }

        if ($this->managerOnly) {
            return PolicyResult::deny(ReasonCode::MANAGER_RESTRICTED);
        }

        if ($this->repeatVisitBlocked) {
            return PolicyResult::deny(ReasonCode::REPEAT_VISIT_RESTRICTED);
        }

        if ($this->skuException === ExceptionMode::DENY) {
            return PolicyResult::deny(ReasonCode::SKU_DENIED, ['sku' => $product->sku]);
        }

        if ($this->productException === ExceptionMode::DENY) {
            return PolicyResult::deny(ReasonCode::PRODUCT_DENIED, ['product_id' => $product->productId]);
        }

        $categoryOutcome = $this->resolveCategories($product);
        if (!$categoryOutcome['allowed']) {
            return PolicyResult::deny($categoryOutcome['reason'], $categoryOutcome['meta']);
        }

        $percentCap = min(
            $this->global->baseMaxDiscountPercent + $this->global->extraMaxDiscountPercent,
            $categoryOutcome['limit_percent'],
        );

        $capKop = UahMoney::percentDiscountCap($product->currentPriceKopiyky, $percentCap);

        if ($this->global->skuCapKopiyky !== null && $capKop > $this->global->skuCapKopiyky) {
            return PolicyResult::deny(ReasonCode::SKU_CAP_EXCEEDED, [
                'cap_kop' => $capKop,
                'sku_cap_kop' => $this->global->skuCapKopiyky,
            ]);
        }

        if ($this->global->maxDropPercent > 0) {
            $floor = UahMoney::percentDiscountCap($product->currentPriceKopiyky, 100 - $this->global->maxDropPercent);
            $capKop = min($capKop, $floor === 0 ? $product->currentPriceKopiyky : $floor);
        }

        $constraints = [
            'path' => $this->path->value,
            'category_limit_percent' => $categoryOutcome['limit_percent'],
            'global_base_percent' => $this->global->baseMaxDiscountPercent,
            'global_extra_percent' => $this->global->extraMaxDiscountPercent,
            'strictest_category_id' => $categoryOutcome['strictest_category_id'] ?? null,
        ];

        return PolicyResult::allow(
            $constraints,
            $capKop,
            $this->minimumOfferKopiyky($product, $capKop),
        );
    }

    private function minimumOfferKopiyky(ProductFacts $product, int $capKop): int
    {
        return max(0, $product->currentPriceKopiyky - $capKop);
    }

    /**
     * @return array{allowed: bool, reason?: ReasonCode, meta?: array<string, mixed>, limit_percent?: int, strictest_category_id?: int}
     */
    private function resolveCategories(ProductFacts $product): array
    {
        if ($product->categoryIds === []) {
            return $this->handleMissingCategoryLimit();
        }

        $resolved = [];
        foreach ($product->categoryIds as $categoryId) {
            $resolved[] = $this->resolveOneCategory($categoryId);
        }

        if ($this->path === PolicyEvaluationPath::AUTO_CATEGORY) {
            $allowOverride = $this->skuException === ExceptionMode::ALLOW
                || $this->productException === ExceptionMode::ALLOW;
            $anyAllowWithoutLimit = false;
            foreach ($resolved as $row) {
                if ($row['hard_deny']) {
                    continue;
                }
                if ($row['limit_percent'] === null && $allowOverride) {
                    $anyAllowWithoutLimit = true;
                }
            }
            if ($anyAllowWithoutLimit) {
                $resolved[] = [
                    'hard_deny' => false,
                    'limit_percent' => $this->global->baseMaxDiscountPercent + $this->global->extraMaxDiscountPercent,
                    'category_id' => null,
                    'source' => 'allow_override',
                ];
            }
        }

        $strictest = null;
        foreach ($resolved as $row) {
            if ($row['hard_deny']) {
                return [
                    'allowed' => false,
                    'reason' => ReasonCode::CATEGORY_DENIED,
                    'meta' => ['category_id' => $row['category_id']],
                ];
            }
            if ($row['explicit_zero']) {
                return [
                    'allowed' => false,
                    'reason' => ReasonCode::CATEGORY_LIMIT_ZERO,
                    'meta' => ['category_id' => $row['category_id']],
                ];
            }
            if ($row['limit_percent'] === null) {
                return $this->handleMissingCategoryLimit([
                    'category_id' => $row['category_id'],
                ]);
            }
            if ($strictest === null || $row['limit_percent'] < $strictest['limit_percent']) {
                $strictest = $row;
            }
        }

        if ($strictest === null) {
            return $this->handleMissingCategoryLimit();
        }

        if (count($resolved) > 1) {
            return [
                'allowed' => true,
                'limit_percent' => $strictest['limit_percent'],
                'strictest_category_id' => $strictest['category_id'],
                'meta' => ['multi_category' => true],
            ];
        }

        return [
            'allowed' => true,
            'limit_percent' => $strictest['limit_percent'],
            'strictest_category_id' => $strictest['category_id'],
        ];
    }

    /**
     * @return array{hard_deny: bool, limit_percent: ?int, explicit_zero: bool, category_id: int}
     */
    private function resolveOneCategory(int $categoryId): array
    {
        $limit = $this->categoryLimits[$categoryId] ?? null;
        if ($limit === null) {
            return [
                'hard_deny' => false,
                'limit_percent' => null,
                'explicit_zero' => false,
                'category_id' => $categoryId,
            ];
        }

        if ($limit->hardDeny) {
            return [
                'hard_deny' => true,
                'limit_percent' => 0,
                'explicit_zero' => false,
                'category_id' => $categoryId,
            ];
        }

        if ($limit->explicitZeroLimit) {
            return [
                'hard_deny' => false,
                'limit_percent' => 0,
                'explicit_zero' => true,
                'category_id' => $categoryId,
            ];
        }

        $percent = $limit->limitPercent;
        if ($percent === null && $limit->parentCategoryId !== null) {
            $parent = $this->resolveOneCategory($limit->parentCategoryId);
            return [
                'hard_deny' => $parent['hard_deny'],
                'limit_percent' => $parent['limit_percent'],
                'explicit_zero' => $parent['explicit_zero'],
                'category_id' => $categoryId,
            ];
        }

        return [
            'hard_deny' => false,
            'limit_percent' => $percent,
            'explicit_zero' => false,
            'category_id' => $categoryId,
        ];
    }

    /**
     * @param array<string, mixed> $meta
     * @return array{allowed: bool, reason?: ReasonCode, meta?: array<string, mixed>, limit_percent?: int}
     */
    private function handleMissingCategoryLimit(array $meta = []): array
    {
        if ($this->path === PolicyEvaluationPath::AUTO_CATEGORY) {
            if ($this->skuException === ExceptionMode::ALLOW || $this->productException === ExceptionMode::ALLOW) {
                return [
                    'allowed' => true,
                    'limit_percent' => $this->global->baseMaxDiscountPercent + $this->global->extraMaxDiscountPercent,
                ];
            }
        }

        return [
            'allowed' => false,
            'reason' => ReasonCode::CATEGORY_NOT_ALLOWED,
            'meta' => $meta + [
                'sku_exception' => $this->skuException->value,
                'product_exception' => $this->productException->value,
            ],
        ];
    }
}