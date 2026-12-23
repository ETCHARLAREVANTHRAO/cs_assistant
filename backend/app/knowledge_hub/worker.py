"""Run from the backend directory with python -m app.knowledge_hub.worker."""
import argparse
from time import sleep

from dotenv import load_dotenv

from .db import initialized_engine
from .jobs import run_once


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--once", action="store_true", help="Process at most one due job")
    options = parser.parse_args()
    load_dotenv()
    engine = initialized_engine()
    while True:
        processed = run_once(engine)
        if options.once:
            return
        if not processed:
            sleep(3)


if __name__ == "__main__":
    main()
