<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Money;

use BabyPark\PersonalOffers\Core\Money\UahMoney;
use PHPUnit\Framework\TestCase;

final class UahMoneyTest extends TestCase
{
    public function testPercentRoundHalfUp(): void
    {
        self::assertSame(3300, UahMoney::percentDiscountCap(10000, 33));
        self::assertSame(3333, UahMoney::percentDiscountCap(10100, 33));
    }

    public function testParseHryvnia(): void
    {
        self::assertSame(100050, UahMoney::fromHryvniaString('1000.50'));
        self::assertSame(100050, UahMoney::fromHryvniaString('1000,50'));
    }
}