"""Run the initial migration or export reviewable DDL/OpenAPI without a running API."""
import argparse
import json
from pathlib import Path

from dotenv import load_dotenv
from fastapi import FastAPI
from sqlalchemy.dialects import postgresql
from sqlalchemy.orm import Session
from sqlalchemy.schema import CreateIndex, CreateTable

from .api import router
from .catalog import seed
from .db import Base, initialized_engine


def export(directory):
    directory.mkdir(parents=True,exist_ok=True)
    schema = ["-- Initial Knowledge Hub DDL. Run python -m app.knowledge_hub migrate to seed.",
              "BEGIN;", "CREATE SCHEMA IF NOT EXISTS knowledge_hub;",
              "REVOKE ALL ON SCHEMA knowledge_hub FROM PUBLIC;", "SET LOCAL search_path = knowledge_hub;"]
    dialect=postgresql.dialect()
    for table in Base.metadata.sorted_tables:
        schema.append(str(CreateTable(table,if_not_exists=True).compile(dialect=dialect)).strip()+";")
        for idx in sorted(table.indexes,key=lambda x:x.name):
            schema.append(str(CreateIndex(idx,if_not_exists=True).compile(dialect=dialect))+";")
        schema.append(f'ALTER TABLE "{table.name}" ENABLE ROW LEVEL SECURITY;')
    schema.append("COMMIT;")
    (directory/"001_initial.sql").write_text("\n\n".join(schema)+"\n", encoding="utf8")
    api=FastAPI(title="MyCSassistant Knowledge Hub",version="1")
    api.include_router(router)
    (directory/"openapi.json").write_text(json.dumps(api.openapi(),ensure_ascii=False,indent=2)+"\n",encoding="utf8")


def main():
    parser=argparse.ArgumentParser()
    parser.add_argument("action",choices=["migrate","seed","export"])
    parser.add_argument("--out",type=Path,default=Path("migrations/knowledge_hub"))
    args=parser.parse_args()
    if args.action=="export":
        export(args.out)
        return
    load_dotenv()
    engine=initialized_engine()
    if args.action=="seed":
        with Session(engine) as db, db.begin():
            seed(db)


if __name__=="__main__":
    main()
