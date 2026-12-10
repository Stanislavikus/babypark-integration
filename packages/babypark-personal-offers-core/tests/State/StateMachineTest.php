<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\State;

use BabyPark\PersonalOffers\Core\State\OfferState;
use BabyPark\PersonalOffers\Core\State\StateMachine;
use PHPUnit\Framework\TestCase;

final class StateMachineTest extends TestCase
{
    public function testHappyPathToCoupon(): void
    {
        $sm = new StateMachine();
        self::assertTrue($sm->canTransition(OfferState::DRAFT, OfferState::AUTO_COUNTERED));
        self::assertTrue($sm->canTransition(OfferState::AUTO_COUNTERED, OfferState::CUSTOMER_ACCEPTED));
        self::assertTrue($sm->canTransition(OfferState::CUSTOMER_ACCEPTED, OfferState::COUPON_ISSUED));
    }

    public function testDisallowsDuplicateCouponIssue(): void
    {
        $sm = new StateMachine();
        self::assertFalse($sm->canTransition(OfferState::COUPON_ISSUED, OfferState::COUPON_ISSUED));
    }

    public function testMailRetryDoesNotReopenClosed(): void
    {
        $sm = new StateMachine();
        self::assertFalse($sm->canTransition(OfferState::CLOSED, OfferState::MAIL_RETRY_PENDING));
    }
}