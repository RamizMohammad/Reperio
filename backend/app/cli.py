"""Command line: `reperio seed`, `reperio create-user`, `reperio reindex`."""
import argparse
import getpass
import sys

from sqlalchemy import select

from app import models as m
from app.config import get_settings
from app.db import session_factory


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="reperio")
    sub = parser.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("seed", help="Load the YAML content library")
    s.add_argument("--content-dir", default=None)
    u = sub.add_parser("create-user", help="Create or update a user")
    u.add_argument("--email", required=True)
    u.add_argument("--name", default="Administrator")
    u.add_argument("--role", choices=["user", "editor", "admin"], default="admin")
    u.add_argument("--password", help="Prompted if omitted")
    sub.add_parser("reindex", help="Rebuild search documents")
    args = parser.parse_args(argv)

    with session_factory()() as db:
        if args.cmd == "seed":
            from app.services.seed import seed

            print(seed(db, args.content_dir or get_settings().content_dir))
        elif args.cmd == "create-user":
            from app.services.security import hash_password

            pw = args.password or getpass.getpass("Password: ")
            if len(pw) < 10:
                print("Password must be at least 10 characters", file=sys.stderr)
                return 1
            user = db.scalar(select(m.User).where(m.User.email == args.email.lower()))
            if user is None:
                user = m.User(email=args.email.lower(), display_name=args.name, password_hash="")
                db.add(user)
            user.password_hash = hash_password(pw)
            user.role = args.role
            db.commit()
            print(f"{user.email} ({user.role}) ready")
        elif args.cmd == "reindex":
            from app.services.search import rebuild_all

            n = rebuild_all(db)
            db.commit()
            print(f"{n} search documents")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
