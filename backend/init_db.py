from pathlib import Path

from database import connect


def main() -> None:
    schema = Path(__file__).with_name("schema.sql").read_text(encoding="utf-8")
    with connect() as connection:
        connection.execute(schema)
    print("Booking schema is ready.")


if __name__ == "__main__":
    main()
