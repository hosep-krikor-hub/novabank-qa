@ui @e2e
Feature: Complete a transfer in the browser
  As a NovaBank demo user
  I want to see the result of a transfer in the page
  So that I can tell whether it completed

  Scenario: Display balances and confirm a successful transfer
    Given I open the NovaBank transfer page
    Then I see Everyday balance "€100.00"
    And I see Savings balance "€25.00"
    When I transfer "35.00" euros
    Then I see "Transfer complete."
    And I see a transfer receipt
    And Everyday shows "€65.00"
    And Savings shows "€60.00"

  Scenario: Show a safe message for insufficient funds
    Given I open the NovaBank transfer page
    When I transfer "999.99" euros
    Then I see "Not enough funds."
    And the displayed balances remain unchanged
    And no receipt is shown

  Scenario: Keep the amount and guide the user after a network failure
    Given I open the NovaBank transfer page
    And the transfer endpoint is unavailable
    When I transfer "10.00" euros
    Then I see "Could not confirm transfer. Retry with the same amount."
    And the amount remains in the form
