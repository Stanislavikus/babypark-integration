<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\DrupalParity;

/**
 * Portable mirror of bp_personal_offers_auto_category_policy() for oracle fixtures.
 */
final class LegacyAutoCategoryPolicy
{
    /** @var list<array{tid: int, parents: list<int>}> */
    private const DEFAULT_ORACLE_TAXONOMY = [
        ['tid' => 100, 'parents' => []],
        ['tid' => 101, 'parents' => [100]],
        ['tid' => 200, 'parents' => []],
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
        $taxonomy = $this->buildTaxonomy($inputs);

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
            if ($this->tidBlockedByDeniedList($tid, $deniedTids, $taxonomy)) {
                return $this->deny('category_denied', true);
            }
        }

        $categoryCaps = $this->intKeyedMap($rules['category_caps'] ?? []);
        $allowedTids = array_map('intval', $rules['allowed_tids'] ?? []);
        $skuCaps = $this->intSkuCapsMap($rules['sku_caps'] ?? []);
        $maxPercentDefault = (int) ($rules['max_percent'] ?? 0);

        /** @var list<array{percent: int, matched_tid: ?int}> $limits */
        $limits = [];
        foreach ($categoryTids as $productTid) {
            $closest = $this->closestCategoryCap($productTid, $categoryCaps, $taxonomy);
            if ($closest !== null) {
                $limits[] = $closest;
            }
        }
        if (isset($skuCaps[$skuNorm])) {
            $limits[] = ['percent' => $skuCaps[$skuNorm], 'matched_tid' => null];
        }

        if ($limits !== []) {
            $cap = min(array_map(static fn (array $row): int => $row['percent'], $limits));
            $matchedTids = [];
            foreach ($limits as $row) {
                if ($row['matched_tid'] !== null) {
                    $matchedTids[] = $row['matched_tid'];
                }
            }

            return $this->allow($cap, array_values(array_unique($matchedTids)));
        }

        if ($categoryTids !== []) {
            foreach ($categoryTids as $productTid) {
                if ($this->tidAllowedByList($productTid, $allowedTids, $taxonomy)) {
                    return $this->allow($this->withSkuCap($maxPercentDefault, $skuCaps, $skuNorm), []);
                }
            }

            if (($skuPolicy[$skuNorm] ?? null) === 'allow' || ($productPolicy[$productNid] ?? null) === 'allow') {
                return $this->allow($this->withSkuCap($maxPercentDefault, $skuCaps, $skuNorm), []);
            }

            return $this->deny('category_not_allowed', false);
        }

        if (($skuPolicy[$skuNorm] ?? null) === 'allow' || ($productPolicy[$productNid] ?? null) === 'allow') {
            return $this->allow($this->withSkuCap($maxPercentDefault, $skuCaps, $skuNorm), []);
        }

        return $this->deny('category_not_allowed', false);
    }

    /**
     * @param array<string, mixed> $inputs
     */
    private function buildTaxonomy(array $inputs): SyntheticTaxonomy
    {
        /** @var list<array<string, mixed>> $incoming */
        $incoming = is_array($inputs['synthetic_taxonomy'] ?? null)
            ? $inputs['synthetic_taxonomy']
            : [];

        /** @var array<int, array{tid: int, parents: list<int>}> $merged */
        $merged = [];
        foreach (self::DEFAULT_ORACLE_TAXONOMY as $term) {
            $merged[$term['tid']] = $term;
        }
        foreach ($incoming as $term) {
            if (!is_array($term)) {
                continue;
            }
            $tid = (int) ($term['tid'] ?? 0);
            if ($tid <= 0) {
                continue;
            }
            $merged[$tid] = [
                'tid' => $tid,
                'parents' => array_map('intval', $term['parents'] ?? []),
            ];
        }

        return new SyntheticTaxonomy(array_values($merged));
    }

    /**
     * @param array<int, int> $categoryCaps
     * @return ?array{percent: int, matched_tid: int}
     */
    private function closestCategoryCap(int $tid, array $categoryCaps, SyntheticTaxonomy $taxonomy): ?array
    {
        $chain = $taxonomy->chainIncludingSelf($tid);
        if ($chain === []) {
            $chain = [$tid];
        }

        foreach ($chain as $chainTid) {
            if (isset($categoryCaps[$chainTid])) {
                return [
                    'percent' => $categoryCaps[$chainTid],
                    'matched_tid' => $chainTid,
                ];
            }
        }

        return null;
    }

    /**
     * @param array<string, int> $skuCaps
     */
    private function withSkuCap(int $basePercent, array $skuCaps, string $skuNorm): int
    {
        if (!isset($skuCaps[$skuNorm])) {
            return $basePercent;
        }

        return min($basePercent, $skuCaps[$skuNorm]);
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
    private function tidBlockedByDeniedList(int $tid, array $deniedTids, SyntheticTaxonomy $taxonomy): bool
    {
        $chain = $taxonomy->chainIncludingSelf($tid);
        if ($chain === []) {
            $chain = [$tid];
        }
        foreach ($deniedTids as $denied) {
            if (in_array($denied, $chain, true)) {
                return true;
            }
        }

        return false;
    }

    /** @param list<int> $allowedTids */
    private function tidAllowedByList(int $tid, array $allowedTids, SyntheticTaxonomy $taxonomy): bool
    {
        $chain = $taxonomy->chainIncludingSelf($tid);
        if ($chain === []) {
            $chain = [$tid];
        }
        foreach ($allowedTids as $allowed) {
            if (in_array($allowed, $chain, true)) {
                return true;
            }
        }

        return false;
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