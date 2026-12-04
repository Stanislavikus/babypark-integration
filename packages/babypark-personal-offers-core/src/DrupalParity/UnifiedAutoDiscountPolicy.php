<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\DrupalParity;

/**
 * Portable mirror of bp_personal_offers_auto_discount_policy() for oracle fixtures.
 */
final class UnifiedAutoDiscountPolicy
{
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

        $skuNorm = LegacyRules::normalizeSku((string) ($inputs['sku'] ?? ''));
        $productNid = (int) ($inputs['product_nid'] ?? 0);
        /** @var list<int> $categoryTids */
        $categoryTids = array_map('intval', $inputs['category_tids'] ?? []);
        $taxonomy = new SyntheticTaxonomy($inputs['synthetic_taxonomy'] ?? []);
        $admin = $inputs['admin_config'] ?? [];
        $global = is_array($admin['global'] ?? null) ? $admin['global'] : [];
        $globalBase = (int) ($global['base_percent'] ?? 0);
        $globalExtra = (int) ($global['extra_percent'] ?? 0);
        /** @var array<string, mixed> $categoryRules */
        $categoryRules = is_array($admin['categories'] ?? null) ? $admin['categories'] : [];

        $deniedSkus = LegacyRules::normalizeDeniedSkus($rules['denied_skus'] ?? []);
        if (in_array($skuNorm, $deniedSkus, true)) {
            return $this->deny('sku_blocked', true);
        }

        $skuPolicy = $this->policyMap($rules['sku_policy'] ?? [], true);
        if (($skuPolicy[$skuNorm] ?? null) === 'deny') {
            return $this->deny('sku_denied', true);
        }

        $productPolicy = $this->policyMap($rules['product_policy'] ?? [], false);
        if (($productPolicy[$productNid] ?? null) === 'deny') {
            return $this->deny('product_denied', true);
        }

        $skuCaps = $this->policyMap($rules['sku_caps'] ?? [], true, true);
        $skuCap = $skuCaps[$skuNorm] ?? null;

        if ($categoryTids === []) {
            if ($skuCap !== null) {
                return $this->allow($skuCap, $skuCap, []);
            }
            if (($skuPolicy[$skuNorm] ?? null) === 'allow' || ($productPolicy[$productNid] ?? null) === 'allow') {
                return $this->deny('category_not_allowed', false);
            }

            return $this->deny('category_not_allowed', false);
        }

        foreach ($categoryTids as $tid) {
            if (!$taxonomy->hasTid($tid)) {
                return $this->deny('category_unverified', false);
            }
        }

        $matchedKeys = [];
        $strictestBase = null;
        $strictestWithExtra = null;

        foreach ($categoryTids as $tid) {
            $resolved = $this->resolveCategoryPercents($tid, $taxonomy, $categoryRules, $globalBase, $globalExtra);
            if ($resolved === null) {
                continue;
            }
            if ($resolved['deny'] ?? false) {
                return $this->deny('category_denied', true);
            }

            $matchedKeys[] = 'tid:' . $tid;
            $base = $resolved['base'];
            $withExtra = $resolved['with_extra'];
            $strictestBase = $strictestBase === null ? $base : min($strictestBase, $base);
            $strictestWithExtra = $strictestWithExtra === null ? $withExtra : min($strictestWithExtra, $withExtra);
        }

        if ($strictestBase === null || $strictestWithExtra === null) {
            if (($skuPolicy[$skuNorm] ?? null) === 'allow' || ($productPolicy[$productNid] ?? null) === 'allow') {
                return $this->deny('category_not_allowed', false);
            }

            return $this->deny('category_not_allowed', false);
        }

        if ($skuCap !== null) {
            $strictestBase = min($strictestBase, $skuCap);
            $strictestWithExtra = min($strictestWithExtra, $skuCap);
        }

        return $this->allow($strictestBase, $strictestWithExtra, array_values(array_unique($matchedKeys)));
    }

    /**
     * @param array<string, mixed> $categoryRules
     * @return ?array{deny?: bool, base: int, with_extra: int, matched_key: string}
     */
    private function resolveCategoryPercents(
        int $tid,
        SyntheticTaxonomy $taxonomy,
        array $categoryRules,
        int $globalBase,
        int $globalExtra,
    ): ?array {
        foreach ($taxonomy->chainIncludingSelf($tid) as $chainTid) {
            $key = 'tid:' . $chainTid;
            if (!isset($categoryRules[$key]) || !is_array($categoryRules[$key])) {
                continue;
            }
            $row = $categoryRules[$key];
            $mode = (string) ($row['mode'] ?? '');
            if ($mode === 'deny') {
                return ['deny' => true, 'base' => 0, 'with_extra' => 0, 'matched_key' => $key];
            }
            if ($mode === 'custom') {
                $base = (int) ($row['base_percent'] ?? $globalBase);
                $extra = (int) ($row['extra_percent'] ?? $globalExtra);

                return [
                    'base' => $base,
                    'with_extra' => min(100, $base + $extra),
                    'matched_key' => $key,
                ];
            }
            if ($mode === 'inherit') {
                continue;
            }
        }

        return [
            'base' => $globalBase,
            'with_extra' => min(100, $globalBase + $globalExtra),
            'matched_key' => '',
        ];
    }

    /**
     * @param list<string> $matchedKeys
     * @return array<string, mixed>
     */
    private function allow(int $base, int $withExtra, array $matchedKeys): array
    {
        return [
            'allowed' => true,
            'hard_denied' => false,
            'max_percent' => $base,
            'max_with_extra_percent' => $withExtra,
            'reason' => 'unified_category_policy_allowed',
            'matched_keys' => $matchedKeys,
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
            'max_with_extra_percent' => null,
            'reason' => $reason,
            'matched_keys' => [],
        ];
    }

    /**
     * @return array<int|string, int|string>
     */
    private function policyMap(mixed $raw, bool $skuKeys, bool $numericValues = false): array
    {
        if (!is_array($raw)) {
            return [];
        }
        $out = [];
        foreach ($raw as $key => $value) {
            if ($numericValues && is_numeric($value)) {
                if ($skuKeys && is_string($key)) {
                    $out[LegacyRules::normalizeSku($key)] = (int) $value;
                }
                continue;
            }
            if (!is_string($value)) {
                continue;
            }
            if ($skuKeys && is_string($key)) {
                $out[LegacyRules::normalizeSku($key)] = $value;
            } elseif (!$skuKeys) {
                $out[is_int($key) ? $key : (int) $key] = $value;
            }
        }

        return $out;
    }
}