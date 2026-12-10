<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Api;

interface OfferRepositoryInterface
{
    /**
     * @param array<string, mixed> $data
     */
    public function createDraft(array $data): string;
}