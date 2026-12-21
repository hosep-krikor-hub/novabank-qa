@api @contract
Feature: Validate transfer API requests
  As an API consumer
  I want predictable validation responses
  So that invalid or unsupported requests cannot mutate account data

  Scenario Outline: Reject invalid transfer fields
    When I submit a transfer with request ID "<requestId>" and cents <cents>
    Then the API responds with HTTP 400 and code "INVALID_INPUT"
    And account balances remain unchanged
    And no transfer is stored

    Examples:
      | requestId     | cents    |
      |               | 100      |
      | has spaces    | 100      |
      | negative      | -1       |
      | zero          | 0        |
      | fractional    | 1.5      |
      | above maximum | 10000000 |

  Scenario: Reject a non-JSON content type
    When I submit a transfer as text/plain
    Then the API responds with HTTP 415 and code "EXPECTED_JSON"

  Scenario: Reject malformed JSON
    When I submit a malformed JSON body with application/json content type
    Then the API responds with HTTP 400 and code "INVALID_JSON"

  Scenario: Reject a request body above the size limit
    When I submit a JSON body larger than 1024 bytes
    Then the API responds with HTTP 413 and code "PAYLOAD_TOO_LARGE"
