<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Oracle;

use PHPUnit\Framework\Attributes\DataProvider;
use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;

/**
 * Compares portable core results to recorded Drupal oracle outputs (39 executable scenarios).
 */
#[Group('oracle')]
final class DrupalParityOracleTest extends TestCase
{
    private static ?bool $fixturesPresent = null;

    public static function executableScenarioProvider(): iterable
    {
        if (!self::fixturesArePresent()) {
            yield 'fixtures_absent' => ['__skip__', [], []];

            return;
        }

        foreach (MigrationOraclePaths::listExecutableScenarioFiles() as $file) {
            $raw = file_get_contents($file);
            self::assertNotFalse($raw);
            /** @var array<string, mixed> $scenario */
            $scenario = json_decode($raw, true, flags: JSON_THROW_ON_ERROR);
            $id = (string) ($scenario['id'] ?? basename($file, '.json'));

            $expected = $scenario['expected_drupal_result']
                ?? $scenario['drupal_reference']
                ?? $scenario['drupal_expected']
                ?? $scenario['expected']
                ?? null;
            self::assertIsArray($expected, 'scenario ' . $id . ' missing drupal_reference/expected');

            yield $id => [$id, $scenario, $expected];
        }
    }

    #[Group('oracle')]
    #[DataProvider('executableScenarioProvider')]
    /**
     * @param array<string, mixed> $scenario
     * @param array<string, mixed> $expected
     */
    public function testExecutableScenarioMatchesDrupalReference(
        string $id,
        array $scenario,
        array $expected,
    ): void {
        if ($id === '__skip__') {
            self::markTestSkipped(
                'Migration oracle fixtures not installed. Run scripts/v16-extract-migration-oracle.sh '
                . 'against babypark-v16-magento-migration-final-20261204.tar.gz',
            );
        }

        $actual = (new MigrationScenarioRunner())->run($scenario);

        foreach ($expected as $key => $value) {
            self::assertArrayHasKey($key, $actual, 'Scenario ' . $id . ': actual missing key ' . $key);
            self::assertSame(
                $value,
                $actual[$key],
                'Scenario ' . $id . ': mismatch on ' . $key,
            );
        }
    }

    #[Group('oracle')]
    public function testExecutableScenarioInventoryWhenGateEnabled(): void
    {
        if (!MigrationOraclePaths::oracleGateEnabled()) {
            self::markTestSkipped('Set BABYPARK_V16_ORACLE_GATE=1 to enforce 39/39 inventory.');
        }

        if (!self::fixturesArePresent()) {
            self::fail(
                'READY_FOR_MAGENTO_IMPLEMENTATION blocked: oracle fixtures missing. '
                . 'Expected 39 JSON files under fixtures/migration-oracle/scenarios/executable/',
            );
        }

        $count = count(MigrationOraclePaths::listExecutableScenarioFiles());
        self::assertSame(
            39,
            $count,
            'Executable parity scenario count must be 39 when oracle gate is enabled',
        );
    }

    private static function fixturesArePresent(): bool
    {
        if (self::$fixturesPresent !== null) {
            return self::$fixturesPresent;
        }

        $files = MigrationOraclePaths::listExecutableScenarioFiles();
        self::$fixturesPresent = count($files) >= 1;

        return self::$fixturesPresent;
    }
}