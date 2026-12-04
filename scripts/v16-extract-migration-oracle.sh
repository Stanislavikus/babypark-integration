#!/usr/bin/env bash
# Verify owner migration archive SHA-256 and install Drupal parity oracle fixtures for PHPUnit.
set -euo pipefail

ARCHIVE_NAME="babypark-v16-magento-migration-final-20261204.tar.gz"
EXPECTED_SHA="d002304978f85f9a9a85e0c67912516e7d2d912d49197e939e7f7b01a8d5cca0"
REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
TARGET_ROOT="${REPO_ROOT}/packages/babypark-personal-offers-core/fixtures/migration-oracle"

ARCHIVE_PATH="${1:-}"
if [[ -z "${ARCHIVE_PATH}" ]]; then
  for candidate in \
    "${REPO_ROOT}/${ARCHIVE_NAME}" \
    "/cursor/stores/self/artifacts/${ARCHIVE_NAME}" \
    "${HOME}/${ARCHIVE_NAME}"; do
    if [[ -f "${candidate}" ]]; then
      ARCHIVE_PATH="${candidate}"
      break
    fi
  done
fi

if [[ -z "${ARCHIVE_PATH}" || ! -f "${ARCHIVE_PATH}" ]]; then
  echo "ERROR: migration archive not found." >&2
  echo "Usage: $0 /path/to/${ARCHIVE_NAME}" >&2
  exit 2
fi

ACTUAL_SHA="$(sha256sum "${ARCHIVE_PATH}" | awk '{print $1}')"
if [[ "${ACTUAL_SHA}" != "${EXPECTED_SHA}" ]]; then
  echo "ERROR: SHA-256 mismatch for ${ARCHIVE_PATH}" >&2
  echo "  expected: ${EXPECTED_SHA}" >&2
  echo "  actual:   ${ACTUAL_SHA}" >&2
  exit 3
fi

WORK_DIR="$(mktemp -d)"
trap 'rm -rf "${WORK_DIR}"' EXIT
tar -xzf "${ARCHIVE_PATH}" -C "${WORK_DIR}"

mkdir -p "${TARGET_ROOT}"

copy_first_match() {
  local glob_pattern="$1"
  local dest_dir="$2"
  local found
  found="$(find "${WORK_DIR}" -path "${glob_pattern}" -print -quit || true)"
  if [[ -n "${found}" ]]; then
    mkdir -p "${dest_dir}"
    if [[ -d "${found}" ]]; then
      rsync -a --delete "${found}/" "${dest_dir}/"
    else
      cp -a "${found}" "${dest_dir}/"
    fi
    echo "Installed: ${found} -> ${dest_dir}"
  fi
}

copy_first_match "*/scenarios/executable" "${TARGET_ROOT}/scenarios/executable"
copy_first_match "*/scenarios/integration" "${TARGET_ROOT}/scenarios/integration"
copy_first_match "*/drupal-reference" "${TARGET_ROOT}/drupal-reference"
copy_first_match "*/docs/MIGRATION_CONTRACT*.md" "${TARGET_ROOT}/contract"
copy_first_match "*/docs/FUNCTION_MAP*.md" "${TARGET_ROOT}/function-map"
copy_first_match "*/pr184-handoff/*" "${TARGET_ROOT}/pr184-handoff"

# Flat handoff layout (archive root contains scenarios directly).
copy_first_match "*/executable/*.json" "${TARGET_ROOT}/scenarios/executable"
copy_first_match "*/integration/*" "${TARGET_ROOT}/scenarios/integration"

EXEC_COUNT="$(find "${TARGET_ROOT}/scenarios/executable" -name '*.json' 2>/dev/null | wc -l | tr -d ' ')"
INT_MANIFEST="${TARGET_ROOT}/scenarios/integration/manifest.json"
INT_COUNT=0
if [[ -f "${INT_MANIFEST}" ]]; then
  INT_COUNT="$(php -r 'echo count(json_decode(file_get_contents($argv[1]), true)["scenarios"] ?? []);' "${INT_MANIFEST}")"
fi

echo "Oracle root: ${TARGET_ROOT}"
echo "Executable scenario JSON files: ${EXEC_COUNT}"
echo "Integration scenarios (manifest): ${INT_COUNT}"

if [[ "${EXEC_COUNT}" != "39" ]]; then
  echo "WARNING: expected 39 executable scenario JSON files; got ${EXEC_COUNT}" >&2
  exit 4
fi

if [[ "${INT_COUNT}" != "20" ]]; then
  echo "WARNING: expected 20 integration scenarios in manifest; got ${INT_COUNT}" >&2
  exit 5
fi

echo "OK: archive verified and oracle fixtures installed."