<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\DrupalParity;

final class SyntheticTaxonomy
{
    /** @var array<int, array{parents: list<int>}> */
    private array $byTid = [];

    /**
     * @param list<array<string, mixed>> $terms
     */
    public function __construct(array $terms)
    {
        foreach ($terms as $term) {
            $tid = (int) ($term['tid'] ?? 0);
            $parents = array_map('intval', $term['parents'] ?? []);
            $this->byTid[$tid] = ['parents' => $parents];
        }
    }

    public function hasTid(int $tid): bool
    {
        return isset($this->byTid[$tid]);
    }

    /** @return list<int> */
    public function chainIncludingSelf(int $tid): array
    {
        if (!isset($this->byTid[$tid])) {
            return [];
        }
        $chain = [$tid];
        foreach ($this->byTid[$tid]['parents'] as $parent) {
            $chain = array_merge($chain, $this->chainIncludingSelf($parent));
        }

        return array_values(array_unique($chain));
    }
}