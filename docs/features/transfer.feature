@api @financial-integrity
Feature: Transfer money between demo accounts
  As a NovaBank demo user
  I want transfers to update both accounts safely
  So that balances and ledger entries remain consistent

  Background:
    Given the Everyday account has 10000 cents
    And the Savings account has 2500 cents

  @smoke
  Scenario: A valid transfer creates one debit and one credit
    When I transfer 3500 cents with request ID "transfer-001"
    Then the API responds with HTTP 201
    And the Everyday balance is 6500 cents
    And the Savings balance is 6000 cents
    And exactly one transfer is stored
    And the ledger has one debit of -3500 cents and one credit of 3500 cents
    And the posting deltas sum to zero

  @negative
  Scenario: Insufficient funds are rejected without mutation
    When I transfer 10001 cents with request ID "too-large"
    Then the API responds with HTTP 422 and code "INSUFFICIENT_FUNDS"
    And both account balances remain unchanged
    And no transfer or ledger posting is stored

  @boundary
  Scenario: The exact available balance can be transferred
    When I transfer 10000 cents with request ID "exact-balance"
    Then the API responds with HTTP 201
    And the Everyday balance is zero cents
    And the Savings balance is 12500 cents
