Feature: Unmaintained bed
  Neighbours see how long a bed has had no field-book entry and may remind its gardeners or tell the admin, without
  being named. See ADR-0007, ADR-0011 and ADR-0023.

  Background:
    Given beds "U1" and "U2" are neighbours, gardener "ana" tends "U1" and "bob" tends "U2"
    And the admin set the threshold to 14 days and no winter months

  Scenario: The counter is shown by bed number
    Given bed "U2" has had no entry for 20 days
    When Ana opens bed "U1"
    Then she sees "U2" with "20 days without an entry" and no name

  Scenario: Any entry by a co-gardener resets the counter
    When Bob adds a field-book entry to "U2"
    Then "U2" shows 0 days and Ana cannot remind or report it

  Scenario: Winter months pause the counter
    Given every month is a winter month
    Then "U2" shows 0 days and Ana cannot remind or report it

  Scenario: Remind anonymously
    When Ana taps "Remind" on "U2"
    Then Bob gets an e-mail that does not name Ana
    And a second reminder from Ana within a week is refused

  Scenario: Tell the admin
    When Ana taps "Tell the admin" on "U2"
    Then the admin sees an open report for bed "U2" without Ana's name
    And can mark it done

  Scenario: Only neighbours may act
    Given Cyril tends a bed that is not next to "U2"
    Then Cyril's reminder or report on "U2" gets "not found"

  Scenario: The admin sets threshold and winter months
    When the admin saves 21 days and months 12, 1, 2 on the unmaintained page
    Then the counter pauses in those months and a bed is overdue after 21 days
    And a gardener cannot open the page
