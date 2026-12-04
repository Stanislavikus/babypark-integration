#!/usr/bin/env bash
# Verify owner oracle handoff and install Drupal parity fixtures for PHPUnit.
set -euo pipefail

HANDOFF_NAME="babypark_v16_cursor_oracle_handoff_20261204.tar.gz"
HANDOFF_SHA="790a7a3a8f63d3206f58f641b30d73ebd921718f73ed19d9a89f29c181ada5f7"
SOURCE_ARCHIVE_SHA="d002304978f85f9a9a85e0c67912516e7d2d912d49197e939e7f7b01a8d5cca0"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_ROOT="${REPO_ROOT}/packages/babypark-personal-offers-core/fixtures/migration-oracle"

ARCHIVE_PATH="${1:-}"
if [[ -z "${ARCHIVE_PATH}" ]]; then
  for candidate in \
    "${REPO_ROOT}/${HANDOFF_NAME}" \
    "/cursor/stores/self/artifacts/${HANDOFF_NAME}" \
    "${HOME}/.cursor/projects/agent-repos-babypark-integration/uploads/babypark_v16_cursor_oracle_handoff_20261204.tar_b71e.gz" \
    "${HOME}/${HANDOFF_NAME}"; do
    if [[ -f "${candidate}" ]]; then
      ARCHIVE_PATH="${candidate}"
      break
    fi
  done
fi

if [[ -z "${ARCHIVE_PATH}" || ! -f "${ARCHIVE_PATH}" ]]; then
  echo "ERROR: oracle handoff not found." >&2
  echo "Usage: $0 /path/to/${HANDOFF_NAME}" >&2
  echo "Source archive authority remains SHA-256 ${SOURCE_ARCHIVE_SHA} (full snapshot — do not commit to public git)." >&2
  exit 2
fi

ACTUAL_SHA="$(sha256sum "${ARCHIVE_PATH}" | awk '{print $1}')"
if [[ "${ACTUAL_SHA}" != "${HANDOFF_SHA}" ]]; then
  echo "ERROR: SHA-256 mismatch for ${ARCHIVE_PATH}" >&2
  echo "  expected handoff: ${HANDOFF_SHA}" >&2
  echo "  actual:           ${ACTUAL_SHA}" >&2
  exit 3
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT
tar -xzf "${ARCHIVE_PATH}" -C "${WORK_DIR}"

mkdir -p "${TARGET_ROOT}"

install_tree() {
  local src="$1"
  local dest="$2"
  if [[ -d "${src}" ]]; then
    rm -rf "${dest}"
    mkdir -p "${dest}"
    cp -a "${src}/." "${dest}/"
    echo "Installed: ${src} -> ${dest}"
  fi
}

# Handoff root layout: fixtures/migration-oracle/{scenarios,contract,drupal-reference}
if [[ -d "${WORK_DIR}/fixtures/migration-oracle" ]]; then
  install_tree "${WORK_DIR}/fixtures/migration-oracle" "${TARGET_ROOT}"
fi

if [[ -f "${WORK_DIR}/SHA256SUMS.txt" ]]; then
  cp -a "${WORK_DIR}/SHA256SUMS.txt" "${TARGET_ROOT}/SHA256SUMS.txt"
fi
if [[ -f "${WORK_DIR}/README_COMPOSER_HANDOFF.md" ]]; then
  cp -a "${WORK_DIR}/README_COMPOSER_HANDOFF.md" "${TARGET_ROOT}/README_COMPOSER_HANDOFF.md"
fi

EXEC_COUNT="$(find "${TARGET_ROOT}/scenarios/executable" -name '*.json' 2>/dev/null | wc -l | tr -d ' ')"
INT_COUNT="$(php -r '
$path = $argv[1];
if (!is_file($path)) { echo 0; exit; }
$data = json_decode(file_get_contents($path), true);
echo count($data["scenarios"] ?? []);
' "${TARGET_ROOT}/scenarios/integration/manifest.json")"

echo "Oracle root: ${TARGET_ROOT}"
echo "Handoff SHA-256: ${HANDOFF_SHA}"
echo "Source archive SHA-256 (authority): ${SOURCE_ARCHIVE_SHA}"
echo "Executable scenario JSON files: ${EXEC_COUNT} (AC=12, AD=12, BG=15)"
echo "Integration scenarios (manifest): ${INT_COUNT}"

if [[ "${EXEC_COUNT}" != "39" ]]; then
  echo "ERROR: expected 39 executable scenario JSON files; got ${EXEC_COUNT}" >&2
  exit 4
fi

if [[ "${INT_COUNT}" != "20" ]]; then
  echo "ERROR: expected 20 integration scenarios in manifest; got ${INT_COUNT}" >&2
  exit 5
fi

if [[ -f "${TARGET_ROOT}/SHA256SUMS.txt" ]]; then
  (cd "${TARGET_ROOT}" && while read -r hash rel; do
    f="${rel#fixtures/migration-oracle/}"
    actual="$(sha256sum "${f}" 2>/dev/null | awk '{print $1}')"
    if [[ "${actual}" != "${hash}" ]]; then
      echo "ERROR: checksum mismatch ${f}" >&2
      exit 6
    fi
  done < SHA256SUMS.txt)
fi

echo "OK: handoff verified and oracle fixtures installed."