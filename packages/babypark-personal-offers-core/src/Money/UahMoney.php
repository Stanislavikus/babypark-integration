<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Money;

/**
 * Integer kopiyky (1/100 UAH) to avoid float drift at financial boundaries.
 */
final class UahMoney
{
    public static function fromHryvniaString(string $amount): int
    {
        $normalized = str_replace(',', '.', trim($amount));
        if (!preg_match('/^-?\d+(?:\.\d{1,2})?$/', $normalized)) {
            throw new \InvalidArgumentException('Invalid UAH amount: ' . $amount);
        }

        $negative = str_starts_with($normalized, '-');
        $normalized = ltrim($normalized, '-');
        [$whole, $fraction] = array_pad(explode('.', $normalized, 2), 2, '0');
        $fraction = substr(str_pad($fraction, 2, '0'), 0, 2);
        $kop = (int) $whole * 100 + (int) $fraction;

        return $negative ? -$kop : $kop;
    }

    public static function percentDiscountCap(int $priceKop, int $percent): int
    {
        if ($priceKop < 0 || $percent < 0) {
            throw new \InvalidArgumentException('price and percent must be non-negative');
        }

        // Round half up per kopiyka, matching common Drupal commerce rounding.
        $numerator = $priceKop * $percent;

        return intdiv($numerator + 50, 100);
    }

    public static function formatKopiyky(int $kop): string
    {
        $sign = $kop < 0 ? '-' : '';
        $abs = abs($kop);
        $whole = intdiv($abs, 100);
        $frac = str_pad((string) ($abs % 100), 2, '0', STR_PAD_LEFT);

        return $sign . $whole . '.' . $frac;
    }
}