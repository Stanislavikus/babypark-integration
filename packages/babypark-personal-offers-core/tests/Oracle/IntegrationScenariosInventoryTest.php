<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Core\Tests\Oracle;

use PHPUnit\Framework\Attributes\Group;
use PHPUnit\Framework\TestCase;

/**
 * Integration scenarios are documented only — never claimed PASS without Magento/runtime.
 */
#[Group('oracle')]
final class IntegrationScenariosInventoryTest extends TestCase
{
    #[Group('oracle')]
    public function testIntegrationManifestListsTwentyDeferredScenarios(): void
    {
        $manifestPath = MigrationOraclePaths::integrationManifest();
        if (!is_file($manifestPath)) {
            self::markTestSkipped(
                'Integration manifest missing — install oracle fixtures from the approved migration archive.',
            );
        }

        $raw = file_get_contents($manifestPath);
        self::assertNotFalse($raw);
        /** @var array<string, mixed> $manifest */
        $manifest = json_decode($raw, true, flags: JSON_THROW_ON_ERROR);
        $scenarios = $manifest['scenarios'] ?? null;
        self::assertIsArray($scenarios);

        self::assertCount(20, $scenarios, 'Integration manifest must list exactly 20 scenarios');

        foreach ($scenarios as $index => $row) {
            self::assertIsArray($row, 'integration row ' . $index);
            self::assertArrayHasKey('id', $row);
            $verification = $row['verification'] ?? null;
            self::assertIsArray($verification);
            self::assertSame(
                'source_confirmed_only',
                $verification['status'] ?? null,
                'Integration scenario ' . ($row['id'] ?? $index) . ' must stay NOT_EXECUTABLE (source_confirmed_only)',
            );
        }
    }
}