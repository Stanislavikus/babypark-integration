<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Model\Config\Source;

use Magento\Framework\Data\OptionSourceInterface;

class PolicyPath implements OptionSourceInterface
{
    public function toOptionArray(): array
    {
        return [
            ['value' => 'auto_discount', 'label' => __('Auto discount (production fail-closed)')],
            ['value' => 'auto_category', 'label' => __('Auto category (legacy documented delta)')],
        ];
    }
}