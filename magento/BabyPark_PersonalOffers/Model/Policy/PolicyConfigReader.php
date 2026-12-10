<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Model\Policy;

use BabyPark\PersonalOffers\Core\Model\CategoryLimit;
use BabyPark\PersonalOffers\Core\Model\ExceptionMode;
use BabyPark\PersonalOffers\Core\Model\GlobalLimits;

/**
 * Reads serialized V16 rules from Magento config/DB (stub defaults until importer lands).
 */
class PolicyConfigReader
{
    public function globalLimits(): GlobalLimits
    {
        return new GlobalLimits(baseMaxDiscountPercent: 10, extraMaxDiscountPercent: 5);
    }

    /** @return array<int, CategoryLimit> */
    public function categoryLimits(): array
    {
        return [];
    }

    public function skuExceptionFor(string $sku): ExceptionMode
    {
        return ExceptionMode::INHERIT;
    }

    public function productExceptionFor(int $productId): ExceptionMode
    {
        return ExceptionMode::INHERIT;
    }
}