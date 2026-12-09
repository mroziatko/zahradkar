Feature: Planting suggestions considering neighbours
  For a bed, plants are ranked by how well they fit the crops, planned or planted, in the neighbouring beds
  in a chosen season (this or next year). Conflicts and neighbours with nothing known are marked.
  Neighbours appear by bed number only. See ADR-0007, ADR-0016, ADR-0018 and ADR-0022.

  Background:
    Given beds "S1", "S2" and "S3" where "S2" and "S3" neighbour "S1", and bed "S4" far away
    And gardener "eva" tends bed "S1"
    And bed "S2" plans onion for this season

  Scenario: Friends of the neighbour's crop come first
    When Eva opens the suggestions of bed "S1"
    Then plants that the companion table lists as good with onion are marked "Good fit" and listed first

  Scenario: Conflicts are marked and listed last
    When Eva opens the suggestions of bed "S1"
    Then plants that are bad with onion are marked "Conflict" and listed last

  Scenario: A neighbour with no crops is shown as unknown
    When Eva opens the suggestions of bed "S1"
    Then bed "S3" is shown as having nothing planned (unknown)
    And bed "S4" is not shown

  Scenario: The season can be switched
    When Eva opens the suggestions of bed "S1" for next year
    Then only the neighbours' plans for next year are considered

  Scenario: Only bed numbers are shown
    When Eva opens the suggestions of bed "S1"
    Then no gardener's name or e-mail appears

  Scenario: Only the bed's gardeners and the admin may open suggestions
    Given gardener "jan" does not tend bed "S1"
    Then Jan gets "not found" for the suggestions of "S1"
