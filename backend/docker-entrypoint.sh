#!/bin/sh
set -e
# Bring the schema up to date before serving. Seeding runs inside the app when REPERIO_SEED_ON_START=true.
alembic upgrade head
exec "$@"
