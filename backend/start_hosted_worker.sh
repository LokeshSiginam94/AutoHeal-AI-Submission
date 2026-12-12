
#!/bin/sh

set -eu

echo "=========================================="
echo "AUTOHEAL AI - HOSTED RECOVERY WORKER"
echo "=========================================="

if [ "${ENABLE_DEMO_MODE:-false}" != "true" ]; then
    echo "ERROR: Demo mode must be enabled."
    exit 1
fi

if [ "${ENABLE_REAL_PAYMENTS:-true}" != "false" ]; then
    echo "ERROR: Real payments must be disabled."
    exit 1
fi

echo "Recovery mode: Deterministic"
echo "Real payments: Disabled"
echo "Local Ollama: Not required"

exec python run_recovery_worker.py --run
