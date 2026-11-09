#!/bin/sh
# Cria o banco descartável usado pelos testes de integração (executado só na primeira inicialização do volume).
set -eu
psql -v ON_ERROR_STOP=1 --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" <<-EOSQL
  CREATE DATABASE bbdc_test OWNER "$POSTGRES_USER";
EOSQL
