<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\State;

final class TransitionResult
{
    public function __construct(
        public readonly bool $ok,
        public readonly OfferState $from,
        public readonly ?OfferState $to,
        public readonly string $code,
    ) {
    }

    public static function success(OfferState $from, OfferState $to): self
    {
        return new self(true, $from, $to, 'ok');
    }

    public static function rejected(OfferState $from, string $code): self
    {
        return new self(false, $from, null, $code);
    }
}