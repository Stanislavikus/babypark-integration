<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Api;

use BabyPark\PersonalOffers\Core\Model\ProductFacts;
use BabyPark\PersonalOffers\Core\Policy\PolicyResult;

interface PolicyEvaluationInterface
{
    public function evaluate(ProductFacts $product): PolicyResult;
}