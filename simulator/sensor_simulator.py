"""Virtual IoT Sensor Simulator for HerdSense AI.

Streams realistic multi-species telemetry to the FastAPI backend over HTTP.

Examples:
    python sensor_simulator.py
    python sensor_simulator.py --interval 3 --scenario heat_stress --species cattle
    python sensor_simulator.py --target PLT-402 --scenario coop_gas
    python sensor_simulator.py --scenario mixed --random-anomaly-prob 0.08
"""

import argparse
import random
import sys
import time
from datetime import datetime
from typing import Any, Dict, List

import requests

from scenarios import build_simulated_reading


def fetch_animals(base_url: str, timeout: int = 5) -> List[Dict[str, Any]]:
    resp = requests.get(f"{base_url}/api/animals", timeout=timeout)
    resp.raise_for_status()
    return resp.json()


def choose_scenario(
    animal: Dict[str, Any],
    mode: str,
    target_tag: str | None,
    target_species: str | None,
    random_prob: float,
    rng: random.Random,
) -> str:
    matches_target = True
    if target_tag:
        matches_target = animal["tag_id"].upper() == target_tag.upper()
    elif target_species:
        matches_target = animal["species"].lower() == target_species.lower()

    if mode == "normal":
        if rng.random() < random_prob:
            pool = ["fever", "heat_stress", "low_activity"]
            if animal["species"] == "poultry":
                pool.append("coop_gas")
            return rng.choice(pool)
        return "normal"

    if mode == "mixed":
        if matches_target and rng.random() < 0.20:
            pool = ["fever", "heat_stress", "low_activity"]
            if animal["species"] == "poultry":
                pool.append("coop_gas")
            return rng.choice(pool)
        return "normal"

    if matches_target:
        if mode == "coop_gas" and animal["species"] != "poultry":
            return "normal"
        return mode
    return "normal"


def run_simulator(args: argparse.Namespace) -> None:
    base_url = args.url.rstrip("/")
    rng = random.Random(args.seed)
    tick = 0

    print("=" * 64)
    print("  HerdSense AI — Virtual IoT Sensor Simulator")
    print(f"  Target API : {base_url}")
    print(f"  Interval   : {args.interval}s | Mode: {args.scenario}")
    if args.target:
        print(f"  Unit Filter: {args.target}")
    if args.species:
        print(f"  Species    : {args.species}")
    print("  Press Ctrl+C to stop.")
    print("=" * 64)

    animals: List[Dict[str, Any]] = []
    while not animals:
        try:
            animals = fetch_animals(base_url)
            if not animals:
                print("[WAIT] Backend returned 0 animals. Waiting 3s...")
                time.sleep(3)
        except requests.RequestException as exc:
            print(f"[WAIT] Backend unreachable ({exc}). Retrying in 3s...")
            time.sleep(3)

    print(f"[READY] Discovered {len(animals)} monitored units/flocks.\n")

    try:
        while True:
            tick += 1
            # Refresh animal list periodically so newly added animals are picked up automatically
            if tick % 10 == 0:
                try:
                    animals = fetch_animals(base_url)
                except requests.RequestException:
                    pass

            batch = []
            active_faults = []
            for animal in animals:
                scenario = choose_scenario(
                    animal=animal,
                    mode=args.scenario,
                    target_tag=args.target,
                    target_species=args.species,
                    random_prob=args.random_anomaly_prob,
                    rng=rng,
                )
                reading = build_simulated_reading(
                    animal_id=animal["id"],
                    tag_id=animal["tag_id"],
                    species=animal["species"],
                    scenario=scenario,
                    tick=tick,
                    rng=rng,
                )
                batch.append(reading)
                if scenario != "normal":
                    active_faults.append(f"{animal['tag_id']}:{scenario}")

            stamp = datetime.now().strftime("%H:%M:%S")
            try:
                resp = requests.post(
                    f"{base_url}/api/readings/batch",
                    json={"readings": batch},
                    timeout=8,
                )
                resp.raise_for_status()
                data = resp.json()
                fault_note = f" | injected=[{', '.join(active_faults)}]" if active_faults else ""
                print(
                    f"[{stamp}] tick={tick:04d} sent={data['ingested']} "
                    f"anomalies={data['anomalies']} alerts={data['alerts_created']}{fault_note}"
                )
            except requests.RequestException as exc:
                print(f"[{stamp}] [ERR] Failed to send batch: {exc}")

            if args.cycles > 0 and tick >= args.cycles:
                print(f"\n[DONE] Completed {args.cycles} simulation cycles.")
                break

            time.sleep(args.interval)
    except KeyboardInterrupt:
        print("\n[STOP] Simulator stopped by user.")


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="HerdSense AI Virtual IoT Sensor Simulator")
    parser.add_argument("--url", default="http://127.0.0.1:8000", help="FastAPI backend base URL")
    parser.add_argument("--interval", type=float, default=4.0, help="Seconds between telemetry batches")
    parser.add_argument(
        "--scenario",
        default="normal",
        choices=["normal", "mixed", "fever", "heat_stress", "low_activity", "coop_gas"],
        help="Telemetry simulation mode",
    )
    parser.add_argument("--target", default=None, help="Specific animal/coop tag ID (e.g., CAT-101, PLT-402)")
    parser.add_argument("--species", default=None, choices=["cattle", "goat", "sheep", "poultry"], help="Filter scenario injection to one species")
    parser.add_argument("--random-anomaly-prob", type=float, default=0.03, help="Chance of random anomaly per unit in 'normal' mode")
    parser.add_argument("--cycles", type=int, default=0, help="Number of cycles to run (0 = infinite)")
    parser.add_argument("--seed", type=int, default=None, help="Optional random seed for reproducibility")
    return parser.parse_args()


if __name__ == "__main__":
    try:
        run_simulator(parse_args())
    except Exception as exc:
        print(f"[FATAL] {exc}", file=sys.stderr)
        sys.exit(1)
