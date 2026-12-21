@api @read-only
Feature: Read account balances
  As a user viewing the transfer page
  I want the API to return current balances in a stable format
  So that the interface can display trustworthy amounts

  Scenario: Return seeded account balances
    When I request GET "/api/accounts"
    Then the API responds with HTTP 200
    And the response content type is application/json
    And the accounts are ordered by ID
    And Everyday is 10000 cents
    And Savings is 2500 cents
    And the response has a no-store cache policy

  Scenario: Return not found for an unknown route
    When I request GET "/api/unknown"
    Then the API responds with HTTP 404 and code "NOT_FOUND"
