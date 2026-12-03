<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Model;

final class GlobalLimits
{
    public function __construct(
        public readonly int $baseMaxDiscountPercent,
        public readonly int $extraMaxDiscountPercent,
        public readonly int $maxDropPercent = 0,
        public readonly ?int $skuCapKopiyky = null,
    ) {
    }
}