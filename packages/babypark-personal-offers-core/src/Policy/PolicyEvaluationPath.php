<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Policy;

/**
 * Drupal exposes two policy evaluators; production new bids use AUTO_DISCOUNT (fail-closed on missing category limit).
 */
enum PolicyEvaluationPath: string
{
    case AUTO_DISCOUNT = 'auto_discount';
    case AUTO_CATEGORY = 'auto_category';
}