<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\DrupalParity;

/**
 * Portable mirror of bp_personal_offers_auto_category_policy() for oracle fixtures.
 */
final class LegacyAutoCategoryPolicy
{
    /** @var array<int, list<int>> */
    private const PARENT_TIDS = [
        101 => [100],
    ];

    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function evaluate(array $inputs): array
    {
        $rules = LegacyRules::merge(
            $inputs['rules_defaults'] ?? [],
            $inputs['rules_overrides'] ?? [],
        );

        $sku = (string) ($inputs['sku'] ?? '');
        $skuNorm = LegacyRules::normalizeSku($sku);
        $productNid = (int) ($inputs['product_nid'] ?? 0);
        /** @var list<int> $categoryTids */
        $categoryTids = array_map('intval', $inputs['category_tids'] ?? []);

        $deniedSkus = LegacyRules::normalizeDeniedSkus($rules['denied_skus'] ?? []);
        if (in_array($skuNorm, $deniedSkus, true)) {
            return $this->deny('sku_blocked', true);
        }

        $skuPolicy = $this->stringKeyedMap($rules['sku_policy'] ?? []);
        if (($skuPolicy[$skuNorm] ?? null) === 'deny') {
            return $this->deny('sku_denied', true);
        }

        $productPolicy = $this->nidKeyedMap($rules['product_policy'] ?? []);
        if (($productPolicy[$productNid] ?? null) === 'deny') {
            return $this->deny('product_denied', true);
        }

        $deniedTids = array_map('intval', $rules['denied_tids'] ?? []);
        foreach ($categoryTids as $tid) {
            if ($this->tidBlockedByDeniedList($tid, $deniedTids)) {
                return $this->deny('category_denied', true);
            }
        }

        $categoryCaps = $this->intKeyedMap($rules['category_caps'] ?? []);
        $allowedTids = array_map('intval', $rules['allowed_tids'] ?? []);
        $skuCaps = $this->intSkuCapsMap($rules['sku_caps'] ?? []);
        $maxPercentDefault = (int) ($rules['max_percent'] ?? 0);

        $matchedTids = [];
        $strictestCap = null;

        if ($categoryTids !== []) {
            foreach ($categoryTids as $productTid) {
                foreach ($categoryCaps as $capTid => $capPercent) {
                    if ($this->tidIsSelfOrDescendantOf($productTid, (int) $capTid)) {
                        $matchedTids[] = (int) $capTid;
                        $strictestCap = $strictestCap === null
                            ? (int) $capPercent
                            : min($strictestCap, (int) $capPercent);
                    }
                }
            }
            $matchedTids = array_values(array_unique($matchedTids));

            if ($strictestCap === null) {
                foreach ($categoryTids as $productTid) {
                    if ($this->tidAllowedByList($productTid, $allowedTids)) {
                        return $this->allow($maxPercentDefault, []);
                    }
                }

                if (($skuPolicy[$skuNorm] ?? null) === 'allow' || ($productPolicy[$productNid] ?? null) === 'allow') {
                    return $this->allow($maxPercentDefault, []);
                }

                return $this->deny('category_not_allowed', false);
            }

            $cap = $strictestCap;
            if (isset($skuCaps[$skuNorm])) {
                $cap = min($cap, (int) $skuCaps[$skuNorm]);
            }

            return $this->allow($cap, $matchedTids);
        }

        if (($skuPolicy[$skuNorm] ?? null) === 'allow' || ($productPolicy[$productNid] ?? null) === 'allow') {
            return $this->allow($maxPercentDefault, []);
        }

        return $this->deny('category_not_allowed', false);
    }

    /**
     * @param list<int> $matchedTids
     * @return array<string, mixed>
     */
    private function allow(int $maxPercent, array $matchedTids): array
    {
        return [
            'allowed' => true,
            'hard_denied' => false,
            'max_percent' => $maxPercent,
            'reason' => 'category_policy_allowed',
            'matched_tids' => $matchedTids,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    private function deny(string $reason, bool $hardDenied): array
    {
        return [
            'allowed' => false,
            'hard_denied' => $hardDenied,
            'max_percent' => null,
            'reason' => $reason,
            'matched_tids' => [],
        ];
    }

    /** @param list<int> $deniedTids */
    private function tidBlockedByDeniedList(int $tid, array $deniedTids): bool
    {
        foreach ($deniedTids as $denied) {
            if ($tid === $denied || $this->tidIsSelfOrDescendantOf($tid, $denied)) {
                return true;
            }
        }

        return false;
    }

    /** @param list<int> $allowedTids */
    private function tidAllowedByList(int $tid, array $allowedTids): bool
    {
        foreach ($allowedTids as $allowed) {
            if ($tid === $allowed || $this->tidIsSelfOrDescendantOf($tid, $allowed)) {
                return true;
            }
        }

        return false;
    }

    private function tidIsSelfOrDescendantOf(int $tid, int $ancestorTid): bool
    {
        if ($tid === $ancestorTid) {
            return true;
        }
        $parents = self::PARENT_TIDS[$tid] ?? [];

        return in_array($ancestorTid, $parents, true);
    }

    /**
     * @return array<string, string>
     */
    private function stringKeyedMap(mixed $raw): array
    {
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach ($raw as $key => $value) {
            if (is_string($key) && is_string($value)) {
                $out[LegacyRules::normalizeSku($key)] = $value;
            }
        }

        return $out;
    }

    /**
     * @return array<int, string>
     */
    private function nidKeyedMap(mixed $raw): array
    {
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach ($raw as $key => $value) {
            $nid = is_int($key) ? $key : (is_string($key) ? (int) $key : 0);
            if ($nid > 0 && is_string($value)) {
                $out[$nid] = $value;
            }
        }

        return $out;
    }

    /**
     * @return array<string, int>
     */
    private function intSkuCapsMap(mixed $raw): array
    {
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach ($raw as $key => $value) {
            if (is_string($key) && is_numeric($value)) {
                $out[LegacyRules::normalizeSku($key)] = (int) $value;
            }
        }

        return $out;
    }

    /**
     * @return array<int, int>
     */
    private function intKeyedMap(mixed $raw): array
    {
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach ($raw as $key => $value) {
            $tid = is_int($key) ? $key : (int) $key;
            if (is_numeric($value)) {
                $out[$tid] = (int) $value;
            }
        }

        return $out;
    }
}