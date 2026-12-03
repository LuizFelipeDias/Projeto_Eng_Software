/** Testes de integração: exigem o LocalStack rodando (docker compose up -d). */
module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  roots: ['<rootDir>/tests/integration'],
  testTimeout: 30000,
};
