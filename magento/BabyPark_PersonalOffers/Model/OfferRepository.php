<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Model;

use BabyPark\PersonalOffers\Api\OfferRepositoryInterface;
use BabyPark\PersonalOffers\Core\State\OfferState;

/**
 * Persistence adapter stub — full resource model arrives with Milestone B integration tests.
 */
class OfferRepository implements OfferRepositoryInterface
{
    public function createDraft(array $data): string
    {
        $data['state'] = OfferState::DRAFT->value;

        return bin2hex(random_bytes(16));
    }
}