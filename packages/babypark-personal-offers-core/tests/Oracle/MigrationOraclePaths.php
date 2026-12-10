<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Oracle;

final class MigrationOraclePaths
{
    public static function root(): string
    {
        $override = getenv('BABYPARK_V16_MIGRATION_ORACLE_ROOT');
        if (is_string($override) && $override !== '') {
            return rtrim($override, '/');
        }

        return dirname(__DIR__, 2) . '/fixtures/migration-oracle';
    }

    public static function executableDir(): string
    {
        return self::root() . '/scenarios/executable';
    }

    public static function integrationManifest(): string
    {
        return self::root() . '/scenarios/integration/manifest.json';
    }

    /** @return list<string> */
    public static function listExecutableScenarioFiles(): array
    {
        $dir = self::executableDir();
        if (!is_dir($dir)) {
            return [];
        }

        $files = glob($dir . '/*.json');
        if ($files === false) {
            return [];
        }

        sort($files);

        return $files;
    }

    public static function oracleGateEnabled(): bool
    {
        return getenv('BABYPARK_V16_ORACLE_GATE') === '1';
    }
}