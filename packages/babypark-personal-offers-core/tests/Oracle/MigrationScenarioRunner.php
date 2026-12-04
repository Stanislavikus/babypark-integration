<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Oracle;

use BabyPark\PersonalOffers\Core\Model\CategoryLimit;
use BabyPark\PersonalOffers\Core\Model\ExceptionMode;
use BabyPark\PersonalOffers\Core\Model\GlobalLimits;
use BabyPark\PersonalOffers\Core\Model\ProductFacts;
use BabyPark\PersonalOffers\Core\Policy\PolicyEngine;
use BabyPark\PersonalOffers\Core\Policy\PolicyEvaluationPath;
use BabyPark\PersonalOffers\Core\Policy\PolicyResult;
use BabyPark\PersonalOffers\Core\Policy\ReasonCode;
use BabyPark\PersonalOffers\Core\State\OfferState;
use BabyPark\PersonalOffers\Core\State\StateMachine;

/**
 * Executes portable-core logic for migration-archive JSON scenarios.
 */
final class MigrationScenarioRunner
{
    /**
     * @param array<string, mixed> $scenario
     * @return array<string, mixed>
     */
    public function run(array $scenario): array
    {
        $kind = (string) ($scenario['kind'] ?? 'policy_evaluation');

        return match ($kind) {
            'policy_evaluation' => $this->runPolicy($scenario),
            'state_transition' => $this->runStateTransition($scenario),
            default => throw new \InvalidArgumentException('Unknown scenario kind: ' . $kind),
        };
    }

    /**
     * @param array<string, mixed> $scenario
     * @return array<string, mixed>
     */
    private function runPolicy(array $scenario): array
    {
        $input = $scenario['input'] ?? throw new \InvalidArgumentException('policy scenario missing input');
        if (!is_array($input)) {
            throw new \InvalidArgumentException('policy input must be object');
        }

        $engine = $this->buildEngine($input);
        $product = $this->buildProduct($input['product'] ?? throw new \InvalidArgumentException('product missing'));

        return $this->normalizePolicyResult($engine->evaluate($product));
    }

    /**
     * @param array<string, mixed> $scenario
     * @return array<string, mixed>
     */
    private function runStateTransition(array $scenario): array
    {
        $input = $scenario['input'] ?? throw new \InvalidArgumentException('state scenario missing input');
        if (!is_array($input)) {
            throw new \InvalidArgumentException('state input must be object');
        }

        $from = OfferState::from((string) ($input['from'] ?? throw new \InvalidArgumentException('from missing')));
        $to = OfferState::from((string) ($input['to'] ?? throw new \InvalidArgumentException('to missing')));
        $result = (new StateMachine())->transition($from, $to);

        return [
            'ok' => $result->ok,
            'code' => $result->code,
            'from' => $from->value,
            'to' => $to->value,
        ];
    }

