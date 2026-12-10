<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Policy;

final class PolicyResult
{
    /**
     * @param array<string, mixed> $constraints
     */
    public function __construct(
        public readonly bool $allowed,
        public readonly ReasonCode $reasonCode,
        public readonly array $constraints = [],
        public readonly ?int $effectiveCapKopiyky = null,
        public readonly ?int $minimumOfferKopiyky = null,
    ) {
    }

    /**
     * @param array<string, mixed> $constraints
     */
    public static function allow(
        array $constraints = [],
        ?int $effectiveCapKopiyky = null,
        ?int $minimumOfferKopiyky = null,
    ): self {
        return new self(true, ReasonCode::ELIGIBLE, $constraints, $effectiveCapKopiyky, $minimumOfferKopiyky);
    }

    public static function deny(ReasonCode $code, array $constraints = []): self
    {
        return new self(false, $code, $constraints);
    }
}