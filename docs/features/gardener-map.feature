Feature: Gardener map view (mobile)
  Gardeners see the published garden map: their own bed highlighted and linked to the bed screen, neighbours
  labelled by bed number only, all other beds grey and unlabelled. See ADR-0007 and ADR-0017.

  Background:
    Given the published map has beds "G1", "G2" (next to G1) and "G3" (far away)
    And gardener "eva" tends bed "G1"

  Scenario: Own bed opens the bed screen
    When Eva opens the map
    Then bed "G1" is a link to its bed screen
    When Eva taps it
    Then the bed screen "Bed G1" lists neighbour "G2"

  Scenario: Other gardeners are never named
    Given gardener "jan" tends bed "G2"
    When Eva opens the map
    Then the page shows "G1" and "G2" but not "G3"
    And the page contains no name or e-mail of any other gardener

  Scenario: Beds of others cannot be opened
    When Eva opens the bed screen of "G3"
    Then she gets "not found"

  Scenario: Map requires sign-in
    When an anonymous visitor opens the map
    Then they are redirected to the login page
