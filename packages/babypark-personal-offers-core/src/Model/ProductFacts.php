<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Model;

final class ProductFacts
{
    /**
     * @param list<int> $categoryIds
     */
    public function __construct(
        public readonly string $sku,
        public readonly int $productId,
        public readonly array $categoryIds,
        public readonly ?int $brandId,
        public readonly int $currentPriceKopiyky,
        public readonly int $sellPriceKopiyky,
        public readonly bool $isPromotional,
        public readonly bool $stockEligible,
    ) {
    }
}