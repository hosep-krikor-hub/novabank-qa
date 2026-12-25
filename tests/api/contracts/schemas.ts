import { Ajv } from 'ajv';
import { expect } from '@playwright/test';

// Validate wire format independently of the server implementation.
const ajv = new Ajv({ allErrors: true });
const validators = {
  accounts: ajv.compile({
    type: 'array', minItems: 2, maxItems: 2,
    items: { type: 'object', additionalProperties: false, required: ['id', 'cents'],
      properties: { id: { enum: ['everyday', 'savings'] }, cents: { type: 'integer', minimum: 0 } } }
  }),
  transfer: ajv.compile({
    type: 'object', additionalProperties: false, required: ['id'],
    properties: { id: { type: 'integer', minimum: 1 } }
  }),
  error: ajv.compile({
    type: 'object', additionalProperties: false, required: ['code'],
    properties: { code: { type: 'string', minLength: 1 } }
  })
};

export function expectContract(name: keyof typeof validators, value: unknown) {
  const validate = validators[name];
  expect(validate(value), JSON.stringify(validate.errors)).toBe(true);
}
