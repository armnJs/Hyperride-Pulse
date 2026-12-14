import random
import subprocess
import sys
import time
from pathlib import Path

PIPELINE_DIR = Path(__file__).resolve().parent
RUNNER = PIPELINE_DIR / "run_pipeline.py"


def main():
    print("=== HyperRide Pulse: Continuous Organic Stream Daemon (2-3 rides every 3-5 min) ===")
    while True:
        batch_size = random.randint(2, 3)
        print(f"\n[Daemon] Injecting {batch_size} organic customer rides...")
        try:
            subprocess.run(
                [sys.executable, str(RUNNER), "--organic", "--batch-size", str(batch_size)],
                check=True,
            )
        except subprocess.CalledProcessError as exc:
            print(f"[Daemon] Pipeline tick failed: {exc}")

        wait_sec = random.randint(180, 300)
        print(f"[Daemon] Sleeping {wait_sec}s (~{wait_sec / 60:.1f} min) until next batch...")
        sys.stdout.flush()
        time.sleep(wait_sec)


if __name__ == "__main__":
    main()
