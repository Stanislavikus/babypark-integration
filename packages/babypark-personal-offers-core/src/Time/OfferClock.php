<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Time;

/**
 * UTC storage; Kyiv display for customer-facing deadlines.
 */
final class OfferClock
{
  private const KYIV = 'Europe/Kyiv';

    public static function utcNow(): \DateTimeImmutable
    {
        return new \DateTimeImmutable('now', new \DateTimeZone('UTC'));
    }

    public static function expiresAtUtc(\DateTimeImmutable $issuedUtc, int $ttlSeconds): \DateTimeImmutable
    {
        return $issuedUtc->modify('+' . $ttlSeconds . ' seconds');
    }

    /**
     * Coupon TTL is fixed at issue time; changing shop TTL config must not rewrite issued coupons.
     */
    public static function isExpired(\DateTimeImmutable $nowUtc, \DateTimeImmutable $expiresUtc): bool
    {
        return $nowUtc >= $expiresUtc;
    }

    public static function formatKyiv(\DateTimeImmutable $instantUtc): string
    {
        return $instantUtc->setTimezone(new \DateTimeZone(self::KYIV))->format('Y-m-d H:i T');
    }
}