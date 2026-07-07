module.exports = {
  preset: 'ts-jest',
  testEnvironment: 'node',
  testMatch: ['**/*.spec.ts'],
  moduleNameMapper: {
    '^src/(.*)$': '<rootDir>/src/$1',
    '^puppeteer$': '<rootDir>/src/__mocks__/puppeteer.ts',
  },
  verbose: true,
};
