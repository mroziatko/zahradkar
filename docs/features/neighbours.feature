Feature: Neighbour detection
  Beds whose edges are within a configurable distance (default 1.5 m) are neighbours; the admin can add or
  remove pairs by hand. See ADR-0016.

  Background:
    Given "admin@hriadka.local" is signed in as admin
    And the published map has beds "N1" and "N2" 1 m apart and "N3" 10 m away

  Scenario: Close beds are neighbours
    When the admin selects bed "N1" in the map editor
    Then "N2" is listed as a neighbour and "N3" is not

  Scenario: Change the threshold
    When the admin sets the neighbour distance to 0.5 m
    Then "N1" and "N2" are no longer neighbours
    When the admin sets the neighbour distance to 20 m
    Then "N3" is a neighbour of "N1"

  Scenario: A nonsensical threshold is refused
    When the admin sets the neighbour distance to -1 or 100 m
    Then it is refused and the setting is unchanged

  Scenario: Add a pair by hand
    When the admin adds "N3" as a neighbour of "N1"
    Then "N1" lists "N3" as a manual neighbour and "N3" lists "N1"

  Scenario: Remove an automatic pair
    When the admin removes "N2" from the neighbours of "N1"
    Then "N1" and "N2" are not neighbours, even after the threshold changes

  Scenario: Undoing an override
    Given "N2" was removed from the neighbours of "N1"
    When the admin adds "N2" again
    Then the pair is automatic again and no override is stored

  Scenario: Gardeners can't manage neighbours
    Given "eva@example.com" is signed in as gardener
    When she calls "/api/neighbours"
    Then she is refused
