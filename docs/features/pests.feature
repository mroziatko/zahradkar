Feature: Pest reports
  Anyone signed in can report a pest on a bed, at a point on the map or garden-wide. The reporter is never named
  (ADR-0007, ADR-0028).

  Scenario: Report on a bed with a photo
    Given Ana tends bed "P1" and Bob tends the neighbouring bed "P2"
    When Ana reports "Aphids" on bed "P1" with a photo
    Then every signed-in user sees the report with bed number "P1" and the photo
    And Bob gets the pest alert, a gardener far outside his radius does not, and Ana does not

  Scenario: Report at a map point
    When Ana taps a spot on the map and reports "Moles"
    Then gardeners whose beds are within their pest radius of that point are alerted
    And the report shows the map point

  Scenario: Garden-wide report
    When Ana reports "Rodents" garden-wide
    Then every user except Ana gets the "Pest in the garden" alert

  Scenario: Invalid reports are refused
    When a report has an unknown scope, no bed, no coordinates, an empty title, or a photo that is not the reporter's own unused upload
    Then it is refused

  Scenario: Others confirm
    Given a report by Ana
    When Bob confirms it twice
    Then it shows one confirmation from Bob
    And Ana cannot confirm her own report and nobody can confirm a resolved one

  Scenario: Reporter or admin resolves
    Given a report by Ana
    Then Bob cannot resolve it
    When Ana or the admin resolves it
    Then it is marked resolved and listed after the open reports

  Scenario: Report to the garden from the field book
    When Ana adds a pest entry to her bed's field book with "Report to the garden" ticked
    Then the same pest appears on the pest list with its photo
    And without the tick, or for a care entry, nothing is added to the list
