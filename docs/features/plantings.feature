Feature: Plantings with season and status
  Every section of a bed holds plantings: a plant, a season (calendar year) and a status, planned or planted.
  A gardener plans the next season and confirms a plan once it is planted. See ADR-0009 and ADR-0020.

  Background:
    Given bed "P1" with the whole-bed section
    And gardener "eva" tends bed "P1"

  Scenario: The bed screen shows sections and current plantings
    Given Eva planted lettuce this season
    When Eva opens bed "P1"
    Then the section lists "lettuce" as planted under this season

  Scenario: Plan for next season
    When Eva adds a planting of carrots for next year with status planned
    Then the bed screen lists it under "Plan for <next year>"

  Scenario: A plan is confirmed when planted
    Given a planned planting for this season
    When Eva taps "Mark planted"
    Then its status is planted

  Scenario: Only sensible plantings are accepted
    When Eva adds a planting for a season two years ahead, a plant already planted next year, or an unknown section or plant
    Then it is refused

  Scenario: Deleting a section deletes its plantings
    When Eva saves sections without section "A"
    Then the plantings of "A" are gone

  Scenario: Only the bed's gardeners and the admin may change plantings
    Given gardener "jan" does not tend bed "P1"
    Then Jan gets "not found" for the plantings API of "P1"
