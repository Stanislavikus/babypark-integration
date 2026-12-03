# babypark/personal-offers-core

Framework-agnostic V16 policy engine, state machine, and money/time primitives.

## Tests

```bash
cd packages/babypark-personal-offers-core
php /tmp/composer.phar install
./vendor/bin/phpunit
```

Magento integration tests require a Magento 2.4.9 runtime (**BLOCKED** in the default cloud agent image).