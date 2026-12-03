<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Policy;

/**
 * Stable machine reason codes aligned with V16 fail-closed responses.
 */
enum ReasonCode: string
{
    case ELIGIBLE = 'eligible';
    case MODULE_DISABLED = 'module_disabled';
    case CATEGORY_NOT_ALLOWED = 'category_not_allowed';
    case CATEGORY_DENIED = 'category_denied';
    case CATEGORY_LIMIT_ZERO = 'category_limit_zero';
    case SKU_DENIED = 'sku_denied';
    case PRODUCT_DENIED = 'product_denied';
    case SKU_CAP_EXCEEDED = 'sku_cap_exceeded';
    case BRAND_DENIED = 'brand_denied';
    case PROMO_RESTRICTED = 'promo_restricted';
    case STOCK_RESTRICTED = 'stock_restricted';
    case SELL_PRICE_VIOLATION = 'sell_price_violation';
    case PRICE_TOO_LOW = 'price_too_low';
    case MAX_DROP_EXCEEDED = 'max_drop_exceeded';
    case FIRST_COUNTER_RULE = 'first_counter_rule';
    case MANAGER_RESTRICTED = 'manager_restricted';
    case REPEAT_VISIT_RESTRICTED = 'repeat_visit_restricted';
    case MULTI_CATEGORY_STRICTEST = 'multi_category_strictest';
}