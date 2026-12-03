#!/bin/bash
# Executado pelo LocalStack quando fica pronto (ready.d). Idempotente.
set -euo pipefail

awslocal s3 mb s3://cloudvault-files 2>/dev/null || true

awslocal dynamodb create-table \
  --table-name cloudvault-files \
  --attribute-definitions AttributeName=id,AttributeType=S \
  --key-schema AttributeName=id,KeyType=HASH \
  --billing-mode PAY_PER_REQUEST 2>/dev/null || true

# RF-07 (mudança surpresa): histórico de alterações, chave fileId + timestamp.
awslocal dynamodb create-table \
  --table-name cloudvault-file-history \
  --attribute-definitions AttributeName=fileId,AttributeType=S AttributeName=eventId,AttributeType=S \
  --key-schema AttributeName=fileId,KeyType=HASH AttributeName=eventId,KeyType=RANGE \
  --billing-mode PAY_PER_REQUEST 2>/dev/null || true

awslocal sqs create-queue --queue-name cloudvault-processing 2>/dev/null || true

echo "CloudVault: bucket, tabelas e fila prontos"
