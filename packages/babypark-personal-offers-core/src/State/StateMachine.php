<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\State;

/**
 * Explicit allowed transitions for V16 offer lifecycle (reproducible by state, not log text).
 */
final class StateMachine
{
    /** @var array<string, list<string>> */
    private const TRANSITIONS = [
        'draft' => ['awaiting_manager', 'auto_countered', 'manager_approved', 'final_check_failed'],
        'awaiting_manager' => ['manager_approved', 'manager_alt_price', 'manager_declined', 'expired', 'timer_base'],
        'auto_countered' => ['customer_accepted', 'customer_declined', 'timer_extra', 'expired'],
        'customer_accepted' => ['coupon_issued', 'final_check_failed', 'mail_failed'],
        'customer_declined' => ['closed', 'timer_decline'],
        'manager_approved' => ['coupon_issued', 'final_check_failed', 'mail_failed'],
        'manager_alt_price' => ['customer_accepted', 'customer_declined', 'expired'],
        'manager_declined' => ['closed', 'mail_failed'],
        'timer_base' => ['manager_approved', 'manager_declined', 'expired'],
        'timer_extra' => ['customer_accepted', 'customer_declined', 'expired'],
        'timer_decline' => ['closed', 'expired'],
        'coupon_issued' => ['coupon_redeemed', 'expired', 'mail_retry_pending'],
        'final_check_failed' => ['closed', 'draft'],
        'mail_failed' => ['mail_retry_pending', 'closed'],
        'mail_retry_pending' => ['coupon_issued', 'mail_failed', 'closed'],
        'expired' => ['closed'],
        'coupon_redeemed' => ['closed'],
        'closed' => [],
    ];

    public function transition(OfferState $from, OfferState $to): TransitionResult
    {
        $allowed = self::TRANSITIONS[$from->value] ?? [];
        if (!in_array($to->value, $allowed, true)) {
            return TransitionResult::rejected($from, 'invalid_transition');
        }

        return TransitionResult::success($from, $to);
    }

    public function canTransition(OfferState $from, OfferState $to): bool
    {
        return $this->transition($from, $to)->ok;
    }
}