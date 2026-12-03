<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Model;

enum ExceptionMode: string
{
    case INHERIT = 'inherit';
    case ALLOW = 'allow';
    case DENY = 'deny';
}