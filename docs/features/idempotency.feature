@api @reliability
Feature: Make transfer retries idempotent
  As a client recovering from an uncertain network response
  I want to retry a transfer with its original request ID
  So that the transfer is not booked more than once

  Scenario: A retry returns the original transfer
    Given no transfers have been submitted
    When I submit 3500 cents with request ID "retry-safe"
    And I submit the same amount again with request ID "retry-safe"
    Then the first response is HTTP 201
    And the retry response is HTTP 200
    And both responses contain the same transfer ID
    And exactly one transfer and two postings are stored

  Scenario: Reusing a request ID with a different amount is rejected
    Given a transfer of 1000 cents has been accepted with request ID "conflict-key"
    When I submit 2000 cents with request ID "conflict-key"
    Then the API responds with HTTP 409 and code "REQUEST_ID_CONFLICT"
    And the original transfer remains the only stored transfer
