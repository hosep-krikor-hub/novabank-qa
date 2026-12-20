Feature: Move money to savings
  Rule: A replay must not post the same transfer twice
    Scenario: The client retries the same transfer
      Given the everyday and savings balances are 10000 and 2500 cents
      When the client submits a 3500 cent transfer twice with the same request ID
      Then both responses reference the same transfer
      And the balances are 6500 and 6000 cents
      And the ledger has exactly one debit and one credit for that transfer
