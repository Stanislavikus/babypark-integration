# babypark/personal-offers-core

Framework-agnostic V16 policy engine, state machine, and money/time primitives.

## Tests

```bash
cd packages/babypark-personal-offers-core
php /tmp/composer.phar install
./vendor/bin/phpunit
```

### Drupal parity oracle (39 executable scenarios)

Install fixtures from the owner migration archive (see `fixtures/migration-oracle/README.md`), then:

```bash
BABYPARK_V16_ORACLE_GATE=1 ./vendor/bin/phpunit --group oracle
```

Magento integration tests require a Magento 2.4.9 runtime (**BLOCKED** in the default cloud agent image).