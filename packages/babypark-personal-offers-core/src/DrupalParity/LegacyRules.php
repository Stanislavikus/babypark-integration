<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\DrupalParity;

/**
 * Merged legacy rules array (defaults + overrides) as used by auto_category_policy.
 */
final class LegacyRules
{
    /**
     * @param array<string, mixed> $defaults
     * @param array<string, mixed> $overrides
     * @return array<string, mixed>
     */
    public static function merge(array $defaults, array $overrides): array
    {
        $merged = $defaults;
        foreach ($overrides as $key => $value) {
            if (is_array($value) && isset($merged[$key]) && is_array($merged[$key])) {
                $merged[$key] = array_replace($merged[$key], $value);
            } else {
                $merged[$key] = $value;
            }
        }

        return $merged;
    }

    /**
     * @param array<string, mixed> $rules
     */
    public static function normalizeSku(string $sku): string
    {
        return strtoupper(trim($sku));
    }

    /**
     * @param array<int|string, mixed> $list
     * @return list<string>
     */
    public static function normalizeDeniedSkus(array $list): array
    {
        $out = [];
        foreach ($list as $item) {
            if (is_string($item)) {
                $out[] = self::normalizeSku($item);
            }
        }

        return $out;
    }
}