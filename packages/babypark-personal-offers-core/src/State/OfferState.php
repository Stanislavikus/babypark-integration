<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\State;

enum OfferState: string
{
    case DRAFT = 'draft';
    case AWAITING_MANAGER = 'awaiting_manager';
    case AUTO_COUNTERED = 'auto_countered';
    case CUSTOMER_ACCEPTED = 'customer_accepted';
    case CUSTOMER_DECLINED = 'customer_declined';
    case MANAGER_APPROVED = 'manager_approved';
    case MANAGER_ALT_PRICE = 'manager_alt_price';
    case MANAGER_DECLINED = 'manager_declined';
    case TIMER_BASE = 'timer_base';
    case TIMER_EXTRA = 'timer_extra';
    case TIMER_DECLINE = 'timer_decline';
    case COUPON_ISSUED = 'coupon_issued';
    case FINAL_CHECK_FAILED = 'final_check_failed';
    case MAIL_FAILED = 'mail_failed';
    case MAIL_RETRY_PENDING = 'mail_retry_pending';
    case EXPIRED = 'expired';
    case COUPON_REDEEMED = 'coupon_redeemed';
    case CLOSED = 'closed';
}