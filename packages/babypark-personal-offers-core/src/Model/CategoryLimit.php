<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Model;

/**
 * Category policy row. null limitPercent means "no ordinary category limit configured".
 */
final class CategoryLimit
{
    public function __construct(
        public readonly int $categoryId,
        public readonly bool $hardDeny = false,
        public readonly ?int $limitPercent = null,
        public readonly bool $explicitZeroLimit = false,
        public readonly ?int $parentCategoryId = null,
    ) {
    }
}