    /**
     * @param array<string, mixed> $input
     */
    private function buildEngine(array $input): PolicyEngine
    {
        $globalRaw = $input['global'] ?? [];
        if (!is_array($globalRaw)) {
            throw new \InvalidArgumentException('global must be object');
        }

        $global = new GlobalLimits(
            (int) ($globalRaw['base_max_discount_percent'] ?? 0),
            (int) ($globalRaw['extra_max_discount_percent'] ?? 0),
            (int) ($globalRaw['max_drop_percent'] ?? 0),
            isset($globalRaw['sku_cap_kopiyky']) ? (int) $globalRaw['sku_cap_kopiyky'] : null,
        );

        $limits = [];
        foreach ($input['category_limits'] ?? [] as $row) {
            if (!is_array($row)) {
                continue;
            }
            $categoryId = (int) ($row['category_id'] ?? 0);
            $limits[$categoryId] = new CategoryLimit(
                $categoryId,
                (bool) ($row['hard_deny'] ?? false),
                array_key_exists('limit_percent', $row) && $row['limit_percent'] !== null
                    ? (int) $row['limit_percent']
                    : null,
                (bool) ($row['explicit_zero_limit'] ?? false),
                isset($row['parent_category_id']) ? (int) $row['parent_category_id'] : null,
            );
        }

        $flags = $input['engine'] ?? [];
        if (!is_array($flags)) {
            $flags = [];
        }

        $pathValue = (string) ($flags['path'] ?? 'auto_discount');
        $path = PolicyEvaluationPath::tryFrom($pathValue) ?? PolicyEvaluationPath::AUTO_DISCOUNT;

        return new PolicyEngine(
            $global,
            $limits,
            skuException: ExceptionMode::from((string) ($flags['sku_exception'] ?? 'inherit')),
            productException: ExceptionMode::from((string) ($flags['product_exception'] ?? 'inherit')),
            brandDenied: (bool) ($flags['brand_denied'] ?? false),
            promoBargainDenied: (bool) ($flags['promo_bargain_denied'] ?? true),
            managerOnly: (bool) ($flags['manager_only'] ?? false),
            repeatVisitBlocked: (bool) ($flags['repeat_visit_blocked'] ?? false),
            path: $path,
        );
    }

    /**
     * @param array<string, mixed> $raw
     */
    private function buildProduct(array $raw): ProductFacts
    {
        $categoryIds = $raw['category_ids'] ?? [];
        if (!is_array($categoryIds)) {
            throw new \InvalidArgumentException('category_ids must be array');
        }

        return new ProductFacts(
            sku: (string) ($raw['sku'] ?? ''),
            productId: (int) ($raw['product_id'] ?? 0),
            categoryIds: array_map('intval', $categoryIds),
            brandId: array_key_exists('brand_id', $raw) && $raw['brand_id'] !== null
                ? (int) $raw['brand_id']
                : null,
            currentPriceKopiyky: (int) ($raw['current_price_kopiyky'] ?? 0),
            sellPriceKopiyky: (int) ($raw['sell_price_kopiyky'] ?? 0),
            isPromotional: (bool) ($raw['is_promotional'] ?? false),
            stockEligible: (bool) ($raw['stock_eligible'] ?? true),
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function normalizePolicyResult(PolicyResult $result): array
    {
        $payload = [
            'allowed' => $result->allowed,
            'reason' => $result->reasonCode->value,
        ];

        if ($result->effectiveCapKopiyky !== null) {
            $payload['effective_cap_kopiyky'] = $result->effectiveCapKopiyky;
        }
        if ($result->minimumOfferKopiyky !== null) {
            $payload['minimum_offer_kopiyky'] = $result->minimumOfferKopiyky;
        }

        foreach (['path', 'category_limit_percent', 'strictest_category_id'] as $key) {
            if (array_key_exists($key, $result->constraints)) {
                $payload[$key] = $result->constraints[$key];
            }
        }

        if (!$result->allowed && $result->reasonCode === ReasonCode::CATEGORY_NOT_ALLOWED) {
            $payload['auto_discount_fail_closed'] = true;
        }

        return $payload;
    }

    /**
     * @param array<string, mixed> $expected
     * @param array<string, mixed> $actual
     */
    public static function assertExpectedMatches(array $expected, array $actual, string $scenarioId): void
    {
        foreach ($expected as $key => $value) {
            if (!array_key_exists($key, $actual)) {
                throw new \PHPUnit\Framework\AssertionFailedError(
                    sprintf('Scenario %s: missing actual key %s', $scenarioId, $key),
                );
            }
            if ($actual[$key] !== $value) {
                throw new \PHPUnit\Framework\AssertionFailedError(
                    sprintf(
                        'Scenario %s: mismatch for %s; expected %s, got %s',
                        $scenarioId,
                        $key,
                        json_encode($value, JSON_THROW_ON_ERROR),
                        json_encode($actual[$key], JSON_THROW_ON_ERROR),
                    ),
                );
            }
        }
    }
}