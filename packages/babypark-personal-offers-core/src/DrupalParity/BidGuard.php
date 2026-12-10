<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\DrupalParity;

/**
 * Portable mirrors of bp_personal_offers_bid_guard_* helpers for oracle fixtures.
 */
final class BidGuard
{
    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function parsePercentBps(array $inputs): array
    {
        $text = trim((string) ($inputs['percent_text'] ?? ''));
        $normalized = str_replace(',', '.', $text);
        if (!preg_match('/^\d+(?:\.\d{1,2})?$/', $normalized)) {
            return ['bps' => false];
        }

        $value = (float) $normalized;
        if ($value < 0.01 || $value > 95.0) {
            return ['bps' => false];
        }

        return ['bps' => (int) round($value * 100)];
    }

    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function priceKop(array $inputs): array
    {
        $amount = str_replace(',', '.', trim((string) ($inputs['price_uah'] ?? '0')));

        return ['price_kop' => (int) round((float) $amount * 100)];
    }

    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function floorForBps(array $inputs): array
    {
        $priceKop = (int) ($inputs['price_kop'] ?? 0);
        $bps = $inputs['basis_points'] ?? null;
        if (!is_int($bps) || $bps < 1 || $bps > 9500) {
            return ['floor_uah' => false];
        }

        $retainedKop = (int) ceil(($priceKop * (10000 - $bps)) / 10000);

        return ['floor_uah' => (int) ceil($retainedKop / 100)];
    }

    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function itemPriceAllows(array $inputs): array
    {
        $priceKop = (int) ($inputs['price_kop'] ?? 0);
        $config = is_array($inputs['config'] ?? null) ? $inputs['config'] : [];
        $enabled = (int) ($config['min_product_price_enabled'] ?? 0) === 1;
        if (!$enabled) {
            return ['allows' => true];
        }

        $minUah = trim((string) ($config['min_product_price_uah'] ?? ''));
        if ($minUah === '' || !ctype_digit($minUah)) {
            return ['allows' => true];
        }

        $minKop = (int) $minUah * 100;

        return ['allows' => $priceKop > 100 && $priceKop >= $minKop];
    }

    /**
     * @param array<string, mixed> $inputs
     * @return array<string, mixed>
     */
    public function floorResolveWith(array $inputs): array
    {
        $config = is_array($inputs['config'] ?? null) ? $inputs['config'] : [];
        if (!empty($config['_invalid'])) {
            return [
                'enabled' => false,
                'valid' => false,
                'floor_uah' => null,
                'warnings' => ['invalid_config'],
            ];
        }

        if ((int) ($config['bid_percent_enabled'] ?? 0) !== 1) {
            return [
                'enabled' => false,
                'valid' => false,
                'floor_uah' => null,
                'warnings' => ['invalid_config'],
            ];
        }

        /** @var list<int> $categoryTids */
        $categoryTids = array_map('intval', $inputs['category_tids'] ?? []);
        $priceKop = (int) ($inputs['price_kop'] ?? 0);
        /** @var array<string, mixed> $nodes */
        $nodes = is_array($inputs['category_nodes'] ?? null) ? $inputs['category_nodes'] : [];

        foreach ($categoryTids as $tid) {
            $key = 'tid:' . $tid;
            if (!isset($nodes[$key])) {
                return [
                    'enabled' => true,
                    'valid' => false,
                    'floor_uah' => null,
                    'warnings' => ['unknown_category'],
                ];
            }
        }

        $globalPercent = (float) str_replace(',', '.', (string) ($config['global_percent'] ?? '0'));
        /** @var array<string, mixed> $categories */
        $categories = is_array($config['categories'] ?? null) ? $config['categories'] : [];

        $chosenPercent = null;
        $sources = [];
        $warnings = [];

        foreach ($categoryTids as $tid) {
            $nodeKey = 'tid:' . $tid;
            $node = $nodes[$nodeKey];
            $parentKeys = is_array($node['parent_keys'] ?? null) ? $node['parent_keys'] : [];
            if ($parentKeys === []) {
                $parentKeys = [$nodeKey];
            }

            $localPercents = [];
            $localSources = [];
            foreach ($parentKeys as $parentKey) {
                $percent = $this->resolveBidGuardPercent((string) $parentKey, $categories, $globalPercent);
                if ($percent !== null) {
                    $localPercents[] = $percent;
                    $localSources[] = (string) $parentKey;
                }
            }

            if ($localPercents === []) {
                return [
                    'enabled' => true,
                    'valid' => false,
                    'floor_uah' => null,
                    'warnings' => ['unknown_category'],
                ];
            }

            if (count($localSources) > 1) {
                $warnings[] = 'multiple_parents';
            }

            $idx = array_search(min($localPercents), $localPercents, true);
            $pickedPercent = $localPercents[$idx !== false ? $idx : 0];
            $pickedSource = $localSources[$idx !== false ? $idx : 0];

            $chosenPercent = $chosenPercent === null ? $pickedPercent : min($chosenPercent, $pickedPercent);
            $sources[] = $pickedSource;
        }

        if ($chosenPercent === null) {
            return [
                'enabled' => true,
                'valid' => false,
                'floor_uah' => null,
                'warnings' => ['unknown_category'],
            ];
        }

        $bps = (int) round($chosenPercent * 100);
        $floor = $this->floorForBps(['price_kop' => $priceKop, 'basis_points' => $bps]);

        return [
            'enabled' => true,
            'valid' => true,
            'floor_uah' => $floor['floor_uah'],
            'binding' => 'admin',
            'sources' => array_values(array_unique($sources)),
            'warnings' => array_values(array_unique($warnings)),
        ];
    }

    /**
     * @param array<string, mixed> $categories
     */
    private function resolveBidGuardPercent(string $key, array $categories, float $globalPercent): ?float
    {
        if (!isset($categories[$key]) || !is_array($categories[$key])) {
            return $globalPercent > 0 ? $globalPercent : null;
        }
        $row = $categories[$key];
        $mode = (string) ($row['mode'] ?? '');
        if ($mode === 'own' && isset($row['percent'])) {
            return (float) str_replace(',', '.', (string) $row['percent']);
        }
        if ($mode === 'inherit') {
            return null;
        }

        return $globalPercent > 0 ? $globalPercent : null;
    }
}