<?php

declare(strict_types=1);

namespace BabyPark\PersonalOffers\Model\Policy;

use BabyPark\PersonalOffers\Api\PolicyEvaluationInterface;
use BabyPark\PersonalOffers\Core\Model\GlobalLimits;
use BabyPark\PersonalOffers\Core\Model\ProductFacts;
use BabyPark\PersonalOffers\Core\Policy\PolicyEngine;
use BabyPark\PersonalOffers\Core\Policy\PolicyEvaluationPath;
use BabyPark\PersonalOffers\Core\Policy\PolicyResult;
use Magento\Framework\App\Config\ScopeConfigInterface;
use Magento\Store\Model\ScopeInterface;

/**
 * Builds PolicyEngine from Magento configuration (disabled-by-default module).
 */
class MagentoPolicyEvaluation implements PolicyEvaluationInterface
{
    private const XML_ENABLED = 'babypark_personal_offers/general/enabled';
    private const XML_POLICY_PATH = 'babypark_personal_offers/general/policy_path';

    public function __construct(
        private readonly ScopeConfigInterface $scopeConfig,
        private readonly PolicyConfigReader $configReader,
    ) {
    }

    public function evaluate(ProductFacts $product): PolicyResult
    {
        if (!$this->scopeConfig->isSetFlag(self::XML_ENABLED, ScopeInterface::SCOPE_STORE)) {
            return PolicyResult::deny(
                \BabyPark\PersonalOffers\Core\Policy\ReasonCode::MODULE_DISABLED,
                ['module_enabled' => false],
            );
        }

        $pathValue = (string) $this->scopeConfig->getValue(self::XML_POLICY_PATH, ScopeInterface::SCOPE_STORE);
        $path = $pathValue === 'auto_category'
            ? PolicyEvaluationPath::AUTO_CATEGORY
            : PolicyEvaluationPath::AUTO_DISCOUNT;

        $engine = new PolicyEngine(
            $this->configReader->globalLimits(),
            $this->configReader->categoryLimits(),
            $this->configReader->skuExceptionFor($product->sku),
            $this->configReader->productExceptionFor($product->productId),
            path: $path,
        );

        return $engine->evaluate($product);
    }
}