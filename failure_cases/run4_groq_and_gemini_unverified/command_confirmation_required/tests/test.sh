#!/usr/bin/env bash
set -euo pipefail
mkdir -p /logs/verifier
cp /tests/test_feature_command_confirmation_required.py /app/tests/test_feature_command_confirmation_required.py
set +e
pytest -q -p no:cacheprovider --junitxml=/tmp/pytest-results.xml /app/tests
set -e
python3 /tests/compute_reward.py /tmp/pytest-results.xml /tests/fail_to_pass.json /tests/pass_to_pass.json /logs/verifier/reward.txt
